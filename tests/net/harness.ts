/** Outils des tests réseau : vrai serveur, proxy TCP capricieux par client, fausse simulation déterministe. */
import { createServer, connect as tcpConnect, type AddressInfo, type Server, type Socket } from 'node:net';
import { startApp, type App } from '../../server/app.ts';
import { DEFAULT_LIMITS, loadConfig, type Limits, type ServerConfig } from '../../server/config.ts';
import { createNetClient, type NetClientOptions } from '../../src/net/client.ts';
import type { MatchStart, NetClient } from '../../src/net/api.ts';
import type { MatchNet } from '../../src/net/match.ts';
import type { Stores } from '../../src/net/storage.ts';
import type { NetTimings } from '../../src/net/timings.ts';
import type { ISim } from '../../src/sim/api.ts';
import type { MatchConfig, PlayerCommand } from '../../src/sim/types.ts';
import { TICKS_PER_TURN } from '../../src/sim/types.ts';

/** Durées raccourcies d'un facteur 5 à 10 : les scénarios de coupure tiennent en quelques secondes. */
export const FAST: NetTimings = {
  turnMs: 40, readyMs: 3000, statusMs: 100, pingMs: 150, muteMs: 500, autoPauseMs: 250, takeoverMs: 1200, hostLostMs: 600, electMs: 250,
  isolatedMs: 4000, snapRetryMs: 700, snapCooldownMs: 300, resendMs: 300, serverPingMs: 200, serverSilentMs: 1000, connectMs: 3000, backoffMs: 40, backoffMaxMs: 250,
};
export const FAST_LIMITS: Partial<Limits> = { sweepMs: 40, listPushMs: 40, hostGraceMs: 300, silentMs: 1200, resumeMs: 2500, resumeStartedMs: 10_000, emptyRoomMs: 2500, msgRate: 400, msgBurst: 2000, maxConnectionsPerIp: 100, connectBurst: 500, maxRoomsPerIp: 50, createBurst: 100, joinBurst: 200 };

export function testServer(limits: Partial<Limits> = {}, over: Partial<ServerConfig> = {}): Promise<App> {
  return startApp({ ...loadConfig({}), host: '127.0.0.1', port: 0, stunPort: 0, quiet: true, distDir: '/nonexistent', accounts: null, ...over, limits: { ...DEFAULT_LIMITS, ...FAST_LIMITS, ...limits } });
}

/** Proxy TCP entre un client et le serveur : gigue, coupure franche, silence. L'ordre des octets est conservé. */
export class Line {
  private server: Server;
  private readonly pairs = new Set<[Socket, Socket]>();
  private readonly stuck = new WeakSet<[Socket, Socket]>();
  private down = false;
  private frozen = false;
  jitter: [number, number] = [0, 0];
  port = 0;
  private readonly target: () => number;
  constructor(target: () => number) {
    this.target = target;
    this.server = createServer((a) => {
      if (this.down) { a.destroy(); return; }
      const b = tcpConnect(this.target(), '127.0.0.1');
      const pair: [Socket, Socket] = [a, b];
      this.pairs.add(pair);
      const end = (): void => { a.destroy(); b.destroy(); this.pairs.delete(pair); };
      for (const [x, y] of [[a, b], [b, a]] as const) {
        // File unique par sens : TCP retarde, mais ne perd ni ne permute jamais rien.
        const queue: { d: string | Buffer; at: number }[] = [];
        let busy = false;
        const pump = (): void => {
          busy = false;
          while (queue.length && queue[0]!.at <= Date.now()) { const { d } = queue.shift()!; if (!y.destroyed) y.write(d); }
          if (queue.length) { busy = true; setTimeout(pump, Math.max(1, queue[0]!.at - Date.now())); }
        };
        x.on('data', (d) => {
          if (this.frozen) this.stuck.add(pair);
          // Un trou dans le flux n'existe pas en TCP : une connexion qui a perdu des octets ne transmet plus rien.
          if (this.stuck.has(pair)) return;
          const wait = this.jitter[0] + Math.random() * (this.jitter[1] - this.jitter[0]);
          queue.push({ d, at: Math.max(queue.at(-1)?.at ?? 0, Date.now() + wait) });
          if (!busy) pump();
        });
        x.on('error', end); x.on('close', end);
      }
    });
  }
  listen(): Promise<this> { return new Promise((ok) => this.server.listen(0, '127.0.0.1', () => { this.port = (this.server.address() as AddressInfo).port; ok(this); })); }
  /** Coupe tout ; `stay` : refuse aussi les reconnexions jusqu'à `up()`. */
  cut(stay = false): void { this.down = stay; for (const [a, b] of [...this.pairs]) { a.destroy(); b.destroy(); } }
  /** Les octets se perdent sans que la connexion se ferme (téléphone en veille, Wi-Fi hors de portée). */
  freeze(): void { this.frozen = true; }
  up(): void { this.down = false; this.frozen = false; }
  close(): Promise<void> { this.cut(true); return new Promise((ok) => this.server.close(() => ok())); }
}

interface FakeState { tick: number; h: number; winner: number; players: { slot: number; alive: boolean; bot: unknown }[]; log: string[] }
/** Fausse sim : son empreinte dépend de chaque ordre et du tick où il est joué. */
export class FakeSim {
  state: FakeState;
  constructor(s: FakeState) { this.state = s; }
  static create(c: MatchConfig): FakeSim { return new FakeSim({ tick: 0, h: c.seed, winner: -1, players: c.players.map((p) => ({ slot: p.slot, alive: true, bot: p.bot })), log: [] }); }
  static restore(json: string): FakeSim { return new FakeSim(JSON.parse(json) as FakeState); }
  step(cmds: readonly PlayerCommand[]): void {
    const s = this.state;
    for (const { slot, cmd } of cmds) {
      s.log.push(`${s.tick}:${slot}:${JSON.stringify(cmd)}`);
      if (cmd.t === 'setBot') s.players[slot]!.bot = cmd.bot;
      if (cmd.t === 'surrender') {
        s.players[slot]!.alive = false;
        const alive = s.players.filter((p) => p.alive);
        if (alive.length === 1) s.winner = alive[0]!.slot;
      }
      for (const ch of JSON.stringify([slot, cmd])) s.h = Math.imul(s.h ^ ch.charCodeAt(0), 16777619) >>> 0;
    }
    s.h = Math.imul(s.h ^ s.tick, 16777619) >>> 0;
    s.tick++;
  }
  hash(): number { return this.state.h; }
  snapshot(): string { return JSON.stringify(this.state); }
}

export function memoryStores(): Stores {
  const make = (): NonNullable<Stores['session']> => {
    const m = new Map<string, string>();
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, removeItem: (k) => { m.delete(k); } };
  };
  return { session: make(), local: make() };
}

/** Un joueur : client réseau réel + session minimale qui consomme les tours. */
export class Player {
  net!: NetClient;
  readonly line: Line;
  readonly name: string;
  readonly stores = memoryStores();
  hidden = false;
  sim: FakeSim | null = null;
  start: MatchStart | null = null;
  /** Empreinte après chaque tour joué, pour comparer les joueurs entre eux. */
  hashes = new Map<number, number>();
  snapshots = 0;
  private timer: NodeJS.Timeout | null = null;
  private readonly timings: NetTimings;
  private readonly extra: NetClientOptions;
  constructor(name: string, line: Line, timings: NetTimings = FAST, extra: NetClientOptions = {}) {
    this.name = name; this.line = line; this.timings = timings; this.extra = extra;
    this.boot();
  }
  /** Page neuve : mêmes stockages, plus aucune mémoire. */
  boot(): void {
    this.net = createNetClient({ wsUrl: `ws://127.0.0.1:${this.line.port}/ws`, webrtc: false, timings: this.timings, stores: this.stores, hidden: () => this.hidden, ...this.extra });
    this.sim = null; this.start = null;
    this.net.match.subscribe((m) => {
      if (m === this.start) return;
      this.start = m;
      if (!m) return;
      this.sim = m.snapshot ? FakeSim.restore(m.snapshot) : FakeSim.create(m.config);
      if (m.snapshot) this.snapshots++;
      m.source.onResync((json) => { this.sim = FakeSim.restore(json); this.snapshots++; });
    });
    this.timer ??= setInterval(() => this.play(), 15);
  }
  private play(): void {
    const m = this.start;
    if (!m || !this.sim || this.hidden) return;
    for (let i = 0; i < 40; i++) {
      const t = m.source.next();
      if (!t) return;
      if (t.n * TICKS_PER_TURN !== this.sim.state.tick) throw new Error(`${this.name} : tour ${t.n} joué au tick ${this.sim.state.tick}`);
      for (let k = 0; k < TICKS_PER_TURN; k++) this.sim.step(k === 0 ? t.cmds : []);
      this.hashes.set(t.n, this.sim.hash());
      m.source.onTurnDone?.(t, this.sim as unknown as ISim);
    }
  }
  get matchNet(): MatchNet { return this.start!.source as MatchNet; }
  get turn(): number { return this.sim ? this.sim.state.tick / TICKS_PER_TURN - 1 : -1; }
  get slot(): number { return this.start?.localSlot ?? -1; }
  bot(slot: number): unknown { return this.sim?.state.players[slot]?.bot ?? null; }
  /** Rechargement de page : la socket se ferme sans « leave » et toute la mémoire disparaît. */
  reload(): void {
    this.kill();
    this.boot();
  }
  /** Fait disparaître la page sans rien dire au serveur. */
  kill(): void {
    const c = this.net as unknown as { ticker: { stop(): void } | null; socket: { close(): void }; mesh: { dispose(): void } | null };
    c.ticker?.stop(); c.ticker = null; c.socket.close(); c.mesh?.dispose();
    this.start = null; this.sim = null;
  }
  async stop(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.net.disconnect();
    await this.line.close();
  }
}

export async function until(what: string, ok: () => boolean, ms = 6000): Promise<void> {
  const end = Date.now() + ms;
  while (!ok()) {
    if (Date.now() > end) throw new Error(`délai dépassé : ${what}`);
    await sleep(10);
  }
}
export const sleep = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, ms));

export class World {
  app!: App;
  readonly players: Player[] = [];
  static async create(limits: Partial<Limits> = {}, over: Partial<ServerConfig> = {}): Promise<World> {
    const w = new World();
    w.app = await testServer(limits, over);
    return w;
  }
  async player(name: string, timings: NetTimings = FAST, extra: NetClientOptions = {}): Promise<Player> {
    const line = await new Line(() => this.app.port).listen();
    const p = new Player(name, line, timings, extra);
    this.players.push(p);
    return p;
  }
  /** Salon de `n` joueurs prêts ; le premier est l'hôte. */
  async lobby(n: number, visibility: 'private' | 'public' = 'private'): Promise<Player[]> {
    const ps: Player[] = [];
    for (let i = 0; i < n; i++) ps.push(await this.player(`Joueur${i}`));
    for (const p of ps) if (!(await p.net.connect(p.name))) throw new Error(`connexion refusée : ${p.net.error.peek()}`);
    const [host, ...rest] = ps as [Player, ...Player[]];
    if (!(await host.net.create(visibility))) throw new Error('création refusée');
    if (n > 4) host.net.setMap({ kind: 'fixed', id: 'dragon_crown' });
    await sleep(80);
    for (const p of rest) {
      if (!(await p.net.join(host.net.room.peek()!.code))) throw new Error(`entrée refusée : ${p.net.error.peek()}`);
      p.net.want({ ready: true });
    }
    const ready = (p: Player): boolean => p.net.lobby.peek()?.slots.filter((s) => s.kind === 'human' && s.ready).length === n;
    await until('tous prêts, et tous au courant', () => ps.every(ready));
    return ps;
  }
  async match(n: number, visibility: 'private' | 'public' = 'private'): Promise<Player[]> {
    const ps = await this.lobby(n, visibility);
    const r = ps[0]!.net.start();
    if (!r.ok) throw new Error(`départ refusé : ${r.reason}`);
    await until('partie lancée partout', () => ps.every((p) => p.turn >= 3));
    return ps;
  }
  async close(): Promise<void> {
    await Promise.all(this.players.map((p) => p.stop()));
    await this.app.close();
  }
}

/** Compare tous les tours joués par au moins deux joueurs. Rend le nombre de comparaisons. */
export function sameHistory(ps: readonly Player[]): number {
  let n = 0;
  const ref = new Map<number, number>();
  for (const p of ps) for (const [turn, h] of p.hashes) {
    const r = ref.get(turn);
    if (r === undefined) ref.set(turn, h);
    else if (r !== h) throw new Error(`${p.name} diverge au tour ${turn}`);
    else n++;
  }
  return n;
}
