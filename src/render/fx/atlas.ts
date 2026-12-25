/** Page d'atlas des effets : petites découpes, chiffres et onomatopées, dessinés une fois au chargement. */
import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace } from 'three';
import { Pen } from '../../assets/placeholder/pen.ts';
import { cutout } from '../../assets/placeholder/finish.ts';
import type { SpriteRef } from '../../assets/library.ts';
import { lang } from '../../i18n/index.ts';
import type { BiomeId } from '../../sim/types.ts';
import { INK, PAPER } from '../util.ts';
import { detailArt, FX_ART, type Art, type FxName } from './art.ts';
import { WORDS, WORD_COUNT } from './words.ts';

const COLS = 16, ROWS = 12;
export const GLYPHS = '0123456789+-/';
const FONT = '"Caveat Brush", "Comic Sans MS", cursive';
const WORD_FILL = ['#ffd84a', '#ffe27a', '#ff9d3c', '#ffd84a', '#ff7a3a', '#f3e2a8', '#b6d95a', '#8fe0f0', '#ff8f6a', '#f6efdf'];

export class FxAtlas {
  readonly texture: CanvasTexture;
  readonly details: SpriteRef[] = [];
  private readonly canvas: HTMLCanvasElement;
  private readonly cell: number;
  private readonly refs = {} as Record<FxName, SpriteRef>;
  private readonly glyphs: SpriteRef[] = [];
  /** Chiffres pleins sans liseré, pour les pastilles de niveau. */
  private readonly plain: SpriteRef[] = [];
  private readonly words: SpriteRef[] = [];
  private readonly taken = new Uint8Array(COLS * ROWS);
  private readonly offLang: () => void;

  /** `page` : index de cette page dans les couches de découpes. */
  constructor(page: number, biome: BiomeId, cell: number) {
    this.cell = cell;
    const cv = this.canvas = document.createElement('canvas');
    cv.width = COLS * cell; cv.height = ROWS * cell;
    const g = cv.getContext('2d', { willReadFrequently: true })!;
    const place = (w: number, h: number, ay: number): SpriteRef => {
      const [cx, cy] = this.reserve(w, h);
      return { page, u0: cx / COLS, v0: cy / ROWS, u1: (cx + w) / COLS, v1: (cy + h) / ROWS, aspect: w / h, ax: 0.5, ay };
    };
    const draw = (a: Art, seed: string, ref: SpriteRef): void => {
      const k = cell / 100, m = cell * 0.05, x = ref.u0 * cv.width, y = ref.v0 * cv.height, w = a.w * cell, h = a.h * cell;
      const s = 1 - (2 * m) / Math.min(w, h);
      cutout(g, x, y, w, h, { border: (a.border ?? 5) * k * s, seed, grain: a.border === 0 ? 0 : 0.8 }, (c) => {
        c.setTransform(k * s, 0, 0, k * s, (w - w * s) / 2, (h - h * s) / 2);
        a.paint(new Pen(c, seed, { ink: a.ink ?? 3 }));
      });
    };
    // Les plus grands d'abord : le rangement en cases reste compact.
    const names = (Object.keys(FX_ART) as FxName[]).sort((a, b) => FX_ART[b].h * 10 + FX_ART[b].w - FX_ART[a].h * 10 - FX_ART[a].w);
    for (const n of names) { const a = FX_ART[n], r = place(a.w, a.h, 0.5); this.refs[n] = r; draw(a, `fx/${n}`, r); }
    detailArt(biome).forEach((a, i) => { const r = place(1, 1, 0.93); this.details.push(r); draw(a, `fx/${biome}${i}`, r); });
    for (let i = 0; i < WORD_COUNT; i++) this.words.push(place(2, 1, 0.5));
    for (let i = 0; i < GLYPHS.length; i++) this.glyphs.push(place(1, 1, 0.5));
    for (let i = 0; i < 10; i++) this.plain.push(place(1, 1, 0.5));
    this.drawGlyphs(g);
    this.drawWords(g);
    const t = this.texture = new CanvasTexture(cv);
    t.premultiplyAlpha = true; t.flipY = false; t.colorSpace = NoColorSpace;
    t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.generateMipmaps = true;
    let first = true;
    this.offLang = lang.subscribe(() => {
      if (first) { first = false; return; }
      this.drawWords(g); t.needsUpdate = true;
    });
  }

  get cellPx(): number { return this.cell; }
  get(name: FxName): SpriteRef { return this.refs[name]; }
  word(i: number): SpriteRef { return this.words[i]!; }
  glyph(i: number): SpriteRef { return this.glyphs[i]!; }
  digit(i: number): SpriteRef { return this.plain[i]!; }

  /** La police peut finir de charger après nous : on redessine alors chiffres et mots. */
  refreshText(): void {
    const g = this.canvas.getContext('2d', { willReadFrequently: true })!;
    this.drawGlyphs(g); this.drawWords(g);
    this.texture.needsUpdate = true;
  }
  dispose(): void { this.offLang(); this.texture.dispose(); this.canvas.width = this.canvas.height = 0; }

  private reserve(w: number, h: number): [number, number] {
    for (let y = 0; y + h <= ROWS; y++) for (let x = 0; x + w <= COLS; x++) {
      let ok = true;
      for (let j = 0; j < h && ok; j++) for (let i = 0; i < w; i++) if (this.taken[(y + j) * COLS + x + i]) { ok = false; break; }
      if (!ok) continue;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.taken[(y + j) * COLS + x + i] = 1;
      return [x, y];
    }
    throw new Error('page des effets pleine');
  }
  private ink(g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, fill: string, maxW: number): void {
    g.font = `${size}px ${FONT}`;
    const w = g.measureText(s).width;
    if (w > maxW) g.font = `${(size * maxW) / w}px ${FONT}`;
    g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.strokeStyle = PAPER; g.lineWidth = size * 0.36; g.strokeText(s, x, y);
    g.strokeStyle = INK; g.lineWidth = size * 0.17; g.strokeText(s, x, y);
    g.fillStyle = fill; g.fillText(s, x, y);
  }
  private drawGlyphs(g: CanvasRenderingContext2D): void {
    const c = this.cell;
    this.glyphs.forEach((r, i) => {
      const x = r.u0 * this.canvas.width, y = r.v0 * this.canvas.height;
      g.clearRect(x, y, c, c);
      this.ink(g, GLYPHS[i]!, x + c / 2, y + c * 0.53, c * 0.86, '#ffffff', c * 0.7);
    });
    this.plain.forEach((r, i) => {
      const x = r.u0 * this.canvas.width, y = r.v0 * this.canvas.height;
      g.clearRect(x, y, c, c);
      g.font = `${c * 1.02}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff';
      g.fillText(String(i), x + c / 2, y + c * 0.56);
    });
  }
  private drawWords(g: CanvasRenderingContext2D): void {
    const c = this.cell, list = WORDS[lang.peek()];
    this.words.forEach((r, i) => {
      const x = r.u0 * this.canvas.width, y = r.v0 * this.canvas.height;
      g.clearRect(x, y, c * 2, c);
      g.save();
      g.beginPath(); g.rect(x, y, c * 2, c); g.clip();
      g.translate(x + c, y + c * 0.52); g.rotate(i % 2 ? 0.06 : -0.09);
      this.ink(g, list[i]!, 0, 0, c * 0.62, WORD_FILL[i]!, c * 1.66);
      g.restore();
    });
  }
}
