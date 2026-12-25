/** Toiles de travail et teinte du royaume : module léger, chargé dès l'accueil. N'importe aucun dessin. */
import { rgb } from './color.ts';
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
export async function toBlob(c: Canvas, type = 'image/webp', quality = 0.94): Promise<Blob> {
  if ('convertToBlob' in c) return c.convertToBlob({ type, quality });
  return new Promise((ok, ko) => { c.toBlob((b) => { if (b) ok(b); else ko(new Error('encodage impossible')); }, type, quality); });
}
/** Remplace la clé magenta par la couleur du joueur : même formule que le shader. */
export function tintPixels(d: Uint8ClampedArray, hex: string): void {
  const [R, G, B] = rgb(hex);
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i]!, g = d[i + 1]!, b = d[i + 2]!, k = Math.min(r, b) - g;
    if (k <= 0 || d[i + 3] === 0) continue;
    const m = k / 255;
    d[i] = r - k + m * R; d[i + 1] = g + m * G; d[i + 2] = b - k + m * B;
  }
}
export function tintCanvas(c: Canvas, hex: string): void {
  const g = context(c), img = g.getImageData(0, 0, c.width, c.height);
  tintPixels(img.data, hex);
  g.putImageData(img, 0, 0);
}
