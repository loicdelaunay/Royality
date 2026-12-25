/** Cimetière plein : qui l'on oublie, et ce que devient l'or d'une résurrection. */
import { describe, expect, it } from 'vitest';
import { killUnit } from '../../src/sim/systems/death.ts';
import { order, putBuilding, putHero, run, setup, until, world } from './helpers.ts';

describe('cimetière plein', () => {
  it('oublie le moins précieux, jamais un vétéran ni un héros dont la résurrection est payée', () => {
    const s = setup({ gold: 20000 }), g = putBuilding(s, 0, 'guild1', 13, 8);
    // Un vétéran, une recrue dont on paie le retour, puis de quoi déborder.
    const hs = Array.from({ length: 25 }, (_, i) => putHero(s, 0, 0, 20 + (i % 8), 20 + (i >> 3), { level: i === 0 ? 8 : i === 1 ? 1 : 2 }));
    for (const h of hs) { h.home = g.id; h.thinkAt = 1e9; }
    for (const h of hs.slice(0, 24)) killUnit(world(s), h, 1, 0);
    s.step([]);
    expect(order(s, 0, { t: 'resurrect', hero: hs[1]!.id }).some((e) => e.t === 'rejected')).toBe(false);
    killUnit(world(s), hs[24]!, 1, 0);
    s.step([]);
    const dead = s.player(0).dead.map((d) => d.id);
    expect(dead).toHaveLength(24);
    expect([0, 1, 2].map((i) => dead.includes(hs[i]!.id))).toEqual([true, true, false]);
    until(s, 400, () => s.unit(hs[1]!.id) !== undefined);
  });
  it('une résurrection devenue impossible est remboursée', () => {
    const s = setup({ gold: 5000 }), h = putHero(s, 0, 0, 20, 20);
    s.step([]);
    killUnit(world(s), h, 1, 0);
    s.step([]);
    order(s, 0, { t: 'resurrect', hero: h.id });
    expect(s.player(0).stats.goldSpent).toBeGreaterThan(0);
    s.player(0).dead = [];
    run(s, 400);
    expect(s.player(0).stats.goldSpent).toBe(0);
  });
});
