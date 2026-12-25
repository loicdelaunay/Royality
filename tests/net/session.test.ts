/** La vraie simulation et la vraie session (src/game/session.ts), cadence réelle : 5 tours par seconde. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { startNet } from '../../src/game/session.ts';
import type { GameSession } from '../../src/game/contracts.ts';
import type { NetClient } from '../../src/net/api.ts';
import { createNetClient } from '../../src/net/client.ts';
import type { MatchNet } from '../../src/net/match.ts';
import { pack } from '../../src/net/snapshot.ts';
import type { NetTimings } from '../../src/net/timings.ts';
import { buildingId } from '../../src/sim/content/index.ts';
import { TICKS_PER_TURN } from '../../src/sim/types.ts';
import { FAST, Line, memoryStores, sleep, testServer, until } from './harness.ts';
import type { App } from '../../server/app.ts';

const REAL: NetTimings = { ...FAST, turnMs: 200 };
class Seat {
  net: NetClient; session: GameSession | null = null;
  readonly stores = memoryStores();
  readonly hashes = new Map<number, number>();
  frames = 0; stalls = 0;
  private timer: NodeJS.Timeout | null = null;
  readonly line: Line; readonly name: string;
  constructor(name: string, line: Line) { this.name = name; this.line = line; this.net = this.make(); }
  private make(): NetClient {
    const net = createNetClient({ wsUrl: `ws://127.0.0.1:${this.line.port}/ws`, webrtc: false, timings: REAL, stores: this.stores });
    net.match.subscribe((m) => {
      if (!m) return;
      const s = this.session = startNet(m);
      const done = m.source.onTurnDone!.bind(m.source);
      m.source.onTurnDone = (t, sim) => { this.hashes.set(t.n, sim.hash()); done(t, sim); };
      let at = performance.now();
      if (this.timer) clearInterval(this.timer);
      this.timer = setInterval(() => {
        const now = performance.now(), tick = s.sim.state.tick;
        const alpha = s.advance(now - at);
        at = now; this.frames++;
        if (alpha === 1 && s.sim.state.tick === tick) this.stalls++;
      }, 16);
    });
    return net;
  }
  reload(): void {
    const c = this.net as unknown as { ticker: { stop(): void } | null; socket: { close(): void } };
    c.ticker?.stop(); c.ticker = null; c.socket.close();
    if (this.timer) clearInterval(this.timer);
    this.session = null;
    this.net = this.make();
  }
  get turn(): number { return this.session ? Math.floor(this.session.sim.state.tick / TICKS_PER_TURN) : -1; }
  async stop(): Promise<void> { if (this.timer) clearInterval(this.timer); this.net.disconnect(); await this.line.close(); }
}

let app: App; const seats: Seat[] = [];
afterEach(async () => { await Promise.all(seats.splice(0).map((s) => s.stop())); await app.close(); });

describe('vraie partie', () => {
  it('3 joueurs et une IA : empreintes identiques, cadence tenue, reprise après rechargement', async () => {
    app = await testServer();
    for (let i = 0; i < 3; i++) seats.push(new Seat(`J${i}`, await new Line(() => app.port).listen()));
    const [a, b, c] = seats as [Seat, Seat, Seat];
    for (const s of seats) await s.net.connect(s.name);
    await a.net.create('private');
    a.net.setSlotKind(3, 'bot');
    for (const s of [b, c]) { await s.net.join(a.net.room.peek()!.code); s.net.want({ ready: true, race: s === b ? 'undead' : 'elf' }); }
    await until('prêts', () => a.net.lobby.peek()!.slots.slice(0, 3).every((s) => s.ready && s.kind === 'human'));
    b.line.jitter = [10, 60]; c.line.jitter = [30, 120];
    expect(a.net.start().ok).toBe(true);
    await until('en jeu', () => seats.every((s) => s.turn > 5), 10_000);
    for (const s of seats) {
      const race = s.session!.sim.player(s.session!.localSlot).race, p = s.session!.sim.map.starts[s.session!.sim.state.config.players[s.session!.localSlot]!.start]!;
      // On vise large : au moins un des emplacements autour du palais est libre.
      for (const [dx, dy] of [[5, 0], [-8, 0], [0, 5], [0, -8]] as const) s.session!.send({ t: 'build', type: buildingId(race, 'market'), x: p.x + dx, y: p.y + dy });
    }
    for (const s of seats) { s.frames = 0; s.stalls = 0; }
    const t0 = a.turn, at = Date.now();
    await sleep(6000);
    const pace = (a.turn - t0) / ((Date.now() - at) / 1000);
    expect(pace).toBeGreaterThan(4.5); expect(pace).toBeLessThan(5.5);
    // Avec 120 ms de gigue, le tampon doit absorber presque tout : moins de 8 % d'images en attente.
    for (const s of seats) expect(s.stalls / s.frames, s.name).toBeLessThan(0.08);
    expect(seats.every((s) => Math.abs(s.turn - a.turn) <= 4)).toBe(true);
    expect(a.session!.sim.state.buildings.filter((x) => x.type.endsWith('_market')).length).toBeGreaterThanOrEqual(3);

    // Pause et vitesse vues depuis l'interface : le signal de la session suit toujours la décision de l'hôte.
    c.session!.speed.value = 3;
    await sleep(50);
    expect([a, c].map((s) => s.session!.speed.peek())).toEqual([1, 1]);
    c.session!.paused.value = true;
    await until('pause accordée', () => seats.every((s) => s.session!.paused.peek()));
    c.session!.paused.value = false;
    await until('reprise accordée', () => seats.every((s) => !s.session!.paused.peek()));
    a.session!.speed.value = 2;
    await until('vitesse de l’hôte', () => seats.every((s) => s.session!.speed.peek() === 2));
    a.session!.speed.value = 1;

    b.reload();
    await b.net.connect('J1');
    await until('b revenu', () => b.turn >= a.turn - 3 && b.turn > 10, 10_000);
    const t = a.turn;
    await until('suite', () => seats.every((s) => s.turn > t + 12), 10_000);

    // Un état que la vraie simulation refuse : c garde le sien, puis reçoit celui d'un autre joueur.
    const c1 = c.net.match.peek()!.source as MatchNet, before = c.session!.sim, quiet = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const turn = Math.floor(before.state.tick / TICKS_PER_TURN) - 1;
    const { bytes, chunks } = await pack(JSON.stringify({ ...before.state, tick: (turn + 1) * TICKS_PER_TURN, version: 999 }));
    c1.receive(c1.hostId, { t: 'snapBegin', turn, bytes, chunks: chunks.length, config: c1.config, peers: [...c1.peers], matchId: c1.matchId });
    chunks.forEach((data, i) => c1.receive(c1.hostId, { t: 'snapChunk', i, data }));
    await until('refusé', () => quiet.mock.calls.length > 0);
    expect(c.session!.sim).toBe(before);
    await until('état sain', () => c1.resyncs === 1 && c.session!.sim !== before, 10_000);
    quiet.mockRestore();
    const u = a.turn;
    await until('suite après l’état piégé', () => seats.every((s) => s.turn > u + 12), 10_000);
    let compared = 0;
    for (const [n, h] of a.hashes) for (const s of [b, c]) if (s.hashes.has(n)) { compared++; expect(s.hashes.get(n), `${s.name} tour ${n}`).toBe(h); }
    expect(compared).toBeGreaterThan(60);
  }, 60_000);
});
