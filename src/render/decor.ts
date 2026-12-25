/** Décor planté sur la carte : placement déterministe selon la graine, puis envoi au GPU par seaux visibles. */
import type { SpriteLibrary, SpriteRef } from '../assets/library.ts';
import { SPRITES } from '../assets/catalog.ts';
import { BUILDINGS } from '../sim/content/index.ts';
import { Terrain, type MapData } from '../sim/types.ts';
import type { CameraRig } from './camera.ts';
import { CutoutLayer, STRIDE } from './cutouts.ts';
import { TEXELS } from './ground/masks.ts';
import { hash2, valueNoise } from './util.ts';

export interface DecorItem {
  /** Image du catalogue, ou '#n' pour un menu détail de la page d'effets. */
  id: string;
  x: number; y: number;
  /** Multiplicateur de la largeur du catalogue. */
  scale: number;
  mirror: boolean;
  sway: number;
  /** Affiché si rank < densité. */
  rank: number;
  /** Tuile constructible occupée : l'élément disparaît sous un bâtiment. -1 = jamais. */
  tile: number;
}
export interface DecorMasks { w: number; forest: Float32Array; rock: Float32Array; water: Float32Array }
export const DETAIL_COUNT = 5;

/** Pure : même carte → même décor. */
export function placeDecor(map: MapData, m: DecorMasks): DecorItem[] {
  const { w, h, seed, biome } = map;
  const out: DecorItem[] = [];
  const r = (x: number, y: number, k: number): number => hash2(x, y, seed + k * 101);
  const at = (f: Float32Array, x: number, y: number): number => {
    const px = Math.min(m.w - 1, Math.max(0, Math.floor(x * TEXELS))), py = Math.min(h * TEXELS - 1, Math.max(0, Math.floor(y * TEXELS)));
    return f[py * m.w + px]!;
  };
  const T = map.terrain;
  const keepOut = new Uint8Array(w * h);
  const clear = (cx: number, cy: number, rad: number): void => {
    for (let y = Math.max(0, Math.floor(cy - rad)); y <= Math.min(h - 1, cy + rad); y++) for (let x = Math.max(0, Math.floor(cx - rad)); x <= Math.min(w - 1, cx + rad); x++) keepOut[y * w + x] = 1;
  };
  for (const s of map.starts) clear(s.x, s.y, 3);
  for (const d of map.deposits) clear(d.x + 0.5, d.y + 0.5, 1.4);
  for (const l of map.lairs) { const s = BUILDINGS[l.type]?.size ?? 2; clear(l.x + (s - 1) / 2, l.y + (s - 1) / 2, s / 2 + 0.6); }

  // ── Montagnes : grands pics d'abord, puis moyens, puis éboulis au bord.
  const peaks: { x: number; y: number; r: number }[] = [];
  const free = (x: number, y: number, rad: number): boolean => peaks.every((p) => (p.x - x) ** 2 + (p.y - y) ** 2 >= ((p.r + rad) * 0.5) ** 2);
  const pass = (min: number, rad: number, k: number, kinds: readonly string[], lo: number, hi: number): void => {
    const cand: { x: number; y: number; o: number }[] = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (T[y * w + x] !== Terrain.Rock) continue;
      const px = x + 0.5 + (r(x, y, k) - 0.5) * 0.8, py = y + 0.5 + (r(x, y, k + 1) - 0.5) * 0.8;
      if (at(m.rock, px, py) >= min) cand.push({ x: px, y: py, o: r(x, y, k + 2) });
    }
    cand.sort((a, b) => a.o - b.o || a.x - b.x || a.y - b.y);
    for (const c of cand) {
      if (!free(c.x, c.y, rad)) continue;
      peaks.push({ x: c.x, y: c.y, r: rad });
      const q = Math.floor(c.o * 9973);
      out.push({ id: `d/${biome}_${kinds[q % kinds.length]!}`, x: c.x, y: c.y, scale: lo + (hi - lo) * hash2(q, 3, seed), mirror: q % 2 === 0, sway: 0, rank: 0, tile: -1 });
    }
  };
  pass(1.5, 2.1, 20, ['rock2'], 1.25, 1.7);
  pass(0.75, 1.45, 24, ['rock2', 'rock1', 'rock2'], 0.8, 1.15);
  pass(0.2, 0.95, 28, ['rock1', 'rock2'], 0.5, 0.75);

  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, t = T[i];
    if (t === Terrain.Forest) {
      const deep = at(m.forest, x + 0.5, y + 0.5);
      // Lisière garnie ; au cœur, moins d'arbres mais plus grands.
      const lone = r(x, y, 1), n = deep < 0.9 ? 1 + (lone < 0.16 ? 1 : 0) : lone < 0.72 ? 1 : 0;
      // Les essences poussent par bosquets.
      const grove = valueNoise(x * 0.16, y * 0.16, seed + 7);
      for (let k = 0; k < n; k++) {
        let px = x + 0.5 + (r(x, y, 2 + k * 7) - 0.5) * 1.0, py = y + 0.5 + (r(x, y, 3 + k * 7) - 0.5) * 1.0;
        if (at(m.forest, px, py) < 0.3) { px = x + 0.5 + (px - x - 0.5) * 0.35; py = y + 0.5 + (py - y - 0.5) * 0.35; }
        const pickv = grove * 0.75 + r(x, y, 4 + k * 7) * 0.5;
        const kind = pickv < 0.46 ? 1 : pickv < 0.82 ? 2 : 3;
        const size = 0.82 + r(x, y, 5 + k * 7) * 0.4 + (deep > 1.2 ? 0.3 : 0);
        out.push({ id: `d/${biome}_tree${kind}`, x: px, y: py, scale: size, mirror: r(x, y, 6 + k * 7) < 0.5, sway: 0.045 + r(x, y, 8 + k) * 0.035, rank: k === 0 ? 0 : 0.35 + r(x, y, 9) * 0.65, tile: -1 });
      }
      if (deep < 0.6 && r(x, y, 11) < 0.16) {
        out.push({ id: `d/${biome}_bush`, x: x + 0.5 + (r(x, y, 12) - 0.5) * 0.9, y: y + 0.5 + (r(x, y, 13) - 0.5) * 0.9, scale: 0.75 + r(x, y, 14) * 0.5, mirror: r(x, y, 15) < 0.5, sway: 0.02, rank: 0.2 + r(x, y, 16) * 0.6, tile: -1 });
      }
      continue;
    }
    if ((t !== Terrain.Grass && t !== Terrain.Dirt) || keepOut[i]) continue;
    const px = x + 0.15 + r(x, y, 31) * 0.7, py = y + 0.15 + r(x, y, 32) * 0.7;
    const wild = valueNoise(x * 0.21 + 9, y * 0.21 + 4, seed + 19);
    const roll = r(x, y, 30), mirror = r(x, y, 33) < 0.5, size = 0.75 + r(x, y, 34) * 0.45;
    if (t === Terrain.Grass) {
      if (roll < 0.02 * wild) { out.push({ id: `d/${biome}_bush`, x: px, y: py, scale: size, mirror, sway: 0.02, rank: r(x, y, 35) * 0.8, tile: i }); continue; }
      if (roll < 0.02 * wild + 0.004) { out.push({ id: `d/${biome}_prop1`, x: px, y: py, scale: size, mirror, sway: 0, rank: r(x, y, 35) * 0.8, tile: i }); continue; }
      if (roll < 0.02 * wild + 0.008) { out.push({ id: `d/${biome}_prop2`, x: px, y: py, scale: size, mirror, sway: 0, rank: r(x, y, 35) * 0.8, tile: i }); continue; }
    }
    // Le sol reste vide : un détail toutes les trente tuiles environ.
    if (r(x, y, 40) < (t === Terrain.Dirt ? 0.012 : 0.015 + 0.05 * wild * wild)) {
      const q = Math.floor(r(x, y, 42) * DETAIL_COUNT * 0.999);
      out.push({ id: `#${q}`, x: x + r(x, y, 44), y: y + r(x, y, 46), scale: 0.9 + r(x, y, 48) * 0.5, mirror: r(x, y, 50) < 0.5, sway: 0.008, rank: 0.25 + r(x, y, 52) * 0.75, tile: i });
    }
  }
  return out;
}

const CHUNK = 8;
const MARGIN = 5;

export class DecorField {
  /** Tuiles occupées par un bâtiment connu ; modifier puis appeler `invalidate`. */
  readonly blocked: Uint8Array;
  private readonly layer: CutoutLayer;
  private readonly raw: Float32Array;
  private readonly page: Uint8Array;
  private readonly tile: Int32Array;
  private readonly rank: Float32Array;
  private readonly start: Int32Array;
  private readonly cw: number;
  private readonly ch: number;
  private dirty = true;
  private density = 1;
  private u0 = 0; private u1 = 0; private v0 = 0; private v1 = 0;

  constructor(map: MapData, masks: DecorMasks, lib: SpriteLibrary, details: readonly SpriteRef[], layer: CutoutLayer) {
    this.layer = layer;
    this.blocked = new Uint8Array(map.w * map.h);
    this.cw = Math.ceil(map.w / CHUNK); this.ch = Math.ceil(map.h / CHUNK);
    const chunkOf = (d: DecorItem): number => Math.min(this.ch - 1, Math.max(0, Math.floor(d.y / CHUNK))) * this.cw + Math.min(this.cw - 1, Math.max(0, Math.floor(d.x / CHUNK)));
    const items = placeDecor(map, masks).map((d, i) => ({ d, c: chunkOf(d), i })).sort((a, b) => a.c - b.c || a.i - b.i);
    const n = items.length;
    this.raw = new Float32Array(n * STRIDE); this.page = new Uint8Array(n); this.tile = new Int32Array(n); this.rank = new Float32Array(n);
    this.start = new Int32Array(this.cw * this.ch + 1);
    items.forEach(({ d, c, i: order }, i) => {
      const detail = d.id[0] === '#';
      const ref = detail ? details[Number(d.id.slice(1)) % details.length]! : lib.get(d.id);
      const w = (detail ? 0.42 : SPRITES[d.id]!.width) * d.scale, o = i * STRIDE;
      this.page[i] = ref.page; this.tile[i] = d.tile; this.rank[i] = d.rank;
      this.start[c + 1] = i + 1;
      // Un léger écart de profondeur évite que deux cartes au même niveau clignotent.
      this.raw.set([d.x, 0, d.y, (order % 23) * 0.0015, ref.u0, ref.v0, ref.u1, ref.v1, d.mirror ? -w : w, w / ref.aspect, ref.ax, ref.ay,
        d.sway ? (hash2(order, 1, 3) - 0.5) * 0.07 : 0, 0, 1, 1, 1, 1, 1, 0, 0, 1, d.sway, 1], o);
    });
    for (let c = 1; c <= this.cw * this.ch; c++) if (this.start[c]! < this.start[c - 1]!) this.start[c] = this.start[c - 1]!;
  }
  get count(): number { return this.page.length; }
  invalidate(): void { this.dirty = true; }
  setDensity(d: number): void { if (d !== this.density) { this.density = d; this.dirty = true; } }

  update(cam: CameraRig): void {
    const inside = cam.uMin >= this.u0 && cam.uMax <= this.u1 && cam.vMin >= this.v0 && cam.vMax <= this.v1;
    const wide = (this.u1 - this.u0) * (this.v1 - this.v0) > 2.6 * (cam.uMax - cam.uMin + 2 * MARGIN) * (cam.vMax - cam.vMin + 2 * MARGIN);
    if (!this.dirty && inside && !wide) return;
    this.dirty = false;
    this.u0 = cam.uMin - MARGIN; this.u1 = cam.uMax + MARGIN; this.v0 = cam.vMin - MARGIN; this.v1 = cam.vMax + MARGIN;
    const layer = this.layer, d = this.density;
    layer.begin();
    // Un seau de 8 tuiles couvre ±8 en u et en v autour de son centre ; un grand arbre dépasse d'environ 5 vers le haut.
    for (let cy = 0; cy < this.ch; cy++) for (let cx = 0; cx < this.cw; cx++) {
      const x = (cx + 0.5) * CHUNK, y = (cy + 0.5) * CHUNK, u = x - y, v = x + y;
      if (u + CHUNK + 2 < this.u0 || u - CHUNK - 2 > this.u1 || v + CHUNK < this.v0 || v - CHUNK - 5 > this.v1) continue;
      const c = cy * this.cw + cx;
      for (let i = this.start[c]!, e = this.start[c + 1]!; i < e; i++) {
        if (this.rank[i]! >= d && this.rank[i]! > 0) continue;
        const t = this.tile[i]!;
        if (t >= 0 && this.blocked[t]) continue;
        layer.putRaw(this.page[i]!, this.raw, i * STRIDE);
      }
    }
    layer.end();
  }
}
