/** Chantiers : ils n'étendent pas le royaume, ne se remboursent pas une fois abattus, et ne squattent pas les gisements. */
import { describe, expect, it } from 'vitest';
import type { ISim } from '../../src/sim/api.ts';
import { BUILDINGS, RULES } from '../../src/sim/content/index.ts';
import type { Command, SimEvent } from '../../src/sim/types.ts';
import { flatMap, order, putBuilding, setup, until } from './helpers.ts';

const G1 = 'human_guild1', POST = 'human_post', COST = BUILDINGS[G1]!.cost;
const why = (e: SimEvent[]): string | null => { const r = e.find((o) => o.t === 'rejected'); return r?.t === 'rejected' ? r.reason : null; };
const go = (s: ISim, slot: number, cmd: Command): void => { expect(why(order(s, slot, cmd))).toBeNull(); };

describe('chantiers', () => {
  it('seul un bâtiment achevé étend la portée de construction', () => {
    const s = setup({ map: flatMap(64) }), palace = s.building(s.player(0).palace)!, far = palace.x + 4 + RULES.buildRange;
    go(s, 0, { t: 'build', type: G1, x: far, y: 8 });
    const site = s.state.buildings.at(-1)!;
    expect(s.canPlace(0, G1, far + 8, 8)).toMatchObject({ ok: false, detail: 'range' });
    until(s, 1200, () => site.progress >= 1);
    expect(s.canPlace(0, G1, far + 8, 8).ok).toBe(true);
  });
  it('un chantier intact se rembourse en entier, un chantier entamé par l’ennemi au prorata', () => {
    const s = setup();
    go(s, 0, { t: 'build', type: G1, x: 13, y: 8 });
    const a = s.state.buildings.at(-1)!;
    until(s, 900, () => a.progress > 0.5);
    expect(s.demolishRefund(a.id)).toBe(COST);
    a.hp *= 0.25;
    expect(s.demolishRefund(a.id)).toBeGreaterThan(COST * 0.2);
    expect(s.demolishRefund(a.id)).toBeLessThan(COST * 0.3);
    const spent = s.player(0).stats.goldSpent, back = s.demolishRefund(a.id);
    go(s, 0, { t: 'demolish', id: a.id });
    expect(spent - s.player(0).stats.goldSpent).toBe(back);
    const done = putBuilding(s, 0, 'guild1', 13, 8);
    expect(s.demolishRefund(done.id)).toBe(Math.floor(COST * RULES.demolishRefund));
  });
});

describe('gisements', () => {
  const vein = (): ISim => setup({ map: flatMap(96, { deposits: [{ x: 78, y: 78 }] }), gold: 3000 });
  const claim: Command = { t: 'build', type: POST, x: 78, y: 78 };
  it('un chantier laissé à l’abandon cède la place à un rival, et son or est rendu', () => {
    const s = vein();
    go(s, 0, claim);
    const squat = s.state.buildings.at(-1)!;
    // Ses bâtisseurs restent au palais.
    const idle = (ticks: number): void => { for (let i = 0; i < ticks; i++) { for (const u of s.state.units) if (u.type === 'human_builder' && u.owner === 0) u.thinkAt = 1e9; s.step([]); } };
    idle(100);
    expect(s.canPlace(1, POST, 78, 78)).toMatchObject({ ok: false, detail: 'occupied' });
    idle(510);
    expect(squat.progress).toBe(0);
    expect(s.canPlace(0, POST, 78, 78)).toMatchObject({ ok: false, detail: 'occupied' });
    expect(s.canPlace(1, POST, 78, 78).ok).toBe(true);
    const spent = s.player(0).stats.goldSpent;
    go(s, 1, claim);
    expect(s.building(squat.id)).toBeUndefined();
    expect(s.buildingAt(78, 78)?.owner).toBe(1);
    expect(spent - s.player(0).stats.goldSpent).toBe(BUILDINGS[POST]!.cost);
  });
  it('un chantier commencé tient son gisement', () => {
    const s = vein();
    go(s, 1, claim);
    const site = s.state.buildings.at(-1)!;
    until(s, 600, () => site.progress > 0);
    site.bornAt = -5000;
    expect(s.canPlace(0, POST, 78, 78)).toMatchObject({ ok: false, detail: 'occupied' });
  });
});
