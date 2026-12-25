import { describe, expect, it } from 'vitest';
import type { ISim } from '../../src/sim/api.ts';
import { BUILDINGS, DOCTRINES, DOCTRINES_BY_RACE } from '../../src/sim/content/index.ts';
import { damageBuilding } from '../../src/sim/systems/combat.ts';
import { killUnit } from '../../src/sim/systems/death.ts';
import { proclaim } from '../../src/sim/systems/legends.ts';
import { modVar, notesOf } from '../../src/sim/systems/mods.ts';
import { setMod } from '../../src/sim/systems/tune.ts';
import type { Command, DoctrineDef, SimEvent } from '../../src/sim/types.ts';
import { flatMap, order, putBuilding, putHero, putUnit, run, setup, world } from './helpers.ts';

const why = (s: ISim, id: string): string => { const v = s.canEdict(0, id); return v.ok ? 'ok' : `${v.reason}${v.detail ? `:${v.detail}` : ''}`; };
const palace = (s: ISim, level: number): void => { const b = s.building(s.player(0).palace)!; b.level = level; };
const give = (s: ISim, cmd: Command): SimEvent[] => order(s, 0, cmd);
const refused = (e: SimEvent[]): string | null => { const r = e.find((o) => o.t === 'rejected'); return r?.t === 'rejected' ? r.reason : null; };

describe('arbre des édits', () => {
  it('rang, palais, or, un seul à la fois, puis la proclamation', () => {
    const s = setup({ gold: 5000 }), d = DOCTRINES['human_wealth1']!;
    expect(why(s, 'human_wealth1')).toBe('ok');
    expect(why(s, 'elf_wealth1')).toBe('invalid'); expect(why(s, 'toString')).toBe('invalid');
    expect(why(s, 'human_wealth2a')).toBe('requirement:row1');
    const spent = s.player(0).stats.goldSpent;
    expect(refused(give(s, { t: 'edict', id: d.id }))).toBeNull();
    expect(s.player(0).stats.goldSpent - spent).toBe(d.cost);
    expect(s.player(0).edict).toEqual({ id: d.id, ticksLeft: d.ticks - 1, ticksTotal: d.ticks, paid: d.cost });
    expect(why(s, d.id)).toBe('limit:queued'); expect(why(s, 'human_war1')).toBe('queueFull');
    expect(refused(give(s, { t: 'edict', id: 'human_war1' }))).toBe('queueFull');
    const e = run(s, d.ticks - 2);
    expect(s.player(0).edict).toBeNull(); expect(s.player(0).doctrines).toEqual([d.id]);
    expect(e.filter((o) => o.t === 'edictDone')).toEqual([{ t: 'edictDone', slot: 0, id: d.id }]);
    expect(e.some((o) => o.t === 'alert' && o.kind === 'edictDone' && o.slot === 0 && o.ref === d.id)).toBe(true);
    expect(why(s, d.id)).toBe('limit:done');
    expect(why(s, 'human_wealth2a')).toBe('requirement:palace2');
    palace(s, 2);
    expect(why(s, 'human_wealth2a')).toBe('ok'); expect(why(s, 'human_wealth3')).toBe('requirement:row2');
    s.player(0).gold = 10;
    expect(why(s, 'human_wealth2a')).toBe('gold');
  });
  it('choix exclusifs : un seul des deux au rang 2, un seul sommet dans tout l’arbre', () => {
    const s = setup({ gold: 9000 }), w = world(s);
    palace(s, 3);
    for (const id of ['human_wealth1', 'human_wealth2b', 'human_war1', 'human_war2a']) proclaim(w, 0, id);
    expect(why(s, 'human_wealth2a')).toBe('limit:exclusive'); expect(why(s, 'human_war2b')).toBe('limit:exclusive');
    expect(why(s, 'human_wealth3')).toBe('ok'); expect(why(s, 'human_war3')).toBe('ok');
    expect(refused(give(s, { t: 'edict', id: 'human_war3' }))).toBeNull();
    run(s, DOCTRINES['human_war3']!.ticks);
    expect(why(s, 'human_wealth3')).toBe('limit:exclusive');
    // Le reste du savoir demeure ouvert, sauf son sommet.
    expect(why(s, 'human_lore1')).toBe('ok');
    proclaim(w, 0, 'human_lore1'); proclaim(w, 0, 'human_lore2a');
    expect(why(s, 'human_lore3')).toBe('limit:exclusive');
  });
  it('aucun arbre ne permet plus de 7 édits, et toute branche va jusqu’à son sommet', () => {
    for (const race of ['human', 'elf', 'dwarf', 'undead'] as const) {
      const s = setup({ races: [race, 'human'], gold: 1e6 }), w = world(s);
      palace(s, 3);
      for (let more = true; more;) { more = false; for (const d of DOCTRINES_BY_RACE[race]) if (s.canEdict(0, d.id).ok) { proclaim(w, 0, d.id); more = true; } }
      const got = s.player(0).doctrines.map((id): DoctrineDef => DOCTRINES[id]!);
      expect(got).toHaveLength(7); expect(got.filter((d) => d.row === 3)).toHaveLength(1);
    }
  });
  it('annulé, il est remboursé ; si le palais tombe, tout s’arrête', () => {
    const s = setup({ gold: 1000, races: ['human', 'elf', 'dwarf'], map: flatMap(48, { starts: [{ x: 8, y: 8 }, { x: 40, y: 40 }, { x: 40, y: 8 }] }) });
    s.step([]);
    const g = s.player(0).gold;
    give(s, { t: 'edict', id: 'human_lore1' });
    expect(s.player(0).gold).toBe(g - DOCTRINES['human_lore1']!.cost);
    give(s, { t: 'edictCancel' });
    expect(s.player(0).gold).toBe(g); expect(s.player(0).stats.goldSpent).toBe(0); expect(s.player(0).edict).toBeNull();
    expect(refused(give(s, { t: 'edictCancel' }))).toBe('invalid');
    give(s, { t: 'edict', id: 'human_lore1' });
    damageBuilding(world(s), s.building(s.player(0).palace)!, 1e9, 'siege', 1, 0);
    run(s, 400);
    expect(s.player(0).alive).toBe(false); expect(s.player(0).edict).toBeNull(); expect(s.player(0).doctrines).toEqual([]);
    expect(why(s, 'human_lore1')).toBe('invalid');
  });
});

describe('effet immédiat', () => {
  it('les PV gardent leur proportion, pour les héros comme pour les murs, et les suivants naissent avec', () => {
    const s = setup({ races: ['undead', 'dwarf'] }), w = world(s), h = putHero(s, 0, 0, 24, 24, { level: 3, trinket: 1 }), max = h.maxHp;
    h.hp = Math.round(max / 2);
    proclaim(w, 0, 'undead_war1');
    expect(h.maxHp / max).toBeCloseTo(1.08, 2); expect(h.hp / h.maxHp).toBeCloseTo(0.5, 2);
    expect(putHero(s, 0, 1, 24, 26).maxHp).toBe(Math.round(105 * 1.08));
    const t = putBuilding(s, 1, 'tower', 30, 30), full = t.hp;
    t.hp = full / 4;
    proclaim(w, 1, 'dwarf_lore1');
    expect(t.hp).toBeCloseTo(full * 1.2 / 4, 0);
    const site = w.addBuilding('dwarf_market', 1, 30, 36, false), plain = setup({ races: ['dwarf', 'dwarf'] }), twin = world(plain).addBuilding('dwarf_market', 1, 30, 36, false);
    expect(site.hp).toBeCloseTo(twin.hp * 1.2);
    // Un niveau de plus s'ajoute au maximum déjà augmenté.
    const before = h.maxHp - h.hp;
    h.hero!.xp = 599; h.hero!.level = 4;
    killUnit(w, putUnit(s, -1, 'mon_wolf', 24.5, 24), 0, h.id);
    expect(h.hero!.level).toBe(5); expect(h.maxHp).toBe(Math.round(163 * (1 + 0.13 * 4) * 1.15 * 1.08)); expect(h.maxHp - h.hp).toBe(before);
  });
  it('annuler un chantier rend ce qu’il a coûté, pas son plein tarif', () => {
    const s = setup({ races: ['dwarf', 'human'], gold: 5000 });
    proclaim(world(s), 0, 'dwarf_wealth1'); proclaim(world(s), 0, 'dwarf_wealth2a');
    s.step([]);
    const g = s.player(0).gold;
    give(s, { t: 'build', type: 'dwarf_market', x: 13, y: 8 });
    expect(g - s.player(0).gold).toBe(Math.round(BUILDINGS['dwarf_market']!.cost * 0.85));
    const site = s.state.buildings.at(-1)!;
    expect(s.demolishRefund(site.id)).toBe(Math.round(BUILDINGS['dwarf_market']!.cost * 0.85));
    give(s, { t: 'demolish', id: site.id });
    expect(s.player(0).gold).toBe(g);
  });
  it('un édit ne change rien chez l’adversaire', () => {
    const s = setup({ races: ['human', 'human'] }), a = putHero(s, 0, 0, 20, 20), b = putHero(s, 1, 0, 30, 30);
    proclaim(world(s), 0, 'human_war1'); proclaim(world(s), 0, 'human_war2a');
    expect(a.maxHp).toBeGreaterThan(b.maxHp); expect(s.realmMod(1, 'dmg')).toBe(1); expect(s.heroMod(a.id, 'armor')).toBe(2); expect(s.heroMod(b.id, 'armor')).toBe(0);
  });
});

describe('réglages de mission', () => {
  it('se lisent dans les compteurs, touchent toute la troupe et les monstres', () => {
    const vars = { [modVar(-1, 'hp')]: 0.3, [modVar(-1, 'dmg', 'mon_wolf+mon_rat')]: 0.5, [modVar(1, 'hp', 'guard')]: 1, autre: 4, [modVar(1, 'dmg')]: 0 };
    expect(notesOf(vars, -1)).toBe('dmg.mon_wolf+mon_rat=0.5;hp=0.3'); expect(notesOf(vars, 1)).toBe('hp.guard=1'); expect(notesOf(undefined, 0)).toBe('');
    const s = setup(), w = world(s), guard = s.state.units.find((u) => u.owner === 1 && u.type === 'human_guard')!, wolf = putUnit(s, -1, 'mon_wolf', 24, 24);
    s.state.scenario = { id: 'm01', objectives: [], fired: [], vars: {}, actors: {}, banned: [] };
    guard.hp = 50; wolf.hp = 12;
    setMod(w, -1, 'hp', 1); setMod(w, 1, 'hp', 1, 'guard'); setMod(w, 1, 'buildingHp', 0.5);
    expect([wolf.maxHp, wolf.hp, guard.maxHp]).toEqual([96, 24, 210]); expect(guard.hp).toBe(100);
    expect(putUnit(s, -1, 'mon_wolf', 25, 24).maxHp).toBe(96); expect(putHero(s, 1, 0, 30, 30).maxHp).toBe(147);
    expect(s.building(s.player(1).palace)!.hp).toBe(3600);
    setMod(w, -1, 'hp', 0);
    expect([wolf.maxHp, wolf.hp]).toEqual([48, 12]);
    // Un livre refait depuis l'état dit la même chose que celui de la partie en cours.
    w.renew(1);
    expect(s.realmMod(1, 'buildingHp')).toBe(1.5);
  });
  it('les interdits de mission : pour tous, ou pour un seul royaume', () => {
    const s = setup({ gold: 9000 }), g = putBuilding(s, 0, 'guild1', 13, 8);
    const ban = (...banned: string[]): void => { s.state.scenario = { id: 'm01', objectives: [], fired: [], vars: {}, actors: {}, banned }; };
    ban('tower', 'human_knight', 'edict', 'human_heal');
    expect(s.canBuild(0, 'human_tower')).toEqual({ ok: false, reason: 'invalid', detail: 'banned' }); expect(s.canBuild(1, 'human_tower').ok).toBe(false);
    expect(s.canRecruit(0, g.id).ok).toBe(false); expect(why(s, 'human_war1')).toBe('invalid:banned'); expect(s.canCast(0, 'human_heal').ok).toBe(false);
    ban('0:tower', '1:edict');
    expect(s.canBuild(0, 'human_tower').ok).toBe(false); expect(s.canBuild(1, 'human_tower').ok).toBe(true); expect(s.canEdict(1, 'human_war1').ok).toBe(false); expect(why(s, 'human_war1')).toBe('ok');
  });
});
