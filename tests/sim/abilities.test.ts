import { describe, expect, it } from 'vitest';
import type { ISim } from '../../src/sim/api.ts';
import { ABILITIES, DOCTRINES, ITEMS, MASTERIES, UNITS } from '../../src/sim/content/index.ts';
import type { SimEvent, Unit } from '../../src/sim/types.ts';
import { putBuilding, putHeroType, putUnit, setup, world } from './helpers.ts';

interface User { unit: string; ability: string; edict?: string; item?: string; mastery?: string }
/** Capacités de classe, puis celles qu'un édit enseigne, puis celles des objets : à l'épée comme à l'arc. */
const users: User[] = [
  ...Object.values(UNITS).flatMap((u) => u.abilities.map((a) => ({ unit: u.id, ability: a }))),
  ...Object.values(DOCTRINES).flatMap((d) => d.mods.flatMap((m) => (m.ability ? m.who!.map((unit) => ({ unit, ability: m.ability!, edict: d.id })) : []))),
  ...Object.entries(MASTERIES).flatMap(([unit, pair]) => pair.map((ability) => ({ unit, ability, mastery: ability }))),
  ...Object.values(ITEMS).flatMap((i) => (i.ability ? ['human_knight', 'human_ranger'].map((unit) => ({ unit, ability: i.ability!, item: i.id })) : [])),
];
const kinds = (u: Unit): string[] => u.effects.map((e) => e.kind);

function spawn(s: ISim, type: string, x: number, y: number, item: string | null = null, mastery: string | null = null): Unit {
  const d = UNITS[type]!;
  return d.role === 'hero' ? putHeroType(s, 0, type, x, y, { level: mastery ? 7 : 5, courage: 100, item, mastery }) : putUnit(s, d.role === 'monster' ? -1 : 0, type, x, y);
}

describe('chaque capacité se déclenche et agit', () => {
  it('toutes les capacités ont un porteur', () => {
    expect(new Set(users.map((u) => u.ability))).toEqual(new Set(Object.keys(ABILITIES)));
  });
  for (const { unit, ability, edict, item, mastery } of users) {
    it(`${unit} : ${ability}${item ? ` (${item})` : edict ? ` (${edict})` : ''}`, () => {
      const a = ABILITIES[ability]!, s = setup(), w = world(s), range = UNITS[unit]!.attack!.range;
      if (edict) s.player(0).doctrines.push(edict);
      const me = spawn(s, unit, 24, 24, item, mastery), mine = UNITS[unit]!.abilities.indexOf(ability);
      const far = a.trigger === 'engage' ? 4.5 : Math.min(range, a.range) > 2 ? Math.min(range, a.range) - 0.6 : 1.1;
      // Deux cibles solides, sans attaque capable de tuer le porteur avant qu'il n'agisse.
      const foes = [0, 1].map((i) => { const u = putHeroType(s, 1, 'human_knight', 24 + far, 24 + i * 0.6, { level: 10 }); u.hp = u.maxHp = 5000; u.thinkAt = 1e6; return u; });
      const friend = UNITS[unit]!.role === 'hero' ? putHeroType(s, 0, 'human_ranger', 23.2, 24.8) : undefined;
      if (friend) { friend.thinkAt = 1e6; friend.activity = 'idle'; friend.hp = a.trigger === 'allyHurt' ? 20 : friend.maxHp; }
      if (a.trigger === 'selfHurt') me.hp = Math.floor(me.maxHp * 0.45);
      const wall = a.trigger === 'enemyBuilding' ? putBuilding(s, 1, 'tower', 25, 23) : undefined;
      if (wall) for (const f of foes) f.hp = 0;
      if (a.trigger === 'corpseNear') w.s.corpses.push({ x: 23, y: 23, at: 0, type: 'mon_wolf' });
      me.activity = 'fight'; me.target = wall ? wall.id : foes[0]!.id; me.thinkAt = 1e6;
      const palace = s.state.buildings.find((b) => b.owner === 0 && b.type.endsWith('_palace'))!;
      let fired: Extract<SimEvent, { t: 'ability' }> | undefined;
      const hpBefore = foes.map((f) => f.hp), log: SimEvent[] = [], purse = me.gold, rich = s.player(1).gold, away = Math.hypot(me.x - palace.x, me.y - palace.y);
      let x0 = me.x;
      for (let i = 0; i < 400 && !fired; i++) {
        x0 = me.x;
        // Seule la capacité étudiée est disponible.
        if (me.hero) { me.hero.abilityCd = UNITS[unit]!.abilities.map((id) => (id === ability ? 0 : 999)); me.hero.extraCd = []; }
        if (a.trigger !== 'selfHurt') me.hp = Math.max(me.hp, Math.floor(me.maxHp * 0.9));
        s.step([]);
        for (const e of s.drainEvents()) { log.push(e); if (e.t === 'ability' && e.src === me.id && e.ability === ability) fired = e; }
      }
      expect(fired, 'jamais déclenchée').toBeDefined();
      const e = a.effect;
      for (const o of a.also ?? []) if (o.k === 'status') expect(kinds(o.on === 'self' ? me : o.on === 'enemy' ? foes[0]! : a.trigger === 'allyHurt' ? friend! : me), o.status).toContain(o.status);
      if (e.k === 'heal') expect(log.some((o) => o.t === 'heal' && friend && o.dst === friend.id) || friend!.hp > 20).toBe(true);
      if (e.k === 'status') expect(kinds(e.on === 'self' ? me : e.on === 'enemy' ? foes[0]! : a.trigger === 'allyHurt' ? friend! : me)).toContain(e.status);
      if (e.k === 'summon') expect(s.state.units.filter((u) => u.type === e.unit && u.owner === 0)).toHaveLength(e.count);
      if (e.k === 'charge') { expect(Math.abs(me.x - x0)).toBeGreaterThan(1); expect(kinds(foes[0]!)).toContain('stun'); expect(foes[0]!.hp).toBeLessThan(hpBefore[0]!); }
      if (e.k === 'damage' || e.k === 'drain') {
        for (let i = 0; i < 12; i++) s.step([]);
        if (wall) expect(wall.hp).toBeLessThan(650 - (item ? 170 : 20)); else expect(foes[0]!.hp).toBeLessThan(hpBefore[0]!);
        if (e.k === 'damage' && e.radius > 0 && !wall) expect(foes[1]!.hp).toBeLessThan(hpBefore[1]!);
      }
      if (e.k === 'steal') { expect(me.gold - purse).toBe(e.gold); expect(s.player(1).gold).toBeLessThan(rich); }
      if (e.k === 'blink') expect(Math.hypot(me.x - palace.x, me.y - palace.y)).toBeLessThan(away - 3);
      for (const o of a.also ?? []) if (o.k === 'damage') { for (let i = 0; i < 12; i++) s.step([]); expect(foes[0]!.hp).toBeLessThan(hpBefore[0]!); }
      if (me.hero) expect(mine >= 0 ? me.hero.abilityCd[mine] : me.hero.extraCd.find((c) => c[0] === ability)?.[1]).toBeGreaterThan(0);
      if (me.hero) expect(s.heroAbilities(me.id)).toContain(ability);
    });
  }
  it('un héros trop novice n’a pas encore sa capacité', () => {
    const s = setup(), me = putHeroType(s, 0, 'human_knight', 24, 24, { level: 1, courage: 100 });
    const f = putHeroType(s, 1, 'human_knight', 28, 24); f.hp = f.maxHp = 5000; f.thinkAt = 1e6;
    me.activity = 'fight'; me.target = f.id;
    let used = false;
    for (let i = 0; i < 200; i++) { me.hp = 60; s.step([]); used ||= s.drainEvents().some((e) => e.t === 'ability' && e.src === me.id); }
    expect(used).toBe(false);
  });
});
