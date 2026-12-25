/** L'encre : flaques de papier noir laissées par les taches, nappe qui suinte des encriers, carapace du Grand Pâté. */
import type { Ctx } from '../ctx.ts';
import { clamp01, easeOutBack, hash2, TAU } from '../util.ts';
import { DECAL } from './decals.ts';
import { INK_RGB } from './legendFx.ts';

interface Pool { x: number; y: number; r: number; rot: number; t: number; life: number }
const MAX = 90;

export class InkField {
  private readonly pools: Pool[] = [];
  private at = 0;

  /** Laisse une flaque ; au-delà de la réserve, la plus ancienne cède sa place. */
  leave(x: number, y: number, r: number, life: number): void {
    const p: Pool = this.pools.length < MAX ? { x: 0, y: 0, r: 0, rot: 0, t: 0, life: 0 } : this.pools[this.at]!;
    if (this.pools.length < MAX) this.pools.push(p);
    this.at = (this.at + 1) % MAX;
    p.x = x; p.y = y; p.r = r; p.rot = Math.random() * TAU; p.t = 0; p.life = life;
  }
  draw(c: Ctx): void {
    const ref = c.atlas.get('inkSplat');
    for (const p of this.pools) {
      p.t += c.dt;
      if (p.t >= p.life || !c.cam.sees(p.x, p.y, p.r, 0.1)) continue;
      const s = p.r * easeOutBack(clamp01(p.t / 0.3)), a = 0.85 * clamp01((p.life - p.t) / 1.8);
      c.decals.put(DECAL.image, p.x, p.y, s, s, p.rot, 0, 0, INK_RGB[0], INK_RGB[1], INK_RGB[2], a, ref);
    }
  }
  clear(): void { this.pools.length = 0; this.at = 0; }
}

/** Nappe d'un encrier : elle gagne du terrain, respire, et lâche des bulles. `age` en secondes. */
export function ooze(c: Ctx, id: number, x: number, y: number, size: number, age: number): void {
  const grow = 0.55 + 0.45 * clamp01(age / 14), r = size * 1.02 * grow + 0.07 * Math.sin(c.time * 1.3 + id);
  c.decals.put(DECAL.sheet, x, y, r, r, 0, 0.9, c.time * 0.7, INK_RGB[0], INK_RGB[1], INK_RGB[2], 0.96);
  // Gouttes rondes qui s'en détachent l'une après l'autre
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + hash2(id, i, 3) * 0.9, reach = r * (0.95 + 0.3 * hash2(id, i, 7)) + 0.1 * Math.sin(c.time * 0.8 + i * 2), s = size * (0.07 + 0.09 * hash2(id, i, 11)) * grow;
    c.decals.put(DECAL.blot, x + Math.cos(a) * reach, y + Math.sin(a) * reach, s, s, 0, 0, 0, INK_RGB[0], INK_RGB[1], INK_RGB[2], 1);
  }
  if (Math.random() < c.dt * 1.5) {
    const e = c.parts.e.reset(), a = Math.random() * TAU, q = r * (0.55 + Math.random() * 0.4);
    e.x = x + Math.cos(a) * q; e.y = y + Math.sin(a) * q; e.h = 0.05; e.up = 1.5; e.upVar = 0.5; e.gravity = 4.5; e.size = 0.24; e.life = 0.75; e.rotVar = 0.4;
    c.parts.emit('inkDrop', 1);
  }
}
/** Le Grand Pâté est intouchable : des plaques d'encre tournent autour de lui sous un cadenas. `k` = ouverture 0..1. */
export function shell(c: Ctx, x: number, y: number, w: number, tall: number, k: number): void {
  if (k <= 0.02) return;
  c.decals.put(DECAL.ring, x, y, w * 0.62 * k, w * 0.62 * k, c.time * 0.5, 0.16, 1, INK_RGB[0], INK_RGB[1], INK_RGB[2], 1);
  c.decals.put(DECAL.dashes, x, y, w * 0.7 * k, w * 0.7 * k, 0, 0.08, c.time * 0.4, 0.56, 0.63, 0.72, 1);
  const n = 10, ref = c.atlas.get('inkPlate');
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + c.time * 0.75, row = i % 2, s = w * (row ? 0.27 : 0.31) * easeOutBack(k), q = w * (row ? 0.4 : 0.47);
    c.world.put(ref, x + Math.cos(a) * q, y + Math.sin(a) * q, tall * (row ? 0.52 : 0.22) + Math.sin(c.time * 2 + i) * 0.06, s, s, 0, 0.1, 1, 1, 1, 1);
  }
  const s = Math.max(1.15, c.cam.worldPerPxAt(x, y) * 46) * easeOutBack(k);
  c.over.put(c.atlas.get('lock'), x, y, tall * 0.62, s, s, Math.sin(c.time * 2.2) * 0.08, 0, 1, 1, 1, 1);
}
