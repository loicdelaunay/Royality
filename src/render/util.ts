/** Petits outils du rendu. Ici, le hasard est purement visuel : aucun effet sur la simulation. */

export const TAU = Math.PI * 2;
export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number): number => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Facteur d'approche exponentielle, indépendant de la cadence d'images. */
export const damp = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);

/** Dépasse légèrement puis revient : dépliage de livre pop-up. */
export const easeOutBack = (t: number, s = 1.7): number => {
  const k = t - 1;
  return 1 + (s + 1) * k * k * k + s * k * k;
};
export const easeOutBounce = (t: number): number => {
  if (t < 1 / 2.75) return 7.5625 * t * t;
  if (t < 2 / 2.75) { const k = t - 1.5 / 2.75; return 7.5625 * k * k + 0.75; }
  if (t < 2.5 / 2.75) { const k = t - 2.25 / 2.75; return 7.5625 * k * k + 0.9375; }
  const k = t - 2.625 / 2.75;
  return 7.5625 * k * k + 0.984375;
};
/** Ressort amorti autour de 0, pour rebonds et tremblements. */
export const wobble = (t: number, freq: number, decay: number): number => Math.exp(-decay * t) * Math.sin(t * freq);

/** Tirage stable dans [0,1) à partir de deux entiers et d'une graine. */
export function hash2(x: number, y: number, seed: number): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  h = Math.imul(h, 0x5bd1e995);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/** Bruit de valeur lissé, 0..1. */
export function valueNoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed), c = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}

export type RGB = readonly [number, number, number];
export const hexRgb = (hex: string): RGB => {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

export const INK = '#2b2118';
export const PAPER = '#f6efdf';
