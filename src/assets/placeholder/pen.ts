/**
 * Ciseaux : pièces de papier uni posées les unes sur les autres, sans contour. Chaque pièce projette une petite ombre
 * nette, d'un seul ton, sur celles du dessous ; l'encre est réservée aux yeux et à quelques traits clés.
 */
import { INK, TEAM, alpha, toneOf, type Tone } from './color.ts';
import { Rand, ellipsePts, parsePath, polyPts, smooth, tubePts, type Pts } from './path.ts';

export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type Fill = string | Tone;
export interface ShapeOpts {
  /** 0 = aplat collé sans relief (œil, reflet) ; toute autre valeur = pièce de papier, qui porte une ombre. */
  ink?: number;
  /** Tranche sombre en bas à droite, en multiple de la normale (0 = aucune). */
  shade?: number;
  /** Tranche claire en haut à gauche ; absente par défaut. */
  light?: number;
  /** Ombre portée sur ce qui est déjà dessiné, en multiple de la normale. */
  drop?: number;
}

/** Ombre d'une couche sur la suivante, et pli dans une même pièce : un ton plus sombre, sans flou. */
const SHADOW = 'rgba(38,28,20,0.27)', FOLD = 'rgba(38,28,20,0.3)';

export interface PenOpts {
  /** Épaisseur normale des coups de plume, en unités de dessin. */
  ink?: number;
  /** Amplitude du tremblé en unités de dessin : à peine sensible, comme une coupe aux ciseaux. */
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
    this.wob = o.wobble ?? 0.35;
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
    // Épaisseur du papier : l'ombre grandit avec la pièce, sans jamais noyer les petites.
    const flat = o.ink === 0, small = Math.min(x1 - x0, y1 - y0), lift = Math.min(1, Math.max(0.3, small / 34));
    const drop = flat ? o.drop ?? 0 : Math.max(0.7, o.drop ?? 1);
    if (drop > 0) {
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = SHADOW;
      c.beginPath(); this.trace(p, 1.9 * drop * lift, 3 * drop * lift); c.fill();
      c.globalCompositeOperation = 'source-over';
    }
    c.fillStyle = t.b;
    c.beginPath(); this.trace(p); c.fill();
    const sh = flat ? 0 : (o.shade ?? 1) * Math.min(1.3, small * 0.05), li = flat ? 0 : Math.min(1, o.light ?? 0) * Math.min(1.1, small * 0.045);
    if (sh > 0.3 || li > 0.3) {
      c.save(); c.clip();
      const bx = x0 - 20, by = y0 - 20, bw = x1 - x0 + 40, bh = y1 - y0 + 40;
      if (li > 0.3) { c.fillStyle = t.l; c.beginPath(); c.rect(bx, by, bw, bh); this.trace(p, li * 0.8, li); c.fill('evenodd'); }
      if (sh > 0.3) { c.fillStyle = t.d; c.beginPath(); c.rect(bx, by, bw, bh); this.trace(p, -sh * 0.7, -sh); c.fill('evenodd'); }
      c.restore();
    }
  }
  /**
   * Coup de plume ouvert, effilé aux deux bouts. À l'encre, seuls les traits appuyés restent noirs (sourcil, bouche) ;
   * les traits fins deviennent de simples plis du papier et les plus fins disparaissent.
   */
  strokePts(local: Pts, w: number, color: string, taper = 1): void {
    const fold = w < 1;
    if (w < 0.66) return;
    const p = this.world(local), n = p.length / 2, c = this.ctx, h = this.ph;
    if (n < 2) return;
    const W = w * this.inkW * this.inkMul * 0.5, back: Pts = [];
    if (fold && color === INK) { color = FOLD; c.globalCompositeOperation = 'source-atop'; }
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
    c.globalCompositeOperation = 'source-over';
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
  /** Halo de lumière (fenêtres, orbes) : deux disques de papier calque posés sur l'existant. */
  glow(x: number, y: number, r: number, color: string, a = 0.5, over = false): void {
    const [ma, mb, mc, md, me, mf] = this.m, X = ma * x + mc * y + me, Y = mb * x + md * y + mf, R = r * this.k, c = this.ctx;
    c.save();
    if (!over) c.globalCompositeOperation = 'source-atop';
    c.fillStyle = alpha(color, a * 0.42);
    for (const k of [0.86, 0.5]) { c.beginPath(); c.arc(X, Y, R * k, 0, 6.2832); c.fill(); }
    c.restore();
  }
}
