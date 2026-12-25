/** Mort subite : aucune partie ne dure sans fin, même entre deux souverains passifs. */
import { describe, expect, it } from 'vitest';
import { BUILDINGS, RULES } from '../../src/sim/content/index.ts';
import type { PlayerCommand } from '../../src/sim/types.ts';
import { putBuilding, setup } from './helpers.ts';

describe('mort subite', () => {
  it('deux nains qui réparent sans relâche tombent en moins de dix minutes', () => {
    const s = setup({ races: ['dwarf', 'dwarf'], gold: 1e6 }), palaces = s.state.players.map((p) => s.building(p.palace)!);
    for (const p of palaces) { p.level = 3; p.hp = BUILDINGS[p.type]!.hp[2]! - 1000; }
    expect(s.canCastAt(0, 'dwarf_repair', 0, 0, palaces[0]!.id)).toEqual({ ok: true });
    s.state.tick = RULES.suddenDeathTick;
    expect(s.canCastAt(0, 'dwarf_repair', 0, 0, palaces[0]!.id)).toMatchObject({ ok: false, reason: 'target', detail: 'doomed' });
    // Un autre bâtiment se répare toujours.
    const inn = putBuilding(s, 0, 'inn', 14, 8); inn.hp = 100;
    expect(s.canCastAt(0, 'dwarf_repair', 0, 0, inn.id)).toEqual({ ok: true });
    const mend = palaces.map((p, slot): PlayerCommand => ({ slot, cmd: { t: 'cast', spell: 'dwarf_repair', x: 0, y: 0, target: p.id } }));
    for (let i = 0; i < 6000 && s.state.winner === -1; i++) s.step(i % 20 === 0 ? mend : []);
    expect(s.state.winner).toBe(-2);
  });
});
