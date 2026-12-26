/**
 * Catalogue de TOUTES les images du jeu : identifiants, taille au sol et usage.
 * Partagé par le rendu, l'UI et la chaîne de génération (tools/assets).
 * Une image absente est dessinée en code (src/assets/placeholder.ts), donc le jeu marche toujours.
 *
 * CONVENTION MAGENTA : dans les images, les tissus/bannières aux couleurs du royaume sont en magenta pur (#FF00FF
 * et ses nuances). Le shader remplace m = max(0, min(r,b) - g) par la couleur du joueur. Rien d'autre ne doit
 * tirer vers le magenta, le rose vif ou le violet saturé.
 */
import { BIOMES, RACES, type BiomeId, type RaceId } from '../sim/types.ts';
import { BUILDINGS, DOCTRINES, HEROES_BY_RACE, ITEM_IDS, SPELLS, TITANS, UNITS, RESEARCH } from '../sim/content/index.ts';
import { MISSIONS } from '../sim/scenario/meta.ts';

export type SpriteKind = 'building' | 'unit' | 'decor' | 'icon' | 'portrait' | 'texture' | 'scene' | 'ui';
export interface SpriteSpec {
  id: string;
  kind: SpriteKind;
  /** Largeur au sol en tuiles (building/unit/decor) ; la hauteur suit les proportions de l'image. */
  width: number;
  /** Proportions attendues largeur/hauteur. */
  aspect: number;
  /** Découpe : le sujet est isolé, bord blanc et trait ajoutés par la chaîne. */
  cutout: boolean;
  /** Contient-elle des zones magenta à teinter ? */
  team: boolean;
  race?: RaceId;
  biome?: BiomeId;
}

const out: SpriteSpec[] = [];
const add = (s: SpriteSpec): void => { out.push(s); };

/** Niveaux dessinés : le troisième d'une guilde est son deuxième, plus haut et décoré d'une étoile (render/buildings.ts), pour ne pas alourdir la page de sa race. */
const drawn = (b: { role: string; hp: readonly number[] }): number => (b.role.startsWith('guild') ? 2 : b.hp.length);
export const buildingArt = (type: string, level: number): string => `b/${type}_${Math.min(level, BUILDINGS[type] ? drawn(BUILDINGS[type]!) : level)}`;
/** Bâtiments : b/<type>_<niveau>. Les tanières n'ont qu'un niveau. */
for (const b of Object.values(BUILDINGS)) {
  const levels = drawn(b);
  for (let l = 1; l <= levels; l++) {
    add({ id: `b/${b.id}_${l}`, kind: 'building', width: b.size * (b.role === 'palace' ? 1.25 : 1.2), aspect: b.role === 'tower' ? 0.62 : b.role === 'palace' ? 1 : 1, cutout: true, team: b.race !== null, ...(b.race ? { race: b.race } : {}) });
  }
}
/** Unités : u/<type> au repos/en marche, et u/<type>_atk en attaque (si elle attaque). */
for (const u of Object.values(UNITS)) {
  const w = u.role === 'hero' ? 1.25 : u.radius >= 0.6 ? 2.4 : u.role === 'caravan' ? 1.6 : 1.05;
  const width = u.titan ? 3.7 : u.id === 'blank_boss' ? 4.8 : u.id === 'ink_boss' ? 4.6 : u.id === 'mon_dragon' ? 3.6 : u.id.startsWith('leg_') ? 2.9 : w;
  add({ id: `u/${u.id}`, kind: 'unit', width, aspect: 1, cutout: true, team: u.race !== null, ...(u.race ? { race: u.race } : {}) });
  if (u.attack) add({ id: `u/${u.id}_atk`, kind: 'unit', width, aspect: 1, cutout: true, team: u.race !== null, ...(u.race ? { race: u.race } : {}) });
}
/** Décors par biome : d/<biome>_<nom>. */
export const DECOR: Record<BiomeId, { id: string; width: number; aspect: number }[]> = Object.fromEntries(BIOMES.map((b) => [b, [
  { id: `d/${b}_tree1`, width: 1.7, aspect: 0.75 }, { id: `d/${b}_tree2`, width: 1.6, aspect: 0.75 }, { id: `d/${b}_tree3`, width: 1.3, aspect: 0.8 },
  { id: `d/${b}_rock1`, width: 1.8, aspect: 1.1 }, { id: `d/${b}_rock2`, width: 2.4, aspect: 1 },
  { id: `d/${b}_bush`, width: 0.8, aspect: 1.2 }, { id: `d/${b}_prop1`, width: 0.8, aspect: 1 }, { id: `d/${b}_prop2`, width: 1, aspect: 1 },
]])) as Record<BiomeId, { id: string; width: number; aspect: number }[]>;
for (const b of BIOMES) for (const d of DECOR[b]) add({ ...d, kind: 'decor', cutout: true, team: false, biome: b });
for (const id of ['d/deposit', 'd/flag_attack', 'd/flag_explore', 'd/flag_defend', 'd/scaffold', 'd/rubble', 'd/campfire', 'd/bones']) {
  add({ id, kind: 'decor', width: id === 'd/deposit' || id === 'd/rubble' || id === 'd/scaffold' ? 2 : 0.9, aspect: 1, cutout: true, team: id.startsWith('d/flag') });
}
/** Textures de sol répétables : t/<biome>_<calque>. */
export const GROUND_LAYERS = ['grass', 'dirt', 'road', 'water', 'rock', 'forest'] as const;
for (const b of BIOMES) for (const g of GROUND_LAYERS) add({ id: `t/${b}_${g}`, kind: 'texture', width: 8, aspect: 1, cutout: false, team: false, biome: b });
add({ id: 't/paper', kind: 'texture', width: 8, aspect: 1, cutout: false, team: false });
add({ id: 't/parchment', kind: 'texture', width: 8, aspect: 1, cutout: false, team: false });
/** Icônes rondes : i/... */
for (const s of Object.keys(SPELLS)) add({ id: `i/spell_${s}`, kind: 'icon', width: 1, aspect: 1, cutout: false, team: false });
// Les leçons de guilde se montrent avec la pose d'attaque de leur classe : pas d'image à elles.
for (const r of Object.keys(RESEARCH)) if (!RESEARCH[r]!.unit) add({ id: `i/research_${r}`, kind: 'icon', width: 1, aspect: 1, cutout: false, team: false });
for (const n of ['gold', 'attack', 'explore', 'defend', 'build', 'spells', 'heroes', 'gift', 'settings', 'star', 'potion', 'weapon', 'armor', 'trinket', 'skull', 'clock']) {
  add({ id: `i/${n}`, kind: 'icon', width: 1, aspect: 1, cutout: true, team: false });
}
/** Objets légendaires (à terre, en main et dans les fiches) et édits de l'arbre de recherche. */
for (const i of ITEM_IDS) add({ id: `i/item_${i}`, kind: 'icon', width: 1, aspect: 1, cutout: true, team: false });
for (const e of Object.values(DOCTRINES)) add({ id: `i/edict_${e.id}`, kind: 'icon', width: 1, aspect: 1, cutout: false, team: false, race: e.race });
/**
 * Campagne : carte du monde, vignette de chaque mission, visages.
 * s/campaign : l'écran y pose le chemin des missions (src/ui/menus/campaign/places.ts), de gauche à droite, un quart d'image par acte.
 */
add({ id: 's/campaign', kind: 'scene', width: 1, aspect: 16 / 9, cutout: false, team: false });
for (const m of MISSIONS) add({ id: `s/${m.id}`, kind: 'scene', width: 1, aspect: 16 / 9, cutout: false, team: false, race: m.race });
add({ id: 's/campaign2', kind: 'scene', width: 1, aspect: 16 / 9, cutout: false, team: false });
for (const p of ['rature', 'notary', 'inspector']) add({ id: `p/${p}`, kind: 'portrait', width: 1, aspect: 1, cutout: true, team: false });
/** Portraits : p/<héros> et p/<race>_advisor. */
for (const r of RACES) {
  for (const h of [...HEROES_BY_RACE[r], TITANS[r]]) add({ id: `p/${h}`, kind: 'portrait', width: 1, aspect: 1, cutout: false, team: false, race: r });
  add({ id: `p/${r}_advisor`, kind: 'portrait', width: 1, aspect: 1, cutout: true, team: false, race: r });
  add({ id: `ui/emblem_${r}`, kind: 'ui', width: 1, aspect: 1, cutout: true, team: true, race: r });
  add({ id: `s/${r}`, kind: 'scene', width: 1, aspect: 16 / 9, cutout: false, team: false, race: r });
}
add({ id: 's/title', kind: 'scene', width: 1, aspect: 16 / 9, cutout: false, team: false });
add({ id: 's/victory', kind: 'scene', width: 1, aspect: 16 / 9, cutout: false, team: false });
add({ id: 's/defeat', kind: 'scene', width: 1, aspect: 16 / 9, cutout: false, team: false });
add({ id: 'ui/logo', kind: 'ui', width: 1, aspect: 2, cutout: true, team: false });

export const CATALOG: readonly SpriteSpec[] = out;
export const SPRITES: Readonly<Record<string, SpriteSpec>> = Object.fromEntries(out.map((s) => [s.id, s]));

/** Musiques : /assets/music/<id>.mp3 (absente = silence). */
export const MUSIC = ['menu', 'lobby', 'human_calm', 'human_battle', 'elf_calm', 'elf_battle', 'dwarf_calm', 'dwarf_battle', 'undead_calm', 'undead_battle', 'victory', 'defeat', 'campaign', 'boss', 'blank'] as const;
export type MusicId = (typeof MUSIC)[number];

/**
 * Format de sortie de la chaîne, lu au démarrage : /assets/atlas.json.
 * Pages WebP avec transparence. `x,y,w,h` en pixels ; `ax,ay` = ancrage au sol en fraction de l'image (0.5, ~0.95).
 */
export interface AtlasFile {
  version: number;
  pages: { file: string; w: number; h: number }[];
  sprites: Record<string, { page: number; x: number; y: number; w: number; h: number; ax: number; ay: number }>;
  /** Fichiers seuls (textures répétables, scènes, portraits) : id → chemin relatif à /assets/. */
  files: Record<string, string>;
}
