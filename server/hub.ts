/** Cœur du serveur de connexion : présence, salons, listes, signalisation et relais. */
import { timingSafeEqual } from 'node:crypto';
import { PROTOCOL_VERSION, type ClientMsg, type PeerId, type RoomSummary, type ServerErrorCode, type ServerMsg } from '../src/net/protocol.ts';
import { cleanCode, JOIN_PARAM } from '../src/net/text.ts';
import type { Limits } from './config.ts';
import { sameNetwork, type Network } from './ip.ts';
import { KeyedBuckets } from './limits.ts';
import { acceptName } from './names.ts';
import { clampInt, cleanMapLabel, newCode, newPeerId, newToken, ROOM_MAX, summaryOf, type Conn, type Member, type Room } from './rooms.ts';

/** Contexte d'une connexion, rempli par la couche WebSocket. */
export interface Session extends Conn {
  member: Member | null;
  listing: boolean;
  /** Dernière activité autre qu'un battement de cœur. */
  activeAt: number;
  readonly ice: { urls: string[] }[];
  /** Adresse de la page, pour les liens d'invitation. */
  readonly pageOrigin: string;
  /** Débite le quota de relais ; false = dépassement grave, la connexion se ferme. */
  chargeRelay(bytes: number): boolean;
  /** Message inexploitable : compte comme une faute. */
  fault(): void;
}

const LIST_MAX = 60;
const isObj = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);
/** Un signal WebRTC tient en deux niveaux ({ k, n, c: { candidate… } }) ; on en tolère un peu plus. */
const SIGNAL_DEPTH = 4;
/**
 * `v` s'imbrique-t-il sur plus de `max` niveaux ? JSON.parse avale des milliers de crochets que JSON.stringify ne sait
 * plus réécrire (pile épuisée) ; ici la récursion s'arrête à la borne.
 */
const deeper = (v: unknown, max: number): boolean => v !== null && typeof v === 'object' && (max <= 0 || Object.values(v).some((x) => deeper(x, max - 1)));

export class Hub {
  private readonly limits: Limits;
  private readonly members = new Map<PeerId, Member>();
  readonly rooms = new Map<string, Room>();
  private readonly listeners = new Set<Session>();
  private readonly creates: KeyedBuckets;
  private readonly joins: KeyedBuckets;
  private listDirty = false;
  private listAt = 0;

  constructor(limits: Limits) {
    this.limits = limits;
    this.creates = new KeyedBuckets(limits.createRate, limits.createBurst);
    this.joins = new KeyedBuckets(limits.joinRate, limits.joinBurst);
  }

  get playersOnline(): number { let n = 0; for (const m of this.members.values()) if (m.conn) n++; return n; }

  // ───────────────────────────── Entrées ─────────────────────────────
  handle(s: Session, raw: string): void {
    let msg: unknown;
    try { msg = JSON.parse(raw); } catch { return this.bad(s); }
    if (!isObj(msg) || typeof msg.t !== 'string') return this.bad(s);
    // Les champs sont contrôlés un par un ci-dessous : ce typage ne vaut que pour le discriminant.
    const m = msg as unknown as ClientMsg;
    if (m.t === 'ping') return s.send({ t: 'pong', at: typeof m.at === 'number' ? m.at : 0 });
    s.activeAt = Date.now();
    if (m.t === 'hello') return this.hello(s, m);
    const me = s.member;
    if (!me) return this.bad(s, 'hello attendu');
    switch (m.t) {
      case 'create': return this.create(s, me, m);
      case 'join': return this.join(s, me, m.code);
      case 'leave': if (me.room) this.remove(me, 'left'); return;
      case 'list': s.listing = true; this.listeners.add(s); return this.pushList([s]);
      case 'unlist': s.listing = false; this.listeners.delete(s); return;
      case 'summary': return this.summary(s, me, m.summary);
      case 'kick': return this.kick(s, me, m.peer);
      case 'host': return this.passHost(s, me, m.peer);
      case 'signal': return this.signal(s, me, m.to, m.data);
      case 'relay': return this.relay(s, me, m.to, m.data);
      default: return this.bad(s);
    }
  }

  private bad(s: Session, msg?: string): void { this.error(s, 'badMessage', msg); s.fault(); }
  private error(s: Session, code: ServerErrorCode, msg?: string): void { s.send({ t: 'error', code, ...(msg ? { msg } : {}) }); }

  // ───────────────────────────── Présentation et reprise ─────────────────────────────
  private hello(s: Session, m: Extract<ClientMsg, { t: 'hello' }>): void {
    if (m.v !== PROTOCOL_VERSION) { this.error(s, 'version'); return s.close(4000, 'version'); }
    const name = acceptName(m.name);
    if (!name) return this.error(s, 'badName');
    if (s.member) {
      // Déjà présenté : simple changement de pseudo, interdit au salon où les autres le connaissent déjà.
      if (!s.member.room) s.member.name = name;
      return this.welcome(s, s.member);
    }
    const back = isObj(m.resume) ? this.findResumable(m.resume.peer, m.resume.token) : null;
    if (!back) {
      const me: Member = { peer: newPeerId(), token: newToken(), name, net: s.net, ip: s.ip, conn: s, room: null, lostAt: 0 };
      this.members.set(me.peer, me);
      s.member = me;
      return this.welcome(s, me);
    }
    const old = back.conn;
    if (old) { (old as Session).member = null; old.close(4001, 'replaced'); }
    s.member = back;
    back.conn = s; back.net = s.net; back.ip = s.ip; back.lostAt = 0;
    this.welcome(s, back);
    const room = back.room;
    if (!room) return;
    room.emptyAt = 0;
    this.sendJoined(s, back, room);
    this.cast(room, { t: 'peerBack', peer: back.peer }, back);
    this.checkHost(room);
    this.listDirty = true;
  }
  private findResumable(peer: unknown, token: unknown): Member | null {
    if (typeof peer !== 'string' || typeof token !== 'string') return null;
    const m = this.members.get(peer);
    if (!m) return null;
    const a = Buffer.from(m.token), b = Buffer.from(token);
    return a.length === b.length && timingSafeEqual(a, b) ? m : null;
  }
  private welcome(s: Session, m: Member): void {
    s.send({ t: 'welcome', peer: m.peer, token: m.token, ice: s.ice, name: m.name });
  }
  private sendJoined(to: Conn, me: Member, r: Room): void {
    to.send({
      t: 'joined', code: r.code, visibility: r.visibility, host: r.host.peer, joinUrl: `${r.joinBase}/?${JOIN_PARAM}=${r.code}`, started: r.started,
      peers: r.members.filter((o) => o !== me).map((o) => ({ peer: o.peer, name: o.name, ...(o.conn ? {} : { lost: true }) })),
    });
  }

  /** La socket est tombée. `since` : dernier signe de vie, antérieur si c'est le silence qui l'a fait fermer. */
  disconnected(s: Session, since: number): void {
    this.listeners.delete(s);
    const me = s.member;
    s.member = null;
    if (!me || me.conn !== s) return;
    me.conn = null;
    if (!me.room) { this.members.delete(me.peer); return; }
    me.lostAt = since;
    const r = me.room;
    this.cast(r, { t: 'peerLeft', peer: me.peer, reason: 'lost' });
    if (!r.members.some((o) => o.conn)) r.emptyAt = Date.now();
    this.listDirty = true;
  }

  // ───────────────────────────── Salons ─────────────────────────────
  private create(s: Session, me: Member, m: Extract<ClientMsg, { t: 'create' }>): void {
    if (m.visibility !== 'private' && m.visibility !== 'public') return this.bad(s);
    if (me.room) this.remove(me, 'left');
    if (this.rooms.size >= this.limits.maxRooms || this.roomsOf(me.ip) >= this.limits.maxRoomsPerIp) return this.error(s, 'tooManyRooms');
    if (!this.creates.get(me.ip).allow()) return this.error(s, 'rate');
    const sum: Record<string, unknown> = isObj(m.summary) ? m.summary : {};
    const room: Room = {
      code: newCode((c) => this.rooms.has(c)), visibility: m.visibility, host: me, members: [me],
      map: cleanMapLabel(sum.map), maxHumans: clampInt(sum.maxHumans, 1, ROOM_MAX, ROOM_MAX), bots: clampInt(sum.bots, 0, ROOM_MAX, 0),
      started: false, createdAt: Date.now(), startedAt: 0, emptyAt: 0, ownerIp: me.ip,
      bannedPeers: new Set(), bannedIps: new Set(), joinBase: s.pageOrigin,
    };
    this.rooms.set(room.code, room);
    me.room = room;
    this.sendJoined(s, me, room);
    this.listDirty = true;
  }
  private roomsOf(ip: string): number { let n = 0; for (const r of this.rooms.values()) if (r.ownerIp === ip) n++; return n; }

  private join(s: Session, me: Member, rawCode: unknown): void {
    if (!this.joins.get(me.ip).allow()) return this.error(s, 'rate');
    const code = cleanCode(rawCode);
    const r = code ? this.rooms.get(code) : undefined;
    if (!r) return this.error(s, 'noRoom');
    if (me.room === r) return this.sendJoined(s, me, r);
    if (r.bannedPeers.has(me.peer) || r.bannedIps.has(me.ip)) return this.error(s, 'kicked');
    if (r.started) return this.error(s, 'started');
    if (r.members.length >= Math.min(ROOM_MAX, r.maxHumans)) return this.error(s, 'roomFull');
    if (me.room) this.remove(me, 'left');
    me.name = this.uniqueName(r, me.name);
    r.members.push(me);
    r.emptyAt = 0;
    me.room = r;
    this.sendJoined(s, me, r);
    this.cast(r, { t: 'peerJoined', peer: me.peer, name: me.name }, me);
    this.checkHost(r);
    this.listDirty = true;
  }
  /** Deux « Loïc » au même salon : le second devient « Loïc 2 ». */
  private uniqueName(r: Room, name: string): string {
    const taken = new Set(r.members.map((m) => m.name.toLowerCase()));
    if (!taken.has(name.toLowerCase())) return name;
    for (let i = 2; ; i++) {
      const next = `${[...name].slice(0, 17).join('').slice(0, 18).trimEnd()} ${i}`;
      if (!taken.has(next.toLowerCase())) return next;
    }
  }

  private remove(me: Member, reason: 'left' | 'kicked'): void {
    const r = me.room;
    if (!r) return;
    r.members = r.members.filter((o) => o !== me);
    me.room = null;
    me.conn?.send({ t: 'left', reason });
    if (!me.conn) this.members.delete(me.peer);
    this.cast(r, { t: 'peerLeft', peer: me.peer, reason });
    if (r.members.length === 0) this.rooms.delete(r.code);
    else {
      if (!r.members.some((o) => o.conn)) r.emptyAt ||= Date.now();
      this.checkHost(r);
    }
    this.listDirty = true;
  }
  private close(r: Room): void {
    this.rooms.delete(r.code);
    for (const m of r.members) {
      m.room = null;
      m.conn?.send({ t: 'left', reason: 'closed' });
      if (!m.conn) this.members.delete(m.peer);
    }
    r.members = [];
    this.listDirty = true;
  }

  /** Désigne le plus ancien présent si l'hôte est parti, ou coupé depuis trop longtemps. */
  private checkHost(r: Room, now = Date.now()): void {
    const gone = !r.members.includes(r.host);
    if (!gone && (r.host.conn || now - r.host.lostAt < this.limits.hostGraceMs)) return;
    const next = r.members.find((m) => m.conn);
    if (next) this.setHost(r, next);
    else if (gone) r.host = r.members[0]!;
  }
  private setHost(r: Room, m: Member): void {
    r.host = m;
    this.cast(r, { t: 'newHost', peer: m.peer });
    this.listDirty = true;
  }

  private asHost(s: Session, me: Member): Room | null {
    if (me.room && me.room.host === me) return me.room;
    this.error(s, 'notHost');
    return null;
  }
  private summary(s: Session, me: Member, sum: unknown): void {
    const r = this.asHost(s, me);
    if (!r) return;
    if (!isObj(sum)) return this.bad(s);
    if (sum.map !== undefined) r.map = cleanMapLabel(sum.map);
    r.maxHumans = clampInt(sum.maxHumans, 1, ROOM_MAX, r.maxHumans);
    r.bots = clampInt(sum.bots, 0, ROOM_MAX, r.bots);
    if (typeof sum.started === 'boolean' && sum.started !== r.started) {
      r.started = sum.started;
      r.startedAt = r.started ? Date.now() : 0;
    }
    if ((sum.visibility === 'public' || sum.visibility === 'private') && sum.visibility !== r.visibility && !r.started) {
      r.visibility = sum.visibility;
      // Chacun doit changer de transport : le salon est réannoncé à tous.
      for (const m of r.members) if (m.conn) this.sendJoined(m.conn, m, r);
    }
    this.listDirty = true;
  }
  private kick(s: Session, me: Member, peer: unknown): void {
    const r = this.asHost(s, me);
    const target = r?.members.find((m) => m.peer === peer);
    if (!r || !target || target === me) return;
    r.bannedPeers.add(target.peer);
    // Au salon privé, tout un foyer partage souvent la même IP : on n'y bannit que le joueur.
    if (r.visibility === 'public' && target.ip !== me.ip) r.bannedIps.add(target.ip);
    this.remove(target, 'kicked');
  }
  private passHost(s: Session, me: Member, peer: unknown): void {
    const r = this.asHost(s, me);
    const target = r?.members.find((m) => m.peer === peer && m.conn);
    if (r && target && target !== me) this.setHost(r, target);
  }

  // ───────────────────────────── Signalisation et relais ─────────────────────────────
  private signal(s: Session, me: Member, to: unknown, data: unknown): void {
    const r = me.room;
    if (!r) return;
    if (r.visibility === 'public') return this.bad(s, 'signal interdit au salon public');
    const target = r.members.find((m) => m.peer === to && m !== me);
    if (!target?.conn) return;
    if (deeper(data, SIGNAL_DEPTH)) return this.bad(s);
    const raw = JSON.stringify({ t: 'signal', from: me.peer, data } satisfies ServerMsg);
    if (raw.length > this.limits.maxSignalBytes) return this.bad(s);
    if (s.chargeRelay(raw.length)) target.conn.sendRaw(raw);
  }
  private relay(s: Session, me: Member, to: unknown, data: unknown): void {
    const r = me.room;
    if (typeof data !== 'string' || typeof to !== 'string') return this.bad(s);
    if (!r) return;
    const targets = r.members.filter((m) => m !== me && m.conn && (to === '*' || m.peer === to));
    if (targets.length === 0) return;
    const raw = JSON.stringify({ t: 'relay', from: me.peer, data } satisfies ServerMsg);
    if (!s.chargeRelay(raw.length * targets.length)) return;
    for (const m of targets) m.conn?.sendRaw(raw);
  }
  private cast(r: Room, msg: ServerMsg, except?: Member): void {
    const raw = JSON.stringify(msg);
    for (const m of r.members) if (m !== except) m.conn?.sendRaw(raw);
  }

  // ───────────────────────────── Listes ─────────────────────────────
  listFor(net: Network, own: Room | null): RoomSummary[] {
    const out: { s: RoomSummary; at: number }[] = [];
    for (const r of this.rooms.values()) {
      if (r === own || !r.host.conn) continue;
      const lan = sameNetwork(r.host.net, net);
      if (r.visibility === 'public' || lan) out.push({ s: summaryOf(r, lan), at: r.createdAt });
    }
    const open = (s: RoomSummary): number => (s.started ? 2 : s.humans >= s.maxHumans ? 1 : 0);
    out.sort((a, b) => Number(b.s.lan) - Number(a.s.lan) || open(a.s) - open(b.s) || b.at - a.at);
    return out.slice(0, LIST_MAX).map((o) => o.s);
  }
  private pushList(to: Iterable<Session>): void {
    const cache = new Map<string, string>();
    for (const s of to) {
      const own = s.member?.room ?? null;
      const key = `${s.net.key}|${own?.code ?? ''}`;
      let raw = cache.get(key);
      if (!raw) cache.set(key, raw = JSON.stringify({ t: 'rooms', rooms: this.listFor(s.net, own) } satisfies ServerMsg));
      s.sendRaw(raw);
    }
  }

  // ───────────────────────────── Entretien ─────────────────────────────
  sweep(now = Date.now()): void {
    const L = this.limits;
    for (const r of [...this.rooms.values()]) {
      const keep = r.started ? L.resumeStartedMs : L.resumeMs;
      if ((r.emptyAt && now - r.emptyAt > (r.started ? Math.max(L.emptyRoomMs, L.resumeStartedMs / 4) : L.emptyRoomMs))
        || now - (r.started ? r.startedAt : r.createdAt) > (r.started ? L.maxMatchMs : L.maxLobbyMs)) { this.close(r); continue; }
      for (const m of [...r.members]) if (!m.conn && now - m.lostAt > keep) this.remove(m, 'left');
      if (this.rooms.has(r.code)) this.checkHost(r, now);
    }
    this.creates.sweep(); this.joins.sweep();
    if (this.listDirty && now - this.listAt >= L.listPushMs) {
      this.listDirty = false; this.listAt = now;
      if (this.listeners.size) this.pushList(this.listeners);
    }
  }
}
