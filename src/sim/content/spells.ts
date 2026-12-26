import { LESSON_LIST } from './lessons.ts';
import type { RaceId, ResearchDef, SpellDef, SpellId } from '../types.ts';

const S = 10;
/** 6 sorts de souverain par race. `sanctum: 0` = disponible dès le départ. */
const list: SpellDef[] = [
  // Humains
  { id: 'human_heal', race: 'human', cost: 120, cooldown: 12 * S, sanctum: 0, aim: 'area', side: 'ally', radius: 2.5, effect: { k: 'heal', amount: 60 } },
  { id: 'human_eye', race: 'human', cost: 80, cooldown: 25 * S, sanctum: 0, aim: 'area', side: 'any', radius: 8, effect: { k: 'reveal', ticks: 20 * S } },
  { id: 'human_bless', race: 'human', cost: 200, cooldown: 35 * S, sanctum: 1, aim: 'area', side: 'ally', radius: 3.5, effect: { k: 'status', status: 'bless', mag: 0.35, ticks: 20 * S, on: 'ally' } },
  { id: 'human_lightning', race: 'human', cost: 280, cooldown: 22 * S, sanctum: 1, aim: 'area', side: 'enemy', radius: 1.6, effect: { k: 'damage', amount: 95, type: 'magic', vsBuilding: 1 } },
  { id: 'human_recall', race: 'human', cost: 250, cooldown: 60 * S, sanctum: 2, aim: 'area', side: 'ally', radius: 4, effect: { k: 'recall' } },
  { id: 'human_judgement', race: 'human', cost: 700, cooldown: 100 * S, sanctum: 2, aim: 'area', side: 'enemy', radius: 3.2, effect: { k: 'damage', amount: 190, type: 'magic', vsBuilding: 1.3 } },
  // Elfes
  { id: 'elf_bloom', race: 'elf', cost: 130, cooldown: 16 * S, sanctum: 0, aim: 'area', side: 'ally', radius: 3, effect: { k: 'zone', zone: 'heal', mag: 9, ticks: 10 * S } },
  { id: 'elf_wind', race: 'elf', cost: 110, cooldown: 25 * S, sanctum: 0, aim: 'area', side: 'ally', radius: 3.5, effect: { k: 'status', status: 'haste', mag: 0.5, ticks: 15 * S, on: 'ally' } },
  { id: 'elf_thorns', race: 'elf', cost: 220, cooldown: 28 * S, sanctum: 1, aim: 'area', side: 'enemy', radius: 2.8, effect: { k: 'zone', zone: 'thorns', mag: 9, ticks: 8 * S } },
  { id: 'elf_mist', race: 'elf', cost: 200, cooldown: 45 * S, sanctum: 1, aim: 'area', side: 'ally', radius: 4, effect: { k: 'zone', zone: 'fog', mag: 0.5, ticks: 15 * S } },
  { id: 'elf_treants', race: 'elf', cost: 450, cooldown: 75 * S, sanctum: 2, aim: 'area', side: 'any', radius: 2, effect: { k: 'summon', unit: 'sum_treant', count: 2, ticks: 60 * S } },
  { id: 'elf_starfall', race: 'elf', cost: 650, cooldown: 95 * S, sanctum: 2, aim: 'area', side: 'enemy', radius: 3.8, effect: { k: 'damage', amount: 165, type: 'magic', vsBuilding: 1 } },
  // Nains
  { id: 'dwarf_ale', race: 'dwarf', cost: 110, cooldown: 20 * S, sanctum: 0, aim: 'area', side: 'ally', radius: 3, effect: { k: 'status', status: 'rage', mag: 0.35, ticks: 14 * S, on: 'ally' } },
  { id: 'dwarf_repair', race: 'dwarf', cost: 150, cooldown: 18 * S, sanctum: 0, aim: 'building', side: 'ally', radius: 0, effect: { k: 'repair', amount: 450 } },
  { id: 'dwarf_stoneskin', race: 'dwarf', cost: 220, cooldown: 38 * S, sanctum: 1, aim: 'area', side: 'ally', radius: 3.5, effect: { k: 'status', status: 'shield', mag: 0.5, ticks: 14 * S, on: 'ally' } },
  { id: 'dwarf_barrage', race: 'dwarf', cost: 300, cooldown: 28 * S, sanctum: 1, aim: 'area', side: 'enemy', radius: 2.4, effect: { k: 'damage', amount: 80, type: 'siege', vsBuilding: 2 } },
  { id: 'dwarf_golem', race: 'dwarf', cost: 480, cooldown: 80 * S, sanctum: 2, aim: 'area', side: 'any', radius: 1, effect: { k: 'summon', unit: 'sum_golem', count: 1, ticks: 75 * S } },
  { id: 'dwarf_quake', race: 'dwarf', cost: 680, cooldown: 100 * S, sanctum: 2, aim: 'area', side: 'enemy', radius: 4.5, effect: { k: 'zone', zone: 'quake', mag: 34, ticks: 6 * S } },
  // Morts-vivants
  { id: 'undead_raise', race: 'undead', cost: 120, cooldown: 18 * S, sanctum: 0, aim: 'area', side: 'any', radius: 4, effect: { k: 'raise', unit: 'sum_skeleton', max: 4, ticks: 50 * S } },
  { id: 'undead_drain', race: 'undead', cost: 140, cooldown: 16 * S, sanctum: 0, aim: 'unit', side: 'enemy', radius: 0, effect: { k: 'damage', amount: 75, type: 'magic', vsBuilding: 1 } },
  { id: 'undead_plague', race: 'undead', cost: 230, cooldown: 30 * S, sanctum: 1, aim: 'area', side: 'enemy', radius: 3, effect: { k: 'zone', zone: 'plague', mag: 9, ticks: 10 * S } },
  { id: 'undead_terror', race: 'undead', cost: 220, cooldown: 40 * S, sanctum: 1, aim: 'area', side: 'enemy', radius: 3.5, effect: { k: 'status', status: 'fear', mag: 1, ticks: 5 * S, on: 'enemy' } },
  { id: 'undead_curse', race: 'undead', cost: 320, cooldown: 45 * S, sanctum: 2, aim: 'area', side: 'enemy', radius: 4, effect: { k: 'status', status: 'curse', mag: 0.4, ticks: 16 * S, on: 'enemy' } },
  { id: 'undead_horde', race: 'undead', cost: 600, cooldown: 95 * S, sanctum: 2, aim: 'area', side: 'any', radius: 2.5, effect: { k: 'summon', unit: 'sum_skeleton', count: 8, ticks: 60 * S } },
];
export const SPELLS: Record<SpellId, SpellDef> = Object.fromEntries(list.map((s) => [s.id, s]));
export const SPELLS_BY_RACE: Record<RaceId, SpellId[]> = {
  human: list.filter((s) => s.race === 'human').map((s) => s.id),
  elf: list.filter((s) => s.race === 'elf').map((s) => s.id),
  dwarf: list.filter((s) => s.race === 'dwarf').map((s) => s.id),
  undead: list.filter((s) => s.race === 'undead').map((s) => s.id),
};

/** Recherches : elles débloquent ce que les héros peuvent ACHETER (leur or finit dans la caisse du bâtiment). */
const research: ResearchDef[] = [
  { id: 'potions', role: 'market', level: 1, cost: 200, ticks: 22 * S },
  { id: 'trinkets', role: 'market', level: 2, cost: 400, ticks: 32 * S },
  { id: 'weapon1', role: 'forge', level: 1, cost: 250, ticks: 26 * S },
  { id: 'armor1', role: 'forge', level: 1, cost: 250, ticks: 26 * S },
  { id: 'weapon2', role: 'forge', level: 2, cost: 500, ticks: 38 * S, requires: 'weapon1' },
  { id: 'armor2', role: 'forge', level: 2, cost: 500, ticks: 38 * S, requires: 'armor1' },
  { id: 'weapon3', role: 'forge', level: 2, cost: 900, ticks: 52 * S, requires: 'weapon2' },
  { id: 'armor3', role: 'forge', level: 2, cost: 900, ticks: 52 * S, requires: 'armor2' },
];
export const RESEARCH: Record<string, ResearchDef> = Object.fromEntries([...research, ...LESSON_LIST].map((r) => [r.id, r]));

/** Prix payés par les héros. */
export const SHOP = {
  potion: 35, potionHeal: 0.45, maxPotions: 3,
  trinket: 150,                         // +15 % PV, +1 régénération
  weapon: [90, 180, 320], weaponBonus: 0.2,  // +20 % de dégâts par palier
  armor: [90, 180, 320], armorBonus: 3,      // +3 d'armure par palier
  inn: 12,                              // une nuit : soigne deux fois plus vite qu'à la guilde
} as const;
