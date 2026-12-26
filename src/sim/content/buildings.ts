import type { BuildingDef, BuildingRole, BuildingTypeId, RaceId, UnitTypeId } from '../types.ts';
import { LESSONS } from './lessons.ts';
import { HEROES_BY_RACE, TITANS } from './units.ts';

const S = 10;
type Shape = Omit<BuildingDef, 'id' | 'race' | 'role'>;

/** Ossature commune. Chaque race la modifie ci-dessous (coûts, solidité, revenus). */
const BASE: Record<Exclude<BuildingRole, 'lair' | 'quest' | 'unique'>, Shape> = {
  palace: { size: 4, cost: 0, buildTicks: 0, hp: [2400, 3300, 4400], armor: 6, sight: 10, palace: 0, limit: 1, playerBuilt: false,
    upgrades: [{ cost: 900, ticks: 50 * S, palace: 1 }, { cost: 1900, ticks: 75 * S, palace: 2 }],
    income: [140, 220, 310],
    attack: [
      { min: 10, max: 16, type: 'pierce', range: 6.5, cooldown: 12, projectile: 'arrow' },
      { min: 14, max: 22, type: 'pierce', range: 7, cooldown: 11, projectile: 'arrow' },
      { min: 20, max: 30, type: 'pierce', range: 7.5, cooldown: 10, projectile: 'arrow' },
    ] },
  guild1: { size: 3, cost: 450, buildTicks: 26 * S, hp: [750, 1000, 1250], armor: 3, sight: 7, palace: 1, limit: 3, playerBuilt: true, capacity: [3, 4, 5],
    upgrades: [{ cost: 300, ticks: 24 * S, palace: 1 }, { cost: 500, ticks: 34 * S, palace: 2 }] },
  guild2: { size: 3, cost: 420, buildTicks: 24 * S, hp: [650, 900, 1150], armor: 2, sight: 8, palace: 1, limit: 3, playerBuilt: true, capacity: [3, 4, 5],
    upgrades: [{ cost: 280, ticks: 24 * S, palace: 1 }, { cost: 480, ticks: 34 * S, palace: 2 }] },
  guild3: { size: 3, cost: 520, buildTicks: 32 * S, hp: [700, 950, 1200], armor: 2, sight: 7, palace: 1, limit: 2, playerBuilt: true, capacity: [3, 4, 5],
    upgrades: [{ cost: 320, ticks: 26 * S, palace: 1 }, { cost: 540, ticks: 36 * S, palace: 2 }] },
  guild4: { size: 3, cost: 580, buildTicks: 38 * S, hp: [650, 900, 1150], armor: 2, sight: 8, palace: 2, limit: 2, playerBuilt: true, capacity: [3, 4, 5],
    upgrades: [{ cost: 400, ticks: 30 * S, palace: 2 }, { cost: 620, ticks: 40 * S, palace: 3 }] },
  market: { size: 3, cost: 500, buildTicks: 26 * S, hp: [600, 800], armor: 1, sight: 6, palace: 1, limit: 2, playerBuilt: true, income: [70, 120],
    upgrades: [{ cost: 450, ticks: 28 * S, palace: 2 }], research: ['potions', 'trinkets'] },
  forge: { size: 3, cost: 450, buildTicks: 26 * S, hp: [700, 950], armor: 3, sight: 6, palace: 1, limit: 1, playerBuilt: true, income: [10, 20],
    upgrades: [{ cost: 500, ticks: 30 * S, palace: 2 }], research: ['weapon1', 'armor1', 'weapon2', 'armor2', 'weapon3', 'armor3'] },
  inn: { size: 2, cost: 300, buildTicks: 18 * S, hp: [500], armor: 1, sight: 6, palace: 1, limit: 2, playerBuilt: true, income: [45], upgrades: [] },
  tower: { size: 2, cost: 300, buildTicks: 18 * S, hp: [650, 900], armor: 5, sight: 9, palace: 1, limit: 0, playerBuilt: true,
    upgrades: [{ cost: 260, ticks: 20 * S, palace: 2 }],
    attack: [
      { min: 9, max: 13, type: 'pierce', range: 7, cooldown: 12, projectile: 'arrow' },
      { min: 14, max: 20, type: 'pierce', range: 7.5, cooldown: 11, projectile: 'arrow' },
    ] },
  sanctum: { size: 3, cost: 700, buildTicks: 34 * S, hp: [600, 850], armor: 1, sight: 7, palace: 2, limit: 1, playerBuilt: true,
    upgrades: [{ cost: 900, ticks: 40 * S, palace: 3 }] },
  post: { size: 2, cost: 350, buildTicks: 20 * S, hp: [480, 700], armor: 2, sight: 8, palace: 1, limit: 0, playerBuilt: true, income: [100, 170],
    upgrades: [{ cost: 350, ticks: 24 * S, palace: 2 }] },
  // Monument : réveille le colosse du royaume. Un seul des deux debout à la fois.
  wonder: { size: 4, cost: 1000, buildTicks: 45 * S, hp: [1900], armor: 5, sight: 9, palace: 3, limit: 1, playerBuilt: true, summit: true, capacity: [1], upgrades: [] },
  house: { size: 2, cost: 0, buildTicks: 14 * S, hp: [260], armor: 0, sight: 4, palace: 1, limit: 0, playerBuilt: false, income: [22], upgrades: [] },
  graveyard: { size: 2, cost: 0, buildTicks: 6 * S, hp: [420], armor: 2, sight: 5, palace: 1, limit: 1, playerBuilt: false, upgrades: [] },
};

const PROJ: Record<RaceId, 'arrow' | 'leaf' | 'bolt' | 'bone'> = { human: 'arrow', elf: 'leaf', dwarf: 'bolt', undead: 'bone' };
/** Écarts de race : solidité, coût, vitesse de chantier. */
const MOD: Record<RaceId, { hp: number; cost: number; time: number }> = {
  human: { hp: 1, cost: 1, time: 1 },
  elf: { hp: 0.85, cost: 0.95, time: 1 },
  dwarf: { hp: 1.4, cost: 1, time: 1.1 },
  undead: { hp: 0.95, cost: 0.95, time: 0.9 },
};
const r10 = (n: number): number => Math.round(n / 10) * 10;

const UNIQUE: Record<RaceId, Shape> = {
  // Caravansérail : envoie des caravanes vers les comptoirs et marchés alliés, l'or est livré au palais.
  human: { size: 3, cost: 650, buildTicks: 32 * S, hp: [700, 950], armor: 2, sight: 7, palace: 2, limit: 1, playerBuilt: true, income: [40, 60],
    upgrades: [{ cost: 600, ticks: 34 * S, palace: 3 }] },
  // Arbre-Mère : soigne lentement héros et bâtiments proches, et double le revenu des forêts autour de lui.
  elf: { size: 3, cost: 650, buildTicks: 34 * S, hp: [900, 1200], armor: 2, sight: 9, palace: 2, limit: 1, playerBuilt: true, income: [30, 50],
    upgrades: [{ cost: 600, ticks: 36 * S, palace: 3 }] },
  // Grand Canon : très longue portée, dégâts de zone, lent.
  dwarf: { size: 3, cost: 800, buildTicks: 40 * S, hp: [900, 1200], armor: 6, sight: 10, palace: 2, limit: 2, playerBuilt: true,
    upgrades: [{ cost: 750, ticks: 38 * S, palace: 3 }],
    attack: [
      { min: 45, max: 65, type: 'siege', range: 11, cooldown: 45, projectile: 'cannonball', splash: 1.6, vsBuilding: 1.2 },
      { min: 65, max: 95, type: 'siege', range: 13, cooldown: 42, projectile: 'cannonball', splash: 1.9, vsBuilding: 1.2 },
    ] },
  // Puits des Âmes : augmente l'or tiré de chaque mort et relève un squelette de garde de temps en temps.
  undead: { size: 3, cost: 650, buildTicks: 32 * S, hp: [750, 1000], armor: 2, sight: 7, palace: 2, limit: 1, playerBuilt: true, income: [20, 35],
    upgrades: [{ cost: 600, ticks: 34 * S, palace: 3 }] },
};

function build(race: RaceId, role: Exclude<BuildingRole, 'lair' | 'quest'>): BuildingDef {
  const s: Shape = role === 'unique' ? UNIQUE[race] : BASE[role];
  const m = MOD[race];
  const guild = role.startsWith('guild') ? Number(role.slice(5)) - 1 : -1;
  const recruits: UnitTypeId | undefined = guild >= 0 ? HEROES_BY_RACE[race][guild] : undefined;
  const def: BuildingDef = {
    ...s,
    id: `${race}_${role}`, race, role,
    cost: r10(s.cost * m.cost),
    buildTicks: Math.round(s.buildTicks * m.time),
    hp: s.hp.map((h) => r10(h * m.hp)),
    upgrades: s.upgrades.map((u) => ({ ...u, cost: r10(u.cost * m.cost) })),
  };
  if (recruits) { def.recruits = recruits; def.research = LESSONS[recruits]!.map((l) => l.id); }
  if (role === 'wonder') def.recruits = TITANS[race];
  if (s.attack && role !== 'unique') def.attack = s.attack.map((a) => ({ ...a, projectile: PROJ[race] }));
  // Les goules vont en meute.
  if (def.id === 'undead_guild2') def.capacity = [4, 5, 6];
  return def;
}

const ROLES: Exclude<BuildingRole, 'lair' | 'quest'>[] = ['palace', 'guild1', 'guild2', 'guild3', 'guild4', 'market', 'forge', 'inn', 'tower', 'sanctum', 'post', 'unique', 'wonder', 'house', 'graveyard'];
const RACE_LIST: RaceId[] = ['human', 'elf', 'dwarf', 'undead'];

const lair = (id: string, size: number, hp: number): BuildingDef => ({
  id, race: null, role: 'lair', size, cost: 0, buildTicks: 0, hp: [hp], armor: 2, sight: 0, upgrades: [], palace: 0, limit: 0, playerBuilt: false,
});

/** Tanières : quels monstres en sortent, combien au maximum, à quel rythme, et l'or lâché à la destruction. */
export interface LairInfo { tier: 1 | 2 | 3; spawns: UnitTypeId[]; max: number; everyTicks: number; reward: number }
export const LAIRS: Record<BuildingTypeId, LairInfo> = {
  lair_burrow: { tier: 1, spawns: ['mon_rat', 'mon_wolf'], max: 4, everyTicks: 22 * S, reward: 150 },
  lair_goblin: { tier: 1, spawns: ['mon_goblin', 'mon_slime'], max: 4, everyTicks: 26 * S, reward: 200 },
  lair_nest: { tier: 2, spawns: ['mon_spider'], max: 4, everyTicks: 32 * S, reward: 320 },
  lair_camp: { tier: 2, spawns: ['mon_bandit', 'mon_orc'], max: 5, everyTicks: 34 * S, reward: 380 },
  lair_crypt: { tier: 2, spawns: ['mon_mummy', 'mon_rat'], max: 4, everyTicks: 32 * S, reward: 350 },
  lair_cave: { tier: 3, spawns: ['mon_troll', 'mon_golem'], max: 2, everyTicks: 70 * S, reward: 650 },
  /** Encrier : campagne seulement. */
  lair_inkwell: { tier: 3, spawns: ['ink_blot', 'ink_blot', 'ink_quill'], max: 5, everyTicks: 24 * S, reward: 500 },
  /** Plumier : campagne, livre II. */
  lair_pencase: { tier: 3, spawns: ['blank_crumb', 'blank_crumb', 'blank_brush', 'blank_eraser'], max: 6, everyTicks: 22 * S, reward: 500 },
  lair_dragon: { tier: 3, spawns: ['mon_dragon'], max: 1, everyTicks: 180 * S, reward: 1200 },
};

export const BUILDINGS: Record<BuildingTypeId, BuildingDef> = Object.fromEntries([
  ...RACE_LIST.flatMap((r) => ROLES.map((role) => build(r, role))),
  lair('lair_burrow', 2, 420), lair('lair_goblin', 2, 520), lair('lair_nest', 2, 800), lair('lair_camp', 3, 900),
  lair('lair_crypt', 3, 950), lair('lair_cave', 3, 1500), lair('lair_dragon', 3, 2200), lair('lair_inkwell', 3, 1600), lair('lair_pencase', 3, 1900),
  // Lieux d'objectif, neutres : l'autel ne se casse pas, le coffre se force.
  { ...lair('quest_altar', 2, 9999), role: 'quest' as const, armor: 99 }, { ...lair('quest_chest', 2, 1400), role: 'quest' as const, armor: 4 },
].map((b) => [b.id, b]));

/** Ordre du menu de construction. */
export const BUILD_MENU: Exclude<BuildingRole, 'lair' | 'quest'>[] = ['guild1', 'guild2', 'guild3', 'guild4', 'market', 'forge', 'inn', 'post', 'tower', 'sanctum', 'unique', 'wonder'];
export const buildingId = (race: RaceId, role: BuildingRole): BuildingTypeId => `${race}_${role}`;
