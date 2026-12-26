/** Table des unités : type → dessin (pose de repos, ou d'attaque si `atk`). */
import * as beast from './beasts.ts';
import * as blank from './blank.ts';
import * as undead from './heroesUndead.ts';
import * as ink from './ink.ts';
import * as monster from './monsters.ts';
import type { Pen } from './pen.ts';
import * as dwarf from './heroesDwarf.ts';
import * as elf from './heroesElf.ts';
import * as human from './heroesHuman.ts';
import * as titan from './titans.ts';

export type UnitArt = (p: Pen, atk: boolean) => void;
export const unitArt: Record<string, UnitArt> = {
  human_knight: human.knight, human_ranger: human.ranger, human_cleric: human.cleric, human_mage: human.mage,
  human_collector: human.collector, human_builder: human.builder, human_guard: human.guard, human_caravan: human.caravan,
  elf_blade: elf.bladeDancer, elf_archer: elf.archer, elf_druid: elf.druid, elf_bard: elf.bard,
  elf_collector: elf.collector, elf_builder: elf.builder, elf_guard: elf.guard, elf_caravan: elf.caravan,
  dwarf_breaker: dwarf.breaker, dwarf_crossbow: dwarf.crossbowman, dwarf_priest: dwarf.priest, dwarf_bombardier: dwarf.bombardier,
  dwarf_collector: dwarf.collector, dwarf_builder: dwarf.builder, dwarf_guard: dwarf.guard, dwarf_caravan: dwarf.caravan,
  undead_deathknight: undead.deathknight, undead_ghoul: undead.ghoul, undead_necromancer: undead.necromancer, undead_banshee: undead.banshee,
  undead_collector: undead.collector, undead_builder: undead.builder, undead_guard: undead.guard, undead_caravan: undead.caravan,
  mon_rat: monster.rat, mon_wolf: monster.wolf, mon_goblin: monster.goblin, mon_slime: monster.slime, mon_spider: monster.spider,
  mon_bandit: monster.bandit, mon_orc: monster.orc, mon_mummy: monster.mummy, mon_troll: monster.troll, mon_golem: monster.golem, mon_dragon: monster.dragon,
  ink_blot: ink.blot, ink_quill: ink.quillBird, ink_scribe: ink.scribe, ink_boss: ink.boss, npc_notary: ink.notary,
  human_titan: titan.founder, elf_titan: titan.stag, dwarf_titan: titan.piston, undead_titan: titan.uncle,
  blank_crumb: blank.crumb, blank_brush: blank.brush, blank_eraser: blank.eraser, blank_boss: blank.boss, npc_rature: blank.rature,
  leg_boar: beast.boar, leg_owl: beast.owl, leg_knight: beast.faceless, sum_whelp: beast.whelp,
  sum_skeleton: undead.skeleton, sum_treant: monster.treant, sum_golem: monster.dwarfGolem,
};
