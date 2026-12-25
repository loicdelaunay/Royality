/** Épreuve d'endurance : pannes tirées au sort sur 5 joueurs, puis tout le monde doit se retrouver sur la même partie. */
import { afterEach, describe, expect, it } from 'vitest';
import { nextU32, seedRng } from '../../src/sim/rng.ts';
import { breakChannels, installFakeRtc } from './fakertc.ts';
import { sleep, until, World, type Player } from './harness.ts';

let w: World, undo: () => void = () => { /* rien */ };
afterEach(async () => { await w.close(); undo(); });
const seeds = (process.env.CHAOS ?? '1,2').split(',').map(Number);
const rounds = Number(process.env.CHAOS_ROUNDS ?? 14);

describe('chaos', () => {
  for (const seed of seeds) for (const direct of [false, true]) {
    it(`graine ${seed}, ${direct ? 'direct' : 'relais'}`, async () => {
      const rng = seedRng(seed), dice = (n: number): number => nextU32(rng) % n;
      w = await World.create();
      if (direct) {
        undo = installFakeRtc();
        const make = w.player.bind(w);
        w.player = (name, t) => make(name, t, { webrtc: true });
      }
      const ps = await w.match(5);
      const trace: string[] = [];
      let x = 0;
      for (let i = 0; i < rounds; i++) {
        const p = ps[dice(ps.length)]!, act = dice(7);
        trace.push(`${p.name}:${act}`);
        if (act === 0) p.line.cut();
        else if (act === 1) { p.line.cut(true); setTimeout(() => p.line.up(), 200 + dice(2500)); }
        else if (act === 2) { p.line.freeze(); setTimeout(() => { p.line.cut(); p.line.up(); }, 200 + dice(2500)); }
        else if (act === 3) { p.hidden = true; setTimeout(() => { p.hidden = false; }, 200 + dice(2000)); }
        else if (act === 4) p.line.jitter = [0, dice(150)];
        else if (act === 5) { p.line.up(); p.reload(); void p.net.connect(p.name); }
        else if (direct) breakChannels(dice(2) === 0);
        for (const q of ps) q.start?.source.submit({ t: 'build', type: 'human_market', x: x++ % 900, y: 1 });
        await sleep(100 + dice(500));
      }
      await sleep(2600);
      for (const p of ps) { p.line.up(); p.line.jitter = [0, 0]; p.hidden = false; }
      const top = (): number => Math.max(...ps.map((p) => p.turn));
      const state = (): string => ps.map((p) => `${p.name} tour ${p.turn} hôte ${p.start?.source.isHost.peek()} ${p.start?.source.net.peek()} salon ${p.net.room.peek()?.host === p.net.room.peek()?.me} ${p.net.status.peek()} err ${p.net.error.peek()} ia ${p.sim?.state.players.map((q) => (q.bot ? 1 : 0)).join('')}`).join('\n');
      const calm = (p: Player): boolean => p.start !== null && p.turn >= top() - 6 && p.sim!.state.players.every((q) => q.bot === null);
      await until('retour au calme', () => ps.every(calm), 15_000).catch((e: Error) => { throw new Error(`${e.message}\n${trace.join(' ')}\n${state()}`); });
      expect(ps.filter((p) => p.start!.source.isHost.peek()), state()).toHaveLength(1);
      // Tous sur la même partie : mêmes empreintes sur une fenêtre neuve.
      for (const p of ps) p.hashes.clear();
      const t = top();
      await until('fenêtre commune', () => ps.every((p) => p.turn > t + 12), 8000).catch((e: Error) => { throw new Error(`${e.message}\n${trace.join(' ')}\n${state()}`); });
      // (Un tour manquant n'est pas un écart : un instantané tardif peut en faire sauter quelques-uns.)
      for (let n = t + 2; n < t + 12; n++) expect(new Set(ps.flatMap((p) => p.hashes.get(n) ?? [])).size, `tour ${n}\n${trace.join(' ')}\n${state()}`).toBe(1);
      expect(new Set(ps.map((p) => p.sim!.state.log.length)).size).toBe(1);
    }, 60_000);
  }
});
