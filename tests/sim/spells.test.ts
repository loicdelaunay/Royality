import { describe, expect, it } from 'vitest';
import type { ISim } from '../../src/sim/api.ts';
import { BUILDINGS, SPELLS } from '../../src/sim/content/index.ts';
import type { RaceId, SimEvent, Unit } from '../../src/sim/types.ts';
import { order, putBuilding, putHeroType, putUnit, run, setup, world } from './helpers.ts';

/** Scène : un sanctuaire de niveau 2, trois alliés blessés et trois ennemis coriaces côte à côte. */
function stage(race: RaceId): { s: ISim; ally: Unit[]; foe: Unit[] } {
  const s = setup({ races: [race, 'human'], gold: 9000 });
  putBuilding(s, 0, 'sanctum', 13, 13, 2);
  const freeze = (u: Unit): Unit => { u.thinkAt = 1e6; u.activity = 'idle'; return u; };
  const ally = [0, 1, 2].map((i) => freeze(putHeroType(s, 0, 'human_knight', 24 + i * 0.7, 24)));
  const foe = [0, 1, 2].map((i) => freeze(putHeroType(s, 1, 'human_knight', 34 + i * 0.7, 24, { level: 10 })));
  s.step([]);
  return { s, ally, foe };
}
const cast = (s: ISim, spell: string, x: number, y: number, target = 0): SimEvent[] => {
  const e = order(s, 0, { t: 'cast', spell, x, y, target });
  expect(e.filter((o) => o.t === 'rejected')).toEqual([]);
  expect(e.some((o) => o.t === 'spell' && o.spell === spell)).toBe(true);
  return e;
};
const kinds = (u: Unit): string[] => u.effects.map((e) => e.kind);

describe('chaque sort a un effet mesurable', () => {
  for (const sp of Object.values(SPELLS)) {
    it(sp.id, () => {
      const { s, ally, foe } = stage(sp.race);
      const gold = s.player(0).gold, e = sp.effect;
      const A = [24.7, 24] as const, F = [34.7, 24] as const;
      switch (e.k) {
        case 'heal': {
          for (const u of ally) u.hp = 30;
          cast(s, sp.id, ...A);
          for (const u of ally) expect(u.hp).toBe(30 + e.amount);
          break;
        }
        case 'damage': {
          const b = putBuilding(s, 1, 'tower', 33, 25), hp = foe.map((u) => u.hp);
          s.step([]);
          cast(s, sp.id, ...F, sp.aim === 'unit' ? foe[0]!.id : 0);
          expect(foe[0]!.hp).toBeLessThan(hp[0]!);
          if (sp.radius > 0) {
            expect(foe.every((u, i) => u.hp < hp[i]!)).toBe(true);
            expect(b.hp).toBeLessThan(BUILDINGS[b.type]!.hp[0]!);
          }
          expect(ally.every((u) => u.hp === u.maxHp)).toBe(true);
          break;
        }
        case 'status': {
          const list = e.on === 'ally' ? ally : foe;
          cast(s, sp.id, ...((e.on === 'ally' ? A : F) as [number, number]));
          for (const u of list) expect(kinds(u)).toContain(e.status);
          run(s, e.ticks + 12);
          for (const u of list) expect(kinds(u)).not.toContain(e.status);
          break;
        }
        case 'zone': {
          const b = putBuilding(s, 1, 'tower', 33, 25), hp = foe[0]!.hp;
          s.step([]);
          for (const u of ally) u.hp = 50;
          cast(s, sp.id, ...((sp.side === 'ally' ? A : F) as [number, number]));
          expect(s.state.zones).toHaveLength(1);
          run(s, 21);
          if (e.zone === 'heal') expect(ally[0]!.hp).toBeGreaterThanOrEqual(50 + 2 * e.mag);
          else if (e.zone === 'fog') expect(kinds(ally[0]!)).toContain('cloak');
          else expect(foe[0]!.hp).toBeLessThan(hp);
          if (e.zone === 'quake') expect(b.hp).toBeLessThan(BUILDINGS[b.type]!.hp[0]! - 40);
          if (e.zone === 'thorns' || e.zone === 'quake') expect(kinds(foe[0]!)).toContain('slow');
          run(s, e.ticks);
          expect(s.state.zones).toHaveLength(0);
          break;
        }
        case 'summon': case 'raise': {
          if (e.k === 'raise') for (let i = 0; i < 6; i++) world(s).s.corpses.push({ x: 24 + i * 0.3, y: 25, at: s.state.tick, type: 'human_knight' });
          cast(s, sp.id, ...A);
          const mine = (): Unit[] => s.state.units.filter((u) => u.type === e.unit && u.owner === 0);
          expect(mine()).toHaveLength(e.k === 'raise' ? e.max : e.count);
          if (e.k === 'raise') expect(s.state.corpses).toHaveLength(2);
          for (const u of foe) u.hp = 0;
          run(s, e.ticks + 2);
          expect(mine()).toHaveLength(0);
          break;
        }
        case 'recall': {
          cast(s, sp.id, ...A);
          for (const u of ally) expect(Math.abs(u.x - 8) + Math.abs(u.y - 8)).toBeLessThan(10);
          break;
        }
        case 'repair': {
          const b = putBuilding(s, 0, 'tower', 24, 26); b.hp = 100;
          s.step([]);
          cast(s, sp.id, 25, 27, b.id);
          expect(b.hp).toBeGreaterThanOrEqual(100 + e.amount);
          break;
        }
        case 'reveal': {
          const t = setup({ races: [sp.race, 'human'], fog: true });
          expect(t.isVisible(0, 36, 36)).toBe(false);
          order(t, 0, { t: 'cast', spell: sp.id, x: 36, y: 36, target: 0 });
          run(t, 6);
          expect(t.isVisible(0, 36, 36)).toBe(true);
          run(t, e.ticks + 6);
          expect(t.isVisible(0, 36, 36)).toBe(false);
          expect(t.visibility(0)[36 * 48 + 36]).toBe(1);
          return;
        }
      }
      // Payé, compté, et en recharge.
      expect(s.player(0).stats.spellsCast).toBe(1);
      expect(s.player(0).stats.goldSpent).toBe(sp.cost);
      expect(s.player(0).gold).toBeLessThan(gold + s.player(0).stats.goldEarned - sp.cost + 1);
      expect(s.player(0).spellReady[sp.id]).toBeGreaterThan(0);
    });
  }
});

describe('sorts refusés', () => {
  const reason = (e: SimEvent[]): string | null => { const r = e.find((o) => o.t === 'rejected'); return r?.t === 'rejected' ? r.reason : null; };
  it('sanctuaire, recharge, or, race, brouillard, cible', () => {
    const s = setup({ fog: true, gold: 1000 });
    const go = (spell: string, x: number, y: number, target = 0): string | null => reason(order(s, 0, { t: 'cast', spell, x, y, target }));
    expect(go('human_bless', 9, 9)).toBe('requirement');
    expect(go('elf_wind', 9, 9)).toBe('invalid');
    expect(go('human_heal', 40, 40)).toBe('fog');
    expect(go('human_heal', 500, 40)).toBe('target');
    expect(go('human_heal', 9, 12)).toBeNull();
    expect(go('human_heal', 9, 12)).toBe('cooldown');
    s.player(0).gold = 10;
    expect(go('human_eye', 9, 9)).toBe('gold');
  });
  it('filtres de cible : drain sur ennemi, réparation sur bâtiment ami abîmé, relever sans cadavre', () => {
    const s = setup({ races: ['undead', 'dwarf'] });
    const own = putHeroType(s, 0, 'undead_ghoul', 24, 24), wolf = putUnit(s, -1, 'mon_wolf', 26, 24);
    expect(s.canCastAt(0, 'undead_drain', 0, 0, own.id)).toMatchObject({ ok: false, reason: 'target' });
    expect(s.canCastAt(0, 'undead_drain', 0, 0, 9999)).toMatchObject({ ok: false, reason: 'target' });
    expect(s.canCastAt(0, 'undead_drain', 0, 0, wolf.id)).toEqual({ ok: true });
    expect(s.canCastAt(0, 'undead_raise', 24, 24, 0)).toMatchObject({ ok: false, reason: 'target' });
    const p = s.building(s.player(1).palace)!;
    expect(s.canCastAt(1, 'dwarf_repair', 0, 0, p.id)).toMatchObject({ ok: false, reason: 'target' });
    p.hp -= 500;
    expect(s.canCastAt(1, 'dwarf_repair', 0, 0, p.id)).toEqual({ ok: true });
    expect(s.canCastAt(1, 'dwarf_repair', 0, 0, s.player(0).palace)).toMatchObject({ ok: false, reason: 'target' });
  });
});
