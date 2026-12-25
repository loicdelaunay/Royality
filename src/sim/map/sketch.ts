/**
 * Planche à dessin d'une carte. Tout se décrit une seule fois, dans le repère du royaume 0 (origine au centre de la
 * carte), puis se peint n fois en tournant : chaque royaume reçoit exactement le même relief, irrégularités comprises.
 */
import { Terrain } from '../types.ts';
import { dir, type Vec } from './geom.ts';
import { noise, rough } from './noise.ts';

/** Nouveau code d'après l'ancien, ou -1 pour ne rien changer. */
export type Paint = number | ((old: number) => number);
export interface Brush {
  /** Ampleur des irrégularités du bord, en tuiles. */
  rough?: number;
  seed?: number;
  /** false : une seule copie (élément central). */
  repeat?: boolean;
}

const LAND = new Set<number>([Terrain.Grass, Terrain.Dirt, Terrain.Road]);
export const isLand = (t: number): boolean => LAND.has(t);
export const isWalkable = (t: number): boolean => t !== Terrain.Water && t !== Terrain.Rock && t !== Terrain.Forest;
/** Ne peint que sur la terre nue. */
export const onLand = (code: number) => (old: number): number => (isLand(old) ? code : -1);
/** Peint seulement par-dessus certains codes. */
export const over = (code: number, ...codes: number[]) => (old: number): number => (codes.includes(old) ? code : -1);

export class Sketch {
  readonly size: number;
  readonly half: number;
  readonly n: number;
  readonly seed: number;
  readonly terrain: Uint8Array;
  private readonly turns: Vec[];
  private salt = 0;

  constructor(size: number, n: number, seed: number) {
    this.size = size; this.half = size / 2; this.n = n; this.seed = seed | 0;
    this.terrain = new Uint8Array(size * size);
    this.turns = Array.from({ length: n }, (_, k) => dir(k / n));
  }

  /** Copie n° k d'un point du repère du royaume 0. */
  copy(p: Vec, k: number): Vec {
    const t = this.turns[((k % this.n) + this.n) % this.n]!;
    return { x: p.x * t.x - p.y * t.y, y: p.x * t.y + p.y * t.x };
  }

  /** Tache ronde ou étirée (`stretch` > 1 le long de l'angle `turn`). */
  blob(c: Vec, r: number, paint: Paint, brush: Brush & { stretch?: number; turn?: number } = {}): void {
    const st = brush.stretch ?? 1, ax = dir(brush.turn ?? 0), root = Math.sqrt(st);
    const amp = brush.rough ?? r * 0.28;
    this.fill(c, (r + amp) * root, amp, brush, (x, y) => {
      const dx = x - c.x, dy = y - c.y;
      const u = (dx * ax.x + dy * ax.y) / root, v = (dy * ax.x - dx * ax.y) * root;
      return Math.sqrt(u * u + v * v) - r;
    }, paint);
  }

  /** Trait épais le long d'une ligne brisée ; `width` = demi-largeur, fixe ou selon l'avancement 0..1. */
  stroke(line: readonly Vec[], width: number | ((t: number) => number), paint: Paint, brush: Brush = {}): void {
    const at = typeof width === 'number' ? (): number => width : width;
    const b = { ...brush, seed: brush.seed ?? this.nextSeed() }, last = line.length - 1;
    for (let i = 0; i < Math.max(1, last); i++) {
      const p = line[i]!, q = line[Math.min(last, i + 1)]!;
      const w0 = at(i / Math.max(1, last)), w1 = at(Math.min(1, (i + 1) / Math.max(1, last)));
      const dx = q.x - p.x, dy = q.y - p.y, l2 = dx * dx + dy * dy;
      const amp = b.rough ?? Math.max(w0, w1) * 0.4;
      const mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
      this.fill(mid, Math.sqrt(l2) / 2 + Math.max(w0, w1) + amp, amp, b, (x, y) => {
        const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - p.x) * dx + (y - p.y) * dy) / l2));
        const ex = x - p.x - t * dx, ey = y - p.y - t * dy;
        return Math.sqrt(ex * ex + ey * ey) - w0 - (w1 - w0) * t;
      }, paint);
    }
  }

  /**
   * Bordure infranchissable, au moins une tuile partout. `square` : coins habités (faux = carte arrondie).
   * `code` reçoit un bruit lent dans [-1, 1], de même symétrie que la carte, pour alterner les matières.
   */
  rim(depth: number, wobble: number, square: boolean, code: (v: number) => number): void {
    const { size, half, terrain } = this, seed = this.nextSeed(), mix = this.nextSeed();
    for (let ty = 0; ty < size; ty++) {
      for (let tx = 0; tx < size; tx++) {
        const x = tx + 0.5 - half, y = ty + 0.5 - half;
        const x4 = x * x * x * x, y4 = y * y * y * y;
        const far = square ? Math.sqrt(Math.sqrt(Math.sqrt(x4 * x4 + y4 * y4))) : Math.sqrt(Math.sqrt(x4 + y4));
        const edge = Math.min(tx, ty, size - 1 - tx, size - 1 - ty) === 0;
        const d = half - far - depth;
        if (edge || d <= -wobble || (d < wobble && d + rough(x, y, seed) * wobble < 0)) terrain[ty * size + tx] = code(this.woven(x, y, 0.07, mix));
      }
    }
  }

  /** Somme de bruits tournés : un bruit qui a la même symétrie que la carte. */
  private woven(x: number, y: number, freq: number, seed: number): number {
    let v = 0;
    for (const t of this.turns) v += noise((x * t.x - y * t.y) * freq + 31.7, (x * t.y + y * t.x) * freq + 11.3, seed);
    return (v * 1.7) / Math.sqrt(this.n);
  }

  /** Motif organique sur toute la carte (mares, taillis), là où le bruit symétrique dépasse `above`. */
  weave(freq: number, above: number, paint: Paint): void {
    const { size, half, terrain } = this, seed = this.nextSeed(), step = 2, m = size / step + 1;
    // Motif lent : un échantillon toutes les deux tuiles puis interpolation, quatre fois moins de calcul.
    const v = new Float64Array(m * m);
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) v[j * m + i] = this.woven(i * step - half, j * step - half, freq, seed);
    for (let y = 0; y < size; y++) {
      const j = Math.floor(y / step), fy = (y + 0.5) / step - j;
      for (let x = 0; x < size; x++) {
        const i = Math.floor(x / step), fx = (x + 0.5) / step - i, c = j * m + i;
        const top = v[c]! + (v[c + 1]! - v[c]!) * fx, low = v[c + m]! + (v[c + m + 1]! - v[c + m]!) * fx;
        if (top + (low - top) * fy <= above) continue;
        const o = y * size + x, code = typeof paint === 'number' ? paint : paint(terrain[o]!);
        if (code >= 0) terrain[o] = code;
      }
    }
  }

  /** Applique une règle à toutes les tuiles (repère centré). */
  each(rule: (x: number, y: number, old: number, i: number) => number): void {
    const { size, half, terrain } = this;
    for (let i = 0; i < terrain.length; i++) {
      const v = rule((i % size) + 0.5 - half, Math.floor(i / size) + 0.5 - half, terrain[i]!, i);
      if (v >= 0) terrain[i] = v;
    }
  }

  /** Code sous un point centré ; Rock hors carte. */
  at(p: Vec): number {
    const x = Math.floor(p.x + this.half), y = Math.floor(p.y + this.half);
    return x < 0 || y < 0 || x >= this.size || y >= this.size ? Terrain.Rock : this.terrain[y * this.size + x]!;
  }

  nextSeed(): number { return Math.imul(this.seed ^ ++this.salt, 0x9e3779b1) ^ (this.salt << 7); }

  /**
   * Boucle commune. `gap` = distance signée au contour (négative dedans), déformée de ±`amp` par un bruit lu dans le
   * repère du royaume 0, donc identique pour toutes les copies. Le bruit n'est calculé que près du contour.
   */
  private fill(c: Vec, radius: number, amp: number, brush: Brush, gap: (x: number, y: number) => number, paint: Paint): void {
    const { size, half, terrain } = this, seed = brush.seed ?? this.nextSeed();
    const copies = brush.repeat === false ? 1 : this.n;
    for (let k = 0; k < copies; k++) {
      const t = this.turns[k]!, m = this.copy(c, k);
      const x0 = Math.max(0, Math.floor(m.x + half - radius)), x1 = Math.min(size - 1, Math.ceil(m.x + half + radius));
      const y0 = Math.max(0, Math.floor(m.y + half - radius)), y1 = Math.min(size - 1, Math.ceil(m.y + half + radius));
      for (let ty = y0; ty <= y1; ty++) {
        for (let tx = x0; tx <= x1; tx++) {
          const px = tx + 0.5 - half, py = ty + 0.5 - half;
          const x = px * t.x + py * t.y, y = py * t.x - px * t.y;
          const d = gap(x, y);
          if (d >= amp || (d > -amp && d + rough(x, y, seed) * amp >= 0)) continue;
          const i = ty * size + tx, v = typeof paint === 'number' ? paint : paint(terrain[i]!);
          if (v >= 0) terrain[i] = v;
        }
      }
    }
  }
}
