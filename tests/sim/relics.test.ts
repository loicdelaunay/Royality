import { describe, expect, it } from 'vitest';
import { createSimFromSnapshot, restoreSimOn } from '../../src/sim/sim.ts';
import type { ISim } from '../../src/sim/api.ts';
import { ITEMS, RULES } from '../../src/sim/content/index.ts';
import { damageBuilding, damageUnit } from '../../src/sim/systems/combat.ts';
import { killUnit } from '../../src/sim/systems/death.ts';
import { dropItem, gainItem, setCd } from '../../src/sim/systems/relics.ts';
import type { Command, SimEvent } from '../../src/sim/types.ts';
import { flatMap, order, putHero, putUnit, run, setup, until, world, type Setup } from './helpers.ts';

const quiet = (o: Setup = {}): ISim => setup({ legends: false, ...o });
const give = (s: ISim, item: string, hero: number, slot = 0): SimEvent[] => order(s, slot, { t: 'giveItem', item, hero } satisfies Command);
const ok = (e: SimEvent[]): boolean => !e.some((o) => o.t === 'rejected');
const kinds = (e: SimEvent[]): string[] => e.map((o) => o.t);

describe('du trésor au héros', () => {
  it('le joueur choisit ; l’objet précédent revient au trésor', () => {
    const s = quiet(), w = world(s), a = putHero(s, 0, 0, 24, 24), foe = putHero(s, 1, 0, 40, 30);
    s.drainEvents();
    gainItem(w, 0, 'dragon_egg', 8, 8); gainItem(w, 0, 'lost_banner', 8, 8);
    expect(kinds(s.drainEvents())).toEqual(['itemGained', 'alert', 'itemGained', 'alert']);
    expect(s.state.itemsSeen).toEqual(['dragon_egg', 'lost_banner']);
    expect(s.canGive(0, 'dragon_egg', a.id).ok).toBe(true);
    for (const [slot, item, hero] of [[0, 'crown_storm', a.id], [0, 'dragon_egg', foe.id], [0, 'dragon_egg', 999], [1, 'dragon_egg', foe.id]] as const) expect(ok(give(s, item, hero, slot))).toBe(false);
    a.hp = Math.round(a.maxHp / 2);
    const e = give(s, 'dragon_egg', a.id);
    expect(e).toContainEqual({ t: 'itemGiven', slot: 0, item: 'dragon_egg', hero: a.id }); expect(e.some((o) => o.t === 'speech' && o.kind === 'item')).toBe(true);
    expect(a.hero!.item).toBe('dragon_egg'); expect(a.maxHp).toBe(162); expect(a.hp).toBe(82);
    expect(s.player(0).relics).toEqual(['lost_banner']);
    give(s, 'lost_banner', a.id);
    expect(a.hero!.item).toBe('lost_banner'); expect(a.maxHp).toBe(165); expect(s.player(0).relics).toEqual(['dragon_egg']);
  });
  it('à l’intérieur aussi, mais pas à un mort', () => {
    const s = quiet(), w = world(s), a = putHero(s, 0, 0, 24, 24);
    gainItem(w, 0, 'titan_hammer', 8, 8);
    a.inside = s.player(0).palace; a.activity = 'rest';
    expect(ok(give(s, 'titan_hammer', a.id))).toBe(true);
    gainItem(w, 0, 'lost_banner', 8, 8);
    w.leave(a); killUnit(w, a, 1, 0);
    expect(ok(give(s, 'lost_banner', a.id))).toBe(false);
  });
  it('se passer un objet ne recharge pas son pouvoir', () => {
    const s = quiet(), w = world(s), a = putHero(s, 0, 0, 24, 24), b = putHero(s, 0, 1, 26, 24);
    gainItem(w, 0, 'crown_storm', 8, 8); gainItem(w, 0, 'golden_goose', 8, 8);
    give(s, 'crown_storm', a.id); setCd(a.hero!, 'storm_call', 100);
    give(s, 'golden_goose', a.id); give(s, 'crown_storm', b.id);
    expect(b.hero!.extraCd[0]![0]).toBe('storm_call'); expect(b.hero!.extraCd[0]![1]).toBeGreaterThan(90);
    run(s, 110);
    expect(b.hero!.extraCd).toEqual([]);
  });
  it('l’oie paie exactement son dû par minute', () => {
    const s = quiet({ gold: 0 }), t = quiet({ gold: 0 });
    putHero(s, 0, 0, 24, 24, { item: 'golden_goose' }); putHero(t, 0, 0, 24, 24);
    run(s, 600); run(t, 600);
    expect(s.player(0).stats.goldEarned - t.player(0).stats.goldEarned).toBe(110);
  });
});

describe('à terre', () => {
  it('le porteur meurt, son objet tombe ; l’ennemi le ramasse et le porte', () => {
    const s = quiet(), w = world(s), a = putHero(s, 0, 0, 24, 24, { item: 'dragon_egg' });
    putHero(s, 1, 0, 25, 24);
    killUnit(w, a, 1, 0);
    const e = s.drainEvents();
    expect(e.some((o) => o.t === 'itemDropped')).toBe(true); expect(e).toContainEqual({ t: 'alert', slot: 0, kind: 'itemDropped', x: 24, y: 24, ref: 'dragon_egg' });
    expect(s.player(0).dead[0]!.hero.item).toBeNull(); expect(s.state.drops).toMatchObject([{ item: 'dragon_egg', last: 0 }]);
    const foe = s.state.units.find((u) => u.owner === 1 && u.hero)!;
    foe.x = 24.4; foe.y = 24;
    until(s, 100, () => foe.hero!.item === 'dragon_egg');
    expect(s.state.drops).toEqual([]); expect(foe.maxHp).toBe(162);
    expect(s.drainEvents().some((o) => o.t === 'itemGiven' && o.slot === 1 && o.hero === foe.id)).toBe(true);
  });
  it('les mains pleines, il l’envoie au trésor de son royaume', () => {
    const s = quiet(), w = world(s), h = putHero(s, 0, 0, 24, 24, { item: 'lost_banner' });
    h.thinkAt = 1e6;
    dropItem(w, 'dragon_egg', 24.3, 24, 1);
    run(s, 15);
    expect(h.hero!.item).toBe('lost_banner'); expect(s.player(0).relics).toEqual(['dragon_egg']);
  });
  it('un héros proche a envie d’aller le chercher, même sans prime', () => {
    const s = quiet({ races: ['human', 'elf'] }), h = putHero(s, 0, 0, 24, 24, { greed: 80 });
    dropItem(world(s), 'dragon_egg', 32, 26, 0);
    let went = false;
    until(s, 200, () => { went ||= h.activity === 'loot'; return h.hero!.item === 'dragon_egg'; });
    expect(went).toBe(true);
  });
  it('sans preneur, un pigeon le rend ; si son royaume n’est plus, il disparaît', () => {
    const s = quiet(), w = world(s);
    dropItem(w, 'dragon_egg', 24, 24, 1); dropItem(w, 'lost_banner', 26, 24, -1);
    const e = run(s, RULES.dropReturnTicks + 2);
    expect(s.state.drops).toEqual([]); expect(s.player(1).relics).toEqual(['dragon_egg']);
    expect(e.filter((o) => o.t === 'itemReturned')).toEqual([{ t: 'itemReturned', slot: 1, item: 'dragon_egg', x: 24, y: 24 }, { t: 'itemReturned', slot: -1, item: 'lost_banner', x: 26, y: 24 }]);
  });
  it('un royaume éliminé répand tout ce qu’il possédait autour de son palais', () => {
    const s = quiet({ races: ['human', 'elf', 'dwarf'], map: flatMap(48, { starts: [{ x: 8, y: 8 }, { x: 40, y: 40 }, { x: 40, y: 8 }] }) }), w = world(s);
    gainItem(w, 1, 'dragon_egg', 40, 40); gainItem(w, 1, 'golden_goose', 40, 40); putHero(s, 1, 0, 24, 24, { item: 'lost_banner' });
    damageBuilding(w, s.building(s.player(1).palace)!, 1e9, 'siege', 0, 0);
    s.step([]);
    expect(s.state.drops.map((d) => d.item)).toEqual(['dragon_egg', 'golden_goose', 'lost_banner']);
    for (const d of s.state.drops) expect(Math.abs(d.x - 40) + Math.abs(d.y - 40)).toBeLessThan(6);
    expect(s.player(1).relics).toEqual([]);
  });
});

describe('plume du phénix', () => {
  it('une seconde vie sur place, puis la mort si elle revient trop tôt', () => {
    const s = quiet(), w = world(s), h = putHero(s, 0, 0, 24, 24, { item: 'phoenix_feather' });
    damageUnit(w, h, 1e6, 'blade', 1, 0);
    expect(h.hp).toBe(Math.round(h.maxHp * RULES.rebirthHp)); expect(s.unit(h.id)).toBe(h);
    const e = s.drainEvents();
    expect(kinds(e)).toContain('rebirth'); expect(kinds(e)).not.toContain('unitDied');
    expect(h.hero!.extraCd).toEqual([['rebirth', RULES.rebirthTicks]]); expect(s.player(0).stats.heroesLost).toBe(0);
    run(s, 20);
    damageUnit(w, h, 1e6, 'blade', 1, 0);
    expect(s.unit(h.id)).toBeUndefined(); expect(s.state.drops[0]!.item).toBe('phoenix_feather');
  });
  it('elle resservira une fois rechargée', () => {
    const s = quiet(), w = world(s), h = putHero(s, 0, 0, 24, 24, { item: 'phoenix_feather', extraCd: [['rebirth', 3]] });
    run(s, 4);
    damageUnit(w, h, 1e6, 'blade', 1, 0);
    expect(h.hp).toBeGreaterThan(0);
  });
});

describe('instantané', () => {
  it('fiches, recharges et objets à terre sont retrouvés à l’identique', () => {
    const map = flatMap(), s = quiet({ map }), w = world(s);
    s.player(0).doctrines.push('human_war1');
    for (let i = 0; i < 5; i++) { const h = putHero(s, 0, i % 4, 20 + i, 24, { item: i < 3 ? ['crown_storm', 'spiral_tome', 'phoenix_feather'][i]! : null }); h.hero!.greed = 90; }
    for (let i = 0; i < 6; i++) putUnit(s, -1, 'mon_orc', 30, 21 + i);
    dropItem(w, 'dragon_egg', 27, 28, 1); gainItem(w, 1, 'vampire_fang', 8, 8);
    run(s, 60);
    const json = s.snapshot(), t = restoreSimOn(json, map);
    expect(t.snapshot()).toBe(json);
    for (const u of s.state.units) if (u.hero) { expect(t.heroAbilities(u.id)).toEqual(s.heroAbilities(u.id)); expect(t.heroMod(u.id, 'dmg')).toBe(s.heroMod(u.id, 'dmg')); }
    for (let i = 0; i < 600; i++) { s.step([]); t.step([]); }
    expect(t.hash()).toBe(s.hash()); expect(t.snapshot()).toBe(s.snapshot());
  });
  it('une sauvegarde d’avant les légendes est refusée, sans planter', () => {
    const old = JSON.parse(quiet().snapshot()) as Record<string, unknown>;
    old['version'] = 1; delete old['drops']; delete old['quests'];
    expect(() => createSimFromSnapshot(JSON.stringify(old))).toThrow(/incompatible/);
  });
});

it('chaque objet a une définition complète', () => {
  for (const i of Object.values(ITEMS)) expect(i.ability !== null || i.passive !== null || i.mods.some((m) => m.k === 'goldPerMinute')).toBe(true);
});
