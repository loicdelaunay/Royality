/** Formes de l'aperçu de carte : contours lissés des zones de terrain et projection « table inclinée ». Aucun accès au DOM. */
import type { MapData, TerrainCode } from '../../../sim/types.ts';

export type Loop = [number, number][];

/** Réglages d'un contour : `inset` = tuiles rognées sur tout le bord (feuilles empilées en gradins), `soft` = passes de lissage en plus. */
export interface ContourOptions { level?: number; inset?: number; soft?: number }

/** Distance (en tuiles) de chaque tuile de la zone au bord de la zone. Hors de la carte, la zone est censée continuer. */
function depthOf(map: MapData, codes: readonly TerrainCode[]): Uint16Array {
  const { w, h, terrain } = map, far = 0xffff;
  const d = Uint16Array.from(terrain, (c) => (codes.includes(c as TerrainCode) ? far : 0));
  const relax = (i: number, x: number, y: number, dx: number, dy: number, cost: number): void => {
    const nx = x + dx, ny = y + dy;
    if (nx >= 0 && ny >= 0 && nx < w && ny < h) d[i] = Math.min(d[i]!, d[ny * w + nx]! + cost);
  };
  // Chanfrein 2-3 : deux balayages suffisent, au demi-pas près.
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (d[i]) { relax(i, x, y, -1, 0, 2); relax(i, x, y, 0, -1, 2); relax(i, x, y, -1, -1, 3); relax(i, x, y, 1, -1, 3); } }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (d[i]) { relax(i, x, y, 1, 0, 2); relax(i, x, y, 0, 1, 2); relax(i, x, y, 1, 1, 3); relax(i, x, y, -1, 1, 3); } }
  return d;
}

/**
 * Contours (marching squares) d'une grille de valeurs 0 à 1, en coordonnées de carte. À remplir en « evenodd » : les îles sont des trous.
 * Hors de la grille la zone est censée continuer ; un anneau nul, plus loin, referme tout contour.
 */
export function outlines(grid: ArrayLike<number>, gw: number, gh: number, level: number, soft: number): Loop[] {
  const w = gw + 4, h = gh + 4;
  let src: ArrayLike<number> = grid;
  const at = (x: number, y: number): number => src[Math.min(gh - 1, Math.max(0, y)) * gw + Math.min(gw - 1, Math.max(0, x))]!;
  const blur = (x: number, y: number): number => (at(x, y) * 4 + at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1)) / 8;
  for (let k = 0; k < soft; k++) {
    const next = new Float32Array(gw * gh);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) next[y * gw + x] = blur(x, y);
    src = next;
  }
  const f = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) f[y * w + x] = blur(x - 2, y - 2);
  // Chaque point de coupe vit sur une arête de grille : 2*i = arête horizontale partant du nœud i, 2*i+1 = verticale.
  const next = new Map<number, number>();
  const cut = (a: number, b: number): number => (level - a) / (b - a);
  const point = (edge: number): [number, number] => {
    const i = edge >> 1, x = i % w, y = (i - x) / w;
    const t = edge & 1 ? cut(f[i]!, f[i + w]!) : cut(f[i]!, f[i + 1]!);
    return edge & 1 ? [x - 1.5, y - 1.5 + t] : [x - 1.5 + t, y - 1.5];
  };
  for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
    const i = y * w + x;
    const a = f[i]! >= level, b = f[i + 1]! >= level, c = f[i + w + 1]! >= level, d = f[i + w]! >= level;
    const code = (a ? 1 : 0) | (b ? 2 : 0) | (c ? 4 : 0) | (d ? 8 : 0);
    if (code === 0 || code === 15) continue;
    const top = 2 * i, left = 2 * i + 1, bottom = 2 * (i + w), right = 2 * (i + 1) + 1;
    // Segments orientés, l'intérieur toujours du même côté : chaque point a donc un seul successeur.
    switch (code) {
      case 1: next.set(left, top); break;
      case 2: next.set(top, right); break;
      case 3: next.set(left, right); break;
      case 4: next.set(right, bottom); break;
      case 5: next.set(left, top); next.set(right, bottom); break;
      case 6: next.set(top, bottom); break;
      case 7: next.set(left, bottom); break;
      case 8: next.set(bottom, left); break;
      case 9: next.set(bottom, top); break;
      case 10: next.set(top, right); next.set(bottom, left); break;
      case 11: next.set(bottom, right); break;
      case 12: next.set(right, left); break;
      case 13: next.set(right, top); break;
      case 14: next.set(top, left); break;
    }
  }
  const loops: Loop[] = [];
  for (const start of [...next.keys()]) {
    if (!next.has(start)) continue;
    const loop: Loop = [];
    let e: number | undefined = start;
    while (e !== undefined && next.has(e)) {
      loop.push(point(e));
      const to: number = next.get(e)!;
      next.delete(e);
      e = to;
    }
    if (loop.length > 2) loops.push(loop);
  }
  return loops;
}

/** Contours des tuiles d'un des `codes`. */
export function contours(map: MapData, codes: readonly TerrainCode[], { level = 0.42, inset = 0, soft = 0 }: ContourOptions = {}): Loop[] {
  const depth = inset > 0 ? depthOf(map, codes) : null;
  const grid = Float32Array.from(map.terrain, (c, i) => (depth ? (depth[i]! > inset * 2 ? 1 : 0) : codes.includes(c as TerrainCode) ? 1 : 0));
  return outlines(grid, map.w, map.h, level, soft);
}

/** Passage tuiles → pixels CSS de l'aperçu. Même orientation que la caméra du jeu : l'axe horizontal est x - y. */
export interface Projection { width: number; height: number; unit: number; at(x: number, y: number): [number, number] }
/** Inclinaison de la feuille (hauteur / largeur) : on la redresse un peu quand la boîte est haute. */
const FLAT = 0.52, STEEP = 0.8;
/** `top`, `bottom`, `side` : marges pour ce qui se dresse sur la carte et pour l'épaisseur de la feuille. */
export function fitMap(w: number, h: number, boxW: number, boxH: number): Projection {
  const small = boxW < 220;
  const side = small ? 5 : 14, top = small ? 10 : 22, bottom = small ? 8 : 16;
  const freeW = Math.max(1, boxW - 2 * side), freeH = Math.max(1, boxH - top - bottom);
  const tilt = Math.min(STEEP, Math.max(FLAT, freeH / freeW));
  const unit = Math.min(freeW / (w + h), freeH / ((w + h) * tilt));
  return {
    width: (w + h) * unit + 2 * side, height: (w + h) * unit * tilt + top + bottom, unit,
    at: (x, y) => [side + (x - y + h) * unit, top + (x + y) * unit * tilt],
  };
}

export interface Landmark { x: number; y: number; kind: 'deposit' | 'lair'; size: number }
/** Les seuls repères posés sur la carte : gisements et tanières. Triés du fond vers l'avant. */
export function landmarks(map: MapData): Landmark[] {
  return [
    ...map.deposits.map((d): Landmark => ({ x: d.x + 1, y: d.y + 1, kind: 'deposit', size: 9 })),
    ...map.lairs.map((l): Landmark => ({ x: l.x + 1, y: l.y + 1, kind: 'lair', size: 8 + l.tier * 1.5 })),
  ].sort((a, b) => a.x + a.y - (b.x + b.y) || a.x - b.x);
}
