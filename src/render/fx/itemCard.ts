/** Icônes d'objets légendaires posées dans le monde : à terre, en vol, à côté d'un porteur. */
import { SPRITES } from '../../assets/catalog.ts';
import type { SpriteLibrary, SpriteRef } from '../../assets/library.ts';
import type { ItemId } from '../../sim/types.ts';
import type { Ctx } from '../ctx.ts';
import type { CutoutLayer } from '../cutouts.ts';
import type { FxName } from './art.ts';

/** Objets propres à une mission, sans icône au catalogue : ils sont dans la page des effets. */
const ON_LOAN: Readonly<Record<ItemId, FxName>> = { quill: 'quill', letter_a: 'letterA', letter_b: 'letterB', letter_c: 'letterC' };
export const LETTERS: readonly ItemId[] = ['letter_a', 'letter_b', 'letter_c'];
const known = new WeakMap<SpriteLibrary, Map<ItemId, SpriteRef | null>>();
/** Image de l'objet, ancrée en son centre pour tourner sur elle-même ; null si le catalogue ne la connaît pas (objet propre à une mission). */
export function itemRef(c: Ctx, item: ItemId): SpriteRef | null {
  let m = known.get(c.lib);
  if (!m) known.set(c.lib, (m = new Map()));
  let r = m.get(item);
  if (r === undefined) { const id = `i/item_${item}`; r = SPRITES[id] ? { ...c.lib.get(id), ax: 0.5, ay: 0.5 } : null; m.set(item, r); }
  return r;
}
export interface CardPose { size: number; /** Tour sur l'axe vertical, en radians. */ turn?: number; roll?: number; opacity?: number; bias?: number; flash?: number; /** 2 = visible malgré le brouillard. */ fog?: number }
/** Pose l'icône, centrée à la hauteur `h`. */
export function putItem(c: Ctx, layer: CutoutLayer, item: ItemId, x: number, y: number, h: number, o: CardPose): void {
  if (!item) return;
  const ref = itemRef(c, item), turn = Math.cos(o.turn ?? 0);
  if (!ref) { c.world.put(c.atlas.get(ON_LOAN[item] ?? 'quill'), x, y, h, o.size * Math.abs(turn), o.size, o.roll ?? 0, o.bias ?? 0, 1, 1, 1, 1); return; }
  const d = layer.d.reset();
  d.x = x; d.y = y; d.h = h; d.w = o.size * ref.aspect; d.tall = o.size;
  d.sx = Math.max(0.1, Math.abs(turn)); d.mirror = turn < 0; d.roll = o.roll ?? 0; d.opacity = o.opacity ?? 1; d.bias = o.bias ?? 0; d.flash = o.flash ?? 0; d.fog = o.fog ?? 2;
  layer.put(ref);
}
