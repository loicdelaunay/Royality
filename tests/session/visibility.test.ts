/** Onglet caché : le solo se met en pause, le réseau continue par minuteur et revient au présent sans geler l'écran. */
import { signal } from '@preact/signals';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { startNet, startSolo } from '../../src/game/session.ts';
import type { GameSession } from '../../src/game/contracts.ts';
import type { NetTurnSource } from '../../src/net/api.ts';
import { TurnLog } from '../../src/net/turnlog.ts';
import type { MatchConfig } from '../../src/sim/types.ts';
import { TICKS_PER_TURN } from '../../src/sim/types.ts';

const config: MatchConfig = {
  seed: 7, map: { kind: 'fixed', id: 'two_fords' }, options: { startGold: 1500, monsters: 'low', fog: true },
  players: [
    { slot: 0, name: 'Anne', race: 'human', color: 0, team: 0, start: 0, bot: null },
    { slot: 1, name: 'Bob', race: 'elf', color: 1, team: 1, start: 1, bot: null },
  ],
};
class FakeDocument extends EventTarget {
  hidden = false;
  show(on: boolean): void { this.hidden = !on; this.dispatchEvent(new Event('visibilitychange')); }
}
let doc: FakeDocument;
const open: GameSession[] = [];
const g = globalThis as { document?: unknown };
beforeEach(() => { doc = new FakeDocument(); g.document = doc; });
afterEach(() => { for (const s of open.splice(0)) s.dispose(); delete g.document; });

/** Source réseau minimale : les tours sont fournis par l'essai, comme s'ils arrivaient de l'hôte. */
class Feed implements NetTurnSource {
  readonly selfPaced = false;
  readonly net = signal<'relay'>('relay'); readonly isHost = signal(false); readonly speed = signal(1); readonly paused = signal(false);
  readonly waitingFor = signal<readonly string[]>([]); readonly pausedBy = signal('');
  readonly log = new TurnLog(0, 200);
  n = 0;
  give(turns: number): void { for (let i = 0; i < turns; i++) this.log.push({ n: this.n++, cmds: [] }); }
  submit(): void { /* sans effet ici */ }
  next(): ReturnType<TurnLog['next']> { return this.log.next(Date.now(), false); }
  backlog(): number { return this.log.backlog(); }
  setSpeed(): void { /* sans effet ici */ }
  setPaused(): void { /* sans effet ici */ }
  onResync(): void { /* sans effet ici */ }
  dispose(): void { /* sans effet ici */ }
}
const sleep = (ms: number): Promise<void> => new Promise((r) => { setTimeout(r, ms); });
const net = (feed: Feed): GameSession => { const s = startNet({ matchId: 'm', config, localSlot: 0, source: feed, snapshot: null }); open.push(s); return s; };
const turnOf = (s: GameSession): number => s.sim.state.tick / TICKS_PER_TURN;

describe('onglet caché', () => {
  it('met le solo en pause, et l\'y laisse au retour', () => {
    const s = startSolo(config, 0); open.push(s);
    s.advance(250);
    expect(s.paused.peek()).toBe(false);
    doc.show(false);
    expect(s.paused.peek()).toBe(true);
    doc.show(true);
    const t = s.sim.state.tick;
    s.advance(250);
    expect(s.sim.state.tick).toBe(t);
  });
  it('n\'écoute plus la page une fois la partie quittée', () => {
    const s = startSolo(config, 0);
    s.dispose();
    doc.show(false);
    expect(s.paused.peek()).toBe(false);
  });
  it('continue la partie en réseau sans qu\'une image soit dessinée', async () => {
    const feed = new Feed(), s = net(feed);
    doc.show(false);
    feed.give(150);
    await sleep(900);
    expect(turnOf(s)).toBeGreaterThan(140);
    doc.show(true);
    const t = s.sim.state.tick;
    feed.give(20);
    await sleep(300);
    expect(s.sim.state.tick, 'le minuteur s\'arrête : la boucle d\'images reprend la main').toBe(t);
  });
  it('rattrape un long retard image par image, en l\'annonçant', () => {
    const feed = new Feed(), s = net(feed);
    feed.give(300);
    let worst = 0, told = 0, frames = 0;
    while (turnOf(s) < 295 && frames < 2000) {
      const t0 = performance.now();
      s.advance(16);
      worst = Math.max(worst, performance.now() - t0);
      told = Math.max(told, s.behind!.peek());
      frames++;
    }
    expect(turnOf(s)).toBeGreaterThanOrEqual(295);
    expect(frames, 'réparti sur plusieurs images').toBeGreaterThan(5);
    expect(told).toBeGreaterThan(20);
    for (let i = 0; i < 40; i++) s.advance(16);
    expect(s.behind!.peek()).toBe(0);
    // Une image de rattrapage reste courte même sur une machine chargée.
    expect(worst).toBeLessThan(250);
  });
});

describe('réseau vu par l\'interface', () => {
  it('transmet qui l\'on attend et qui a mis en pause', () => {
    const feed = new Feed(), s = net(feed);
    feed.waitingFor.value = ['Bob']; feed.pausedBy.value = 'Anne';
    expect(s.waitingFor!.value).toEqual(['Bob']);
    expect(s.pausedBy!.value).toBe('Anne');
  });
  it('n\'en dit rien en solo', () => {
    const s = startSolo(config, 0); open.push(s);
    expect(s.waitingFor).toBeUndefined();
    expect(s.pausedBy).toBeUndefined();
  });
});
