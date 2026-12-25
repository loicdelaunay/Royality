/** Mesures d'équité et de validité d'une carte, utilisées par le générateur (choix du meilleur essai) et par les tests. */
import { BUILDINGS } from '../content/buildings.ts';
import { Terrain, type MapData } from '../types.ts';
import { flood } from './flood.ts';
import { isLand, isWalkable } from './sketch.ts';

export interface StartReport {
  /** Distances à pied en tuiles, triées : gisements, puis tanières par tier (index 1..3). -1 = inaccessible. */
  deposits: number[];
  lairs: [number[], number[], number[], number[]];
  /** Distance à pied vers les autres départs, triée. */
  rivals: number[];
  /** Tuiles de forêt à moins de 18 tuiles du palais, tuiles constructibles à moins de 14. */
  forest: number;
  buildable: number;
}

const lairSize = (type: string): number => BUILDINGS[type]?.size ?? 2;
const asc = (a: number, b: number): number => a - b;

export function measure(m: MapData): StartReport[] {
  const { w, h, terrain } = m;
  return m.starts.map((s, k) => {
    // Distances comptées depuis l'emprise du palais : partir d'une seule tuile fausserait la comparaison d'une demi-tuile.
    const palace = Array.from({ length: 16 }, (_, i) => (s.y - 2 + (i >> 2)) * w + s.x - 2 + (i & 3));
    const { cost } = flood(w, palace, (i) => (!isWalkable(terrain[i]!) ? 0 : terrain[i] === Terrain.Road ? 8 : 10));
    /** Tuile voisine de l'emprise la moins loin : c'est là que s'arrête une unité. */
    const to = (x: number, y: number, size: number): number => {
      let best = -1;
      for (let ty = y - 1; ty <= y + size; ty++) {
        for (let tx = x - 1; tx <= x + size; tx++) {
          const inside = tx >= x && tx < x + size && ty >= y && ty < y + size;
          if (inside || tx < 0 || ty < 0 || tx >= w || ty >= h) continue;
          const c = cost[ty * w + tx]!;
          if (c >= 0 && (best < 0 || c < best)) best = c;
        }
      }
      return best < 0 ? -1 : best / 10;
    };
    let forest = 0, buildable = 0;
    for (let y = Math.max(0, s.y - 18); y < Math.min(h, s.y + 18); y++) {
      for (let x = Math.max(0, s.x - 18); x < Math.min(w, s.x + 18); x++) {
        const d2 = (x + 0.5 - s.x) * (x + 0.5 - s.x) + (y + 0.5 - s.y) * (y + 0.5 - s.y), t = terrain[y * w + x]!;
        if (t === Terrain.Forest && d2 <= 18 * 18) forest++;
        if (isLand(t) && d2 <= 14 * 14) buildable++;
      }
    }
    const tier = (t: number): number[] => m.lairs.filter((l) => l.tier === t).map((l) => to(l.x, l.y, lairSize(l.type))).sort(asc);
    return {
      deposits: m.deposits.map((d) => to(d.x, d.y, 2)).sort(asc),
      lairs: [[], tier(1), tier(2), tier(3)],
      rivals: m.starts.filter((_, j) => j !== k).map((o) => to(o.x - 2, o.y - 2, 4)).sort(asc),
      forest, buildable,
    };
  });
}

/** Écart relatif (max - min) / moyenne entre royaumes. */
export function spread(values: readonly number[]): number {
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return mean === 0 ? 0 : (Math.max(...values) - Math.min(...values)) / mean;
}

export interface Fairness { reachable: boolean; firstDeposit: number; secondDeposit: number; firstLair: number; nearestRival: number; centre: number; forest: number; buildable: number }

export function fairness(r: readonly StartReport[]): Fairness {
  const by = (f: (s: StartReport) => number): number => spread(r.map(f));
  return {
    reachable: r.every((s) => [...s.deposits, ...s.lairs[1], ...s.lairs[2], ...s.lairs[3], ...s.rivals].every((d) => d >= 0)),
    firstDeposit: by((s) => s.deposits[0] ?? 0),
    secondDeposit: by((s) => s.deposits[1] ?? 0),
    firstLair: by((s) => s.lairs[1][0] ?? 0),
    nearestRival: by((s) => s.rivals[0] ?? 0),
    centre: by((s) => s.lairs[3][0] ?? 0),
    forest: by((s) => s.forest),
    buildable: by((s) => s.buildable),
  };
}
