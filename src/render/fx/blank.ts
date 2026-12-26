/** Le Blanc qui dure : chemin effacé derrière les Gommes, page blanche autour d'un Plumier, carapace de la Grande Gomme. */
import type { Ctx } from '../ctx.ts';
import { clamp01, easeOutBack, hash2, TAU } from '../util.ts';
import { BAND, COOL, PAGE } from './blankFx.ts';
import { DECAL } from './decals.ts';

interface Spot { x: number; y: number; r: number; t: number; life: number }
const MAX = 170;
/** Traînée : des ronds serrés dessinés d'abord en gris, puis en blanc, si bien qu'ils ne font qu'une bande au bord net. */
export class BlankTrail {
  private readonly spots: Spot[] = [];
  private at = 0;

  leave(x: number, y: number, r: number, life: number): void {
    const p: Spot = this.spots.length < MAX ? { x: 0, y: 0, r: 0, t: 0, life: 0 } : this.spots[this.at]!;
    if (this.spots.length < MAX) this.spots.push(p);
    this.at = (this.at + 1) % MAX;
    p.x = x; p.y = y; p.r = r; p.t = 0; p.life = life;
  }
  draw(c: Ctx): void {
    for (const p of this.spots) p.t += c.dt;
    for (const [rim, col] of [[0.08, COOL], [0, PAGE]] as const) for (const p of this.spots) {
      if (p.t >= p.life || !c.cam.sees(p.x, p.y, p.r, 0.1)) continue;
      const s = p.r * easeOutBack(clamp01(p.t / 0.35), 1) * clamp01((p.life - p.t) / 3) + rim;
      c.decals.put(DECAL.blot, p.x, p.y, s, s, 0, 0, 0, col[0], col[1], col[2], 1);
    }
  }
  clear(): void { this.spots.length = 0; this.at = 0; }
}

/** Page blanche d'un Plumier : elle gagne du terrain, et des pelures s'en envolent. `age` en secondes. */
export function blankSheet(c: Ctx, id: number, x: number, y: number, size: number, age: number): void {
  const grow = 0.5 + 0.5 * clamp01(age / 14), r = size * 0.98 * grow;
  for (const [rim, col] of [[0.09, COOL], [0, PAGE]] as const) {
    c.decals.put(DECAL.blot, x, y, r * 0.82 + rim, r * 0.82 + rim, 0, 0, 0, col[0], col[1], col[2], 1);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + hash2(id, i, 3) * 0.5, reach = r * (0.72 + 0.16 * hash2(id, i, 7)), s = r * (0.24 + 0.14 * hash2(id, i, 11)) + 0.04 * Math.sin(c.time * 0.9 + i * 2) + rim;
      c.decals.put(DECAL.blot, x + Math.cos(a) * reach, y + Math.sin(a) * reach, s, s, 0, 0, 0, col[0], col[1], col[2], 1);
    }
  }
  if (Math.random() < c.dt * 2) shavings(c, x + (Math.random() - 0.5) * r, y + (Math.random() - 0.5) * r, 0.9, 1);
}
/** Pelures de gomme qui s'envolent en frisant. */
export function shavings(c: Ctx, x: number, y: number, h: number, n: number): void {
  const e = c.parts.e.reset();
  e.x = x; e.y = y; e.h = h; e.spread = 0.3; e.speed = 0.6; e.up = 1.6; e.upVar = 0.8; e.gravity = 2.6; e.size = 0.3; e.sizeVar = 0.4; e.life = 1.5; e.flutter = 1.1; e.spin = 4;
  c.parts.emit('shaving', n);
}
/** La Grande Gomme est intouchable : des plaques à bande bleue tournent autour d'elle sous un cadenas. `k` = ouverture 0..1. */
export function blankShell(c: Ctx, x: number, y: number, w: number, tall: number, k: number): void {
  if (k <= 0.02) return;
  c.decals.put(DECAL.ring, x, y, w * 0.62 * k, w * 0.62 * k, c.time * 0.5, 0.18, 1, PAGE[0], PAGE[1], PAGE[2], 1);
  c.decals.put(DECAL.dashes, x, y, w * 0.71 * k, w * 0.71 * k, 0, 0.09, -c.time * 0.4, BAND[0], BAND[1], BAND[2], 1);
  const n = 11, ref = c.atlas.get('blankPlate');
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU - c.time * 0.7, row = i % 2, s = w * (row ? 0.25 : 0.29) * easeOutBack(k), q = w * (row ? 0.42 : 0.49);
    c.world.put(ref, x + Math.cos(a) * q, y + Math.sin(a) * q, tall * (row ? 0.56 : 0.22) + Math.sin(c.time * 2 + i) * 0.07, s, s, Math.sin(c.time * 1.6 + i) * 0.12, 0.1, 1, 1, 1, 1);
  }
  const s = Math.max(1.15, c.cam.worldPerPxAt(x, y) * 46) * easeOutBack(k);
  c.over.put(c.atlas.get('lock'), x, y, tall * 0.66, s, s, Math.sin(c.time * 2.2) * 0.08, 0, 1, 1, 1, 1);
}
