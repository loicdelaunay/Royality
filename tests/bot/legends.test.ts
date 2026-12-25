import { describe, expect, it } from 'vitest';
import { bearer, errand } from '../../src/bot/legends.ts';
import { Realm } from '../../src/bot/realm.ts';
import type { ISim } from '../../src/sim/api.ts';
import { DOCTRINES, ITEM_IDS } from '../../src/sim/content/index.ts';
import { createSim } from '../../src/sim/sim.ts';
import { openQuest } from '../../src/sim/systems/quests.ts';
import { dropItem } from '../../src/sim/systems/relics.ts';
import type { BotLevel, BotTemperament, QuestKind, RaceId } from '../../src/sim/types.ts';
import { config, putHero, putHeroType, run, setup, world, type Setup } from '../sim/helpers.ts';

/** Prairie nue ; le royaume 0 est tenu par une IA, l'autre reste les bras ballants. */
function realm(level: BotLevel = 2, o: Setup = {}): ISim {
  const s = setup({ races: ['human', 'dwarf'], legends: false, gold: 2500, ...o });
  s.step([{ slot: 0, cmd: { t: 'setBot', bot: { level, temperament: 'balanced' } } }]);
  return s;
}
const squad = (s: ISim, n: number, level = 5): void => { for (let i = 0; i < n; i++) putHero(s, 0, i % 3, 12 + i, 14, { level, weapon: 1, armor: 1 }); };
const view = (s: ISim): Realm => new Realm(s, 0, s.building(s.player(0).palace)!);
function duel(races: RaceId[], seed: number, level: BotLevel, temperament: BotTemperament = 'balanced'): ISim {
  const c = config({ races, seed, gold: 1500, fog: true });
  for (const p of c.players) p.bot = { level, temperament };
  return createSim(c);
}

describe('édits', () => {
  it.each([[2, 'human', 'undead'], [3, 'elf', 'dwarf']] as [BotLevel, RaceId, RaceId][])('niveau %i : en proclame de sa race, et n’essaie jamais un édit impossible', (level, a, b) => {
    const s = duel([a, b], 5, level);
    expect(run(s, 12000).filter((e) => e.t === 'rejected' && e.reason !== 'target' && e.reason !== 'fog')).toEqual([]);
    expect(s.state.players.reduce((n, p) => n + p.doctrines.length, 0)).toBeGreaterThanOrEqual(2);
    for (const p of s.state.players) for (const id of p.doctrines) expect(DOCTRINES[id]!.race).toBe(p.race);
  });
  it('ne suit pas toujours la même voie, et Paisible s’en soucie peu', () => {
    const paths = new Set<string>();
    for (let seed = 1; seed <= 6; seed++) { const s = duel(['human', 'elf'], seed * 31, 2); run(s, 7800); for (const p of s.state.players) paths.add([...p.doctrines, p.edict?.id ?? ''].join('+')); }
    expect(paths.size).toBeGreaterThanOrEqual(4);
    const calm = duel(['human', 'elf'], 9, 0);
    run(calm, 9000);
    for (const p of calm.state.players) expect(p.doctrines.length).toBeLessThanOrEqual(1);
  });
});

describe('objets', () => {
  it('à chacun le sien : le marteau au briseur, le miroir à qui encaisse, l’oie loin des coups', () => {
    const s = realm(2, { races: ['dwarf', 'human'] });
    const breaker = putHeroType(s, 0, 'dwarf_breaker', 14, 14, { level: 3 }), bow = putHeroType(s, 0, 'dwarf_crossbow', 15, 14, { level: 3, courage: 30 }), priest = putHeroType(s, 0, 'dwarf_priest', 16, 14, { level: 3 });
    const r = view(s);
    expect(bearer(r, 'titan_hammer')).toBe(breaker.id); expect(bearer(r, 'mirror_shield')).toBe(priest.id);
    expect(bearer(r, 'golden_goose')).toBe(bow.id); expect(bearer(r, 'spiral_tome')).toBe(bow.id);
  });
  it.each([0, 2, 4] as BotLevel[])('niveau %i : rien ne moisit au trésor tant qu’un héros a les mains libres', (level) => {
    const s = realm(level);
    squad(s, 4);
    s.state.players[0]!.relics.push(...ITEM_IDS.slice(0, 3)); s.state.itemsSeen.push(...ITEM_IDS.slice(0, 3));
    expect(run(s, 400).filter((e) => e.t === 'rejected')).toEqual([]);
    expect(s.player(0).relics).toEqual([]);
    expect(s.state.units.filter((u) => u.hero?.item).length).toBe(3);
  });
  it('envoie quelqu’un chercher un objet tombé, puis lève le camp', () => {
    const s = realm();
    squad(s, 4);
    dropItem(world(s), 'lost_banner', 26, 26, 0);
    run(s, 900);
    expect(s.state.drops).toEqual([]);
    expect(s.state.units.find((u) => u.hero?.item === 'lost_banner')?.owner).toBe(0);
    expect(s.state.flags.filter((f) => f.kind === 'defend')).toEqual([]);
  });
});

describe('objectifs disputés', () => {
  const quest = (s: ISim, kind: QuestKind): void => { openQuest(world(s), { kind, x: 22, y: 22, item: 'dragon_egg', life: 2400 }); };
  it.each([['altar', 'defend'], ['beast', 'attack'], ['chest', 'attack']] as const)('%s : une troupe solide y va, prime à la main, et l’emporte', (kind, flag) => {
    const s = realm();
    squad(s, 8, 7); quest(s, kind);
    const seen = new Set<string>();
    run(s, 2300, () => { for (const f of s.state.flags) if (f.owner === 0 && f.target === s.state.quests[0]?.target) seen.add(f.kind); });
    expect([...seen]).toEqual([flag]);
    expect(s.state.itemsSeen).toContain('dragon_egg');
    expect(s.player(0).relics.includes('dragon_egg') || s.state.units.some((u) => u.owner === 0 && u.hero?.item === 'dragon_egg')).toBe(true);
    expect(s.state.flags.some((f) => f.target === 0 && f.kind === 'defend')).toBe(false);
  });
  it('trois débutants laissent la bête tranquille, et Paisible ne s’en mêle pas', () => {
    for (const [level, n, rank] of [[2, 3, 1], [0, 8, 7]] as [BotLevel, number, number][]) {
      const s = realm(level);
      squad(s, n, rank); quest(s, 'beast');
      let flags = 0;
      run(s, 500, () => { flags += s.state.flags.filter((f) => f.target === s.state.quests[0]?.target).length; });
      expect(flags).toBe(0);
    }
  });
  it('quête personnelle : ne presse le pas que si le but est proche', () => {
    const s = realm(), p = s.state.players[0]!;
    p.royalQuest = { kind: 'slay', need: 40, base: 0, bornAt: 0, item: 'dragon_egg' };
    expect(errand(view(s))).toBeNull();
    p.royalQuest.base = -25;
    expect(errand(view(s))).toBe('slay');
  });
});
