/** Rangement d'images en étagères dans des pages, avec marge contre les bavures de mipmaps. */
export interface PackItem { id: string; w: number; h: number }
export type Rect = [x: number, y: number, w: number, h: number];
export interface PackedPage { w: number; h: number; rects: Record<string, Rect> }

const up4 = (n: number): number => Math.ceil(n / 4) * 4;

/** Range `items` dans des pages d'au plus maxW × maxH ; la hauteur est rognée au nécessaire. */
export function pack(items: readonly PackItem[], maxW: number, maxH: number, margin = 4): PackedPage[] {
  const list = [...items].sort((a, b) => b.h - a.h || b.w - a.w || (a.id < b.id ? -1 : 1));
  interface Shelf { y: number; h: number; x: number }
  const pages: (PackedPage & { shelves: Shelf[]; bottom: number })[] = [];
  for (const it of list) {
    const w = it.w + margin * 2, h = it.h + margin * 2;
    if (w > maxW || h > maxH) throw new Error(`image trop grande pour une page : ${it.id}`);
    let placed = false;
    for (const p of pages) {
      let best: Shelf | null = null;
      for (const s of p.shelves) if (s.h >= h && s.x + w <= maxW && (!best || s.h < best.h)) best = s;
      // Une étagère bien trop haute gaspille : on en ouvre une nouvelle tant qu'il reste de la place.
      if ((!best || best.h > h * 1.35) && p.bottom + h <= maxH) { best = { y: p.bottom, h, x: 0 }; p.shelves.push(best); p.bottom += h; }
      if (!best) continue;
      p.rects[it.id] = [best.x + margin, best.y + margin, it.w, it.h];
      best.x += w; p.w = Math.max(p.w, best.x);
      placed = true;
      break;
    }
    if (!placed) pages.push({ w, h: 0, rects: { [it.id]: [margin, margin, it.w, it.h] }, shelves: [{ y: 0, h, x: w }], bottom: h });
  }
  return pages.map((p) => ({ w: Math.min(maxW, up4(p.w)), h: Math.min(maxH, up4(p.bottom)), rects: p.rects }));
}
