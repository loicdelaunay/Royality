/** Silhouette réelle des images : cadres serrés (barres, étiquettes) et opacité au point (désignation précise). */
import type { PageImage, SpriteRef } from '../assets/library.ts';

export interface Bounds { left: number; top: number; right: number; bottom: number }
export interface AlphaPage { w: number; h: number; a: Uint8Array }
const SIDE = 640;
const FULL: Bounds = { left: 0, top: 0, right: 1, bottom: 1 };

/** Copie réduite du canal alpha d'une page : assez fine pour un doigt ou une souris. */
export function readAlpha(image: PageImage): AlphaPage {
  const iw = 'naturalWidth' in image ? image.naturalWidth : image.width, ih = 'naturalHeight' in image ? image.naturalHeight : image.height;
  const k = Math.min(1, SIDE / Math.max(iw, ih, 1)), w = Math.max(1, Math.round(iw * k)), h = Math.max(1, Math.round(ih * k));
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(image, 0, 0, w, h);
  const px = g.getImageData(0, 0, w, h).data, a = new Uint8Array(w * h);
  for (let i = 0; i < a.length; i++) a[i] = px[i * 4 + 3]!;
  cv.width = cv.height = 0;
  return { w, h, a };
}

export class Shapes {
  private readonly pages: readonly AlphaPage[];
  private readonly cache = new Map<SpriteRef, Bounds>();
  constructor(pages: readonly AlphaPage[]) { this.pages = pages; }

  /** Cadre des pixels opaques, en fractions de l'image. */
  bounds(ref: SpriteRef): Bounds {
    const hit = this.cache.get(ref);
    if (hit) return hit;
    const p = this.pages[ref.page];
    let out = FULL;
    if (p) {
      const x0 = Math.floor(ref.u0 * p.w), x1 = Math.ceil(ref.u1 * p.w), y0 = Math.floor(ref.v0 * p.h), y1 = Math.ceil(ref.v1 * p.h);
      let l = x1, r = x0 - 1, t = y1, b = y0 - 1;
      for (let y = Math.max(0, y0); y < Math.min(p.h, y1); y++) for (let x = Math.max(0, x0); x < Math.min(p.w, x1); x++) {
        if (p.a[y * p.w + x]! < 110) continue;
        if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y;
      }
      const w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0);
      if (r >= l && b >= t) out = { left: (l - x0) / w, top: (t - y0) / h, right: (r + 1 - x0) / w, bottom: (b + 1 - y0) / h };
    }
    this.cache.set(ref, out);
    return out;
  }

  /** L'image est-elle opaque en (fx, fy), fractions depuis le coin haut-gauche ? */
  solid(ref: SpriteRef, fx: number, fy: number): boolean {
    if (fx < 0 || fy < 0 || fx > 1 || fy > 1) return false;
    const p = this.pages[ref.page];
    if (!p) return true;
    const x = Math.min(p.w - 1, Math.floor((ref.u0 + (ref.u1 - ref.u0) * fx) * p.w)), y = Math.min(p.h - 1, Math.floor((ref.v0 + (ref.v1 - ref.v0) * fy) * p.h));
    return p.a[y * p.w + x]! > 100;
  }
}
