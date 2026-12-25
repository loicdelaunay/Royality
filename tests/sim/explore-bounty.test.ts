/** Une prime d'exploration paie une découverte, jamais des héros assis devant leur guilde. */
import { describe, expect, it } from 'vitest';
import type { Command } from '../../src/sim/types.ts';
import { flatMap, order, putBuilding, putHero, run, setup } from './helpers.ts';

const explore = (x: number, y: number, gold = 50): Command => ({ t: 'flag', kind: 'explore', x, y, target: 0, gold });

describe('prime d’exploration en terrain connu', () => {
  it('refusée sur un sol visible ou déjà exploré : ni or ni expérience gratuits', () => {
    const s = setup({ fog: true, gold: 5000, map: flatMap(64) }), g = putBuilding(s, 0, 'guild1', 13, 8);
    const hs = [0, 1, 2].map((i) => putHero(s, 0, 0, 14 + i, 12));
    for (const h of hs) h.home = g.id;
    run(s, 10);
    for (let i = 0; i < 100; i++) order(s, 0, explore(15.5, 12.5));
    expect(s.canFlag(0, explore(15.5, 12.5) as Extract<Command, { t: 'flag' }>)).toEqual({ ok: false, reason: 'target', detail: 'known' });
    expect(s.player(0).stats.goldSpent).toBe(0);
    expect(hs.map((h) => [h.gold, h.hero!.xp])).toEqual([[0, 0], [0, 0], [0, 0]]);
  });
  it('refusée partout sur une carte révélée, où il n’y a rien à découvrir', () => {
    const s = setup({ fog: false });
    expect(order(s, 0, explore(30.5, 30.5)).find((e) => e.t === 'rejected')).toMatchObject({ reason: 'target' });
  });
  it('deux explorations voisines n’en font qu’une : un seul trajet, un seul salaire', () => {
    const s = setup({ fog: true, map: flatMap(64) });
    for (let i = 0; i < 6; i++) order(s, 0, explore(40.5 + i, 40.5));
    expect(s.state.flags.map((f) => f.gold)).toEqual([300]);
    order(s, 0, explore(50.5, 30.5));
    expect(s.state.flags).toHaveLength(2);
  });
});
