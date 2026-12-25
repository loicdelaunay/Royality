/** Logo « Royality » : lettres gothiques de papier uni, couronne et ruban. Repère 400 × 200. */
import fontUrl from '@fontsource/grenze-gotisch/files/grenze-gotisch-latin-800-normal.woff2?url';
import { GOLD, HUMAN, MOSS, PAPER, SEAL } from './color.ts';
import type { Ctx, Pen } from './pen.ts';
import { crown } from './props.ts';

const FAMILY = 'Royality Logo';
let ready: Promise<void> | null = null;
/** Charge la police avant le dessin ; sans elle, une police à empattements du système fait l'affaire. */
export function loadLogoFont(): Promise<void> {
  ready ??= (async () => {
    try {
      const f = new FontFace(FAMILY, `url(${fontUrl})`, { weight: '800' });
      await f.load();
      const set = typeof document !== 'undefined' ? document.fonts : (self as unknown as { fonts?: FontFaceSet }).fonts;
      set?.add(f);
    } catch { /* repli sur la police du système */ }
  })();
  return ready;
}
/** Lettres de papier uni, sans contour : chaque lettre a sa couleur et projette une ombre nette sur la feuille crème. */
const LETTERS = [SEAL.b, GOLD.b, MOSS.b, HUMAN.roof.b, GOLD.b, SEAL.b, MOSS.b, GOLD.b];
export function logo(p: Pen, g: Ctx, k: number): void {
  p.s('M96 160 Q200 172 304 160 L302 180 Q200 192 98 180 Z', SEAL);
  crown(p, 200, 34, 52);
  const text = 'Royality';
  g.save(); g.setTransform(k, 0, 0, k, 0, 0);
  g.font = `800 128px "${FAMILY}", "Grenze Gotisch", Georgia, serif`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
  const width = g.measureText(text).width, fit = Math.min(1, 366 / width), x0 = 200 - (width * fit) / 2;
  const at = (i: number): number => x0 + g.measureText(text.slice(0, i)).width * fit;
  const each = (fn: (c: string, i: number) => void): void => { [...text].forEach((c, i) => { g.save(); g.translate(at(i), 146); g.scale(fit, 1); fn(c, i); g.restore(); }); };
  g.strokeStyle = PAPER; g.lineWidth = 15; each((c) => g.strokeText(c, 0, 0));
  g.fillStyle = 'rgba(38,28,20,0.3)'; each((c) => g.fillText(c, 2.4, 4));
  each((c, i) => { g.fillStyle = LETTERS[i] ?? SEAL.b; g.fillText(c, 0, 0); });
  g.restore();
}
