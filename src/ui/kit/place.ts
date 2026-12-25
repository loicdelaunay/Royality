/** Place une bulle ou une liste à côté d'un repère, sans sortir de l'écran. Coordonnées pour position: fixed. */
export interface Rect { left: number; top: number; right: number; bottom: number; width: number; height: number }
export function placeNear(anchor: Rect, w: number, h: number, vw: number, vh: number, align: 'start' | 'center' = 'start'): { left: number; top: number } {
  const gap = 6, edge = 10;
  const below = vh - anchor.bottom - gap - edge, above = anchor.top - gap - edge;
  let top = anchor.bottom + gap;
  let left = align === 'center' ? anchor.left + anchor.width / 2 - w / 2 : anchor.left;
  if (h > below) {
    if (h <= above) top = anchor.top - gap - h;
    else {
      // Écran bas (téléphone couché) : ni dessus ni dessous, on se met à côté.
      top = Math.max(edge, Math.min(anchor.top + anchor.height / 2 - h / 2, vh - edge - h));
      left = anchor.right + gap + w <= vw - edge ? anchor.right + gap : anchor.left - gap - w >= edge ? anchor.left - gap - w : left;
    }
  }
  return { left: Math.max(edge, Math.min(left, vw - edge - w)), top: Math.max(edge, top) };
}
