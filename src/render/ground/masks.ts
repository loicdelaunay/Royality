/**
 * Masques du sol : pour chaque feuille de papier (eau, terre, route, forêt, roche, gué), une distance signée au bord,
 * à 4 texels par tuile. Positive à l'intérieur, en tuiles, bornée à ±RANGE puis codée sur 8 bits.
 */
import { Terrain, type MapData } from '../../sim/types.ts';
import { valueNoise } from '../util.ts';

export const TEXELS = 4;
export const RANGE = 2.5;

export interface GroundMasks {
  w: number; h: number;
  /** eau, terre, route, forêt */
  a: Uint8Array;
  /** roche, gué, axe de passage du gué (fraction de demi-tour), seconde feuille de prairie */
  b: Uint8Array;
  /** Distance signée à la roche et à l'eau, en tuiles, pour placer le décor. */
  rock: Float32Array;
  water: Float32Array;
  forest: Float32Array;
}

/** Distance signée (en texels) par double balayage de chanfrein ; assez précise, les bords sont bruités ensuite. */
export function signedDistance(inside: Uint8Array, w: number, h: number): Float32Array {
  const BIG = 1e6, D = Math.SQRT2;
  // Une bordure d'une case évite tout test de bord dans les boucles.
  const W = w + 2, run = (want: number): Float32Array => {
    const d = new Float32Array(W * (h + 2)).fill(BIG);
    for (let y = 0; y < h; y++) for (let x = 0, o = (y + 1) * W + 1, i = y * w; x < w; x++, o++, i++) if (inside[i] === want) d[o] = 0;
    for (let y = 1; y <= h; y++) for (let x = 1, o = y * W + 1; x <= w; x++, o++) {
      let v = d[o]!;
      if (v === 0) continue;
      const l = d[o - 1]! + 1, u = d[o - W]! + 1, p = d[o - W - 1]! + D, q = d[o - W + 1]! + D;
      if (l < v) v = l; if (u < v) v = u; if (p < v) v = p; if (q < v) v = q;
      d[o] = v;
    }
    for (let y = h; y >= 1; y--) for (let x = w, o = y * W + w; x >= 1; x--, o--) {
      let v = d[o]!;
      if (v === 0) continue;
      const r = d[o + 1]! + 1, u = d[o + W]! + 1, p = d[o + W + 1]! + D, q = d[o + W - 1]! + D;
      if (r < v) v = r; if (u < v) v = u; if (p < v) v = p; if (q < v) v = q;
      d[o] = v;
    }
    return d;
  };
  const toOut = run(0), toIn = run(1);
  const out = new Float32Array(w * h);
  // Le bord passe entre deux texels : un demi-texel de part et d'autre.
  for (let y = 0, i = 0; y < h; y++) for (let x = 0, o = (y + 1) * W + 1; x < w; x++, i++, o++) out[i] = inside[i] ? toOut[o]! - 0.5 : 0.5 - toIn[o]!;
  return out;
}

function blur(src: Float32Array, w: number, h: number, r: number): void {
  const tmp = new Float32Array(src.length);
  const n = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    let s = 0;
    const o = y * w;
    for (let k = -r; k <= r; k++) s += src[o + Math.min(w - 1, Math.max(0, k))]!;
    for (let x = 0; x < w; x++) {
      tmp[o + x] = s / n;
      s += src[o + Math.min(w - 1, x + r + 1)]! - src[o + Math.max(0, x - r)]!;
    }
  }
  // Verticale par lignes entières : bien plus rapide que colonne par colonne.
  const sum = new Float32Array(w);
  const row = (y: number): number => Math.min(h - 1, Math.max(0, y)) * w;
  for (let k = -r; k <= r; k++) for (let x = 0, o = row(k); x < w; x++) sum[x] = sum[x]! + tmp[o + x]!;
  for (let y = 0; y < h; y++) {
    const o = y * w, add = row(y + r + 1), sub = row(y - r);
    for (let x = 0; x < w; x++) { src[o + x] = sum[x]! / n; sum[x] = sum[x]! + tmp[add + x]! - tmp[sub + x]!; }
  }
}

/** Feuille couvrant les tuiles retenues : distance en tuiles, escaliers de tuiles adoucis. */
export function sheet(map: MapData, keep: (code: number) => boolean, grow: number, soften = 2): Float32Array {
  const w = map.w * TEXELS, h = map.h * TEXELS;
  const inside = new Uint8Array(w * h), lim = RANGE * TEXELS;
  let any = false;
  for (let ty = 0; ty < map.h; ty++) for (let tx = 0; tx < map.w; tx++) {
    if (!keep(map.terrain[ty * map.w + tx]!)) continue;
    any = true;
    for (let k = 0; k < TEXELS; k++) { const o = (ty * TEXELS + k) * w + tx * TEXELS; inside.fill(1, o, o + TEXELS); }
  }
  if (!any) return new Float32Array(w * h).fill(-lim / TEXELS);
  return finish(inside, w, h, grow, soften);
}
function finish(inside: Uint8Array, w: number, h: number, grow: number, soften: number): Float32Array {
  const d = signedDistance(inside, w, h);
  const lim = RANGE * TEXELS;
  for (let i = 0; i < d.length; i++) d[i] = Math.min(lim, Math.max(-lim, d[i]!));
  blur(d, w, h, soften); blur(d, w, h, soften);
  for (let i = 0; i < d.length; i++) d[i] = d[i]! / TEXELS + grow;
  return d;
}

/** Grandes taches de prairie plus claire, posées sur la première feuille et tenues à distance de l'eau. */
function meadowPatches(map: MapData, water: Float32Array): Float32Array {
  const w = map.w * TEXELS, h = map.h * TEXELS, inside = new Uint8Array(w * h);
  // Bruit lent : calculé aux coins des tuiles, interpolé entre eux.
  const W = map.w + 1, n = new Float32Array(W * (map.h + 1));
  for (let y = 0; y <= map.h; y++) for (let x = 0; x < W; x++) n[y * W + x] = valueNoise(x * 0.095, y * 0.095, map.seed + 41) * 0.7 + valueNoise(x * 0.21, y * 0.21, map.seed + 43) * 0.3;
  for (let y = 0, i = 0; y < h; y++) {
    const ty = (y / TEXELS) | 0, fy = (y + 0.5) / TEXELS - ty;
    for (let x = 0; x < w; x++, i++) {
      if (water[i]! >= -0.9) continue;
      const tx = (x / TEXELS) | 0, fx = (x + 0.5) / TEXELS - tx, o = ty * W + tx;
      const u = n[o]! * (1 - fx) + n[o + 1]! * fx, v = n[o + W]! * (1 - fx) + n[o + W + 1]! * fx;
      if (u * (1 - fy) + v * fy > 0.56) inside[i] = 1;
    }
  }
  return finish(inside, w, h, 0, 5);
}

export const encode = (d: number): number => Math.round(Math.min(1, Math.max(0, d / (2 * RANGE) + 0.5)) * 255);

export function buildMasks(map: MapData): GroundMasks {
  const w = map.w * TEXELS, h = map.h * TEXELS;
  const T = Terrain;
  const water = sheet(map, (c) => c === T.Water || c === T.Ford, 0);
  // Les chemins continuent sous les gués, et la terre déborde un peu sous les chemins.
  const dirt = sheet(map, (c) => c === T.Dirt || c === T.Road, 0.32, 3);
  const road = sheet(map, (c) => c === T.Road, 0.2);
  const forest = sheet(map, (c) => c === T.Forest, 0.2, 3);
  const rock = sheet(map, (c) => c === T.Rock, 0.1);
  const ford = sheet(map, (c) => c === T.Ford, 0.22, 1);
  const axes = fordAxes(map), patch = meadowPatches(map, water);
  const a = new Uint8Array(w * h * 4), b = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, o = i * 4;
    a[o] = encode(water[i]!); a[o + 1] = encode(dirt[i]!); a[o + 2] = encode(road[i]!); a[o + 3] = encode(forest[i]!);
    b[o] = encode(rock[i]!); b[o + 1] = encode(ford[i]!);
    b[o + 2] = Math.round(Math.max(0, axes[((y / TEXELS) | 0) * map.w + ((x / TEXELS) | 0)]!) * 255);
    b[o + 3] = encode(patch[i]!);
  }
  return { w, h, a, b, rock, water, forest };
}

/**
 * Sens de passage de chaque gué, en fraction de demi-tour (0 = le long de x, 0.5 = le long de y).
 * C'est l'axe principal des rives touchées, commun à tout le gué : ses planches restent parallèles.
 */
export function fordAxes(map: MapData): Float32Array {
  const { w, h, terrain } = map, out = new Float32Array(w * h).fill(-1), T = Terrain;
  const queue: number[] = [];
  for (let start = 0; start < w * h; start++) {
    if (terrain[start] !== T.Ford || out[start]! >= 0) continue;
    queue.length = 0; queue.push(start);
    out[start] = 0;
    const shore: number[] = [];
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q]!, x = i % w, y = (i - x) / w;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy, j = ny * w + nx;
        if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const t = terrain[j]!;
        if (t === T.Ford) { if (out[j]! < 0) { out[j] = 0; queue.push(j); } } else if (t !== T.Water && !(dx && dy)) shore.push(nx, ny);
      }
    }
    const pts = shore.length >= 4 ? shore : queue.flatMap((i) => [i % w, Math.floor(i / w)]);
    let mx = 0, my = 0;
    for (let k = 0; k < pts.length; k += 2) { mx += pts[k]!; my += pts[k + 1]!; }
    mx /= pts.length / 2; my /= pts.length / 2;
    let xx = 0, yy = 0, xy = 0;
    for (let k = 0; k < pts.length; k += 2) { const a = pts[k]! - mx, b = pts[k + 1]! - my; xx += a * a; yy += b * b; xy += a * b; }
    const angle = (((0.5 * Math.atan2(2 * xy, xx - yy)) / Math.PI) + 1) % 1;
    for (const i of queue) out[i] = angle;
  }
  // Le tablier déborde sur les tuiles voisines : elles prennent l'axe du gué qu'elles touchent.
  const spread = out.slice();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (out[y * w + x]! >= 0) continue;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < w && ny < h && out[ny * w + nx]! >= 0) spread[y * w + x] = out[ny * w + nx]!;
    }
  }
  return spread;
}
