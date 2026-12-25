import { describe, expect, it } from 'vitest';
import { buildMasks, fordAxes, RANGE, signedDistance, TEXELS } from '../../src/render/ground/masks.ts';
import { placeDecor } from '../../src/render/decor.ts';
import { flatten, PAPERS } from '../../src/render/ground/ground.ts';
import { hexRgb } from '../../src/render/util.ts';
import { buildMap, FIXED_MAPS } from '../../src/sim/map/index.ts';
import { Terrain, type MapData } from '../../src/sim/types.ts';

const map = (w: number, h: number, paint: (x: number, y: number) => number): MapData => {
  const terrain = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) terrain[y * w + x] = paint(x, y);
  return { id: 't', w, h, biome: 'meadow', seed: 3, terrain, starts: [], deposits: [], lairs: [] };
};
const dec = (v: number): number => (v / 255 - 0.5) * 2 * RANGE;

describe('masques du sol', () => {
  it('distance signée exacte sur un bord droit', () => {
    const w = 20, inside = new Uint8Array(w * w);
    for (let y = 0; y < w; y++) for (let x = 10; x < w; x++) inside[y * w + x] = 1;
    const d = signedDistance(inside, w, w);
    for (let x = 0; x < w; x++) expect(d[5 * w + x]).toBeCloseTo(x - 9.5, 5);
  });
  it('un chemin d’une tuile reste visible, l’eau s’arrête à la rive', () => {
    const m = map(24, 24, (x, y) => (x === 6 ? Terrain.Road : x > 14 && y >= 0 ? Terrain.Water : Terrain.Grass)), k = buildMasks(m);
    const at = (a: Uint8Array, c: number, x: number, y: number): number => dec(a[(Math.floor(y * TEXELS) * k.w + Math.floor(x * TEXELS)) * 4 + c]!);
    expect(at(k.a, 2, 6.5, 12)).toBeGreaterThan(0.2);
    expect(at(k.a, 2, 8.5, 12)).toBeLessThan(-0.5);
    expect(at(k.a, 0, 17, 12)).toBeGreaterThan(0.5);
    expect(at(k.a, 0, 13, 12)).toBeLessThan(-0.5);
  });
  it('les planches d’un gué suivent le passage', () => {
    // Rivière verticale (x 10..13) franchie d'ouest en est.
    const m = map(24, 24, (x, y) => (x >= 10 && x <= 13 ? (y >= 11 && y <= 12 ? Terrain.Ford : Terrain.Water) : Terrain.Grass)), a = fordAxes(m)[11 * 24 + 11]!;
    expect(Math.min(a, 1 - a)).toBeLessThan(0.06);
  });
});

describe('décor', () => {
  it('même carte, même décor ; jamais sur l’eau, un départ ou un gisement', () => {
    for (const f of FIXED_MAPS) {
      const m = buildMap({ kind: 'fixed', id: f.id }), k = buildMasks(m), a = placeDecor(m, k), b = placeDecor(m, k);
      expect(b).toEqual(a);
      expect(a.length).toBeGreaterThan(300);
      // Sol dégagé : très peu de menus détails.
      expect(a.filter((d) => d.id[0] === '#').length).toBeLessThan((m.w * m.h) / 25);
      for (const d of a) {
        const t = m.terrain[Math.min(m.h - 1, Math.max(0, Math.floor(d.y))) * m.w + Math.min(m.w - 1, Math.max(0, Math.floor(d.x)))];
        expect(t === Terrain.Water && d.tile >= 0).toBe(false);
        if (d.tile >= 0) for (const s of m.starts) expect(Math.hypot(d.x - s.x, d.y - s.y)).toBeGreaterThan(1.9);
      }
    }
  });
});

describe('papiers du sol', () => {
  /** Image d'essai : fond uni et bandes de contraste donné. */
  const striped = (base: number, gap: number): Uint8ClampedArray => {
    const px = new Uint8ClampedArray(32 * 32 * 4);
    for (let i = 0; i < px.length; i += 4) { const v = base + ((i >> 2) % 4 < 2 ? gap : -gap); px[i] = v; px[i + 1] = v; px[i + 2] = v; px[i + 3] = 255; }
    return px;
  };
  it('la teinte vient du code et le motif reste discret, quelle que soit l’image', () => {
    const tint = hexRgb(PAPERS.desert.grass);
    for (const [base, gap] of [[60, 50], [220, 4], [128, 0]] as const) {
      const out = new Uint8Array(32 * 32 * 4);
      flatten(striped(base, gap), tint, out, 0);
      for (let c = 0; c < 3; c++) {
        let sum = 0, lo = 255, hi = 0;
        for (let i = c; i < out.length; i += 4) { sum += out[i]!; lo = Math.min(lo, out[i]!); hi = Math.max(hi, out[i]!); }
        expect(Math.abs(sum / (32 * 32) - tint[c]! * 255)).toBeLessThan(1);
        expect(hi - lo).toBeLessThan(6);
      }
    }
  });
  it('chaque sol est assez foncé pour détacher un bord crème', () => {
    for (const p of Object.values(PAPERS)) for (const hex of Object.values(p)) { const [r, g, b] = hexRgb(hex); expect(0.3 * r + 0.55 * g + 0.15 * b).toBeLessThan(0.83); }
  });
});
