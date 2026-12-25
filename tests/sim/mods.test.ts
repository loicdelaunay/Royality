/** Chaque modificateur, chaque édit et chaque objet change quelque chose de mesurable dans une vraie partie. */
import { afterAll, describe, expect, it } from 'vitest';
import type { ISim } from '../../src/sim/api.ts';
import { ADDITIVE_MODS, BUILDINGS, DOCTRINES, HEROES_BY_RACE, ITEMS, RULES, SPELLS, UNITS } from '../../src/sim/content/index.ts';
import { damageUnit } from '../../src/sim/systems/combat.ts';
import { killUnit } from '../../src/sim/systems/death.ts';
import { flagScore } from '../../src/sim/systems/heroWishes.ts';
import { perceive } from '../../src/sim/systems/heroThink.ts';
import { advanceSite, workOn } from '../../src/sim/systems/kingdom.ts';
import { proclaim } from '../../src/sim/systems/legends.ts';
import { castSpell } from '../../src/sim/systems/spells.ts';
import { bMaxHp } from '../../src/sim/systems/stats.ts';
import type { BuildingRole, Command, Mod, ModKey, RaceId, SimEvent, Unit } from '../../src/sim/types.ts';
import { flatMap, order, putBuilding, putHeroType, putUnit, run, setup, world, type Setup } from './helpers.ts';

/** Ce que l'on applique avant de mesurer : un édit, ou un objet porté par le héros étudié. */
interface Case { race: RaceId; who: string | undefined; edict?: string; item?: string }
const start = (c: Case, o: Setup = {}): ISim => {
  const s = setup({ legends: false, races: [c.race, 'human'], ...o });
  if (c.edict) proclaim(world(s), 0, c.edict);
  return s;
};
const classOf = (c: Case): string => c.who ?? HEROES_BY_RACE[c.race][0]!;
const roleOf = (c: Case, other: BuildingRole): BuildingRole => (c.who as BuildingRole | undefined) ?? other;
/** Le héros étudié, immobile et sans volonté. */
function bearer(s: ISim, c: Case, x = 24, y = 24): Unit {
  const u = putHeroType(s, 0, classOf(c), x, y, { abilityCd: [9e6, 9e6], extraCd: c.item && ITEMS[c.item]!.ability ? [[ITEMS[c.item]!.ability!, 9e6]] : [], item: c.item ?? null });
  u.thinkAt = 1e6;
  return u;
}
function dummy(s: ISim, x: number, y: number): Unit { const u = putHeroType(s, 1, 'human_cleric', x, y); u.hp = u.maxHp = 1e6; u.thinkAt = 1e6; u.hero!.abilityCd = [9e6, 9e6]; return u; }
/** Les civils ne viennent pas brouiller la mesure, et personne ne prend d'initiative. */
const alone = (s: ISim): void => { for (const u of s.state.units) if (u.hero) u.thinkAt = 1e6; else if (/_(collector|builder|guard|caravan)$/.test(u.type)) u.hp = 0; };
/** Ce que cet ordre a coûté. */
function bill(s: ISim, cmd: Command): number {
  const was = s.player(0).stats.goldSpent;
  expect(order(s, 0, cmd).filter((e) => e.t === 'rejected')).toEqual([]);
  return s.player(0).stats.goldSpent - was;
}
const sum = (e: SimEvent[]): number => e.reduce((n, o) => n + (o.t === 'gold' && o.slot === 0 ? o.amount : 0), 0);

function duel(c: Case, ticks = 1200): { dealt: number; healed: number } {
  const s = start(c), u = bearer(s, c), far = (UNITS[u.type]!.attack!.range > 2 ? 4 : 1), foe = dummy(s, 24 + far, 24);
  u.activity = 'fight'; u.target = foe.id; u.hp = 1; u.maxHp = 1e6;
  run(s, ticks, alone);
  return { dealt: 1e6 - foe.hp, healed: u.hp - 1 };
}
const income = (c: Case, role: BuildingRole): number => {
  const s = start(c);
  if (role === 'palace') { run(s, 600, alone); return s.player(0).stats.goldEarned; }
  const b = putBuilding(s, 0, role, 16, 8);
  run(s, 600, alone);
  return b.gold;
};

/** Premier sort de zone, sans sanctuaire. */
const firstSpell = (race: RaceId): string => Object.keys(SPELLS).find((k) => k.startsWith(race) && SPELLS[k]!.sanctum === 0 && SPELLS[k]!.aim === 'area')!;

type Sense = 'factor' | 'add' | 'more';
const PROBES: Record<ModKey, [Sense, (c: Case) => number]> = {
  tax: ['factor', (c) => { const s = start(c), u = s.state.units.find((o) => o.owner === 0 && o.type.endsWith('_collector'))!; world(s).leave(u); u.gold = 1000; u.activity = 'deliver'; return sum(run(s, 60)); }],
  income: ['factor', (c) => income(c, roleOf(c, 'palace'))],
  caravan: ['factor', (c) => { const s = start(c, { map: flatMap(48, { deposits: [{ x: 40, y: 8 }] }) }); putBuilding(s, 0, 'unique', 13, 8); putBuilding(s, 0, 'post', 40, 8); let g = 0; run(s, 500, () => { for (const u of s.state.units) if (u.type.endsWith('_caravan')) g = Math.max(g, u.gold); }); return g; }],
  forest: ['factor', (c) => { const s = start(c, { map: flatMap(48, {}, (t, w) => { for (let y = 12; y < 16; y++) for (let x = 4; x < 14; x++) t[y * w + x] = 5; }) }); run(s, 600, alone); return s.player(0).stats.goldEarned - 140; }],
  soul: ['factor', (c) => { const s = start(c), w = world(s); putBuilding(s, 0, 'unique', 16, 8); for (let i = 0; i < 100; i++) killUnit(w, putUnit(s, -1, 'mon_rat', 18, 14), -1, 0); return sum(s.drainEvents()); }],
  shopPrice: ['factor', (c) => { const s = start(c), m = putBuilding(s, 0, 'market', 22, 20); s.player(0).research.push('trinkets'); const u = bearer(s, c, 23, 25); u.gold = 1000; u.activity = 'buyGear'; u.target = m.id; run(s, 60); return 1000 - u.gold; }],
  heroGold: ['factor', (c) => { const s = start(c), u = bearer(s, c); const m = putUnit(s, -1, 'mon_dragon', 25, 24); s.step([]); killUnit(world(s), m, 0, u.id); return u.gold; }],
  goldPerMinute: ['add', (c) => { const s = start(c); bearer(s, c); run(s, 600, alone); return s.player(0).stats.goldEarned; }],
  buildCost: ['factor', (c) => { const s = start(c), type = `${c.race}_${roleOf(c, 'guild1')}`, paid = bill(s, { t: 'build', type, x: 13, y: 8 }); expect(paid).toBe(s.priceOf(0, 'build', type)); s.building(s.player(0).palace)!.level = 2; return paid + bill(s, { t: 'upgrade', id: putBuilding(s, 0, 'market', 13, 14).id }); }],
  buildTime: ['factor', (c) => { const s = start(c), w = world(s), b = w.addBuilding(`${c.race}_${roleOf(c, 'guild1')}`, 0, 13, 8, false); advanceSite(w, b, 50); return 1 / b.progress; }],
  recruitCost: ['factor', (c) => { const s = start(c), b = putBuilding(s, 0, `guild${HEROES_BY_RACE[c.race].indexOf(classOf(c)) + 1}` as BuildingRole, 13, 8); return bill(s, { t: 'recruit', id: b.id }); }],
  recruitTime: ['factor', (c) => { const s = start(c), b = putBuilding(s, 0, 'guild1', 13, 8); order(s, 0, { t: 'recruit', id: b.id }); return b.queue[0]!.ticksTotal; }],
  houses: ['add', (c) => { const s = start(c, { map: flatMap(64) }); run(s, 3400); return s.state.buildings.filter((b) => b.owner === 0 && b.type.endsWith('_house')).length; }],
  collectors: ['add', (c) => { const s = start(c); run(s, 900); return s.state.units.filter((u) => u.owner === 0 && u.type.endsWith('_collector')).length; }],
  guards: ['add', (c) => { const s = start(c); run(s, 1600); return s.state.units.filter((u) => u.owner === 0 && u.type.endsWith('_guard')).length; }],
  grow: ['factor', (c) => { const s = start({ ...c, race: 'elf' }), b = putBuilding(s, 0, 'guild1', 13, 8); s.building(s.player(0).palace)!.level = 2; let n = 0; while (b.level === 1 && n < 9000) { s.step([]); n++; } return 1 / n; }],
  hp: ['factor', (c) => bearer(start(c), c).maxHp],
  dmg: ['factor', (c) => duel(c).dealt],
  armor: ['add', (c) => { const s = start(c), u = bearer(s, c); u.hp = u.maxHp = 1e6; return (1e8 / damageUnit(world(s), u, 1e5, 'blade', -1, 0) / 1e3 - 1) * 100 / 6; }],
  resist: ['add', (c) => { const s = start(c), u = bearer(s, c); u.hp = u.maxHp = 1e6; return (1e8 / damageUnit(world(s), u, 1e5, 'magic', -1, 0) / 1e3 - 1) * 100 / 6; }],
  speed: ['factor', (c) => { const s = start(c), u = bearer(s, c, 10, 24); u.activity = 'explore'; u.dx = 40.5; u.dy = 24.5; run(s, 60); return u.x - 10; }],
  haste: ['factor', (c) => duel(c).dealt],
  range: ['add', (c) => { const s = start(c), u = bearer(s, c, 10, 24), foe = dummy(s, 30, 24); u.activity = 'fight'; u.target = foe.id; for (let i = 0; i < 300; i++) { alone(s); s.step([]); if (s.drainEvents().some((e) => e.t === 'attack' && e.src === u.id)) return foe.x - u.x; } return 0; }],
  vsBuilding: ['factor', (c) => { const s = start(c), u = bearer(s, c), b = putBuilding(s, 1, 'guild1', UNITS[u.type]!.attack!.range > 2 ? 27 : 25, 23); u.activity = 'fight'; u.target = b.id; b.hp = 1e6; run(s, 1200, alone); return 1e6 - b.hp; }],
  lifesteal: ['add', (c) => { const d = duel(c); return d.healed / d.dealt; }],
  regen: ['add', (c) => { const s = start(c), u = bearer(s, c); u.hp = 1; u.maxHp = 1e4; u.activity = 'idle'; run(s, 1000); return (u.hp - 1) / 100; }],
  xp: ['factor', (c) => { const s = start(c), u = bearer(s, c); const m = putUnit(s, -1, 'ink_boss', 25, 24); s.step([]); killUnit(world(s), m, 0, u.id); return u.hero!.xp; }],
  startLevel: ['add', (c) => { const s = start(c), b = putBuilding(s, 0, 'guild1', 13, 8); order(s, 0, { t: 'recruit', id: b.id }); run(s, 400); return s.state.units.find((u) => u.owner === 0 && u.hero)!.hero!.level; }],
  capacity: ['add', (c) => { const s = start(c); return s.guildRoster(putBuilding(s, 0, 'guild1', 13, 8).id).capacity; }],
  flagPull: ['more', (c) => { const s = start(c), u = bearer(s, c), b = putBuilding(s, 1, 'guild1', 30, 23); order(s, 0, { t: 'flag', kind: 'attack', x: 0, y: 0, target: b.id, gold: 200 }); return flagScore(perceive(world(s), u), s.state.flags[0]!)!; }],
  ability: ['more', (c) => { const s = start(c); return s.heroAbilities(bearer(s, c).id).length; }],
  towerDmg: ['factor', (c) => { const s = start(c), role = roleOf(c, 'tower'); putBuilding(s, 0, role, 23, 23); const foe = dummy(s, 28, 24); run(s, 1500, alone); return 1e6 - foe.hp; }],
  towerRange: ['add', (c) => { const s = start(c), b = putBuilding(s, 0, 'tower', 23, 23), foe = dummy(s, 44, 24); for (let x = 44; x > 25; x -= 0.05) { foe.x = x; foe.px = x; b.cooldown = 0; s.step([]); s.step([]); if (s.drainEvents().some((e) => e.t === 'attack' && e.src === b.id)) return x - 24; } return 0; }],
  buildingHp: ['factor', (c) => { const s = start(c), b = putBuilding(s, 0, roleOf(c, 'guild1'), 13, 8); return bMaxHp(b); }],
  repair: ['factor', (c) => { const s = start(c), w = world(s), b = putBuilding(s, 0, 'guild1', 13, 8); b.hp = 100; s.step([]); const was = b.hp; for (let i = 0; i < 100; i++) { w.siteWork.clear(); workOn(w, b); } return b.hp - was; }],
  spellCost: ['factor', (c) => { const s = start(c); s.state.corpses.push({ x: 9, y: 9, at: 0, type: 'mon_rat' }); return bill(s, { t: 'cast', spell: firstSpell(c.race), x: 9, y: 9, target: 0 }); }],
  spellCooldown: ['factor', (c) => { const s = start(c), spell = firstSpell(c.race); s.state.corpses.push({ x: 9, y: 9, at: 0, type: 'mon_rat' }); bill(s, { t: 'cast', spell, x: 9, y: 9, target: 0 }); return s.player(0).spellReady[spell]!; }],
  spellPower: ['factor', (c) => { const s = start(c), w = world(s), foe = dummy(s, 24, 24), b = putBuilding(s, 0, 'guild1', 13, 8), u = putHeroType(s, 0, 'human_mage', 34, 24); u.hp = 1; u.maxHp = 1e4; b.hp = 1; s.step([]); castSpell(w, 0, SPELLS['human_judgement']!, 24, 24, 0); castSpell(w, 0, SPELLS['human_heal']!, 34, 24, 0); const hurt = 1e6 - foe.hp, healed = u.hp - 1, was = b.hp; castSpell(w, 0, SPELLS['dwarf_repair']!, 0, 0, b.id); castSpell(w, 0, SPELLS['elf_thorns']!, 24, 24, 0); return hurt + healed + Math.min(450 * 2, b.hp - was) + s.state.zones[0]!.mag; }],
  spellRadius: ['add', (c) => { const s = start(c); castSpell(world(s), 0, SPELLS['human_judgement']!, 24, 24, 0); const e = s.drainEvents().find((o) => o.t === 'spell')!; return e.t === 'spell' ? e.radius : 0; }],
  summonTime: ['factor', (c) => { const s = start(c); castSpell(world(s), 0, SPELLS['dwarf_golem']!, 24, 24, 0); return s.state.units.find((u) => u.type === 'sum_golem')!.expireAt; }],
  resCost: ['factor', (c) => { const s = start(c), u = bearer(s, { ...c, item: undefined }); u.hero!.level = 5; killUnit(world(s), u, 1, 0); s.step([]); return bill(s, { t: 'resurrect', hero: u.id }); }],
  resTime: ['factor', (c) => { const s = start(c), u = bearer(s, { ...c, item: undefined }); killUnit(world(s), u, 1, 0); s.step([]); order(s, 0, { t: 'resurrect', hero: u.id }); return s.state.buildings.flatMap((b) => b.queue)[0]!.ticksTotal; }],
  raise: ['add', (c) => { const s = start(c), w = world(s), u = bearer(s, c); let n = 0; for (let i = 0; i < 3000; i++) { killUnit(w, putUnit(s, -1, 'mon_rat', 30, 30), 0, u.id); n += s.drainEvents().some((e) => e.t === 'unitSpawned' && e.type === 'sum_skeleton') ? 1 : 0; s.state.units.length = 0; s.state.corpses = []; w.units.clear(); w.units.set(u.id, u); } return n / 3000; }],
};

let count = 0;
const made: string[] = [];
/** Édit d'essai : n'importe quel modificateur, sur n'importe quelle race. */
function sample(race: RaceId, mod: Mod): string {
  const id = `essai_${count++}`;
  DOCTRINES[id] = { id, race, branch: 'war', row: 1, alt: null, cost: 100, ticks: 10, palace: 1, mods: [mod] };
  made.push(id);
  return id;
}
afterAll(() => { for (const id of made) delete DOCTRINES[id]; });

const RACE_FOR: Partial<Record<ModKey, RaceId>> = { forest: 'elf', grow: 'elf', soul: 'undead', caravan: 'human' };
const VALUE: Partial<Record<ModKey, number>> = {
  shopPrice: -0.25, buildCost: -0.2, buildTime: -0.25, recruitCost: -0.25, recruitTime: -0.3, spellCost: -0.25, spellCooldown: -0.25, resCost: -0.4, resTime: -0.4,
  houses: 2, collectors: 2, guards: 2, capacity: 2, armor: 4, resist: 5, range: 2, lifesteal: 0.2, regen: 1.3, towerRange: 1.5, spellRadius: 0.4, raise: 0.1, startLevel: 2, goldPerMinute: 90, ability: 1,
};
function check(k: ModKey, v: number, base: number, now: number): void {
  const [sense] = PROBES[k];
  expect(base, 'mesure de référence').toBeGreaterThanOrEqual(0);
  if (sense === 'more') { expect(now).toBeGreaterThan(base); return; }
  if (sense === 'add') { const close = k === 'raise' ? 0.025 : k === 'regen' ? 0.02 : k === 'lifesteal' ? 0.03 : k === 'range' || k === 'towerRange' ? 0.35 : k === 'goldPerMinute' ? 1.01 : 0.12; expect(Math.abs(now - base - v)).toBeLessThanOrEqual(close); return; }
  expect(now / base).toBeGreaterThan((1 + v) * 0.93);
  expect(now / base).toBeLessThan((1 + v) * 1.07);
}
/** Les édits peuvent en combiner plusieurs qui jouent sur la même mesure (cadence et dégâts) : on ne juge alors que le sens. */
function moves(k: ModKey, v: number, base: number, now: number): void {
  if (PROBES[k][0] !== 'more' && !ADDITIVE_MODS.has(k) && v < 0) expect(now).toBeLessThan(base); else expect(now).toBeGreaterThan(base);
}

describe('chaque modificateur agit où il doit, et de combien il faut', () => {
  for (const k of Object.keys(PROBES) as ModKey[]) {
    it(k, () => {
      const race = RACE_FOR[k] ?? 'human', v = VALUE[k] ?? 0.4, hero = HEROES_BY_RACE[race][1]!;
      const who = k === 'range' || k === 'ability' ? hero : undefined;
      const mod: Mod = { k, v, ...(who ? { who: [who] } : {}), ...(k === 'ability' ? { ability: 'miracle' } : {}) };
      const base = PROBES[k][1]({ race, who }), now = PROBES[k][1]({ race, who, edict: sample(race, mod) });
      check(k, v, base, now);
    });
  }
  it('`who` limite l’effet à ceux qu’il nomme', () => {
    const id = sample('human', { k: 'hp', v: 0.5, who: ['human_mage'] }), s = start({ race: 'human', who: undefined, edict: id });
    expect(putHeroType(s, 0, 'human_mage', 24, 24).maxHp).toBe(108);
    expect(putHeroType(s, 0, 'human_knight', 24, 24).maxHp).toBe(147);
    expect(putHeroType(s, 1, 'human_mage', 24, 24).maxHp).toBe(72);
    expect(s.realmMod(0, 'hp')).toBe(1); expect(s.realmMod(0, 'hp', 'human_mage')).toBe(1.5);
    const t = sample('human', { k: 'income', v: 0.5, who: ['post'] }), m = start({ race: 'human', who: undefined, edict: t }), at = m.incomePerMinute(0);
    putBuilding(m, 0, 'market', 16, 8);
    expect(m.incomePerMinute(0) - at).toBe(Math.round(BUILDINGS['human_market']!.income![0]! * RULES.humanTaxBonus));
  });
  it('plusieurs modificateurs se multiplient, ou s’ajoutent selon la clé', () => {
    const s = start({ race: 'human', who: undefined });
    for (const v of [0.2, 0.5]) proclaim(world(s), 0, sample('human', { k: 'dmg', v }));
    for (const v of [2, 3]) proclaim(world(s), 0, sample('human', { k: 'armor', v }));
    expect(s.realmMod(0, 'dmg')).toBeCloseTo(1.8); expect(s.realmMod(0, 'armor')).toBe(5);
    const u = putHeroType(s, 0, 'human_knight', 24, 24, { item: 'mirror_shield' });
    expect(s.heroMod(u.id, 'armor')).toBe(5 + ITEMS['mirror_shield']!.mods.find((m) => m.k === 'armor')!.v);
    expect(s.heroMod(u.id, 'dmg')).toBeCloseTo(1.8);
  });
  it('force, puissance et revenu affichés en tiennent compte', () => {
    const plain = start({ race: 'human', who: undefined }), s = start({ race: 'human', who: undefined });
    for (const o of [plain, s]) { putHeroType(o, 0, 'human_knight', 24, 24); putBuilding(o, 0, 'market', 16, 8); putBuilding(o, 0, 'tower', 16, 14); }
    proclaim(world(s), 0, sample('human', { k: 'dmg', v: 0.4 })); proclaim(world(s), 0, sample('human', { k: 'towerDmg', v: 0.8 }));
    const p = s.power(0);
    expect(p).toBeGreaterThan(plain.power(0) * 1.1);
    proclaim(world(s), 0, sample('human', { k: 'hp', v: 0.5 }));
    expect(s.power(0)).toBeGreaterThan(p);
    proclaim(world(s), 0, sample('human', { k: 'tax', v: 0.5 }));
    expect(s.incomePerMinute(0)).toBeGreaterThan(plain.incomePerMinute(0) + 20);
    const u = putHeroType(s, 0, 'human_knight', 24, 24, { item: 'golden_goose' }), before = s.incomePerMinute(0);
    u.hp = 0;
    expect(before - s.incomePerMinute(0)).toBe(110);
  });
});

const EDICTS = Object.values(DOCTRINES).filter((d) => !d.id.startsWith('essai_'));
describe('chaque édit tient toutes ses promesses', () => {
  const memo = new Map<string, number>();
  for (const d of EDICTS) it(d.id, () => {
    for (const m of d.mods) for (const who of m.who ?? [undefined]) {
      const c: Case = { race: d.race, who }, key = `${d.race}/${m.k}/${who}`;
      if (!memo.has(key)) memo.set(key, PROBES[m.k][1](c));
      moves(m.k, m.v, memo.get(key)!, PROBES[m.k][1]({ ...c, edict: d.id }));
    }
  });
});
describe('chaque objet tient toutes ses promesses', () => {
  for (const i of Object.values(ITEMS)) for (const who of ['human_knight', 'human_ranger']) it(`${i.id} (${who})`, () => {
    for (const m of i.mods) moves(m.k, m.v, PROBES[m.k][1]({ race: 'human', who }), PROBES[m.k][1]({ race: 'human', who, item: i.id }));
    const s = start({ race: 'human', who }), u = putHeroType(s, 0, who, 24, 24, { item: i.id });
    expect(s.heroAbilities(u.id)).toEqual([...UNITS[who]!.abilities, ...(i.ability ? [i.ability] : [])]);
  });
});
