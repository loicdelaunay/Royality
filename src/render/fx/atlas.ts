/** Page d'atlas des effets : petites découpes, chiffres et onomatopées, dessinés une fois au chargement. */
import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace } from 'three';
import type { SpriteRef } from '../../assets/library.ts';
import { lang } from '../../i18n/index.ts';
import type { BiomeId } from '../../sim/types.ts';
import { detailArt, FX_ART, type Art, type FxName } from './art.ts';
import { Bench, Cutter } from './paper.ts';
import { WORDS, WORD_COUNT } from './words.ts';

export const COLS = 16, ROWS = 14;
export const GLYPHS = '0123456789+-/';
const FONT = '"Caveat Brush", "Comic Sans MS", cursive';
const WORD_FILL = ['#b3372b', '#c07a14', '#c8562b', '#c07a14', '#b3372b', '#6e5a45', '#6c8a2e', '#2f7896', '#c8562b', '#6e665a', '#8a4a1c'];

export class FxAtlas {
  readonly texture: CanvasTexture;
  readonly details: SpriteRef[] = [];
  private readonly canvas: HTMLCanvasElement;
  private readonly cell: number;
  private readonly refs = {} as Record<FxName, SpriteRef>;
  /** Étiquette de papier blanc sous chaque signe, à teinter ; le signe lui-même se pose par-dessus. */
  private readonly backs: SpriteRef[] = [];
  private readonly glyphs: SpriteRef[] = [];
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
    const bench = new Bench(cell * 3);
    const draw = (a: Art, ref: SpriteRef): void => {
      const w = a.w * cell, h = a.h * cell, m = cell * 0.05 + a.border * cell * 0.008, s = 1 - (2 * m) / Math.min(w, h), k = (cell / 100) * s;
      bench.finish(g, ref.u0 * cv.width, ref.v0 * cv.height, w, h, (a.border * cell) / 100, (c) => {
        c.setTransform(k, 0, 0, k, (w - w * s) / 2, (h - h * s) / 2);
        a.paint(new Cutter(c, cell * 0.035));
      });
    };
    // Les plus grands d'abord : le rangement en cases reste compact.
    const names = (Object.keys(FX_ART) as FxName[]).sort((a, b) => FX_ART[b].h * 10 + FX_ART[b].w - FX_ART[a].h * 10 - FX_ART[a].w);
    for (const n of names) { const a = FX_ART[n], r = place(a.w, a.h, 0.5); this.refs[n] = r; draw(a, r); }
    detailArt(biome).forEach((a) => { const r = place(1, 1, 0.93); this.details.push(r); draw(a, r); });
    for (let i = 0; i < WORD_COUNT; i++) this.words.push(place(2, 1, 0.5));
    for (let i = 0; i < GLYPHS.length; i++) { this.backs.push(place(1, 1, 0.5)); this.glyphs.push(place(1, 1, 0.5)); }
    bench.dispose();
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
  back(i: number): SpriteRef { return this.backs[i]!; }
  /** Signe blanc sans liseré : 0 à 9 aux index 0 à 9. */
  glyph(i: number): SpriteRef { return this.glyphs[i]!; }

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
  private font(g: CanvasRenderingContext2D, s: string, size: number, maxW: number): void {
    g.font = `${size}px ${FONT}`;
    const w = g.measureText(s).width;
    if (w > maxW) g.font = `${(size * maxW) / w}px ${FONT}`;
    g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
  }
  private drawGlyphs(g: CanvasRenderingContext2D): void {
    const c = this.cell, size = c * 0.86;
    for (let i = 0; i < GLYPHS.length; i++) {
      const b = this.backs[i]!, r = this.glyphs[i]!, bx = b.u0 * this.canvas.width + c / 2, by = b.v0 * this.canvas.height + c * 0.53;
      g.clearRect(bx - c / 2, b.v0 * this.canvas.height, c, c); g.clearRect(r.u0 * this.canvas.width, r.v0 * this.canvas.height, c, c);
      this.font(g, GLYPHS[i]!, size, c * 0.7);
      // Tranche sombre, puis papier blanc.
      g.lineWidth = size * 0.3;
      g.strokeStyle = '#6d5f4c'; g.strokeText(GLYPHS[i]!, bx + c * 0.018, by + c * 0.04);
      g.strokeStyle = '#ffffff'; g.strokeText(GLYPHS[i]!, bx, by);
      g.fillStyle = '#ffffff'; g.fillText(GLYPHS[i]!, r.u0 * this.canvas.width + c / 2, r.v0 * this.canvas.height + c * 0.53);
    }
  }
  private drawWords(g: CanvasRenderingContext2D): void {
    const c = this.cell, list = WORDS[lang.peek()], size = c * 0.64;
    this.words.forEach((r, i) => {
      const x = r.u0 * this.canvas.width, y = r.v0 * this.canvas.height, s = list[i]!;
      g.clearRect(x, y, c * 2, c);
      g.save();
      g.beginPath(); g.rect(x, y, c * 2, c); g.clip();
      g.translate(x + c, y + c * 0.52); g.rotate(i % 2 ? 0.06 : -0.09);
      this.font(g, s, size, c * 1.62);
      // Lettres de papier : tranche, bord crème, puis la couleur avec sa petite ombre.
      g.lineWidth = size * 0.34;
      g.strokeStyle = '#a8977b'; g.strokeText(s, c * 0.012, c * 0.028);
      g.strokeStyle = '#f8f1e2'; g.strokeText(s, 0, 0);
      g.fillStyle = 'rgba(43,33,24,0.25)'; g.fillText(s, c * 0.016, c * 0.026);
      g.fillStyle = WORD_FILL[i]!; g.fillText(s, 0, 0);
      g.restore();
    });
  }
}
