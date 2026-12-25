import { describe, expect, it } from 'vitest';
import { RULES, siegeFervor } from '../../src/sim/content/index.ts';
import { damageBuilding } from '../../src/sim/systems/combat.ts';
import type { SimEvent } from '../../src/sim/types.ts';
import { flatMap, putBuilding, putHero, putUnit, run, setup, until, world } from './helpers.ts';

describe('défenses', () => {
  it('le palais et ses gardes abattent un intrus, puis les gardes réapparaissent', () => {
    const s = setup({ races: ['dwarf', 'human'] }), o = putUnit(s, -1, 'mon_goblin', 15, 12); o.activity = 'raid'; o.target = s.player(0).palace;
    until(s, 300, () => !s.unit(o.id));
    const guards = (): number => s.state.units.filter((u) => u.type === 'dwarf_guard').length;
    const g = s.state.units.find((u) => u.type === 'dwarf_guard')!;
    g.expireAt = s.state.tick + 1; run(s, 3);
    expect(guards()).toBe(1);
    until(s, 520, () => guards() === 2);
  });
  it('une tour tire sur l’ennemi visible, jamais sur un ami ni un camouflé lointain', () => {
    const s = setup(), t = putBuilding(s, 0, 'tower', 20, 20), friend = putHero(s, 0, 0, 23, 24), foe = putHero(s, 1, 0, 25, 21);
    friend.thinkAt = foe.thinkAt = 1e6;
    foe.effects.push({ kind: 'cloak', mag: 1, until: 40, src: 1 });
    const early = run(s, 30).filter((e: SimEvent) => e.t === 'attack' && e.src === t.id);
    expect(early).toEqual([]);
    run(s, 60);
    expect(foe.hp).toBeLessThan(foe.maxHp);
    expect(friend.hp).toBe(friend.maxHp);
  });
  it('le Grand Canon nain éclabousse les groupes et entame les murs', () => {
    const s = setup({ races: ['dwarf', 'human'], map: flatMap(64) }), c = putBuilding(s, 0, 'unique', 20, 20), wall = putBuilding(s, 1, 'tower', 28, 20);
    run(s, 80);
    expect(wall.hp).toBeLessThan(700);
    const foes = [0, 1, 2].map((i) => { const u = putHero(s, 1, 0, 22 + i * 0.7, 28, { level: 8 }); u.thinkAt = 1e6; return u; });
    run(s, 90);
    expect(foes.every((u) => u.hp < u.maxHp)).toBe(true);
    expect(c.hp).toBe(1260);
  });
  it('alliés : ni tir ami, ni dégâts de zone, et on se défend l’un l’autre', () => {
    const s = setup({ races: ['human', 'dwarf', 'undead'], teams: [0, 0, 1], map: flatMap(48, { starts: [{ x: 8, y: 8 }, { x: 40, y: 8 }, { x: 24, y: 40 }] }) });
    const a = putHero(s, 0, 0, 24, 24, { loyalty: 90 }), b = putHero(s, 1, 3, 26, 24), foe = putHero(s, 2, 0, 25, 27, { level: 3 });
    foe.hp = foe.maxHp = 900;
    const start = [a.hp, b.hp];
    let friendly = 0;
    for (let i = 0; i < 200; i++) { s.step([]); for (const e of s.drainEvents()) if (e.t === 'attack' && ((e.src === a.id && e.dst === b.id) || (e.src === b.id && e.dst === a.id))) friendly++; }
    expect(friendly).toBe(0);
    expect(foe.hp).toBeLessThan(900);
    expect([a.hp, b.hp]).not.toEqual(start);
  });
  it('la ferveur de siège use les murs des royaumes avec le temps, jamais du fait des monstres', () => {
    const hit = (tick: number, by: number): number => {
      const s = setup(), b = putBuilding(s, 0, 'market', 20, 20);
      s.state.tick = tick;
      const before = b.hp;
      damageBuilding(world(s), b, 100, 'blunt', by, 0);
      return before - b.hp;
    };
    const late = RULES.siegeFrom + 6000, end = RULES.siegeFrom + 600000;
    expect(hit(RULES.siegeFrom, 1)).toBe(hit(0, 1));
    expect(Math.abs(hit(late, 1) - hit(0, 1) * siegeFervor(late))).toBeLessThanOrEqual(2);
    expect(siegeFervor(end)).toBe(RULES.siegeMax);
    expect(hit(late, -1)).toBe(hit(0, -1));
  });
});
