/** Décors de départ pour la démo et les captures : chacun remplit un panneau différent. */
import { MISSION } from '../../src/sim/scenario/meta.ts';
import type { QuestKind } from '../../src/sim/types.ts';
import type { MockSim } from './mock-sim.ts';

export function dress(sim: MockSim, scene: string): void {
  if (scene === 'start') return;
  const race = sim.player(0).race;
  const heroes = { human: ['human_knight', 'human_ranger', 'human_cleric', 'human_mage'], elf: ['elf_blade', 'elf_archer', 'elf_druid', 'elf_bard'], dwarf: ['dwarf_breaker', 'dwarf_crossbow', 'dwarf_priest', 'dwarf_bombardier'], undead: ['undead_deathknight', 'undead_ghoul', 'undead_necromancer', 'undead_banshee'] }[race];
  const p = sim.player(0);
  const g1 = sim.addBuilding(0, 'guild1', 8, 52), g2 = sim.addBuilding(0, 'guild2', 18, 52);
  const forge = sim.addBuilding(0, 'forge', 8, 44), market = sim.addBuilding(0, 'market', 19, 45);
  sim.addBuilding(0, 'sanctum', 13, 40);
  sim.addBuilding(0, 'tower', 20, 40, undefined, 0.4);
  market.gold = 84; forge.gold = 12;
  const lair = sim.state.buildings.find((b) => b.owner < 0)!;
  const flag = sim.addFlag(0, 'attack', lair.x + 1, lair.y + 1, lair.id, 250);
  sim.addFlag(0, 'explore', 26, 36, 0, 100);
  heroes.forEach((type, i) => {
    const u = sim.addUnit(0, type, 11 + i * 2.2, 57 - (i % 2), i === 0 ? 'flagAttack' : i === 1 ? 'explore' : i === 2 ? 'rest' : 'wander');
    u.home = i % 2 ? g2.id : g1.id;
    if (i === 0) u.target = flag.id;
    if (i === 2) u.hp = u.maxHp * 0.24;
  });
  g1.queue.push({ kind: 'recruit', what: heroes[0]!, ticksLeft: 110, ticksTotal: 160, paid: 300 }, { kind: 'upgrade', what: '', ticksLeft: 280, ticksTotal: 280, paid: 400 });
  p.research.push('potions', 'weapon1');
  p.dead.push({ id: 900, type: heroes[1]!, hero: { ...sim.state.units.find((u) => u.hero)!.hero!, name: 'Maude l’Égarée', level: 4 }, gold: 0, diedAt: 0 });
  p.spellReady[race === 'human' ? 'human_eye' : 'x'] = 170;
  sim.state.tick = 4210;
  p.gold = 1240;
  sim.step([]);
  if (scene === 'late' || scene === 'end') {
    for (const q of sim.state.players) {
      q.stats = { goldEarned: 9200 - q.slot * 1700, goldSpent: 8000, heroesRecruited: 14 - q.slot * 3, heroesLost: 6 + q.slot, unitsKilled: 132 - 31 * q.slot, buildingsBuilt: 14, buildingsLost: q.slot * 3, buildingsRazed: 9 - 3 * q.slot, flagsPaid: 11 - q.slot * 4, spellsCast: 17 - q.slot * 5,
        timeline: Array.from({ length: 46 }, (_, i) => [Math.round(i * (210 - q.slot * 42) + 60 * Math.sin(i / 3 + q.slot)), Math.round(120 + i * (26 - 6 * q.slot) + 180 * Math.sin(i / 5 + q.slot * 2) * (i / 40))] as [number, number]) };
    }
    sim.state.tick = 13800;
  }
}

/** Édits entamés, objets partout (trésor, héros, sol, ennemi), objectif disputé et quête personnelle. */
export function dressLegends(sim: MockSim, kind: QuestKind = 'altar'): void {
  dress(sim, 'mid');
  const p = sim.player(0), race = p.race, heroes = sim.state.units.filter((u) => u.hero && u.owner === 0);
  sim.building(p.palace)!.level = 2;
  p.gold = 980;
  p.doctrines.push(`${race}_wealth1`, `${race}_wealth2b`, `${race}_war1`);
  p.relics.push('titan_hammer', 'mirror_shield');
  Object.assign(heroes[0]!.hero!, { item: 'avalanche_horn', extraCd: [['avalanche', 140]] });
  p.royalQuest = { kind: 'slay', need: 30, base: 12, bornAt: 0, item: 'golden_goose' };
  sim.addDrop('phoenix_feather', 12, 47, 0);
  const foe = sim.addUnit(1, 'undead_deathknight', 21, 57, 'raid');
  foe.hero!.item = 'crown_storm';
  sim.reveal();
  sim.addQuest(kind, 'league_boots', 26, 46, kind === 'altar' ? [90, 140, 0] : [420, 610, 35]);
  sim.step([]);
}
/** Une mission en cours : objectifs de tous les états, avec repères. */
export function dressMission(sim: MockSim, id: string): void {
  dress(sim, 'mid');
  const m = MISSION[id]!, lair = sim.state.buildings.find((b) => b.owner < 0)!;
  sim.state.scenario = {
    id, fired: [], vars: {}, actors: {}, banned: [],
    objectives: m.objectives.map((o, i) => ({ id: o.id, main: o.main, status: i === 0 ? 'done' : 'active', have: i, need: i === 1 ? 2 : i === 2 ? 5 : 1, until: i === m.objectives.length - 1 ? sim.state.tick + 1500 : 0, x: i === 1 ? 40 : -1, y: i === 1 ? 20 : -1, target: i === 2 ? lair.id : 0 })),
  };
}
