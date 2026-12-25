/** Brouillard : texture w × h (R = exploré, G = visible), adoucie et fondue dans le temps. */
import { DataTexture, LinearFilter, NoColorSpace, RGFormat, UnsignedByteType } from 'three';
import type { ISim } from '../sim/api.ts';
import { damp } from './util.ts';

export class FogField {
  readonly texture: DataTexture;
  private readonly w: number;
  private readonly h: number;
  private readonly cur: Float32Array;
  private readonly goal: Float32Array;
  private readonly px: Uint8Array;
  private readonly tmp: Float32Array;
  private raw: Uint8Array | null = null;
  private version = -1;
  private open = false;
  private moving = false;
  private started = false;
  private sim: ISim | null = null;

  constructor(w: number, h: number) {
    this.w = w; this.h = h;
    this.cur = new Float32Array(w * h * 2); this.goal = new Float32Array(w * h * 2); this.tmp = new Float32Array(w * h * 2);
    this.px = new Uint8Array(w * h * 2);
    const t = this.texture = new DataTexture(this.px, w, h, RGFormat, UnsignedByteType);
    t.magFilter = t.minFilter = LinearFilter; t.unpackAlignment = 1; t.colorSpace = NoColorSpace; t.needsUpdate = true;
  }

  /** `reveal` : spectateur ou carte révélée. */
  update(sim: ISim, team: number, reveal: boolean, dt: number): void {
    if (sim !== this.sim || sim.visibilityVersion !== this.version || reveal !== this.open) {
      this.sim = sim; this.version = sim.visibilityVersion; this.open = reveal;
      this.raw = sim.visibility(team);
      this.aim();
      this.moving = true;
    }
    if (!this.moving) return;
    const k = this.started ? damp(4.5, dt) : 1;
    this.started = true;
    const c = this.cur, g = this.goal, p = this.px;
    let rest = 0;
    for (let i = 0; i < c.length; i++) {
      const d = g[i]! - c[i]!;
      if (d === 0) continue;
      if (d < 0.004 && d > -0.004) c[i] = g[i]!;
      else { c[i] = c[i]! + d * k; rest = 1; }
      p[i] = c[i]! * 255;
    }
    this.moving = rest > 0;
    this.texture.needsUpdate = true;
  }

  explored(x: number, y: number): boolean { return this.open || this.at(x, y) > 0; }
  visible(x: number, y: number): boolean { return this.open || this.at(x, y) === 2; }
  /** Au moins une tuile du carré est visible. */
  anyVisible(x: number, y: number, size: number): boolean {
    if (this.open) return true;
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) if (this.at(x + i, y + j) === 2) return true;
    return false;
  }
  anyExplored(x: number, y: number, size: number): boolean {
    if (this.open) return true;
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) if (this.at(x + i, y + j) > 0) return true;
    return false;
  }
  dispose(): void { this.texture.dispose(); this.raw = null; this.sim = null; }

  private at(x: number, y: number): number {
    const tx = Math.floor(x), ty = Math.floor(y);
    return tx < 0 || ty < 0 || tx >= this.w || ty >= this.h || !this.raw ? 0 : this.raw[ty * this.w + tx]!;
  }
  private aim(): void {
    const { w, h, goal, tmp, raw } = this;
    if (this.open || !raw) { goal.fill(1); return; }
    // Moyenne 1-2-1 dans les deux sens : arrondit les bords de tuiles.
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, l = raw[x > 0 ? i - 1 : i]!, m = raw[i]!, r = raw[x < w - 1 ? i + 1 : i]!;
      tmp[i * 2] = ((l > 0 ? 1 : 0) + (m > 0 ? 2 : 0) + (r > 0 ? 1 : 0)) / 4;
      tmp[i * 2 + 1] = ((l > 1 ? 1 : 0) + (m > 1 ? 2 : 0) + (r > 1 ? 1 : 0)) / 4;
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 2; c++) {
      const i = (y * w + x) * 2 + c, u = y > 0 ? i - w * 2 : i, d = y < h - 1 ? i + w * 2 : i;
      goal[i] = (tmp[u]! + 2 * tmp[i]! + tmp[d]!) / 4;
    }
  }
}
