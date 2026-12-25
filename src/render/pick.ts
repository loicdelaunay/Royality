/** Désignation : unités, puis primes, puis bâtiments, puis sol, selon la silhouette réelle à l'écran. */
import type { SpriteRef } from '../assets/library.ts';
import type { Pick } from '../game/contracts.ts';
import type { Buildings } from './buildings.ts';
import type { CameraRig } from './camera.ts';
import type { Ctx } from './ctx.ts';
import type { Objects } from './fx/objects.ts';
import type { Shapes } from './shapes.ts';
import type { Units } from './units.ts';

const base = { x: 0, y: 0 };

/** Carte debout telle qu'elle est dessinée : ancrage au sol, hauteur, taille monde. */
export interface Card { x: number; y: number; h: number; w: number; tall: number; ref: SpriteRef; mirror: boolean }

/** Position du doigt dans l'image, en fractions depuis le coin haut-gauche ; remplit `out` et rend la taille d'un px en tuiles. */
export function toCard(cam: CameraRig, c: Card, sx: number, sy: number, out: { x: number; y: number }): number {
  cam.groundToScreen(c.x, c.y, c.h, base);
  const k = cam.worldPerPxAt(c.x, c.y);
  // L'étirement compense l'inclinaison : à l'écran la carte garde les proportions de l'image.
  const ax = c.mirror ? 1 - c.ref.ax : c.ref.ax, fx = ((sx - base.x) * k) / c.w + ax;
  out.x = c.mirror ? 1 - fx : fx;
  out.y = ((sy - base.y) * k) / c.tall + c.ref.ay;
  return k;
}
/** Distance en px du doigt au cadre opaque de la carte (0 = dedans), ou -1 au-delà de `slack`. */
export function cardGap(cam: CameraRig, shapes: Shapes, c: Card, sx: number, sy: number, slack: number): number {
  const k = toCard(cam, c, sx, sy, spot), b = shapes.bounds(c.ref);
  const dx = Math.max(b.left - spot.x, spot.x - b.right, 0) * (c.w / k), dy = Math.max(b.top - spot.y, spot.y - b.bottom, 0) * (c.tall / k);
  const d = Math.hypot(dx, dy);
  return d <= slack ? d : -1;
}
const spot = { x: 0, y: 0 };
const card: Card = { x: 0, y: 0, h: 0, w: 1, tall: 1, ref: { page: 0, u0: 0, v0: 0, u1: 1, v1: 1, aspect: 1, ax: 0.5, ay: 1 }, mirror: false };
const set = (x: number, y: number, h: number, w: number, tall: number, ref: SpriteRef, mirror: boolean): Card => {
  card.x = x; card.y = y; card.h = h; card.w = w; card.tall = tall; card.ref = ref; card.mirror = mirror;
  return card;
};

export function pickAt(c: Ctx, units: Units, objects: Objects, buildings: Buildings, sx: number, sy: number, touch: boolean): Pick {
  const cam = c.cam, slack = touch ? 18 : 4, k = c.unitScale;
  let best = 0, score = Infinity;
  for (const v of units.views.values()) {
    if (!v.onScreen || v.vis < 0.5) continue;
    const q = set(v.x, v.y, v.h, v.w * k, v.tall * k, v.ref, v.flip < 0), gap = cardGap(cam, c.shapes, q, sx, sy, slack);
    if (gap < 0) continue;
    // Dans une mêlée : d'abord la silhouette touchée, puis le centre le plus proche, puis celle de devant.
    toCard(cam, q, sx, sy, spot);
    const on = c.shapes.solid(v.ref, spot.x, spot.y);
    cam.groundToScreen(v.x, v.y, v.h + v.tall * 0.4, base);
    const s = gap * 3 + Math.hypot(sx - base.x, sy - base.y) - (on ? 14 : 0) - (v.x + v.y) * 0.05 - (v.def.role === 'hero' ? 4 : 0);
    if (s < score) { score = s; best = v.id; }
  }
  if (best) return { k: 'unit', id: best };
  for (const f of objects.flags.values()) {
    if (!f.onScreen) continue;
    // Le montant affiché au-dessus fait partie de la cible.
    const gap = Math.min(...[0, 24].map((up) => { const g = cardGap(cam, c.shapes, set(f.x, f.y, 0, f.w * k, f.tall * k, f.ref, false), sx, sy + up, slack); return g < 0 ? Infinity : g; }));
    if (gap < score) { score = gap; best = f.id; }
  }
  if (best) return { k: 'flag', id: best };
  const g = cam.screenToGround(sx, sy);
  let front = -Infinity;
  for (const b of buildings.views.values()) {
    if (!b.onScreen) continue;
    const on = g.x >= b.x && g.y >= b.y && g.x < b.x + b.size && g.y < b.y + b.size;
    toCard(cam, set(b.ax, b.ay, 0, b.w, b.tall, b.ref, false), sx, sy, spot);
    if (!on && !c.shapes.solid(b.ref, spot.x, spot.y)) continue;
    // La façade de devant l'emporte ; l'emprise au sol ne sert que si aucune façade ne la cache.
    const depth = b.ax + b.ay - (on && !c.shapes.solid(b.ref, spot.x, spot.y) ? b.size : 0);
    if (depth > front) { front = depth; best = b.id; }
  }
  if (best) return { k: 'building', id: best };
  return { k: 'ground', x: g.x, y: g.y };
}
