/** Leçons de guilde : qui enseigne quoi, à quel niveau, et ce que les héros en font. */
import { describe, expect, it } from 'vitest';
import { ABILITIES, BUILDINGS, HEROES_BY_RACE, LESSONS, MASTERIES, MASTERY_LEVEL, RESEARCH, UNITS, buildingId } from '../../src/sim/content/index.ts';
import { RACES, type BuildingRole, type SimEvent } from '../../src/sim/types.ts';
import { order, putBuilding, putHeroType, run, setup } from './helpers.ts';

const GUILDS: BuildingRole[] = ['guild1', 'guild2', 'guild3', 'guild4'];

describe('leçons de guilde', () => {
  it('chaque guilde a trois niveaux : une leçon et une place de plus à chaque fois', () => {
    for (const race of RACES) GUILDS.forEach((role, i) => {
      const g = BUILDINGS[buildingId(race, role)]!, unit = HEROES_BY_RACE[race][i]!;
      expect(g.capacity).toHaveLength(3); expect(g.upgrades).toHaveLength(2);
      expect(g.capacity![1]!).toBeGreaterThan(g.capacity![0]!); expect(g.capacity![2]!).toBeGreaterThan(g.capacity![1]!);
      expect(g.research!.map((id) => RESEARCH[id]!.level)).toEqual([1, 2, 3]);
      expect(LESSONS[unit]!.slice(0, 2).map((l) => l.ability)).toEqual(UNITS[unit]!.abilities);
      const cost = LESSONS[unit]!.map((l) => l.cost); expect([...cost].sort((a, b) => a - b)).toEqual(cost);
    });
  });
  it('la leçon suit le niveau de la guilde, et n’appartient qu’à sa classe', () => {
    const s = setup({ gold: 9000 }), g = putBuilding(s, 0, 'guild1', 13, 8), range = putBuilding(s, 0, 'guild2', 18, 8);
    expect(s.canResearch(0, g.id, 'skill_shield_wall').ok).toBe(true);
    expect(s.canResearch(0, g.id, 'skill_charge')).toMatchObject({ ok: false, reason: 'requirement', detail: 'level2' });
    expect(s.canResearch(0, g.id, 'master_human_knight')).toMatchObject({ ok: false, detail: 'level3' });
    expect(s.canResearch(0, range.id, 'skill_shield_wall').ok).toBe(false);
    expect(s.canResearch(0, g.id, 'skill_whirl').ok).toBe(false);
    g.level = 3;
    expect(s.canResearch(0, g.id, 'skill_charge').ok).toBe(true);
    expect(s.canResearch(0, g.id, 'master_human_knight').ok).toBe(true);
  });
  it('sans leçon, il ne sait que taper ; sitôt apprise, tous ceux de la classe s’en servent, et la guilde peut tomber', () => {
    const s = setup({ gold: 9000 }), g = putBuilding(s, 0, 'guild4', 13, 8);
    const mages = [0, 1].map((i) => putHeroType(s, 0, 'human_mage', 24, 22 + i * 3, { level: 9, courage: 100 }, { schooled: false }));
    [0, 1, 2, 3].forEach((i) => { const f = putHeroType(s, 1, 'human_knight', 27.5, 22 + i, { level: 10 }, { schooled: false }); f.hp = f.maxHp = 9000; f.thinkAt = 1e6; });
    const foes = s.state.units.filter((o) => o.owner === 1 && o.hero);
    // Tous deux au combat, sans autre idée en tête.
    const hold = (): void => mages.forEach((m) => { m.hp = m.maxHp; m.activity = 'fight'; m.target = foes[1]!.id; m.thinkAt = 1e6; foes.forEach((f, i) => { f.x = 27.5; f.y = 22 + i; f.activity = 'idle'; f.target = 0; }); });
    hold();
    const cast = (e: SimEvent[], id: string): Set<number> => new Set(e.flatMap((o) => (o.t === 'ability' && o.ability === id ? [o.src] : [])));
    expect(cast(run(s, 200, hold), 'fireball').size).toBe(0);
    order(s, 0, { t: 'research', id: g.id, what: 'skill_fireball' });
    run(s, RESEARCH['skill_fireball']!.ticks + 5, hold); expect(s.player(0).research).toContain('skill_fireball');
    order(s, 0, { t: 'demolish', id: g.id });
    const after = run(s, 300, hold); expect(cast(after, 'fireball').size).toBe(2); expect(cast(after, 'frost_nova').size).toBe(0);
  });
  it('pas de maîtrise sans la leçon de maître, même pour un ancien', () => {
    const s = setup({ gold: 9000 }), u = putHeroType(s, 0, 'human_knight', 20, 20, { level: MASTERY_LEVEL + 2 }, { schooled: false });
    run(s, 20); expect(s.masteryOffer(u.id)).toBeNull();
    const g = putBuilding(s, 0, 'guild1', 13, 8, 3); order(s, 0, { t: 'research', id: g.id, what: 'master_human_knight' });
    run(s, RESEARCH['master_human_knight']!.ticks + 5); expect(s.masteryOffer(u.id)).toEqual(MASTERIES['human_knight']);
  });
  it('aucune compétence de classe n’attend plus un niveau de héros', () => {
    for (const l of Object.values(LESSONS).flat()) if (l.ability) expect(ABILITIES[l.ability]!.minLevel).toBe(1);
  });
});
