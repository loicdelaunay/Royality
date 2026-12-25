/** Plume : formes en papier découpé (aplat, ombre franche, trait d'encre à main levée). */
import { INK, TEAM, alpha, toneOf, type Tone } from './color.ts';
import { Rand, ellipsePts, parsePath, polyPts, smooth, tubePts, type Pts } from './path.ts';

export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type Fill = string | Tone;
export interface ShapeOpts {
  /** Épaisseur du trait, en multiple de la normale (0 = sans trait). */
  ink?: number;
  /** Largeur de l'ombre franche, en multiple de la normale (0 = aplat). */
  shade?: number;
  /** Largeur du liseré de lumière en haut à gauche. */
  light?: number;
  /** Ombre portée sur ce qui est déjà dessiné (papiers superposés). */
  drop?: number;
  /** Couleur du trait. */
  line?: string;
}

export interface PenOpts {
  /** Épaisseur du trait en unités de dessin. */
  ink?: number;
  /** Amplitude du tremblé en unités de dessin. */
  wobble?: number;
  /** Tissu du royaume (magenta) ou couleurs de race pour les images non teintées. */
  cloth?: Tone;
}

export class Pen {
  readonly ctx: Ctx;
  readonly r: Rand;
  cloth: Tone;
  private readonly inkW: number;
  private readonly wob: number;
  private readonly ph: number[];
  // Transformation courante, appliquée aux points avant le tremblé : le trait garde son épaisseur et le jour sa direction.
  private m: [number, number, number, number, number, number] = [1, 0, 0, 1, 0, 0];
  private k = 1;
  private inkMul = 1;

  constructor(ctx: Ctx, seed: string, o: PenOpts = {}) {
    this.ctx = ctx;
    this.r = new Rand(seed);
    this.inkW = o.ink ?? 2.5;
    this.wob = o.wobble ?? 1;
    this.cloth = o.cloth ?? TEAM;
    this.ph = Array.from({ length: 8 }, () => this.r.next() * 6.283);
  }

  /** Dessine `fn` dans un repère déplacé, agrandi et tourné. `sx` négatif = miroir. */
  at(x: number, y: number, s: number, rot: number, fn: () => void, sx = 1): void {
    const old = this.m, k0 = this.k, i0 = this.inkMul;
    const c = Math.cos(rot) * s, d = Math.sin(rot) * s;
    const a = c * sx, b = d * sx;
    this.m = [
      old[0] * a + old[2] * b, old[1] * a + old[3] * b,
      old[0] * -d + old[2] * c, old[1] * -d + old[3] * c,
      old[0] * x + old[2] * y + old[4], old[1] * x + old[3] * y + old[5],
    ];
    this.k = k0 * s;
    this.inkMul = Math.max(0.42, Math.min(1.7, Math.sqrt(this.k)));
    fn();
    this.m = old; this.k = k0; this.inkMul = i0;
  }
  /** Échelle cumulée : les accessoires s'en servent pour sauter les détails illisibles. */
  get scale(): number { return this.k; }

  private world(p: Pts): Pts {
    const [a, b, c, d, e, f] = this.m, h = this.ph, w = this.wob, out = new Array<number>(p.length);
    for (let i = 0; i < p.length; i += 2) {
      const x = a * p[i]! + c * p[i + 1]! + e, y = b * p[i]! + d * p[i + 1]! + f;
      out[i] = x + w * (0.8 * Math.sin(x * 0.07 + y * 0.11 + h[0]!) + 0.5 * Math.sin(y * 0.19 - x * 0.05 + h[1]!) + 0.22 * Math.sin(x * 0.51 + y * 0.63 + h[2]!));
      out[i + 1] = y + w * (0.8 * Math.sin(x * 0.12 - y * 0.06 + h[3]!) + 0.5 * Math.sin(x * 0.21 + y * 0.09 + h[4]!) + 0.22 * Math.sin(x * 0.57 - y * 0.49 + h[5]!));
    }
    return out;
  }
  private trace(p: Pts, dx = 0, dy = 0): void {
    const c = this.ctx;
    c.moveTo(p[0]! + dx, p[1]! + dy);
    for (let i = 2; i < p.length; i += 2) c.lineTo(p[i]! + dx, p[i + 1]! + dy);
    c.closePath();
  }

  /** Forme fermée à partir de points locaux. */
  fillPts(local: Pts, fill: Fill, o: ShapeOpts = {}): void {
    const c = this.ctx, t = toneOf(fill), p = this.world(local);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i < p.length; i += 2) {
      const x = p[i]!, y = p[i + 1]!;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    const small = Math.min(x1 - x0, y1 - y0);
    const drop = o.drop ?? (small > 13 ? 1 : 0);
    if (drop > 0) {
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = 'rgba(38,28,20,0.24)';
      c.beginPath(); this.trace(p, 1.7 * drop, 3 * drop); c.fill();
      c.globalCompositeOperation = 'source-over';
    }
    c.fillStyle = t.b;
    c.beginPath(); this.trace(p); c.fill();
    const sh = (o.shade ?? 1) * Math.min(8, Math.max(1, small * 0.15)), li = (o.light ?? 0) * Math.min(5, Math.max(0.9, small * 0.09));
    if (sh > 0.05 || li > 0) {
      c.save(); c.clip();
      const bx = x0 - 20, by = y0 - 20, bw = x1 - x0 + 40, bh = y1 - y0 + 40;
      if (li > 0) { c.fillStyle = t.l; c.beginPath(); c.rect(bx, by, bw, bh); this.trace(p, li, li * 0.9); c.fill('evenodd'); }
      if (sh > 0.05) { c.fillStyle = t.d; c.beginPath(); c.rect(bx, by, bw, bh); this.trace(p, -sh, -sh * 0.75); c.fill('evenodd'); }
      c.restore();
    }
    const ink = o.ink ?? 1;
    if (ink > 0) this.ring(p, this.inkW * this.inkMul * ink, o.line ?? INK);
  }
  /** Contour d'encre d'une forme fermée, plus gras du côté de l'ombre. */
  private ring(p: Pts, w: number, color: string): void {
    const n = p.length / 2, c = this.ctx, h = this.ph;
    if (n < 3) return;
    let area = 0;
    for (let i = 0; i < n; i++) { const j = ((i + 1) % n) * 2; area += p[i * 2]! * p[j + 1]! - p[j]! * p[i * 2 + 1]!; }
    const o = area > 0 ? 1 : -1;
    const inner: Pts = new Array<number>(p.length);
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < n; i++) {
      const a = ((i + n - 1) % n) * 2, b = ((i + 1) % n) * 2, x = p[i * 2]!, y = p[i * 2 + 1]!;
      let nx = (p[b + 1]! - p[a + 1]!) * o, ny = (p[a]! - p[b]!) * o;
      const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      const e = w * (0.5 + 0.17 * (nx * 0.6 + ny * 0.8) + 0.13 * Math.sin(x * 0.16 + y * 0.13 + h[6]!) + 0.07 * Math.sin(x * 0.43 - y * 0.37 + h[7]!));
      const X = x + nx * e, Y = y + ny * e;
      if (i === 0) c.moveTo(X, Y); else c.lineTo(X, Y);
      inner[i * 2] = x - nx * e; inner[i * 2 + 1] = y - ny * e;
    }
    c.closePath();
    c.moveTo(inner[p.length - 2]!, inner[p.length - 1]!);
    for (let i = n - 2; i >= 0; i--) c.lineTo(inner[i * 2]!, inner[i * 2 + 1]!);
    c.closePath();
    c.fill();
  }
  /** Coup de plume ouvert, effilé aux deux bouts. */
  strokePts(local: Pts, w: number, color: string, taper = 1): void {
    const p = this.world(local), n = p.length / 2, c = this.ctx, h = this.ph;
    if (n < 2) return;
    const W = w * this.inkW * this.inkMul * 0.5, back: Pts = [];
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1) * 2, b = Math.min(n - 1, i + 1) * 2, x = p[i * 2]!, y = p[i * 2 + 1]!;
      let nx = p[b + 1]! - p[a + 1]!, ny = p[a]! - p[b]!;
      const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      const f = i / (n - 1), t = 1 - taper * Math.pow(Math.abs(2 * f - 1), 2.5) * 0.8;
      const e = W * t * (1 + 0.22 * Math.sin(x * 0.2 + y * 0.15 + h[6]!));
      if (i === 0) c.moveTo(x + nx * e, y + ny * e); else c.lineTo(x + nx * e, y + ny * e);
      back.push(x - nx * e, y - ny * e);
    }
    for (let i = back.length - 2; i >= 0; i -= 2) c.lineTo(back[i]!, back[i + 1]!);
    c.closePath(); c.fill();
  }

  // ── Raccourcis ──
  /** Chemin façon SVG (M L Q C H V Z). */
  s(d: string, fill: Fill, o?: ShapeOpts): void { this.fillPts(parsePath(d), fill, o); }
  poly(v: readonly number[], fill: Fill, o?: ShapeOpts): void { this.fillPts(polyPts(v), fill, o); }
  rect(x: number, y: number, w: number, h: number, fill: Fill, o?: ShapeOpts): void { this.poly([x, y, x + w, y, x + w, y + h, x, y + h], fill, o); }
  ell(x: number, y: number, rx: number, ry: number, fill: Fill, o?: ShapeOpts, rot = 0): void { this.fillPts(ellipsePts(x, y, rx, ry, rot), fill, o); }
  blob(v: readonly number[], fill: Fill, o?: ShapeOpts): void { this.fillPts(smooth(v, true), fill, o); }
  /** Membre ou branche : largeurs réparties le long de la courbe. */
  tube(v: readonly number[], widths: readonly number[], fill: Fill, o?: ShapeOpts): void { this.fillPts(tubePts(v, widths), fill, o); }
  line(d: string, w = 0.6, color = INK, taper = 1): void { this.strokePts(parsePath(d), w, color, taper); }
  curve(v: readonly number[], w = 0.6, color = INK, taper = 1): void { this.strokePts(smooth(v, false, 5), w, color, taper); }
  dot(x: number, y: number, r: number, color = INK): void { this.ell(x, y, r, r, color, { ink: 0, shade: 0, drop: 0 }); }
  /** Dessine `fn` sans déborder de la forme donnée. */
  inside(local: Pts, fn: () => void): void {
    const c = this.ctx, p = this.world(local);
    c.save(); c.beginPath(); this.trace(p); c.clip();
    fn();
    c.restore();
  }
  /** Halo doux de lumière (fenêtres, orbes) : dégradé posé sur l'existant. */
  glow(x: number, y: number, r: number, color: string, a = 0.5, over = false): void {
    const [ma, mb, mc, md, me, mf] = this.m, X = ma * x + mc * y + me, Y = mb * x + md * y + mf, R = r * this.k, c = this.ctx;
    const g = c.createRadialGradient(X, Y, 0, X, Y, R);
    g.addColorStop(0, alpha(color, a)); g.addColorStop(0.5, alpha(color, a * 0.4)); g.addColorStop(1, alpha(color, 0));
    c.save();
    if (!over) c.globalCompositeOperation = 'source-atop';
    c.fillStyle = g; c.beginPath(); c.arc(X, Y, R, 0, 6.2832); c.fill();
    c.restore();
  }
}
