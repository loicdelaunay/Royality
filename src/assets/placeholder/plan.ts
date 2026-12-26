/** Ce qu'une partie doit charger : identifiants par groupe, tailles en pixels par qualité. Fonctions pures. */
import { CATALOG, SPRITES, type SpriteSpec } from '../catalog.ts';
import type { LoadOptions } from '../library.ts';
import { pack, type PackItem } from './pack.ts';

export type Quality = LoadOptions['quality'];
export interface Group { key: string; ids: string[] }

export const MAX_PAGES = 8;
export const PAGE_MAX: Record<Quality, number> = { low: 2048, medium: 2048, high: 4096 };
export const TEXTURE_SIZE: Record<Quality, number> = { low: 256, medium: 512, high: 1024 };
const SCALE: Record<Quality, number> = { low: 0.64, medium: 1, high: 1.35 };
/** Sol des dessins : 186 sur 200 unités. */
export const ANCHOR_Y = 0.935;

/** Hauteur en pixels à la qualité moyenne. */
function baseHeight(s: SpriteSpec): number {
  if (s.id.startsWith('i/item_')) return 128;
  if (s.kind === 'building') return s.aspect < 0.8 ? 320 : s.width >= 4.5 ? 480 : s.width > 3 ? 284 : 230;
  if (s.kind === 'unit') return s.race && s.width > 3 ? 336 : s.width > 3 ? 420 : s.width > 2 ? 280 : s.width > 1.5 ? 200 : s.width > 1.1 ? 176 : 150;
  if (s.kind === 'decor') return Math.round(Math.min(250, Math.max(110, (s.width * 112) / s.aspect)));
  if (s.id.startsWith('ui/emblem')) return 128;
  return 72;
}
export function sizeOf(id: string, q: Quality): PackItem {
  const s = SPRITES[id]!, h = Math.round(baseHeight(s) * SCALE[q]);
  return { id, w: Math.round(h * s.aspect), h };
}

/**
 * Page des légendes : encre, bêtes, lieux d'objectif, objets à terre. La chaîne d'images (tools/assets/process.ts) suit le même découpage.
 * Le squelette en est : le grimoire à spirale en lève même dans une partie sans Morts-vivants.
 */
const LEGEND = /^(u\/(ink_|leg_|npc_(?!rature)|sum_whelp|sum_skeleton)|b\/(quest_|lair_inkwell)|i\/item_)/;
export const isLegend = (s: Pick<SpriteSpec, 'id'>): boolean => LEGEND.test(s.id);
/** Page du Blanc : l'ennemi du livre II, et Rature qui le retrace. Une page à part, que seules ces missions chargent. */
const BLANK = /^(u\/(blank_|npc_rature)|b\/lair_pencase)/;
export const isBlank = (s: Pick<SpriteSpec, 'id'>): boolean => BLANK.test(s.id);

/** Groupes de découpes utiles à la partie : une race = une page (son monument et son colosse compris), neutres et petites icônes, légendes et Blanc si la partie peut en avoir, décors du biome. */
export function groupsFor(opts: Pick<LoadOptions, 'races' | 'biome' | 'legends' | 'blank'>): Group[] {
  const races = [...new Set(opts.races)], out: Group[] = [], apart = (s: SpriteSpec): boolean => opts.legends === true && isLegend(s);
  const pick = (f: (s: SpriteSpec) => boolean): string[] => CATALOG.filter(f).map((s) => s.id);
  for (const r of races) out.push({ key: r, ids: pick((s) => s.race === r && !apart(s) && (s.kind === 'building' || s.kind === 'unit' || s.id.startsWith('ui/emblem'))) });
  out.push({ key: 'neutral', ids: pick((s) => !s.race && !s.biome && !isLegend(s) && !isBlank(s) && (s.kind === 'building' || s.kind === 'unit' || s.kind === 'decor' || (s.kind === 'icon' && s.cutout))) });
  if (opts.legends) out.push({ key: 'legends', ids: pick(isLegend) });
  if (opts.blank) out.push({ key: 'blank', ids: pick(isBlank) });
  out.push({ key: `decor_${opts.biome}`, ids: pick((s) => s.kind === 'decor' && s.biome === opts.biome) });
  return out;
}
export function texturesFor(opts: Pick<LoadOptions, 'biome'>): string[] {
  return CATALOG.filter((s) => s.kind === 'texture' && (!s.biome || s.biome === opts.biome)).map((s) => s.id);
}
/** Retire des groupes ce que l'atlas fournit déjà. Les restes de groupes entamés sont réunis pour ne pas multiplier les pages. */
export function missingGroups(groups: readonly Group[], have: ReadonlySet<string>): Group[] {
  const out: Group[] = [], rest: string[] = [];
  for (const g of groups) {
    const ids = g.ids.filter((id) => !have.has(id));
    if (ids.length === g.ids.length) out.push(g); else rest.push(...ids);
  }
  if (rest.length) out.push({ key: 'rest', ids: rest });
  return out;
}
/** Pages que demandera le dessin de ces groupes. */
export const pagesFor = (groups: readonly Group[], q: Quality): number =>
  groups.reduce((n, g) => n + pack(g.ids.map((id) => sizeOf(id, q)), PAGE_MAX[q], PAGE_MAX[q]).length, 0);
/**
 * Image de l'atlas à montrer pour `id`, ou null s'il faut la dessiner. Un atlas incomplet ne doit pas faire alterner deux
 * styles sur le même sujet : une attaque absente garde la pose de repos, un niveau absent garde le niveau précédent.
 */
export function standIn(id: string, has: (id: string) => boolean): string | null {
  if (id.endsWith('_atk')) { const rest = id.slice(0, -4); return !has(rest) ? null : has(id) ? id : rest; }
  if (has(id)) return id;
  const m = /^(b\/.+_)([2-9])$/.exec(id);
  if (m) for (let l = Number(m[2]) - 1; l > 0; l--) if (has(m[1]! + l)) return m[1]! + l;
  return null;
}
/** Taille en pixels d'une image isolée demandée par l'interface. */
export function urlSize(s: SpriteSpec): { w: number; h: number } {
  const h = s.kind === 'scene' ? 720 : s.kind === 'portrait' ? 320 : s.kind === 'icon' ? 144 : s.kind === 'texture' ? 512 : s.id === 'ui/logo' ? 420 : s.kind === 'ui' ? 240 : s.kind === 'building' ? 340 : 260;
  return { w: Math.round(h * s.aspect), h };
}
