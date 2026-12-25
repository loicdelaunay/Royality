/** Chiffres d'or et de primes : encre sur étiquettes de papier teintées, avec les signes de la page d'effets. */
import type { Ctx } from '../ctx.ts';
import { RIGHT } from '../camera.ts';
import { easeOutBack, clamp01, type RGB } from '../util.ts';
import { GLYPHS } from './atlas.ts';

const digits = new Uint8Array(8);
const PLUS = GLYPHS.indexOf('+');
export const GOLD_COLOR: RGB = [1, 0.84, 0.42];
const DARK: RGB = [0.23, 0.17, 0.12];

/** Écrit un entier positif centré au-dessus d'un point ; `px` = hauteur des chiffres en px CSS. */
export function drawNumber(c: Ctx, x: number, y: number, h: number, up: number, px: number, value: number, plus: boolean, coin: boolean, col: RGB, alpha: number): void {
  let n = 0, v = Math.max(0, Math.round(value));
  do { digits[n++] = v % 10; v = Math.floor(v / 10); } while (v > 0 && n < 7);
  if (plus) digits[n++] = PLUS;
  const k = c.cam.worldPerPxAt(x, y) * px, step = k * 0.5, coinW = coin ? k * 0.86 : 0;
  const total = n * step + coinW, up1 = c.cam, dy = up * k;
  const bx = x + up1.upX * dy, by = y + up1.upZ * dy, bh = h + up1.upY * dy;
  let at = -total / 2;
  if (coin) { const o = at + coinW * 0.4; c.over.put(c.atlas.get('coin'), bx + RIGHT.x * o, by + RIGHT.y * o, bh, k * 0.86, k * 0.86, 0, 0, 1, 1, 1, alpha); at += coinW; }
  // Toutes les étiquettes d'abord, puis les chiffres : aucun bord ne mord sur le chiffre voisin.
  for (let pass = 0; pass < 2; pass++) for (let i = n - 1, o = at + step / 2; i >= 0; i--, o += step) {
    const g = digits[i]!;
    if (pass) c.over.put(c.atlas.glyph(g), bx + RIGHT.x * o, by + RIGHT.y * o, bh, k * 1.25, k * 1.25, 0, 0, DARK[0], DARK[1], DARK[2], alpha);
    else c.over.put(c.atlas.back(g), bx + RIGHT.x * o, by + RIGHT.y * o, bh, k * 1.25, k * 1.25, 0, 0, col[0], col[1], col[2], alpha);
  }
}

interface Num { x: number; y: number; h: number; value: number; t: number; plus: boolean; coin: boolean; col: RGB; px: number }
const MAX = 26;

export class Numbers {
  private readonly list: Num[] = [];
  private readonly free: Num[] = [];
  add(x: number, y: number, h: number, value: number, plus: boolean, coin: boolean, col: RGB, px: number): void {
    if (value < 1) return;
    // Deux gains au même endroit au même moment se lisent mieux en un seul nombre.
    for (const n of this.list) if (n.coin === coin && n.col === col && n.t < 0.35 && Math.abs(n.x - x) + Math.abs(n.y - y) < 1.2) { n.value += value; return; }
    if (this.list.length >= MAX) return;
    const n = this.free.pop() ?? { x: 0, y: 0, h: 0, value: 0, t: 0, plus: false, coin: false, col, px: 0 };
    n.x = x; n.y = y; n.h = h; n.value = value; n.t = 0; n.plus = plus; n.coin = coin; n.col = col; n.px = px;
    this.list.push(n);
  }
  draw(c: Ctx): void {
    for (let i = 0; i < this.list.length; i++) {
      const n = this.list[i]!;
      n.t += c.dt;
      if (n.t > 1.35) { this.list.splice(i--, 1); this.free.push(n); continue; }
      const pop = easeOutBack(clamp01(n.t / 0.22));
      drawNumber(c, n.x, n.y, n.h, 0.4 + n.t * 1.5, n.px * pop, n.value, n.plus, n.coin, n.col, clamp01((1.35 - n.t) * 3.5));
    }
  }
}
