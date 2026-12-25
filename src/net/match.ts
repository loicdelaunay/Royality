/** Une partie en réseau : reçoit et sert les tours, joue le rôle d'hôte quand il le faut, répare les écarts. */
import { signal, type Signal } from '@preact/signals';
import type { NetStatus } from '../game/contracts.ts';
import type { ISim } from '../sim/api.ts';
import type { Command, MatchConfig, Slot, Turn } from '../sim/types.ts';
import type { NetTurnSource } from './api.ts';
import type { PeerId, PeerMsg, RoomVisibility } from './protocol.ts';
import { Election, MAX_REPLAY, type ElectionCtx, type HostTurn } from './election.ts';
import { HostRole, type MatchCore } from './hostrole.ts';
import type { Mesh } from './mesh.ts';
import { pack, SnapshotFetcher, type Snapshot } from './snapshot.ts';
import type { NetTimings } from './timings.ts';
import { TurnLog } from './turnlog.ts';
import { isObj, parseCommand } from './validate.ts';

export interface MatchDeps {
  matchId: string; config: MatchConfig; peers: (PeerId | null)[];
  me: PeerId; host: PeerId; visibility: RoomVisibility;
  mesh: Mesh; timings: NetTimings;
  hidden(): boolean;
  /** Reprise en cours de partie. */
  from: Snapshot | null;
}

/** Une empreinte tous les 5 tours, soit une par seconde à vitesse normale. */
const HASH_EVERY = 5;
const HASH_KEEP = 300;
const TURNS_PER_BATCH = 80;
/** Morceaux d'instantané envoyés à chaque battement (50 ms) : ~240 Ko/s, pour ne pas étouffer les tours. */
const CHUNKS_PER_TICK = 1;
const SNAP_BURST = 5, SNAP_REFILL_MS = 10_000;
/** Un ordre resté trop longtemps sans hôte est abandonné : le joueur a eu le temps de changer d'avis. */
const STALE_CMD_MS = 12_000;

interface Outgoing { begin: Extract<PeerMsg, { t: 'snapBegin' }>; chunks: string[]; i: number }

export class MatchNet implements NetTurnSource, MatchCore, ElectionCtx {
  readonly selfPaced = false;
  readonly net = signal<NetStatus>('waiting');
  readonly isHost = signal(false);
  readonly speed = signal(1);
  readonly paused = signal(false);
  readonly waitingFor = signal<readonly string[]>([]);
  readonly pausedBy = signal('');

  readonly matchId: string; readonly config: MatchConfig; readonly peers: readonly (PeerId | null)[]; readonly names: readonly string[];
  readonly me: PeerId; readonly slot: Slot; readonly visibility: RoomVisibility; readonly mesh: Mesh; readonly tm: NetTimings;
  readonly log: TurnLog;
  readonly fetcher: SnapshotFetcher;
  readonly botted = new Set<Slot>();
  readonly left = new Set<PeerId>();
  readonly acks: number[];
  finishedAt = 0;
  ready = false;
  executed: number;
  epoch = 0;
  /** Nous avons ordonnancé seuls puis cédé la place : notre état ne vaut rien tant qu'un instantané ne l'a pas remplacé. */
  suspect = false;
  /** Compteur d'instantanés reçus en cours de partie (diagnostic, tests). */
  resyncs = 0;

  private readonly deps: MatchDeps;
  private host: HostRole | null = null;
  private election: Election | null = null;
  private hostPeer: PeerId;
  private hostSince = 0;
  /** Premier tour numéroté par nous à l'époque courante. */
  private epochStart = 0;
  private hostLast = -1;
  private hostLostAt = 0;
  private designated: PeerId | null = null;
  private readonly early = new Map<PeerId, HostTurn>();
  private claims = new Map<PeerId, { epoch: number; at: number }>();
  private refused = new Set<PeerId>();

  private sent: { id: number; cmd: Command; at: number }[] = [];
  private earlyCmds: { from: PeerId; id: number; cmd: Command; at: number }[] = [];
  private nextId = Date.now();
  private sim: ISim | null = null;
  private doneTick = -1;
  private readonly dead = new Set<Slot>();
  private readonly hashes = new Map<number, number>();
  lastHashTick = -1;
  private readonly wants = new Set<PeerId>();
  private readonly outgoing = new Map<PeerId, Outgoing>();
  private readonly servedAt = new Map<PeerId, { need: number; snap: number; credit: number }>();
  private statusAt = 0;
  private needAt = 0;
  private retired = false;
  private resyncCb: ((snapshot: string, turn: number) => void) | null = null;
  private pendingResync: Snapshot | null = null;

  constructor(d: MatchDeps) {
    this.deps = d;
    this.matchId = d.matchId; this.config = d.config; this.peers = d.peers; this.me = d.me; this.mesh = d.mesh; this.tm = d.timings; this.visibility = d.visibility;
    this.names = d.config.players.map((p) => p.name);
    this.slot = d.peers.indexOf(d.me);
    this.hostPeer = d.host;
    this.log = new TurnLog(d.from ? d.from.turn + 1 : 0, d.timings.turnMs);
    this.executed = d.from ? d.from.turn : -1;
    this.acks = d.peers.map((_, i) => d.from?.acks[i] ?? 0);
    this.epoch = d.from?.epoch ?? 0;
    this.fetcher = new SnapshotFetcher({
      ask: (p) => this.mesh.send(p, { t: 'rejoin', matchId: this.matchId, slot: this.slot }),
      candidates: () => [this.hostPeer, ...this.others()].filter((p, i, a) => p !== this.me && a.indexOf(p) === i && this.mesh.up(p)),
      retryMs: d.timings.snapRetryMs,
      done: (s) => this.applySnapshot(s),
    });
    if (d.from) { this.readBots(d.from.json); this.askNeed(Date.now()); }
    if (d.host === d.me) this.command(true);
  }

  get hostId(): PeerId { return this.hostPeer; }

  // ───────────────────────────── TurnSource ─────────────────────────────
  submit(cmd: Command): void {
    const clean = parseCommand(cmd, false);
    if (!clean || this.slot < 0) return;
    this.nextId = Math.max(this.nextId, this.acks[this.slot]!) + 1;
    const id = this.nextId;
    if (this.host) { this.host.onCmd(this.me, id, clean); return; }
    this.sent.push({ id, cmd: clean, at: Date.now() });
    if (this.sent.length > 200) this.sent.shift();
    if (!this.election) this.mesh.send(this.hostPeer, { t: 'cmd', id, cmd: clean, m: this.matchId });
  }
  next(): Turn | null {
    this.ready = true;
    return this.log.next(Date.now(), this.paused.peek() || this.finishedAt > 0);
  }
  backlog(): number { return this.log.backlog(); }
  onTurnDone(turn: Turn, sim: ISim): void {
    this.sim = sim;
    this.executed = turn.n;
    const st = sim.state;
    this.doneTick = st.tick;
    for (const p of st.players) if (p.alive) this.dead.delete(p.slot); else this.dead.add(p.slot);
    // Remis à zéro si une resynchronisation dément une fin que nous étions seuls à avoir vue.
    this.finishedAt = st.winner === -1 ? 0 : this.finishedAt || Date.now();
    if ((turn.n + 1) % HASH_EVERY === 0) {
      this.hashes.set(st.tick, sim.hash());
      this.lastHashTick = st.tick;
      if (this.hashes.size > HASH_KEEP) this.hashes.delete(this.hashes.keys().next().value!);
      this.host?.hashed();
    }
    if (this.wants.size) this.flushSnapshots(Date.now());
  }
  onResync(cb: (snapshot: string, turn: number) => void): void {
    this.resyncCb = cb;
    const p = this.pendingResync;
    this.pendingResync = null;
    if (p) cb(p.json, p.turn);
  }
  setSpeed(v: number): void { this.host?.setSpeed(v); this.settle(this.speed, v); }
  setPaused(on: boolean): void {
    if (this.host) this.host.setPaused(on, this.slot); else this.mesh.send(this.hostPeer, { t: 'askPause', paused: on });
    this.settle(this.paused, on);
  }
  /** La session a déjà basculé son propre signal : si la demande n'est pas (encore) accordée, on l'y ramène par un aller-retour. */
  private settle<T>(s: Signal<T>, asked: T): void {
    const real = s.peek();
    if (real === asked) return;
    s.value = asked;
    queueMicrotask(() => { if (s.peek() === asked) s.value = real; });
  }
  /** La session se détache ; la partie continue de servir les autres jusqu'à `close`. */
  dispose(): void { this.resyncCb = null; }
  /** Partie finie, retour au salon : plus de tours, mais on répond encore aux retardataires. */
  retire(): void { this.retired = true; this.host = null; this.resyncCb = null; }
  /** Salon quitté ou nouvelle partie : plus rien à servir. */
  close(): void { this.retire(); this.election = null; this.fetcher.cancel(); this.wants.clear(); this.outgoing.clear(); this.sim = null; }

  // ───────────────────────────── MatchCore ─────────────────────────────
  alive(slot: Slot): boolean { return !this.dead.has(slot); }
  hidden(): boolean { return this.deps.hidden(); }
  hashAt(tick: number): number | undefined { return this.hashes.get(tick); }
  append(turn: Turn): void { for (const t of this.log.push(turn)) this.track(t); }
  show(s: Extract<PeerMsg, { t: 'speed' }>): void {
    if (s.paused !== this.paused.peek()) this.log.calm();
    this.speed.value = s.speed; this.paused.value = s.paused; this.pausedBy.value = s.by;
    if (JSON.stringify(s.wait ?? []) !== JSON.stringify(this.waitingFor.peek())) this.waitingFor.value = s.wait ?? [];
  }
  resync(peer: PeerId): void { this.wantSnapshot(peer, this.tm.snapCooldownMs); }
  /** Joueurs humains encore de la partie, sauf nous. */
  others(): PeerId[] { return this.peers.filter((p): p is PeerId => p !== null && p !== this.me && !this.left.has(p) && this.mesh.links.has(p)); }

  private track(t: Turn): void {
    for (const c of t.cmds) if (c.cmd.t === 'setBot' && this.peers[c.slot]) { if (c.cmd.bot) this.botted.add(c.slot); else this.botted.delete(c.slot); }
  }
  /** Quels royaumes l'IA tient-elle au moment de l'instantané ? */
  private readBots(json: string): void {
    this.botted.clear();
    try {
      const st: unknown = JSON.parse(json);
      const players = isObj(st) && Array.isArray(st.players) ? st.players as unknown[] : [];
      players.forEach((p, i) => { if (this.peers[i] && isObj(p) && p.bot) this.botted.add(i); });
    } catch { /* format opaque : les prochains setBot remettront à jour */ }
  }

  // ───────────────────────────── Réception ─────────────────────────────
  receive(from: PeerId, msg: PeerMsg): void {
    const slot = this.peers.indexOf(from);
    if (slot < 0 || ('m' in msg && msg.m !== undefined && msg.m !== this.matchId)) return;
    const trusted = from === this.hostPeer && !this.host;
    switch (msg.t) {
      case 'turns': {
        if (!trusted && from !== this.election?.source) return;
        const now = Date.now();
        if (msg.turns.length === 1 && msg.turns[0]!.n === this.log.last + 1) this.log.arrival(now, this.tm.turnMs / this.speed.peek());
        for (const t of msg.turns) this.append(t);
        this.mergeAcks(msg.acks);
        return;
      }
      case 'status':
        if (this.host) this.host.onStatus(from, msg); else if (trusted) this.hostLast = Math.max(this.hostLast, msg.turn);
        return;
      case 'cmd':
        if (this.host) this.host.onCmd(from, msg.id, msg.cmd);
        // Certains savent avant nous que nous sommes le nouvel hôte : leurs ordres attendent la fin de l'élection.
        else if (this.earlyCmds.length < 300) this.earlyCmds.push({ from, id: msg.id, cmd: msg.cmd, at: Date.now() });
        return;
      case 'need': return this.serve(from, msg.from);
      case 'rejoin': if (msg.matchId === this.matchId || msg.matchId === '') this.wantSnapshot(from, 1000); return;
      case 'speed': if (trusted) this.show(msg); return;
      case 'askPause': this.host?.onAskPause(from, msg.paused); return;
      case 'claim': return this.onClaim(from, msg.epoch);
      case 'hostTurn': return this.onHostTurn(from, { last: msg.last, epoch: msg.epoch ?? 0, at: Date.now() });
      case 'snapBegin': case 'snapChunk': if (msg.t !== 'snapBegin' || msg.matchId === this.matchId) this.fetcher.receive(from, msg, trusted); return;
      default:
    }
  }
  private mergeAcks(acks: readonly number[] | undefined): void {
    acks?.forEach((a, i) => { if (i < this.acks.length && a > this.acks[i]!) this.acks[i] = a; });
    const mine = this.acks[this.slot] ?? 0;
    while (this.sent.length && this.sent[0]!.id <= mine) this.sent.shift();
  }

  // ───────────────────────────── Rattrapage ─────────────────────────────
  private askNeed(now: number): void {
    const to = this.election?.source ?? this.hostPeer;
    if (to === this.me || now - this.needAt < 800) return;
    this.needAt = now;
    this.mesh.send(to, { t: 'need', from: this.log.last + 1, m: this.matchId });
  }
  /** Tout participant peut servir : au moment d'une élection, c'est le plus avancé qui renseigne le nouvel hôte. */
  private serve(peer: PeerId, from: number): void {
    const now = Date.now(), at = this.served(peer);
    if (this.suspect || now - at.need < 300) return;
    at.need = now;
    const missing = this.log.last + 1 - from;
    if (missing <= 0) return;
    if (from < this.log.first || missing > MAX_REPLAY) return this.wantSnapshot(peer, 1000);
    for (let n = from; n <= this.log.last; n += TURNS_PER_BATCH) {
      const turns = this.log.slice(n, TURNS_PER_BATCH);
      if (turns?.length) this.mesh.send(peer, { t: 'turns', turns, m: this.matchId, acks: [...this.acks] });
    }
    this.host?.publish(true, peer);
  }
  private served(peer: PeerId): { need: number; snap: number; credit: number } {
    let s = this.servedAt.get(peer);
    if (!s) this.servedAt.set(peer, s = { need: 0, snap: 0, credit: SNAP_BURST });
    return s;
  }
  private wantSnapshot(peer: PeerId, cooldown: number): void {
    const now = Date.now(), at = this.served(peer);
    // Trop tôt après le précédent : on ignore, car tout demandeur réitère (ou son empreinte le trahira).
    if (this.suspect || this.wants.has(peer) || this.outgoing.has(peer) || now - at.snap < cooldown || at.credit < 1) return;
    at.credit--;
    this.wants.add(peer);
    this.flushSnapshots(now);
  }
  private flushSnapshots(now: number): void {
    const sim = this.sim;
    // Entre deux ticks d'un même tour, l'état ne correspond à aucun numéro : on attend la fin du tour.
    if (!sim || sim.state.tick !== this.doneTick) return;
    const to = [...this.wants];
    const turn = this.executed, tick = this.doneTick, acks = [...this.acks], epoch = this.epoch;
    const json = sim.snapshot();
    this.wants.clear();
    for (const p of to) this.served(p).snap = now;
    pack(json).then(({ bytes, chunks }) => {
      for (const p of to) {
        this.outgoing.set(p, { begin: { t: 'snapBegin', turn, bytes, chunks: chunks.length, config: this.config, peers: [...this.peers], matchId: this.matchId, acks, epoch }, chunks, i: -1 });
        this.host?.snapshotSent(p, tick);
      }
    }, () => { /* mémoire insuffisante : le demandeur s'adressera à un autre */ });
  }
  private pump(): void {
    for (const [p, o] of this.outgoing) {
      if (!this.mesh.links.has(p)) { this.outgoing.delete(p); continue; }
      if (!this.mesh.up(p)) continue;
      if (o.i < 0) { this.mesh.send(p, o.begin); o.i = 0; }
      for (let k = 0; k < CHUNKS_PER_TICK && o.i < o.chunks.length; k++) this.mesh.send(p, { t: 'snapChunk', i: o.i, data: o.chunks[o.i++]! });
      if (o.i >= o.chunks.length) this.outgoing.delete(p);
    }
  }
  /** La page du pair a redémarré : l'envoi en cours ne lui sert plus à rien. */
  peerFresh(peer: PeerId): void { this.outgoing.delete(peer); this.wants.delete(peer); const s = this.served(peer); s.need = 0; s.snap = 0; }

  /** Rend false si la session n'a rien pu tirer de cet état. */
  private applySnapshot(s: Snapshot): boolean {
    if (this.host) return true;
    // La session d'abord : si elle refuse, rien n'a bougé ici et la partie continue sur l'état d'avant.
    try { if (this.resyncCb) this.resyncCb(s.json, s.turn); else this.pendingResync = s; } catch (e) { console.warn('instantané refusé', e); return false; }
    this.epoch = s.epoch;
    this.suspect = false;
    this.readBots(s.json);
    // Le journal d'avant peut avoir divergé : il ne doit plus servir à personne.
    this.log.reset(s.turn + 1);
    this.hashes.clear(); this.lastHashTick = -1; this.sim = null;
    this.executed = s.turn;
    this.mergeAcks(s.acks);
    this.resyncs++;
    this.needAt = 0;
    this.askNeed(Date.now());
    return true;
  }

  // ───────────────────────────── Changement d'hôte ─────────────────────────────
  /** Décision du serveur : elle s'impose à tous. */
  serverHost(peer: PeerId): void {
    this.designated = peer;
    if (this.retired || this.finishedAt) { if (!this.host) this.hostPeer = peer; return; }
    if (peer === this.me) { if (!this.host && !this.election) this.elect(); return; }
    if (peer !== this.hostPeer || this.host || this.election) this.follow(peer);
  }
  /** Parti pour de bon (départ volontaire, expulsion, place expirée). */
  peerLeft(peer: PeerId): void { this.left.add(peer); this.outgoing.delete(peer); this.wants.delete(peer); }

  private elect(): void {
    this.hostPeer = this.me;
    this.host = null;
    this.fetcher.cancel();
    this.election = new Election(this, Date.now(), this.early);
    this.early.clear();
  }
  private follow(peer: PeerId): void {
    if (!this.peers.includes(peer)) return;
    // Un hôte qui se retire a pu numéroter des tours que personne n'a reçus : seul un état complet est sûr.
    const wasHost = this.host !== null;
    const epoch = this.epoch;
    this.host = null; this.election = null;
    this.hostPeer = peer; this.hostSince = Date.now(); this.hostLast = -1; this.hostLostAt = 0;
    this.log.dropAhead();
    if (wasHost || this.suspect) { this.suspect = true; this.wants.clear(); this.fetcher.cancel(); this.fetcher.want(); } else this.mesh.send(peer, { t: 'hostTurn', last: this.log.last, epoch, m: this.matchId });
    this.resendCmds();
  }
  private resendCmds(): void {
    const now = Date.now();
    this.sent = this.sent.filter((s) => now - s.at < STALE_CMD_MS);
    for (const s of this.sent) this.mesh.send(this.hostPeer, { t: 'cmd', id: s.id, cmd: s.cmd, m: this.matchId });
  }
  private onClaim(from: PeerId, epoch: number): void {
    if (from === this.hostPeer && !this.host) {
      if (epoch > this.epoch && !this.suspect) {
        // Un hôte qui revenait lui-même d'un rechargement a pu manquer notre première annonce.
        this.mesh.send(from, { t: 'hostTurn', last: this.log.last, epoch: this.epoch, m: this.matchId });
        this.epoch = epoch;
      }
      return;
    }
    // Sans confirmation du serveur ni perte constatée de l'hôte, la revendication attend (ou meurt).
    this.claims.set(from, { epoch, at: Date.now() });
    this.weighClaims(Date.now());
  }
  private get serverless(): boolean { return !this.mesh.serverUp || this.mesh.orphan; }
  private weighClaims(now: number): void {
    for (const [p, c] of this.claims) {
      if (now - c.at > 10_000) { this.claims.delete(p); continue; }
      const orphaned = this.serverless && (this.host === null ? this.hostLostAt > 0 : c.epoch > this.epoch || (c.epoch === this.epoch && this.peers.indexOf(p) < this.slot));
      if (this.designated !== p && !orphaned) continue;
      this.claims.delete(p);
      if (p !== this.hostPeer || this.host) this.follow(p);
      if (!this.suspect) this.epoch = Math.max(this.epoch, c.epoch);
      return;
    }
  }
  private onHostTurn(from: PeerId, r: HostTurn): void {
    if (this.election) this.election.onReply(from, r);
    else if (this.host) this.catchUp(from, r);
    else this.early.set(from, r);
  }
  /** Un joueur rejoint le nouvel ordonnancement : son journal prolonge-t-il le nôtre, ou a-t-il divergé ? */
  private catchUp(from: PeerId, r: HostTurn): void {
    const same = r.epoch >= this.epoch || (r.epoch === this.epoch - 1 && r.last < this.epochStart);
    this.mesh.send(from, { t: 'claim', m: this.matchId, epoch: this.epoch, last: this.log.last });
    if (!same) this.wantSnapshot(from, 1500);
    else this.serve(from, r.last + 1);
    this.host?.publish(true, from);
  }
  /** Prend la numérotation. */
  private command(fresh: boolean): void {
    const now = Date.now();
    this.hostPeer = this.me;
    this.suspect = false;
    this.epochStart = this.log.last + 1;
    // Une pause automatique ne survit pas à l'hôte : le nouveau constate lui-même qui manque.
    const pausedBy = this.paused.peek() && this.pausedBy.peek() ? this.pausedBy.peek() : null;
    // L'attente déjà passée en joueur isolé compte : inutile de la refaire en hôte isolé.
    this.host = new HostRole(this, now, { fresh, speed: this.speed.peek(), pausedBy, aloneSince: fresh ? 0 : this.hostLostAt });
    this.hostLostAt = 0;
    for (const s of this.sent) if (now - s.at < STALE_CMD_MS) this.host.onCmd(this.me, s.id, s.cmd);
    this.sent = [];
    for (const c of this.earlyCmds) if (now - c.at < STALE_CMD_MS) this.host.onCmd(c.from, c.id, c.cmd);
    this.earlyCmds = [];
  }
  private endElection(e: Election): void {
    this.epoch = e.topEpoch + 1;
    this.election = null;
    this.command(false);
    for (const p of this.others()) {
      const r = e.replies.get(p);
      if (r) this.catchUp(p, r); else this.mesh.send(p, { t: 'claim', m: this.matchId, epoch: this.epoch, last: this.log.last });
    }
  }
  /** Serveur ET hôte injoignables : le plus petit emplacement encore relié prend la suite. */
  private watchHost(now: number): void {
    const p = this.hostPeer;
    const ok = !this.left.has(p) && this.mesh.up(p) && now - Math.max(this.mesh.heardAt(p), this.hostSince) < this.tm.hostLostMs;
    if (ok) { this.hostLostAt = 0; this.refused.clear(); return; }
    this.hostLostAt ||= now;
    if (!this.serverless) return;
    const linked = this.peers.filter((q): q is PeerId => q !== null && q !== p && (q === this.me || (this.mesh.up(q) && !this.left.has(q))));
    const alone = linked.length <= 1;
    const since = now - this.hostLostAt;
    // Isolé, on espère d'abord retrouver les autres ; en groupe, on repart vite.
    if (since < (alone && !this.mesh.orphan ? this.tm.isolatedMs : this.tm.hostLostMs)) return;
    const next = linked.find((q) => !this.refused.has(q));
    if (!next || next === this.me) this.elect();
    else if (since > this.tm.hostLostMs * (2 + this.refused.size)) this.refused.add(next);
  }

  // ───────────────────────────── Battement ─────────────────────────────
  tick(now: number): void {
    this.pump();
    if (this.wants.size) this.flushSnapshots(now);
    if (this.retired) return;
    if (this.host) this.host.tick(now);
    else if (this.election) { this.fetcher.tick(now); const e = this.election; if (e.tick(now)) this.endElection(e); } else {
      this.fetcher.tick(now);
      if (!this.finishedAt) this.watchHost(now);
      if (!this.host && !this.election && !this.fetcher.active && (this.log.gap || this.hostLast > this.log.last)) this.askNeed(now);
    }
    if (this.earlyCmds.length && now - this.earlyCmds[0]!.at > STALE_CMD_MS) this.earlyCmds.shift();
    if (this.claims.size && !this.election) this.weighClaims(now);
    if (now - this.statusAt >= this.tm.statusMs) this.sendStatus(now);
    const st = this.condition(now);
    if (st !== this.net.peek()) this.net.value = st;
    const hosting = this.host !== null;
    if (hosting !== this.isHost.peek()) this.isHost.value = hosting;
  }
  private sendStatus(now: number): void {
    // Un instantané coûte cher : chacun a droit à une petite réserve, qui se reforme lentement.
    for (const s of this.servedAt.values()) s.credit = Math.min(SNAP_BURST, s.credit + (now - this.statusAt) / SNAP_REFILL_MS);
    this.statusAt = now;
    const base = { t: 'status', hidden: this.hidden(), m: this.matchId } as const;
    if (this.host) { this.mesh.broadcast({ ...base, turn: this.log.last, hash: null }); return; }
    if (this.election || !this.mesh.links.has(this.hostPeer)) return;
    const h = this.hashes.get(this.lastHashTick);
    this.mesh.sendVolatile(this.hostPeer, { ...base, turn: this.executed, hash: h === undefined ? null : [this.lastHashTick, h], ready: this.ready });
  }
  /** À appeler dès que l'onglet change de visibilité, sans attendre la seconde suivante. */
  visibilityChanged(): void { if (!this.retired) this.sendStatus(Date.now()); }

  private condition(now: number): NetStatus {
    if (this.election || this.fetcher.active || this.host?.isolated) return 'reconnecting';
    if (this.host) {
      if (this.host.waiting) return 'waiting';
      const on = this.others().filter((p) => this.mesh.up(p));
      return on.every((p) => this.mesh.state(p) === 'direct') ? 'direct' : 'relay';
    }
    if (this.finishedAt === 0 && this.hostLostAt) return 'reconnecting';
    const starved = this.log.starvedSince;
    if (this.waitingFor.peek().length || (starved && !this.paused.peek() && this.finishedAt === 0 && now - starved > 1500)) return 'waiting';
    return this.mesh.state(this.hostPeer) === 'direct' ? 'direct' : 'relay';
  }
}
