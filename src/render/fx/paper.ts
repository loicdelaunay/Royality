/** Petit atelier : pièces de papier uni superposées, chacune projetant une ombre franche sur celles du dessous. */
import { TAU } from '../util.ts';

type G = CanvasRenderingContext2D;
const SHADOW = 'rgba(43,33,24,0.30)';
const EDGE = '#f8f1e2', SIDE = '#a8977b';

export class Cutter {
  private readonly g: G;
  /** Décalage de l'ombre, en pixels. */
  private readonly drop: number;
  constructor(g: G, drop: number) { this.g = g; this.drop = drop; }

  /** Pose une pièce. `lift` : hauteur apparente (0 = à plat, sans ombre). */
  private lay(p: Path2D, fill: string, lift: number, width = 0): void {
    const g = this.g, put = (): void => { if (width > 0) { g.lineWidth = width; g.stroke(p); } else g.fill(p); };
    if (lift > 0) {
      const m = g.getTransform(), o = this.drop * lift;
      g.save();
      g.setTransform(m.a, m.b, m.c, m.d, m.e + o * 0.7, m.f + o);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = g.strokeStyle = SHADOW;
      put();
      g.restore();
    }
    g.fillStyle = g.strokeStyle = fill;
    put();
  }
  /** Contour façon SVG. */
  cut(d: string, fill: string, lift = 1): void { this.lay(new Path2D(d), fill, lift); }
  poly(v: readonly number[], fill: string, lift = 1): void {
    const p = new Path2D();
    for (let i = 0; i < v.length; i += 2) p.lineTo(v[i]!, v[i + 1]!);
    p.closePath();
    this.lay(p, fill, lift);
  }
  disc(x: number, y: number, rx: number, ry: number, fill: string, lift = 1, rot = 0): void {
    const p = new Path2D();
    p.ellipse(x, y, rx, ry, rot, 0, TAU);
    this.lay(p, fill, lift);
  }
  /** Bande découpée le long d'un tracé. */
  strip(d: string, width: number, fill: string, lift = 1, cap: CanvasLineCap = 'round'): void {
    this.g.lineCap = cap; this.g.lineJoin = 'round';
    this.lay(new Path2D(d), fill, lift, width);
  }
  /** Repère déplacé, tourné et agrandi. */
  at(x: number, y: number, s: number, rot: number, fn: () => void): void {
    const g = this.g;
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s); fn(); g.restore();
  }
  /** Perce un trou. */
  hole(x: number, y: number, rx: number, ry: number): void {
    this.g.globalCompositeOperation = 'destination-out';
    this.disc(x, y, rx, ry, '#000', 0);
    this.g.globalCompositeOperation = 'source-over';
  }
}

const make = (w: number, h: number): HTMLCanvasElement => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/** Découpe finie : liseré crème régulier autour de la silhouette, tranche un cheveu plus bas. */
export class Bench {
  private readonly art: HTMLCanvasElement;
  private readonly mask: HTMLCanvasElement;
  constructor(size: number) { this.art = make(size, size); this.mask = make(size, size); }

  finish(out: G, x: number, y: number, w: number, h: number, border: number, paint: (g: G) => void): void {
    const a = this.art.getContext('2d')!, m = this.mask.getContext('2d')!;
    for (const g of [a, m]) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, g.canvas.width, g.canvas.height); }
    a.save(); a.beginPath(); a.rect(0, 0, w, h); a.clip(); paint(a); a.restore();
    if (border > 0) {
      const n = Math.max(12, Math.ceil(border * 5));
      for (let i = 0; i < n; i++) m.drawImage(this.art, 0, 0, w, h, Math.cos((i / n) * TAU) * border, Math.sin((i / n) * TAU) * border, w, h);
      // Les copies décalées débordent de la case : on n'en garde rien, sinon un filet apparaît au bord.
      m.clearRect(w, 0, m.canvas.width, m.canvas.height); m.clearRect(0, h, m.canvas.width, m.canvas.height);
      m.globalCompositeOperation = 'source-in';
      out.save(); out.beginPath(); out.rect(x, y, w, h); out.clip();
      const side = Math.max(0.8, border * 0.32);
      m.fillStyle = SIDE; m.fillRect(0, 0, w, h); out.drawImage(this.mask, 0, 0, w, h, x + side * 0.6, y + side, w, h);
      m.fillStyle = EDGE; m.fillRect(0, 0, w, h); out.drawImage(this.mask, 0, 0, w, h, x, y, w, h);
      out.restore();
    }
    out.drawImage(this.art, 0, 0, w, h, x, y, w, h);
  }
  dispose(): void { this.art.width = this.art.height = this.mask.width = this.mask.height = 0; }
}
