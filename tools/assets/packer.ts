/** Rangement en page d'atlas : ligne d'horizon, plus grandes images d'abord. Déterministe. */
export interface Rect { id: string; w: number; h: number }
export interface Placed extends Rect { x: number; y: number }

/** Rend les positions, ou null si tout ne tient pas. `gap` = marge entre images (contre les bavures de mipmaps). */
export function pack(rects: readonly Rect[], W: number, H: number, gap = 4): Placed[] | null {
  let line: { x: number; y: number; w: number }[] = [{ x: 0, y: 0, w: W }];
  const out: Placed[] = [];
  for (const r of [...rects].sort((a, b) => b.h - a.h || b.w - a.w || (a.id < b.id ? -1 : 1))) {
    const w = r.w + gap, h = r.h + gap;
    let best: { x: number; y: number; k: number } | null = null;
    for (let k = 0; k < line.length; k++) {
      const x = line[k]!.x;
      if (x + w > W) break;
      let y = 0;
      for (let j = k; j < line.length && line[j]!.x < x + w; j++) y = Math.max(y, line[j]!.y);
      if (y + h <= H && (!best || y < best.y)) best = { x, y, k };
    }
    if (!best) return null;
    out.push({ ...r, x: best.x + gap / 2, y: best.y + gap / 2 });
    const end = best.x + w, next: typeof line = [];
    for (const s of line) {
      const e = s.x + s.w;
      if (e <= best.x || s.x >= end) { next.push(s); continue; }
      if (s.x < best.x) next.push({ x: s.x, y: s.y, w: best.x - s.x });
      if (e > end) next.push({ x: end, y: s.y, w: e - end });
    }
    next.push({ x: best.x, y: best.y + h, w });
    line = next.sort((a, b) => a.x - b.x);
  }
  return out;
}
/** Plus grande échelle (entre lo et hi) à laquelle `size(k)` tient dans la page. */
export function fit(size: (k: number) => Rect[], W: number, H: number, lo: number, hi: number): { k: number; placed: Placed[] } | null {
  const top = pack(size(hi), W, H);
  if (top) return { k: hi, placed: top };
  let best = pack(size(lo), W, H), k = lo;
  if (!best) return null;
  for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2, p = pack(size(mid), W, H); if (p) { best = p; k = mid; lo = mid; } else hi = mid; }
  return { k, placed: best };
}
