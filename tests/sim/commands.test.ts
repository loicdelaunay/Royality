import { describe, expect, it } from 'vitest';
import type { ISim } from '../../src/sim/api.ts';
import { BUILDINGS, RULES, UNITS } from '../../src/sim/content/index.ts';
import type { Command, RejectReason, SimEvent } from '../../src/sim/types.ts';
import { flatMap, order, putBuilding, putHero, putUnit, run, setup, until, world } from './helpers.ts';

const why = (e: SimEvent[]): RejectReason | null => { const r = e.find((o) => o.t === 'rejected'); return r?.t === 'rejected' ? r.reason : null; };
const refused = (s: ISim, slot: number, cmd: Command, reason: RejectReason): void => {
  const gold = s.player(slot).gold, h = s.state.nextId;
  expect(why(order(s, slot, cmd))).toBe(reason);
  // Le palais verse son revenu chaque seconde : on tolère cette seule variation.
  expect(s.player(slot).gold - gold).toBeGreaterThanOrEqual(0);
  expect(s.player(slot).gold - gold).toBeLessThan(10);
  expect(s.state.nextId).toBe(h);
};
const accepted = (s: ISim, slot: number, cmd: Command): SimEvent[] => { const e = order(s, slot, cmd); expect(why(e)).toBeNull(); return e; };
const G1 = 'human_guild1';

describe('construction', () => {
  it('pose un chantier payé, monté par les bâtisseurs', () => {
    const s = setup();
    const e = accepted(s, 0, { t: 'build', type: G1, x: 13, y: 8 });
    const b = s.state.buildings.find((o) => o.type === G1)!;
    expect(b.progress).toBeLessThan(1);
    expect(s.player(0).gold).toBeLessThan(5000 - BUILDINGS[G1]!.cost + 5);
    expect(e.some((o) => o.t === 'buildingPlaced' && o.id === b.id)).toBe(true);
    expect(s.buildingAt(14, 9)?.id).toBe(b.id);
    const t = until(s, 900, () => b.progress >= 1);
    // Deux bâtisseurs : plus vite que la durée nominale, trajet compris.
    expect(t).toBeLessThan(BUILDINGS[G1]!.buildTicks + 60);
    expect(b.hp).toBe(BUILDINGS[G1]!.hp[0]);
    expect(s.drainEvents().some((o) => o.t === 'buildingDone' && o.id === b.id)).toBe(true);
    expect(s.player(0).stats.buildingsBuilt).toBe(1);
  });
  it('refuse les mauvais emplacements, avec le détail', () => {
    const s = setup({ map: flatMap(48, { deposits: [{ x: 20, y: 6 }] }, (t, w) => { for (let y = 0; y < w; y++) t[y * w + 24] = 3; }) });
    const at = (x: number, y: number, type = G1): string | undefined => { const v = s.canPlace(0, type, x, y); return v.ok ? 'ok' : v.detail ?? v.reason; };
    expect(at(0, 0)).toBe('bounds');
    expect(at(7, 7)).toBe('occupied');
    expect(at(10, 8)).toBe('spacing');
    expect(at(11, 8)).toBe('ok');
    expect(at(20, 5)).toBe('deposit');
    expect(at(22, 12)).toBe('terrain');
    expect(at(20, 20)).toBe('range');
    expect(at(1.5, 3)).toBe('invalid');
    expect(at(20, 6, 'human_post')).toBe('ok');
    expect(at(19, 6, 'human_post')).toBe('deposit');
    refused(s, 0, { t: 'build', type: G1, x: 7, y: 7 }, 'placement');
  });
  it('refuse d’inexploré, de bloquer un passage, et respecte l’espacement', () => {
    const dark = setup({ fog: true });
    expect(dark.canPlace(0, G1, 30, 30)).toEqual({ ok: false, reason: 'fog' });
    // Couloir de 3 tuiles entre deux murs d'eau : une guilde le boucherait.
    const s = setup({ map: flatMap(48, {}, (t, w) => { for (let y = 0; y < w; y++) if (y < 14 || y > 18) for (const x of [14, 15, 16]) t[y * w + x] = 3; }) });
    expect(s.canPlace(0, 'human_inn', 14, 15)).toMatchObject({ ok: true });
    const b = s.canPlace(0, 'human_guild1', 14, 15);
    expect(b).toMatchObject({ ok: true });
    const tight = setup({ map: flatMap(48, {}, (t, w) => { for (let y = 0; y < w; y++) if (y < 14 || y > 16) for (const x of [14, 15, 16]) t[y * w + x] = 3; }) });
    expect(tight.canPlace(0, 'human_guild1', 14, 14)).toMatchObject({ ok: false, detail: 'blocked' });
  });
  it('vérifie race, prérequis, limite et or', () => {
    const s = setup({ gold: 1000 });
    refused(s, 0, { t: 'build', type: 'elf_guild1', x: 13, y: 8 }, 'invalid');
    refused(s, 0, { t: 'build', type: 'human_palace', x: 13, y: 8 }, 'invalid');
    refused(s, 0, { t: 'build', type: 'human_house', x: 13, y: 8 }, 'invalid');
    refused(s, 0, { t: 'build', type: 'toString', x: 13, y: 8 }, 'invalid');
    refused(s, 0, { t: 'build', type: 'human_sanctum', x: 13, y: 8 }, 'requirement');
    putBuilding(s, 0, 'forge', 13, 3);
    refused(s, 0, { t: 'build', type: 'human_forge', x: 13, y: 8 }, 'limit');
    s.player(0).gold = 100;
    refused(s, 0, { t: 'build', type: G1, x: 13, y: 8 }, 'gold');
  });
  it('annule un chantier (remboursé) et démolit (25 %)', () => {
    const s = setup();
    accepted(s, 0, { t: 'build', type: G1, x: 13, y: 8 });
    const site = s.state.buildings.at(-1)!;
    accepted(s, 0, { t: 'demolish', id: site.id });
    expect(s.building(site.id)).toBeUndefined();
    expect(s.player(0).gold).toBeGreaterThanOrEqual(5000);
    const done = putBuilding(s, 0, 'guild1', 13, 8), g = s.player(0).gold;
    accepted(s, 0, { t: 'demolish', id: done.id });
    expect(s.player(0).gold - g).toBeGreaterThanOrEqual(Math.floor(BUILDINGS[G1]!.cost * RULES.demolishRefund));
    expect(s.player(0).gold - g).toBeLessThan(BUILDINGS[G1]!.cost * RULES.demolishRefund + 10);
    expect(s.canPlace(0, G1, 13, 8).ok).toBe(true);
    refused(s, 0, { t: 'demolish', id: s.player(0).palace }, 'invalid');
    refused(s, 0, { t: 'demolish', id: s.player(1).palace }, 'invalid');
  });
  it('écarte les unités prises sous un chantier', () => {
    const s = setup(), u = putHero(s, 0, 0, 14.5, 9.5);
    accepted(s, 0, { t: 'build', type: G1, x: 13, y: 8 });
    run(s, 25);
    expect(s.buildingAt(Math.floor(u.x), Math.floor(u.y))).toBeUndefined();
  });
});

describe('files', () => {
  it('recrute jusqu’à la capacité, annule et rembourse', () => {
    const s = setup(), g = putBuilding(s, 0, 'guild1', 13, 8), cost = UNITS['human_knight']!.cost!;
    for (let i = 0; i < 3; i++) accepted(s, 0, { t: 'recruit', id: g.id });
    refused(s, 0, { t: 'recruit', id: g.id }, 'limit');
    expect(s.guildRoster(g.id)).toMatchObject({ queued: 3, capacity: 3, dead: 0 });
    const gold = s.player(0).gold;
    accepted(s, 0, { t: 'cancel', id: g.id, index: 2 });
    expect(s.player(0).gold - gold).toBeGreaterThanOrEqual(cost);
    refused(s, 0, { t: 'cancel', id: g.id, index: 9 }, 'invalid');
    until(s, 400, () => s.guildRoster(g.id).heroes.length === 2);
    const h = s.guildRoster(g.id).heroes[0]!;
    expect(h.hero!.name.length).toBeGreaterThan(3);
    expect(h.home).toBe(g.id);
    refused(s, 0, { t: 'recruit', id: s.player(0).palace }, 'invalid');
    refused(s, 1, { t: 'recruit', id: g.id }, 'invalid');
  });
  it('améliore selon le niveau du palais', () => {
    const s = setup({ gold: 9000 }), g = putBuilding(s, 0, 'guild1', 13, 8), palace = s.building(s.player(0).palace)!;
    accepted(s, 0, { t: 'upgrade', id: g.id });
    until(s, 300, () => g.level === 2);
    refused(s, 0, { t: 'upgrade', id: g.id }, 'requirement');
    accepted(s, 0, { t: 'upgrade', id: palace.id });
    refused(s, 0, { t: 'upgrade', id: palace.id }, 'limit');
    until(s, 510, () => palace.level === 2);
    expect(palace.hp).toBe(3300);
    accepted(s, 0, { t: 'upgrade', id: g.id });
    until(s, 400, () => g.level === 3);
    refused(s, 0, { t: 'upgrade', id: g.id }, 'limit');
    // Le palais agrandi gagne un collecteur, un bâtisseur et un garde.
    run(s, 700);
    const roles = s.state.units.filter((u) => u.owner === 0).map((u) => UNITS[u.type]!.role);
    expect(roles.filter((r) => r === 'collector').length).toBe(RULES.collectors[1]);
    expect(roles.filter((r) => r === 'builder').length).toBe(RULES.builders[1]);
    expect(roles.filter((r) => r === 'guard').length).toBe(RULES.guards[1]);
  });
  it('recherche dans l’ordre, une seule fois', () => {
    const s = setup(), f = putBuilding(s, 0, 'forge', 13, 8, 2);
    refused(s, 0, { t: 'research', id: f.id, what: 'weapon2' }, 'requirement');
    refused(s, 0, { t: 'research', id: f.id, what: 'potions' }, 'invalid');
    accepted(s, 0, { t: 'research', id: f.id, what: 'weapon1' });
    refused(s, 0, { t: 'research', id: f.id, what: 'weapon1' }, 'limit');
    until(s, 300, () => s.player(0).research.includes('weapon1'));
    accepted(s, 0, { t: 'research', id: f.id, what: 'weapon2' });
    const f1 = putBuilding(s, 1, 'forge', 34, 34, 1);
    s.player(1).research.push('weapon1');
    refused(s, 1, { t: 'research', id: f1.id, what: 'weapon2' }, 'requirement');
  });
  it('refuse une file pleine', () => {
    const s = setup({ gold: 20000 });
    putBuilding(s, 0, 'guild1', 13, 8); const m = putBuilding(s, 0, 'forge', 13, 13, 2);
    for (let i = 0; i < RULES.queueMax; i++) m.queue.push({ kind: 'research', what: `x${i}`, ticksLeft: 999, ticksTotal: 999, paid: 0 });
    refused(s, 0, { t: 'research', id: m.id, what: 'armor1' }, 'queueFull');
  });
});

describe('résurrection', () => {
  it('relève un héros avec niveau et équipement, bourse vide', () => {
    const s = setup(), g = putBuilding(s, 0, 'guild1', 13, 8), w = world(s);
    const u = putHero(s, 0, 0, 20, 20, { level: 4, weapon: 2, armor: 1 });
    u.gold = 300; u.home = g.id;
    refused(s, 0, { t: 'resurrect', hero: u.id }, 'invalid');
    const wolf = putUnit(s, -1, 'mon_wolf', 20.5, 20);
    u.hp = 1; wolf.target = u.id; wolf.activity = 'fight';
    until(s, 100, () => !s.unit(u.id));
    expect(s.player(0).dead.map((d) => d.id)).toEqual([u.id]);
    expect(s.guildRoster(g.id).dead).toBe(1);
    expect(s.state.buildings.some((b) => b.type === 'human_graveyard')).toBe(true);
    const cost = s.resurrectCost(0, u.id);
    expect(cost).toBe(Math.round(UNITS['human_knight']!.cost! * RULES.resurrectCost) + 3 * RULES.resurrectPerLevel);
    accepted(s, 0, { t: 'resurrect', hero: u.id });
    refused(s, 0, { t: 'resurrect', hero: u.id }, 'limit');
    until(s, RULES.resurrectTicks + 50, () => s.unit(u.id) !== undefined);
    const back = s.unit(u.id)!;
    expect(back.hero).toMatchObject({ level: 4, weapon: 2, armor: 1 });
    expect(back.gold).toBe(0);
    expect(back.home).toBe(g.id);
    expect(w.s.units.map((o) => o.id)).toEqual([...w.s.units.map((o) => o.id)].sort((a, b) => a - b));
    expect(s.player(0).dead).toEqual([]);
  });
});

describe('ordres divers', () => {
  it('don entre alliés seulement', () => {
    const s = setup({ races: ['human', 'elf', 'dwarf'], teams: [0, 0, 1], map: flatMap(48, { starts: [{ x: 8, y: 8 }, { x: 40, y: 8 }, { x: 24, y: 40 }] }) });
    const a = s.player(0).gold, b = s.player(1).gold;
    const e = accepted(s, 0, { t: 'gift', to: 1, gold: 400 });
    expect(e.some((o) => o.t === 'gift' && o.from === 0 && o.to === 1 && o.gold === 400)).toBe(true);
    expect(s.player(0).gold - a).toBeLessThan(-390);
    expect(s.player(1).gold - b).toBeGreaterThanOrEqual(400);
    refused(s, 0, { t: 'gift', to: 2, gold: 10 }, 'invalid');
    refused(s, 0, { t: 'gift', to: 0, gold: 10 }, 'invalid');
    refused(s, 0, { t: 'gift', to: 1, gold: -50 }, 'invalid');
    refused(s, 0, { t: 'gift', to: 1, gold: 10.5 }, 'invalid');
    refused(s, 0, { t: 'gift', to: 1, gold: 1e9 }, 'gold');
  });
  it('setBot confie puis rend le royaume', () => {
    const s = setup();
    accepted(s, 1, { t: 'setBot', bot: { level: 4, temperament: 'aggressive' } });
    expect(s.player(1).bot).toEqual({ level: 4, temperament: 'aggressive' });
    s.player(1).botMemory['x'] = 1;
    accepted(s, 1, { t: 'setBot', bot: null });
    expect(s.player(1).bot).toBeNull();
    expect(s.player(1).botMemory).toEqual({});
    refused(s, 1, { t: 'setBot', bot: { level: 9 as 4, temperament: 'balanced' } }, 'invalid');
  });
  it('le Tyran touche son bonus d’or', () => {
    const s = setup();
    order(s, 1, { t: 'setBot', bot: { level: 4, temperament: 'balanced' } });
    const a = s.player(0).stats.goldEarned, b = s.player(1).stats.goldEarned;
    expect(s.incomePerMinute(1) - s.incomePerMinute(0)).toBe(RULES.tyrantGoldPerMinute);
    // Le palais du Tyran verse directement : on neutralise les maisons en comparant l'or versé au palais.
    let direct = [0, 0];
    run(s, 600, () => { direct = [s.player(0).stats.goldEarned - a, s.player(1).stats.goldEarned - b]; });
    expect(direct[1]! - direct[0]!).toBeGreaterThan(RULES.tyrantGoldPerMinute * 0.8);
  });
  it('ping, ordres malformés et emplacement inconnu ne cassent rien', () => {
    const s = setup();
    expect(order(s, 0, { t: 'ping', x: 5, y: 5 }).some((e) => e.t === 'ping')).toBe(true);
    const junk = [null, {}, { t: 'zzz' }, { t: 'build' }, { t: 'build', type: G1, x: NaN, y: 2 }, { t: 'recruit', id: 'a' }, { t: 'cast', spell: '__proto__', x: 1, y: 1, target: 0 },
      { t: 'flag', kind: 'attack', x: 1, y: 1, target: 0, gold: 1e99 }, { t: 'flagAdd', id: 1, gold: NaN }, { t: 'research', id: 1, what: 'constructor' }, { t: 'resurrect', hero: null }, { t: 'setBot' }, { t: 'ping', x: null, y: 0 }];
    for (const j of junk) expect(() => s.step([{ slot: 0, cmd: j as unknown as Command }])).not.toThrow();
    expect(() => s.step([{ slot: 7, cmd: { t: 'surrender' } }, { slot: -1, cmd: { t: 'surrender' } }])).not.toThrow();
    expect(s.player(0).gold).toBeGreaterThanOrEqual(5000);
    expect(Number.isFinite(s.hash())).toBe(true);
  });
});
