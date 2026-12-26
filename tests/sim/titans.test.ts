/** Colosses : ce qui les débloque, ce qu'ils refusent de faire, et ce qu'il en reste quand ils tombent. */
import { describe, expect, it } from 'vitest';
import { DOCTRINES_BY_RACE, TITANS, UNITS, buildingId } from '../../src/sim/content/index.ts';
import { createSim, createSimFromSnapshot } from '../../src/sim/index.ts';
import { killUnit } from '../../src/sim/systems/death.ts';
import type { ISim } from '../../src/sim/api.ts';
import { RACES, type RaceId, type SimEvent, type Unit } from '../../src/sim/types.ts';
import { config, putBuilding, putHeroType, setup, world } from './helpers.ts';

const run = (s: ISim, n: number): SimEvent[] => { const out: SimEvent[] = []; for (let i = 0; i < n; i++) { s.step([]); out.push(...s.drainEvents()); } return out; };
const realm = (race: RaceId): ISim => setup({ races: [race, 'human'], gold: 9000 });
const palace = (s: ISim): { level: number } => s.state.buildings.find((b) => b.owner === 0 && b.type.endsWith('_palace'))!;
const summit = (s: ISim, race: RaceId): void => { s.state.players[0]!.doctrines.push(DOCTRINES_BY_RACE[race].find((d) => d.row === 3)!.id); };
/** Le monument est debout et le colosse sort. */
function wake(s: ISim, race: RaceId): { u: Unit; events: SimEvent[]; home: number } {
  palace(s).level = 3; summit(s, race);
  const b = putBuilding(s, 0, 'wonder', 30, 20);
  s.step([{ slot: 0, cmd: { t: 'recruit', id: b.id } }]);
  const events = run(s, UNITS[TITANS[race]]!.recruitTicks! + 20);
  return { u: s.state.units.find((u) => u.type === TITANS[race])!, events, home: b.id };
}

describe('colosses', () => {
  it('le monument exige le palais 3 et un sommet, et il est unique', () => {
    for (const race of RACES) {
      const s = realm(race), type = buildingId(race, 'wonder');
      expect(s.canBuild(0, type)).toMatchObject({ ok: false, detail: 'palace3' });
      palace(s).level = 3;
      s.state.players[0]!.doctrines.push(...DOCTRINES_BY_RACE[race].filter((d) => d.row < 3).map((d) => d.id));
      expect(s.canBuild(0, type)).toMatchObject({ ok: false, reason: 'requirement', detail: 'summit' });
      summit(s, race);
      expect(s.canBuild(0, type).ok).toBe(true);
      putBuilding(s, 0, 'wonder', 30, 20);
      expect(s.canBuild(0, type)).toMatchObject({ ok: false, reason: 'limit' });
    }
  });
  it('chaque race réveille le sien, un seul à la fois, et tout le monde l’apprend', () => {
    for (const race of RACES) {
      const s = realm(race), { u, events, home } = wake(s, race);
      expect(u.hero, race).toBeDefined();
      for (const p of s.state.players) expect(events).toContainEqual(expect.objectContaining({ t: 'alert', slot: p.slot, kind: 'titanRisen' }));
      expect(s.canRecruit(0, home)).toMatchObject({ ok: false, reason: 'limit' });
      expect(s.masteryOffer(u.id)).toBeNull();
    }
  });
  it('ni boutique, ni objet légendaire', () => {
    const s = realm('human'), { u } = wake(s, 'human');
    s.state.players[0]!.relics.push('crown_storm'); u.gold = 2000;
    expect(s.canGive(0, 'crown_storm', putHeroType(s, 0, 'human_knight', 20, 20).id).ok).toBe(true);
    expect(s.canGive(0, 'crown_storm', u.id).ok).toBe(false);
    putBuilding(s, 0, 'market', 24, 20); run(s, 600);
    expect(u.hero).toMatchObject({ potions: 0, trinket: 0, item: null });
  });
  it('tombé, il ne va pas au cimetière : on en rachète un, et l’abattre rapporte', () => {
    const s = realm('human'), { u, home } = wake(s, 'human'), foe = putHeroType(s, 1, 'human_knight', u.x + 1, u.y), before = foe.gold;
    killUnit(world(s), u, 1, foe.id); run(s, 3);
    expect(s.state.players[0]!.dead).toEqual([]);
    expect(s.state.buildings.some((b) => b.type === 'human_graveyard')).toBe(false);
    expect(foe.gold - before).toBeGreaterThan(300);
    expect(s.canRecruit(0, home).ok).toBe(true);
  });
  it('un instantané continue à l’identique', () => {
    // La carte nue des tests ne se relit pas : ici, une vraie carte.
    const s = createSim(config({ races: ['dwarf', 'human'], gold: 9000 })), at = s.state.buildings.find((b) => b.owner === 0)!;
    const u = putHeroType(s, 0, 'dwarf_titan', at.x + 6, at.y + 6, { extraCd: [] }); expect(s.unitDef(u).titan).toBe(true); run(s, 100);
    const c = createSimFromSnapshot(s.snapshot());
    run(s, 300); run(c, 300);
    expect(c.hash()).toBe(s.hash());
  });
});
