/** Client réseau : serveur, salon, partie. C'est la seule porte d'entrée pour l'interface. */
import { at } from '../base.ts';
import { signal } from '@preact/signals';
import { lobbyProblem, lobbyToMatch } from '../game/lobby.ts';
import type { BotConfig, MapSpec, MatchConfig, MatchOptions } from '../sim/types.ts';
import type { ChatLine, MatchStart, NetClient, NetError, RoomView, StartRefusal } from './api.ts';
import { ChatDesk, defaultMap, LobbyDesk } from './lobbydesk.ts';
import { MatchNet } from './match.ts';
import { Mesh } from './mesh.ts';
import { PROTOCOL_VERSION, type ChatMsg, type ClientMsg, type LobbyPatch, type LobbyState, type PeerId, type PeerMsg, type RoomSummary, type RoomVisibility, type ServerMsg } from './protocol.ts';
import { SnapshotFetcher, type Snapshot } from './snapshot.ts';
import { ServerSocket } from './socket.ts';
import { browserStores, clearTicket, loadTicket, saveTicket, type Stores, type Ticket } from './storage.ts';
import { CHAT_MAX, cleanCode, cleanName, cleanText } from './text.ts';
import { createTicker, type Ticker } from './ticker.ts';
import { TIMINGS, type NetTimings } from './timings.ts';
import { parseLobby, parseMap, parsePatch } from './validate.ts';

export { joinCodeFromUrl } from './text.ts';

export interface NetClientOptions {
  /** Adresse du WebSocket ; par défaut /ws sur l'hôte de la page. */
  wsUrl?: string;
  /** false : relais seulement. Par défaut, WebRTC s'il existe. */
  webrtc?: boolean;
  timings?: Partial<NetTimings>;
  stores?: Stores;
  /** Onglet caché ? Par défaut document.hidden. */
  hidden?: () => boolean;
}

const CHAT_KEEP = 100;
const TICK_MATCH = 50, TICK_IDLE = 200;
const REJOIN_GIVE_UP_MS = 45_000;

const defaultUrl = (): string => (typeof location === 'undefined' ? 'ws://127.0.0.1:8787/ws' : new URL(at('ws'), document.baseURI).href.replace(/^http/, 'ws'));
const randomId = (): string => [...crypto.getRandomValues(new Uint8Array(6))].map((b) => b.toString(36).padStart(2, '0')).join('');

/** Partie ou salon quitté malgré soi il y a peu ? L'interface peut proposer « Reprendre » puis appeler connect(). */
export function pendingResume(stores: Stores = browserStores()): { code: string; name: string; inMatch: boolean } | null {
  const t = loadTicket(stores);
  return t ? { code: t.code, name: t.name, inMatch: t.matchId !== '' } : null;
}

class Client implements NetClient {
  readonly error = signal<NetError | null>(null);
  readonly rooms = signal<RoomSummary[]>([]);
  readonly room = signal<RoomView | null>(null);
  readonly lobby = signal<LobbyState | null>(null);
  readonly chat = signal<ChatLine[]>([]);
  readonly match = signal<MatchStart | null>(null);
  readonly rejoining = signal(false);
  readonly status;

  private readonly tm: NetTimings;
  private readonly webrtc: boolean;
  private readonly stores: Stores;
  private readonly hiddenNow: () => boolean;
  private readonly socket: ServerSocket;
  private readonly desk: LobbyDesk;
  private readonly chats = new ChatDesk();
  private ticker: Ticker | null = null;
  private name = '';
  private me: PeerId = '';
  private token = '';
  /** Jeton de l'identité tenue au salon ; il diffère du précédent si le serveur nous a oubliés entre-temps. */
  private roomToken = '';
  private ice: { urls: string[] }[] = [];
  private mesh: Mesh | null = null;
  private at: { code: string; joinUrl: string; visibility: RoomVisibility; host: PeerId } | null = null;
  private live: MatchNet | null = null;
  private watching = false;
  private ticket: Ticket | null = null;
  private rejoin: { fetcher: SnapshotFetcher; since: number } | null = null;
  /** Revenu au salon de son plein gré après une partie : ne pas y replonger à la première reconnexion. */
  private returned = false;
  private unreadied = false;
  private hello: ((ok: boolean) => void) | null = null;
  private entering: { create: RoomVisibility | null; done: (ok: boolean) => void } | null = null;
  private savedAt = 0;
  private heard = 0;
  private pingsAt = 0;
  private linksAt = 0;
  private linksDirty = false;

  constructor(o: NetClientOptions) {
    this.tm = { ...TIMINGS, ...o.timings };
    this.webrtc = (o.webrtc ?? true) && typeof RTCPeerConnection === 'function';
    this.stores = o.stores ?? browserStores();
    this.hiddenNow = o.hidden ?? (() => typeof document !== 'undefined' && document.hidden);
    this.socket = new ServerSocket(o.wsUrl ?? defaultUrl(), this.tm, {
      hello: () => this.helloMsg(),
      message: (m) => this.onServer(m),
      down: (final) => this.onDown(final),
    });
    this.status = this.socket.status;
    const self = this;
    this.desk = new LobbyDesk({
      get me() { return self.mesh?.me ?? self.me; },
      lobby: this.lobby,
      isHost: () => this.isHost,
      sendAll: (state) => this.mesh?.sendAll({ t: 'lobby', state }),
      summary: (summary) => { this.socket.send({ t: 'summary', summary }); },
      kick: (peer) => { this.socket.send({ t: 'kick', peer }); },
    });
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => { this.live?.visibilityChanged(); if (!document.hidden) this.socket.nudge(); });
      window.addEventListener('online', () => this.socket.nudge());
    }
  }
  private get isHost(): boolean { return this.at !== null && this.at.host === this.mesh?.me; }

  // ───────────────────────────── Connexion ─────────────────────────────
  connect(raw: string): Promise<boolean> {
    const name = cleanName(raw);
    if (!name) { this.error.value = 'badName'; return Promise.resolve(false); }
    const renamed = name !== this.name;
    this.name = name;
    if (this.socket.online && (this.mesh || !renamed)) return Promise.resolve(true);
    this.error.value = null;
    this.hello?.(false);
    const wait = new Promise<boolean>((done) => {
      const timer = setTimeout(() => { if (this.hello === finish) { this.error.value = 'offline'; this.hello = null; if (!this.mesh) this.disconnect(); done(false); } }, this.tm.connectMs);
      const finish = (ok: boolean): void => { clearTimeout(timer); if (this.hello === finish) this.hello = null; done(ok); };
      this.hello = finish;
    });
    if (this.socket.online) this.socket.send({ t: 'hello', v: PROTOCOL_VERSION, name });
    else {
      this.ticker ??= createTicker(() => this.tick(), TICK_IDLE);
      this.ticket = this.mesh ? null : loadTicket(this.stores);
      this.socket.open();
    }
    return wait;
  }
  private helloMsg(): Extract<ClientMsg, { t: 'hello' }> {
    const resume = this.mesh ? { peer: this.mesh.me, token: this.roomToken } : this.ticket ? { peer: this.ticket.peer, token: this.ticket.token } : null;
    return { t: 'hello', v: PROTOCOL_VERSION, name: this.name, ...(resume ? { resume } : {}) };
  }
  disconnect(): void {
    if (this.mesh) this.leave();
    this.socket.close();
    this.ticker?.stop(); this.ticker = null;
    this.rooms.value = [];
    this.hello?.(false); this.entering?.done(false);
  }
  clearError(): void { this.error.value = null; }

  private onDown(final: null | 'version' | 'replaced' | 'idle' | 'rate'): void {
    this.mesh?.setServer(false);
    this.rooms.value = [];
    if (final === 'version' || final === 'rate') this.error.value = final;
    if (final === 'replaced') { this.error.value = 'lost'; this.dropRoom(true); }
    if (final === 'version' || final === 'replaced' || final === 'idle') { this.hello?.(false); if (!this.mesh) { this.ticker?.stop(); this.ticker = null; } }
    this.entering?.done(false);
  }

  watchRooms(on: boolean): void {
    this.watching = on;
    if (!on) this.rooms.value = [];
    this.socket.send({ t: on ? 'list' : 'unlist' });
  }

  // ───────────────────────────── Messages du serveur ─────────────────────────────
  private onServer(m: ServerMsg): void {
    switch (m.t) {
      case 'welcome': return this.onWelcome(m);
      case 'joined': return this.onJoined(m);
      case 'rooms': if (this.watching) this.rooms.value = m.rooms; return;
      case 'error': return this.onError(m);
      case 'left': if (!this.mesh) return; if (m.reason !== 'left') this.error.value = m.reason === 'kicked' ? 'kicked' : 'lost'; return this.dropRoom();
      default:
    }
    const mesh = this.mesh;
    if (!mesh) return;
    switch (m.t) {
      case 'relay': return mesh.onRelay(m.from, m.data);
      case 'signal': return mesh.onSignal(m.from, m.data);
      case 'peerJoined':
        mesh.add(m.peer, cleanName(m.name));
        if (this.isHost) this.desk.joined(m.peer, cleanName(m.name));
        return this.refreshRoom();
      case 'peerBack': mesh.setLost(m.peer, false); if (this.isHost) this.desk.push(); return;
      case 'peerLeft':
        if (m.reason === 'lost') { mesh.setLost(m.peer, true); if (this.isHost && !this.live) this.desk.lost(m.peer); } else this.peerGone(m.peer);
        return;
      case 'newHost': return this.onHost(m.peer);
      default:
    }
  }
  private onWelcome(m: Extract<ServerMsg, { t: 'welcome' }>): void {
    const mesh = this.mesh;
    this.me = m.peer; this.token = m.token; this.ice = m.ice; this.name = m.name;
    if (mesh) {
      if (mesh.me !== m.peer) {
        // Le serveur a oublié notre salon (redémarrage) : une partie lancée continue sur les liens directs.
        if (this.live && !this.live.finishedAt) mesh.orphan = true; else { this.error.value = 'lost'; this.dropRoom(); }
      }
      mesh.setServer(true);
    } else if (this.ticket && this.ticket.peer !== m.peer) {
      // Partie finie, ou place expirée : le dire, sinon la reprise demandée reste sans réponse.
      this.error.value = 'gone';
      clearTicket(this.stores, this.ticket.peer);
      this.ticket = null;
    }
    if (this.watching) this.socket.send({ t: 'list' });
    this.hello?.(true);
  }
  private onError(m: Extract<ServerMsg, { t: 'error' }>): void {
    const pending = this.hello ?? this.entering?.done;
    if (pending || !this.live) this.error.value = m.code;
    if (m.code === 'badName') {
      this.hello?.(false);
      if (!this.me) { this.socket.close(); this.ticker?.stop(); this.ticker = null; }
    }
    this.entering?.done(false);
  }

  // ───────────────────────────── Salon ─────────────────────────────
  private enter(msg: ClientMsg, create: RoomVisibility | null): Promise<boolean> {
    if (this.mesh) this.leave();
    this.entering?.done(false);
    this.error.value = null;
    if (!this.socket.send(msg)) { this.error.value = 'offline'; return Promise.resolve(false); }
    return new Promise((resolve) => {
      const timer = setTimeout(() => { if (this.entering === entry) { this.error.value = 'offline'; entry.done(false); } }, this.tm.connectMs);
      const entry = { create, done: (ok: boolean): void => { clearTimeout(timer); if (this.entering === entry) this.entering = null; resolve(ok); } };
      this.entering = entry;
    });
  }
  create(visibility: RoomVisibility): Promise<boolean> {
    return this.enter({ t: 'create', visibility, summary: { map: 'random', maxHumans: 4, bots: 0 } }, visibility);
  }
  join(raw: string): Promise<boolean> {
    const code = cleanCode(raw);
    if (!code) { this.error.value = 'noRoom'; return Promise.resolve(false); }
    return this.enter({ t: 'join', code }, null);
  }
  leave(): void {
    if (!this.mesh) return;
    this.socket.send({ t: 'leave' });
    this.dropRoom();
  }

  private onJoined(m: Extract<ServerMsg, { t: 'joined' }>): void {
    const known = this.mesh !== null && this.at?.code === m.code;
    if (!known) {
      this.dropRoom(true);
      this.roomToken = this.token;
      this.mesh = new Mesh({ me: this.me, visibility: m.visibility, ice: this.ice, webrtc: this.webrtc, timings: this.tm, toServer: (x) => this.socket.send(x) }, {
        message: (from, msg) => this.onPeer(from, msg),
        fresh: (peer) => { this.live?.peerFresh(peer); if (this.isHost) this.desk.push(true); },
        changed: () => { this.linksDirty = true; },
      });
    }
    const mesh = this.mesh!;
    this.at = { code: m.code, joinUrl: m.joinUrl, visibility: m.visibility, host: m.host };
    mesh.setVisibility(m.visibility);
    const here = new Set(m.peers.map((p) => p.peer));
    for (const p of [...mesh.links.keys()]) if (!here.has(p)) this.peerGone(p);
    for (const p of m.peers) { mesh.add(p.peer, cleanName(p.name)); mesh.setLost(p.peer, p.lost === true); }
    const ticket = this.ticket;
    this.ticket = null;
    if (!known && m.host === mesh.me && !(m.started && ticket)) {
      // Salon tout neuf, ou page de l'hôte rechargée au salon.
      const saved = ticket ? parseLobby(ticket.lobby) : null;
      this.desk.openWith(this.name, m.visibility, saved, m.peers.map((p) => ({ peer: p.peer, name: cleanName(p.name) })));
    } else if (known) {
      const l = this.lobby.peek();
      if (l && l.visibility !== m.visibility) this.lobby.value = { ...l, visibility: m.visibility };
      this.onHost(m.host);
    }
    if (m.started && !this.live && !this.returned) this.startRejoin(ticket);
    this.refreshRoom();
    this.save(true);
    this.entering?.done(true);
  }
  private onHost(peer: PeerId): void {
    const mesh = this.mesh;
    if (!mesh || !this.at) return;
    const changed = this.at.host !== peer;
    this.at.host = peer;
    this.live?.serverHost(peer);
    if (!changed) return;
    if (peer === mesh.me) {
      this.desk.adopt(this.name, this.at.visibility, [...mesh.links.values()].map((l) => ({ peer: l.peer, name: l.name })));
      if (!this.live && !this.rejoin) this.socket.send({ t: 'summary', summary: { started: false } });
    } else {
      const l = this.lobby.peek();
      if (l) this.lobby.value = { ...l, hostPeer: peer };
    }
    this.refreshRoom();
  }
  private peerGone(peer: PeerId): void {
    this.live?.peerLeft(peer);
    this.mesh?.remove(peer);
    if (this.isHost) this.desk.gone(peer);
    this.refreshRoom();
  }
  private dropRoom(keepTicket = false): void {
    const peer = this.mesh?.me;
    this.live?.close(); this.live = null;
    this.rejoin?.fetcher.cancel(); this.rejoin = null;
    this.mesh?.dispose(); this.mesh = null;
    this.at = null; this.returned = false; this.unreadied = false;
    if (peer) clearTicket(this.stores, peer, keepTicket);
    this.rejoining.value = false; this.match.value = null; this.lobby.value = null; this.room.value = null; this.chat.value = [];
    this.ticker?.setInterval(TICK_IDLE);
  }
  private refreshRoom(): void {
    this.linksDirty = false;
    this.linksAt = Date.now();
    const { mesh, at } = this;
    if (!mesh || !at) return;
    const links: RoomView['links'] = {};
    for (const l of mesh.links.values()) links[l.peer] = { name: l.name, link: l.state, ping: Math.round(l.rtt) };
    const next: RoomView = { code: at.code, joinUrl: at.joinUrl, visibility: at.visibility, me: mesh.me, host: at.host, isHost: at.host === mesh.me, links };
    if (JSON.stringify(next) !== JSON.stringify(this.room.peek())) this.room.value = next;
  }
  private save(force = false): void {
    const now = Date.now();
    if (!this.mesh || !this.at || (!force && now - this.savedAt < 3000)) return;
    this.savedAt = now;
    const m = this.live && !this.returned ? this.live : null;
    saveTicket(this.stores, {
      peer: this.mesh.me, token: this.roomToken, name: this.name, code: this.at.code, matchId: m?.matchId ?? (this.rejoin ? '?' : ''), slot: m?.slot ?? -1, at: now,
      ...(this.isHost && !m ? { lobby: this.lobby.peek() } : {}),
    });
  }

  // ───────────────────────────── Messages des pairs ─────────────────────────────
  private onPeer(from: PeerId, msg: PeerMsg): void {
    const fromHost = from === this.at?.host;
    switch (msg.t) {
      case 'lobby': if (fromHost && !this.isHost) this.lobby.value = { ...msg.state, hostPeer: from }; return;
      case 'want': if (this.isHost) this.desk.want(from, msg.patch); return;
      case 'takeSlot': if (this.isHost) this.desk.takeSlot(from, msg.index); return;
      case 'chat': return this.onChat(from, msg.msg);
      case 'start': if (fromHost && !this.isHost) this.begin(msg.matchId, msg.config, msg.peers, from, null); return;
      case 'snapBegin': case 'snapChunk': if (this.rejoin) { this.rejoin.fetcher.receive(from, msg, fromHost); return; } break;
      default:
    }
    this.live?.receive(from, msg);
  }

  setMap(map: MapSpec): void { const m = parseMap(map); if (this.isHost && m) this.desk.setMap(m); }
  setOptions(o: Partial<MatchOptions>): void { if (this.isHost) this.desk.setOptions(o); }
  setSlotKind(i: number, kind: 'open' | 'closed' | 'bot', bot?: BotConfig): void { if (this.isHost) this.desk.setSlotKind(i, kind, bot); }
  setSlot(i: number, patch: LobbyPatch & { bot?: BotConfig }): void { if (this.isHost) this.desk.setSlot(i, patch); }
  kick(peer: PeerId): void { if (this.isHost && peer !== this.mesh?.me) this.socket.send({ t: 'kick', peer }); }
  want(patch: LobbyPatch): void {
    const p = parsePatch(patch);
    if (!p || !this.mesh || !this.at) return;
    if (this.isHost) this.desk.want(this.mesh.me, p); else this.mesh.send(this.at.host, { t: 'want', patch: p });
  }
  takeSlot(index: number): void {
    if (!this.mesh || !this.at) return;
    if (this.isHost) this.desk.takeSlot(this.mesh.me, index); else this.mesh.send(this.at.host, { t: 'takeSlot', index });
  }

  // ───────────────────────────── Chat ─────────────────────────────
  say(text: string, team: boolean): void {
    const clean = cleanText(text, CHAT_MAX);
    if (clean && this.at?.visibility === 'private') this.post({ from: '', slot: -1, text: clean, team });
  }
  phrase(n: number, team: boolean): void { if (Number.isInteger(n) && n >= 0 && n < 100) this.post({ from: '', slot: -1, phrase: n, team }); }
  /** En partie, l'ordonnateur peut différer de l'hôte du serveur (serveur injoignable). */
  private get speaker(): PeerId { return this.live && !this.returned ? this.live.hostId : this.at?.host ?? ''; }
  private post(msg: ChatMsg): void {
    if (!this.mesh) return;
    if (this.speaker === this.mesh.me) this.onChat(this.mesh.me, msg); else this.mesh.send(this.speaker, { t: 'chat', msg });
  }
  private teamOf(peer: PeerId): { slot: number; team: number; name: string; color: number } | null {
    if (this.live && !this.returned) {
      const slot = this.live.peers.indexOf(peer), p = this.live.config.players[slot];
      return p ? { slot, team: p.team, name: p.name, color: p.color } : null;
    }
    const slots = this.lobby.peek()?.slots ?? [], slot = slots.findIndex((s) => s.peer === peer), s = slots[slot];
    return s ? { slot, team: s.team, name: s.name, color: s.color } : null;
  }
  private onChat(from: PeerId, msg: ChatMsg): void {
    const { mesh, at } = this;
    if (!mesh || !at) return;
    if (this.speaker !== mesh.me) {
      if (from === this.speaker && (at.visibility === 'private' || msg.phrase !== undefined)) this.hear(msg);
      return;
    }
    const who = this.teamOf(from);
    const out = who && this.chats.sign(from, msg, who, at.visibility);
    if (!who || !out) return;
    const reaches = (p: PeerId): boolean => !out.team || p === from || this.teamOf(p)?.team === who.team;
    for (const p of mesh.links.keys()) if (reaches(p)) mesh.send(p, { t: 'chat', msg: out });
    if (reaches(mesh.me)) this.hear(out);
  }
  private hear(msg: ChatMsg): void {
    const mine = msg.slot === (this.mesh ? this.teamOf(this.mesh.me)?.slot : undefined);
    this.chat.value = [...this.chat.peek().slice(1 - CHAT_KEEP), { ...msg, id: ++this.heard, mine }];
  }

  // ───────────────────────────── Partie ─────────────────────────────
  start(): { ok: true } | { ok: false; reason: StartRefusal } {
    const { mesh, at } = this, l = this.lobby.peek();
    if (!mesh || !at || !l || !this.isHost) return { ok: false, reason: 'notHost' };
    if (this.match.peek()) return { ok: false, reason: 'started' };
    const problem = lobbyProblem(l);
    if (problem) return { ok: false, reason: problem };
    if (l.slots.some((s) => s.kind === 'human' && s.peer !== mesh.me && !mesh.up(s.peer!))) return { ok: false, reason: 'linking' };
    const { config, peers } = lobbyToMatch(l, crypto.getRandomValues(new Uint32Array(1))[0]!);
    const matchId = randomId();
    this.socket.send({ t: 'summary', summary: { started: true } });
    mesh.sendAll({ t: 'start', config, peers, matchId });
    this.begin(matchId, config, peers, mesh.me, null);
    return { ok: true };
  }
  private begin(matchId: string, config: MatchConfig, peers: (PeerId | null)[], host: PeerId, from: Snapshot | null): void {
    const { mesh, at } = this;
    if (!mesh || !at || !peers.includes(mesh.me) || this.live?.matchId === matchId) return;
    this.rejoin?.fetcher.cancel(); this.rejoin = null;
    this.live?.close();
    this.returned = false; this.unreadied = false;
    const live = new MatchNet({ matchId, config, peers, me: mesh.me, host, visibility: at.visibility, mesh, timings: this.tm, hidden: this.hiddenNow, from });
    this.live = live;
    this.ticker?.setInterval(TICK_MATCH);
    this.match.value = { matchId, config, localSlot: live.slot, source: live, snapshot: from?.json ?? null };
    this.rejoining.value = false;
    this.save(true);
  }
  /** Page rechargée en pleine partie : on redemande l'état complet. */
  private startRejoin(ticket: Ticket | null): void {
    const mesh = this.mesh!, at = this.at!;
    if (this.rejoin) return;
    const matchId = ticket?.matchId && ticket.matchId !== '?' ? ticket.matchId : '', slot = ticket?.slot ?? -1;
    if (at.host === mesh.me) {
      // Le serveur nous croit encore hôte, mais notre mémoire est vide : un joueur présent doit prendre la suite.
      const next = [...mesh.links.values()].find((l) => !l.lost);
      if (!next) { this.error.value = 'lost'; this.leave(); return; }
      this.socket.send({ t: 'host', peer: next.peer });
    }
    const fetcher = new SnapshotFetcher({
      ask: (p) => mesh.send(p, { t: 'rejoin', matchId, slot }),
      candidates: () => [at.host, ...mesh.links.keys()].filter((p, i, a) => p !== mesh.me && a.indexOf(p) === i && mesh.up(p)),
      retryMs: this.tm.snapRetryMs,
      done: (s) => {
        const mine = this.at!.host === mesh.me;
        this.begin(s.matchId, s.config, s.peers, mine ? s.from : this.at!.host, s);
        if (!this.live) return false;
        // Désigné hôte pendant qu'on n'avait rien en mémoire : maintenant on peut assumer.
        if (mine) this.live.serverHost(mesh.me);
        return true;
      },
    });
    fetcher.want();
    this.rejoin = { fetcher, since: Date.now() };
    this.rejoining.value = true;
  }
  endMatch(): void {
    const live = this.live;
    if (!live || !this.mesh) { this.match.value = null; return; }
    // Quitter une partie en cours, c'est quitter le salon : l'IA reprend le royaume pour les autres.
    if (!live.finishedAt) return this.leave();
    this.match.value = null;
    this.returned = true;
    live.retire();
    if (this.mesh.orphan) return this.dropRoom();
    this.ticker?.setInterval(TICK_IDLE);
    if (this.isHost) this.socket.send({ t: 'summary', summary: { started: false } });
    this.save(true);
  }

  // ───────────────────────────── Battement ─────────────────────────────
  private tick(): void {
    const now = Date.now();
    this.socket.tick(now);
    const { mesh, live } = this;
    if (!mesh) return;
    mesh.tick(now);
    live?.tick(now);
    if (this.rejoin) {
      this.rejoin.fetcher.tick(now);
      if (now - this.rejoin.since > REJOIN_GIVE_UP_MS) { this.error.value = 'lost'; this.leave(); return; }
    }
    if (live?.finishedAt && this.isHost && !this.unreadied) { this.unreadied = true; this.desk.unready(); }
    if (this.isHost && now - this.pingsAt > 3000) { this.pingsAt = now; if (!live || this.returned) this.desk.pings((p) => (mesh.up(p) ? mesh.links.get(p)?.rtt ?? 0 : -1)); }
    if (this.linksDirty ? now - this.linksAt > 100 : now - this.linksAt > 2000) this.refreshRoom();
    this.save();
  }
}

export function createNetClient(options: NetClientOptions = {}): NetClient { return new Client(options); }
export { defaultMap };
