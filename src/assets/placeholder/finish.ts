/** Finition commune : liseré de papier par dilatation de la silhouette, tranche, grain. */
import { PAPER } from './color.ts';
import { Rand } from './path.ts';
import type { Ctx } from './pen.ts';

export type Canvas = HTMLCanvasElement | OffscreenCanvas;
/** Toile de travail, dans un worker comme dans la page. `cpu` évite les allers-retours avec le GPU. */
export function makeCanvas(w: number, h: number): Canvas {
  if (typeof document === 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
export function context(c: Canvas, cpu = true): Ctx {
  const g = (c as HTMLCanvasElement).getContext('2d', { willReadFrequently: cpu });
  if (!g) throw new Error('canvas 2D indisponible');
  return g;
}

const GRAIN = 256;
let grain: Canvas | null = null;
/** Tuile de grain répétable : fibres et mouchetures claires et sombres, presque transparente. */
export function grainTile(): Canvas {
  if (grain) return grain;
  const c = makeCanvas(GRAIN, GRAIN), g = context(c), img = g.createImageData(GRAIN, GRAIN), r = new Rand('grain'), d = img.data;
  // Deux échelles de fibres : un nuage large et très léger, un grain fin.
  const N = 16, coarse = Array.from({ length: N * N }, () => r.next() - 0.5), ease = (t: number): number => t * t * (3 - 2 * t);
  for (let y = 0; y < GRAIN; y++) for (let x = 0; x < GRAIN; x++) {
    const fx = (x / GRAIN) * N, fy = (y / GRAIN) * N, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = ease(fx - x0), ty = ease(fy - y0);
    const at = (i: number, j: number): number => coarse[(j % N) * N + (i % N)]!;
    const low = (at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx) * (1 - ty) + (at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx) * ty;
    const v = low * 0.42 + (r.next() - 0.5) * 0.7, i = (y * GRAIN + x) * 4;
    const dark = v < 0;
    d[i] = dark ? 40 : 255; d[i + 1] = dark ? 34 : 250; d[i + 2] = dark ? 26 : 232;
    d[i + 3] = Math.min(255, Math.abs(v) * (dark ? 54 : 44));
  }
  g.putImageData(img, 0, 0);
  g.lineCap = 'round';
  for (let i = 0; i < 70; i++) {
    const x = r.range(8, 240), y = r.range(8, 240), a = r.next() * 6.28, l = r.range(3, 9);
    g.strokeStyle = r.next() < 0.5 ? 'rgba(60,46,30,0.10)' : 'rgba(255,250,235,0.11)';
    g.lineWidth = r.range(0.5, 1.1);
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.6 + r.range(-2, 2), y + Math.sin(a) * l * 0.6, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  grain = c;
  return c;
}
export function applyGrain(g: Ctx, w: number, h: number, strength = 1): void {
  const p = g.createPattern(grainTile() as CanvasImageSource, 'repeat');
  if (!p) return;
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-atop'; g.globalAlpha = strength; g.fillStyle = p;
  g.fillRect(0, 0, w, h);
  g.restore();
}

interface Scratch { art: Canvas; mask: Canvas; wide: Canvas }
let scratch: Scratch | null = null;
/** Toiles réutilisées d'une image à l'autre (une allocation par image coûterait plus que le dessin). */
function scratchFor(w: number, h: number): Scratch {
  if (!scratch || scratch.art.width < w || scratch.art.height < h) {
    const W = Math.max(w, scratch?.art.width ?? 0), H = Math.max(h, scratch?.art.height ?? 0);
    scratch = { art: makeCanvas(W, H), mask: makeCanvas(W, H), wide: makeCanvas(W, H) };
  }
  return scratch;
}
/** Rend la mémoire des toiles de travail (une scène en garde une vingtaine de mégaoctets). */
export function freeScratch(): void { scratch = null; }

export interface CutoutOpts {
  border: number; grain?: number; seed: string;
  /** Liseré plus lisse et plus lent, pour les images montrées en grand dans l'interface. */
  fine?: boolean;
  /** Ombre portée nette sous la découpe : décalage en pixels et opacité (scènes en couches). */
  shadow?: { dx: number; dy: number; a: number };
}
/** Efface un peu plus que l'image : le lissage des copies décalées lit un pixel au-delà du bord. */
function wipe(g: Ctx, w: number, h: number): void {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w + 4, h + 4);
}
/**
 * Dessine `paint` dans une découpe de papier de w × h pixels et la pose en (x, y) sur `out`.
 * Liseré : la silhouette est recopiée tout autour d'elle, avec un rayon un peu irrégulier comme des coups de ciseaux.
 */
export function cutout(out: Ctx, x: number, y: number, w: number, h: number, o: CutoutOpts, paint: (g: Ctx) => void): void {
  const { art, mask, wide } = scratchFor(w, h), a = context(art);
  wipe(a, w, h);
  a.save(); a.beginPath(); a.rect(0, 0, w, h); a.clip();
  paint(a);
  a.restore();
  a.setTransform(1, 0, 0, 1, 0, 0);
  applyGrain(a, w, h, o.grain ?? 1);
  const b = o.border, put = (g: Ctx, from: Canvas, dx: number, dy: number): void => g.drawImage(from as CanvasImageSource, 0, 0, w, h, dx, dy, w, h);
  if (b > 0) {
    // Dilatation en deux passes de demi-rayon : bien plus ronde autour des pointes qu'une seule couronne de copies.
    const r = new Rand(`${o.seed}#bord`), d = context(wide), m = context(mask), half = b / 2;
    const grow = (g: Ctx, from: Canvas, n: number, turn: number): void => {
      wipe(g, w, h);
      for (let i = 0; i < n; i++) {
        const t = ((i + turn) / n) * 6.2832, k = half * r.range(0.92, 1.1), dx = Math.cos(t) * k, dy = Math.sin(t) * k;
        // Décalage en pixels entiers dès que possible : la copie sans lissage est plusieurs fois plus rapide.
        if (!o.fine && half >= 1.9) put(g, from, Math.round(dx), Math.round(dy)); else put(g, from, dx, dy);
      }
    };
    const n = o.fine ? 14 : 8;
    grow(d, art, n, 0); grow(m, wide, n, 0.5);
    const tinted = (color: string, dx: number, dy: number): void => { m.globalCompositeOperation = 'source-in'; m.fillStyle = color; m.fillRect(0, 0, w, h); put(out, mask, x + dx, y + dy); };
    out.save(); out.beginPath(); out.rect(x, y, w, h); out.clip();
    // Tranche du papier : le même contour, un cheveu plus bas et plus sombre, pour qu'il se lise aussi sur la neige.
    const e = Math.max(0.8, b * 0.24);
    if (o.shadow) { out.globalAlpha = o.shadow.a; tinted('#261c14', o.shadow.dx, o.shadow.dy); out.globalAlpha = 1; }
    tinted('#a8977a', Math.round(e * 0.4), Math.max(1, Math.round(e)));
    tinted(PAPER, 0, 0);
    out.restore();
  }
  put(out, art, x, y);
}
