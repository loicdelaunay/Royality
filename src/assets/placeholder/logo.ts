/** Logo « Royality » : lettres gothiques découpées, couronne et ruban. Repère 400 × 200. */
import fontUrl from '@fontsource/grenze-gotisch/files/grenze-gotisch-latin-800-normal.woff2?url';
import { GOLD, INK, SEAL } from './color.ts';
import { context, makeCanvas } from './finish.ts';
import { Pen, type Ctx } from './pen.ts';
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
export function logo(p: Pen, g: Ctx, k: number): void {
  p.s('M38 158 L9 151 L21 170 L8 186 L44 183 Z', SEAL.d, { shade: 0 }); p.s('M362 158 L391 151 L379 170 L392 186 L356 183 Z', SEAL.d, { shade: 0 });
  p.s('M30 150 Q200 170 370 150 L368 180 Q200 200 32 180 Z', SEAL, { light: 0.8 }); p.curve([44, 157, 200, 174, 356, 157], 0.7, GOLD.l, 0.2); p.curve([44, 175, 200, 193, 356, 175], 0.7, GOLD.l, 0.2);
  crown(p, 200, 38, 56);
  // Lettres sur une toile à part : aplat doré à deux tons, ombre franche, puis contour d'encre.
  const W = Math.ceil(400 * k), H = Math.ceil(200 * k), c = makeCanvas(W, H), t = context(c), text = 'Royality';
  const setup = (q: Ctx): void => { q.setTransform(k, 0, 0, k, 0, 0); q.font = `800 122px "${FAMILY}", "Grenze Gotisch", Georgia, serif`; q.textAlign = 'center'; q.textBaseline = 'alphabetic'; q.lineJoin = 'round'; };
  setup(t); const fit = Math.min(1, 366 / t.measureText(text).width);
  const put = (q: Ctx, dx: number, dy: number, how: 'fill' | 'stroke'): void => { q.save(); q.translate(200 + dx, 142 + dy); q.scale(fit, 1); if (how === 'fill') q.fillText(text, 0, 0); else q.strokeText(text, 0, 0); q.restore(); };
  t.fillStyle = GOLD.b; put(t, 0, 0, 'fill');
  t.globalCompositeOperation = 'source-atop'; t.fillStyle = GOLD.l; t.fillRect(0, 0, 400, 88); t.fillStyle = GOLD.b; t.beginPath(); t.moveTo(0, 96); for (let x = 0; x <= 400; x += 20) t.lineTo(x, 92 + Math.sin(x * 0.07) * 4); t.lineTo(400, 200); t.lineTo(0, 200); t.fill(); t.fillStyle = GOLD.d; t.fillRect(0, 128, 400, 72);
  setup(g); g.save();
  g.strokeStyle = INK; g.lineWidth = 13; put(g, 1.5, 4, 'stroke'); put(g, 0, 0, 'stroke');
  g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(c as CanvasImageSource, 0, 0); g.restore();
}
