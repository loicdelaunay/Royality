/** Décors de départ pour la démo et les captures : chacun remplit un panneau différent. */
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
