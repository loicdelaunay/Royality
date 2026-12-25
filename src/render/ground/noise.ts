/** Textures de bruit répétables, calculées une fois au chargement. */
import { hash2 } from '../util.ts';

function layer(size: number, cells: number, seed: number): Float32Array {
  const out = new Float32Array(size * size);
  const k = cells / size;
  for (let y = 0; y < size; y++) {
    const gy = y * k, y0 = Math.floor(gy), fy = gy - y0, v = fy * fy * (3 - 2 * fy);
    const ya = y0 % cells, yb = (y0 + 1) % cells;
    for (let x = 0; x < size; x++) {
      const gx = x * k, x0 = Math.floor(gx), fx = gx - x0, u = fx * fx * (3 - 2 * fx);
      const xa = x0 % cells, xb = (x0 + 1) % cells;
      const a = hash2(xa, ya, seed), b = hash2(xb, ya, seed), c = hash2(xa, yb, seed), d = hash2(xb, yb, seed);
      out[y * size + x] = a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    }
  }
  return out;
}

export const NOISE_SIZE = 512;
/** R et B : grandes courbes indépendantes (bords coupés aux ciseaux), G : grain moyen (papier qui se consume), A : fibres. */
export function noisePixels(): Uint8Array {
  const n = NOISE_SIZE;
  const r1 = layer(n, 11, 11), r2 = layer(n, 23, 12), g1 = layer(n, 56, 13), g2 = layer(n, 97, 14), b1 = layer(n, 10, 15), b2 = layer(n, 21, 16);
  const px = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    px[i * 4] = Math.round((r1[i]! * 0.78 + r2[i]! * 0.22) * 255);
    px[i * 4 + 1] = Math.round((g1[i]! * 0.7 + g2[i]! * 0.3) * 255);
    px[i * 4 + 2] = Math.round((b1[i]! * 0.78 + b2[i]! * 0.22) * 255);
    px[i * 4 + 3] = 128;
  }
  // Fibres : petits traits clairs ou sombres dans tous les sens, sur un grain fin.
  const grain = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) grain[i] = (hash2(i % n, (i / n) | 0, 77) - 0.5) * 0.35;
  for (let f = 0; f < 2600; f++) {
    let x = hash2(f, 1, 5) * n, y = hash2(f, 2, 5) * n, a = hash2(f, 3, 5) * 6.283;
    const len = 6 + hash2(f, 4, 5) * 16, v = (hash2(f, 5, 5) - 0.5) * 0.9;
    for (let s = 0; s < len; s++) {
      const j = (((y | 0) + n) % n) * n + (((x | 0) + n) % n);
      grain[j] = grain[j]! + v * Math.sin((s / len) * Math.PI);
      a += (hash2(f, s + 10, 6) - 0.5) * 0.5;
      x += Math.cos(a); y += Math.sin(a);
    }
  }
  for (let i = 0; i < n * n; i++) px[i * 4 + 3] = Math.round(Math.min(1, Math.max(0, 0.5 + grain[i]! * 0.5)) * 255);
  return px;
}
