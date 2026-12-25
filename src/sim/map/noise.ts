/** Bruit de valeur sur réseau entier. N'utilise que des opérations exactes : même carte sur tous les appareils. */

export function hash2(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ (seed | 0);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return (h ^ (h >>> 15)) >>> 0;
}

/** Bruit lissé dans [-1, 1], une bosse par unité. */
export function noise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed), b = hash2(ix + 1, iy, seed), c = hash2(ix, iy + 1, seed), d = hash2(ix + 1, iy + 1, seed);
  const top = a + (b - a) * ux, low = c + (d - c) * ux;
  return (top + (low - top) * uy) / 2147483648 - 1;
}

/** Deux octaves : assez de détail pour un bord de papier déchiré, sans grain. */
export const rough = (x: number, y: number, seed: number): number =>
  noise(x * 0.17, y * 0.17, seed) * 0.7 + noise(x * 0.41, y * 0.41, seed ^ 0x5bd1e995) * 0.3;
