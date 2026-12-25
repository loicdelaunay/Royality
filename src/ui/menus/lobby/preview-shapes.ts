/** Formes de l'aperçu de carte : contours lissés des zones de terrain et projection « table inclinée ». Aucun accès au DOM. */
import { Terrain, type MapData, type TerrainCode } from '../../../sim/types.ts';

export type Loop = [number, number][];

/** Champ lissé d'une zone : 1 au cœur, 0 dehors ; entouré d'un anneau nul pour que tout contour se referme. */
function field(map: MapData, codes: readonly TerrainCode[]): { f: Float32Array; w: number; h: number } {
  const w = map.w + 4, h = map.h + 4;
  const at = (x: number, y: number): number => {
    const cx = Math.min(map.w - 1, Math.max(0, x)), cy = Math.min(map.h - 1, Math.max(0, y));
    return codes.includes(map.terrain[cy * map.w + cx] as TerrainCode) ? 1 : 0;
  };
  const f = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const mx = x - 2, my = y - 2;
    f[y * w + x] = (at(mx, my) * 4 + at(mx - 1, my) + at(mx + 1, my) + at(mx, my - 1) + at(mx, my + 1)) / 8;
  }
  return { f, w, h };
}

/**
 * Contours (marching squares) des tuiles d'un des `codes`, en coordonnées de carte. À remplir en « evenodd » : les îles sont des trous.
 */
export function contours(map: MapData, codes: readonly TerrainCode[], level = 0.42): Loop[] {
  const { f, w, h } = field(map, codes);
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

export interface Standing { x: number; y: number; kind: 'tree' | 'peak' | 'deposit' | 'lair'; size: number; v: number }
/** Petites découpes à planter : arbres et montagnes clairsemés selon l'échelle, gisements, tanières. Triées du fond vers l'avant. `k` = taille du trait. */
export function standing(map: MapData, unit: number, k = 1): Standing[] {
  const out: Standing[] = [];
  const { w, h, terrain } = map;
  const hash = (x: number, y: number): number => {
    let n = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ map.seed;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const same = (x: number, y: number, code: number): boolean => x < 0 || y < 0 || x >= w || y >= h || terrain[y * w + x] === code;
  // Un arbre fait ~9 px de large quelle que soit la taille de la carte : on saute des tuiles quand elle est grande.
  const treeStep = Math.max(1, Math.round((5.5 * k) / unit)), peakStep = Math.max(2, Math.round((11 * k) / unit));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const code = terrain[y * w + x];
    if (code === Terrain.Forest && (x + (y % 2 ? treeStep >> 1 : 0)) % treeStep === 0 && y % treeStep === 0) {
      const r = hash(x, y);
      out.push({ x: x + 0.5 + (r - 0.5) * 0.6, y: y + 0.5 + (hash(y, x) - 0.5) * 0.6, kind: 'tree', size: 7.5 + r * 3, v: r });
    } else if (code === Terrain.Rock && (x + (Math.floor(y / peakStep) % 2 ? peakStep >> 1 : 0)) % peakStep === 0 && y % peakStep === 0) {
      // Plus on est au cœur du massif, plus le sommet est haut.
      let depth = 0;
      while (depth < 4 && same(x - depth - 1, y, code) && same(x + depth + 1, y, code) && same(x, y - depth - 1, code) && same(x, y + depth + 1, code)) depth++;
      out.push({ x: x + 0.5, y: y + 0.5, kind: 'peak', size: 9 + depth * 3 + hash(x, y) * 3, v: hash(y, x) });
    }
  }
  for (const d of map.deposits) out.push({ x: d.x + 1, y: d.y + 1, kind: 'deposit', size: 9, v: 0.5 });
  for (const l of map.lairs) out.push({ x: l.x + 1, y: l.y + 1, kind: 'lair', size: 8 + l.tier * 2, v: hash(l.x, l.y) });
  // Rien ne pousse sur un départ : le repère doit rester lisible.
  const clear = Math.max(3, (9 * k) / unit);
  return out
    .filter((s) => s.kind !== 'tree' || !map.starts.some((p) => Math.abs(p.x - s.x) < clear && Math.abs(p.y - s.y) < clear))
    .sort((a, b) => a.x + a.y - (b.x + b.y) || a.x - b.x);
}
