/** Opérations sur pixels RGBA, sans entrée-sortie : détourage, nettoyage, liseré, ancrage, contrôle des couleurs, raccords. */

export interface Img { data: Uint8ClampedArray; w: number; h: number }
export interface Box { x: number; y: number; w: number; h: number }
export const PAPER = [246, 239, 223] as const;
const SOLID = 128;

const clone = (i: Img): Img => ({ data: new Uint8ClampedArray(i.data), w: i.w, h: i.h });
const dist = (a: number, b: number, c: number, r: number, g: number, bl: number): number => Math.sqrt((a - r) ** 2 + (b - g) ** 2 + (c - bl) ** 2);
export const blank = (w: number, h: number): Img => ({ data: new Uint8ClampedArray(w * h * 4), w, h });

/** Part de l'image réellement transparente. */
export function transparency(i: Img): number {
  let n = 0;
  for (let p = 3; p < i.data.length; p += 4) if (i.data[p]! < 10) n++;
  return n / (i.w * i.h);
}

/**
 * Détourage de secours quand le fond n'est pas transparent : inondation depuis les bords, à partir de la couleur du cadre.
 * Rend null si le cadre n'est pas uni (rien de fiable à retirer).
 */
export function removeBackground(src: Img): Img | null {
  const { w, h } = src, out = clone(src), d = out.data, rim: number[][] = [];
  for (let x = 0; x < w; x += 2) for (const y of [0, 1, h - 2, h - 1]) rim.push([d[(y * w + x) * 4]!, d[(y * w + x) * 4 + 1]!, d[(y * w + x) * 4 + 2]!]);
  for (let y = 0; y < h; y += 2) for (const x of [0, 1, w - 2, w - 1]) rim.push([d[(y * w + x) * 4]!, d[(y * w + x) * 4 + 1]!, d[(y * w + x) * 4 + 2]!]);
  const med = [0, 1, 2].map((c) => rim.map((p) => p[c]!).sort((a, b) => a - b)[rim.length >> 1]!) as [number, number, number];
  const near = (p: number): number => dist(d[p]!, d[p + 1]!, d[p + 2]!, ...med);
  if (rim.filter((p) => dist(p[0]!, p[1]!, p[2]!, ...med) < 30).length < rim.length * 0.9) return null;
  // Un fond blanc est tout proche du liseré crème : le seuil se resserre pour ne pas le ronger.
  const hard = Math.max(9, Math.min(34, dist(...med, ...PAPER) * 0.45)), soft = hard * 1.7;
  const bg = new Uint8Array(w * h), stack: number[] = [];
  const push = (x: number, y: number): void => { const k = y * w + x; if (!bg[k] && near(k * 4) < hard) { bg[k] = 1; stack.push(k); } };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (stack.length) {
    const k = stack.pop()!, x = k % w, y = (k - x) / w;
    if (x > 0) push(x - 1, y); if (x < w - 1) push(x + 1, y); if (y > 0) push(x, y - 1); if (y < h - 1) push(x, y + 1);
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = y * w + x, p = k * 4;
    if (bg[k]) { d[p + 3] = 0; continue; }
    const edge = (x > 0 && bg[k - 1]) || (x < w - 1 && bg[k + 1]) || (y > 0 && bg[k - w]) || (y < h - 1 && bg[k + w]);
    if (!edge) continue;
    // Pixel de lisière : on estime sa part de sujet et on retire la couleur du fond qui s'y mélange.
    const a = Math.max(0.15, Math.min(1, (near(p) - hard * 0.5) / (soft - hard * 0.5)));
    for (let c = 0; c < 3; c++) d[p + c] = (d[p + c]! - med[c]! * (1 - a)) / a;
    d[p + 3] = Math.round(255 * a);
  }
  return out;
}

/** Retire les poussières : ne garde que les morceaux assez grands par rapport au principal. Rend leur nombre. */
export function despeckle(i: Img, minShare = 0.0025): number {
  const { w, h, data: d } = i, label = new Int32Array(w * h), areas: number[] = [0], peaks: number[] = [0];
  for (let s = 0; s < w * h; s++) {
    if (label[s] || d[s * 4 + 3]! < 24) continue;
    const id = areas.length, stack = [s];
    label[s] = id;
    let area = 0, peak = 0;
    while (stack.length) {
      const k = stack.pop()!, x = k % w, a = d[k * 4 + 3]!;
      area++; if (a > peak) peak = a;
      for (const n of [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, k - w, k + w]) if (n >= 0 && n < w * h && !label[n] && d[n * 4 + 3]! >= 24) { label[n] = id; stack.push(n); }
    }
    areas.push(area); peaks.push(peak);
  }
  const main = Math.max(...areas), keep = areas.map((a, k) => k > 0 && a >= Math.max(16, main * minShare) && peaks[k]! >= SOLID);
  for (let k = 0; k < w * h; k++) if (!label[k] || !keep[label[k]!]) d[k * 4 + 3] = 0;
  return keep.filter((k, n) => n > 0 && !k).length;
}

export function bounds(i: Img, min = 24): Box | null {
  let x0 = i.w, y0 = i.h, x1 = -1, y1 = -1;
  for (let y = 0; y < i.h; y++) for (let x = 0; x < i.w; x++) if (i.data[(y * i.w + x) * 4 + 3]! >= min) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
/** Découpe un rectangle, qui peut dépasser de l'image (le dépassement est transparent). */
export function crop(i: Img, b: Box): Img {
  const o = blank(b.w, b.h);
  for (let y = 0; y < b.h; y++) {
    const sy = y + b.y;
    if (sy < 0 || sy >= i.h) continue;
    const from = Math.max(0, b.x), to = Math.min(i.w, b.x + b.w);
    if (to > from) o.data.set(i.data.subarray((sy * i.w + from) * 4, (sy * i.w + to) * 4), (y * b.w + from - b.x) * 4);
  }
  return o;
}

/** Distance (approchée, chanfrein 3-4) de chaque pixel au sujet. */
function distanceTo(i: Img): Float32Array {
  const { w, h } = i, f = new Float32Array(w * h);
  for (let k = 0; k < f.length; k++) f[k] = i.data[k * 4 + 3]! >= SOLID ? 0 : 1e6;
  const relax = (k: number, n: number, c: number): void => { if (f[n]! + c < f[k]!) f[k] = f[n]! + c; };
  const D = Math.SQRT2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = y * w + x; if (x) relax(k, k - 1, 1); if (y) { relax(k, k - w, 1); if (x) relax(k, k - w - 1, D); if (x < w - 1) relax(k, k - w + 1, D); } }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const k = y * w + x; if (x < w - 1) relax(k, k + 1, 1); if (y < h - 1) { relax(k, k + w, 1); if (x) relax(k, k + w - 1, D); if (x < w - 1) relax(k, k + w + 1, D); } }
  return f;
}
/** Part du contour déjà bordée de papier crème. */
export function paperEdgeShare(i: Img): number {
  const { w, h, data: d } = i;
  let edge = 0, paper = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = y * w + x, p = k * 4;
    if (d[p + 3]! < 200) continue;
    const out = (n: number, inside: boolean): boolean => !inside || d[n * 4 + 3]! < 60;
    if (!(out(k - 3, x >= 3) || out(k + 3, x < w - 3) || out(k - 3 * w, y >= 3) || out(k + 3 * w, y < h - 3))) continue;
    edge++;
    if (dist(d[p]!, d[p + 1]!, d[p + 2]!, ...PAPER) < 62) paper++;
  }
  return edge ? paper / edge : 0;
}
/** Ajoute un liseré de papier de `px` pixels sous le sujet. L'image rendue est agrandie d'autant. */
export function addPaperEdge(i: Img, px: number): Img {
  const m = Math.ceil(px) + 2, big = crop(i, { x: -m, y: -m, w: i.w + 2 * m, h: i.h + 2 * m }), f = distanceTo(big), d = big.data;
  for (let k = 0; k < f.length; k++) {
    const under = Math.max(0, Math.min(1, px + 0.5 - f[k]!)), p = k * 4, a = d[p + 3]! / 255, out = a + under * (1 - a);
    if (out <= 0) continue;
    for (let c = 0; c < 3; c++) d[p + c] = (d[p + c]! * a + PAPER[c]! * under * (1 - a)) / out;
    d[p + 3] = out * 255;
  }
  return big;
}

/**
 * Ligne de sol : moyenne du bas du sujet, sur les seules colonnes qui touchent presque terre (une cape ou un bras levé
 * ne comptent pas). Rend une fraction de l'image.
 */
export function groundAnchor(i: Img, tolerance: number): { ax: number; ay: number; x0: number; x1: number } {
  const low = new Int32Array(i.w).fill(-1);
  let max = -1;
  for (let x = 0; x < i.w; x++) for (let y = i.h - 1; y >= 0; y--) if (i.data[(y * i.w + x) * 4 + 3]! >= SOLID) { low[x] = y; if (y > max) max = y; break; }
  const b = bounds(i, SOLID), limit = max - (b?.h ?? i.h) * tolerance;
  let n = 0, sx = 0, sy = 0, x0 = i.w, x1 = 0;
  low.forEach((y, x) => { if (y >= 0 && y >= limit) { n++; sx += x; sy += y; x0 = Math.min(x0, x); x1 = Math.max(x1, x); } });
  return n ? { ax: (sx / n + 0.5) / i.w, ay: (sy / n + 1) / i.h, x0, x1 } : { ax: 0.5, ay: 0.95, x0: 0, x1: i.w - 1 };
}

// ───────────── Couleurs ─────────────
export interface ColorReport { solid: number; key: number; stray: number }
const hue = (r: number, g: number, b: number): number => {
  const max = Math.max(r, g, b), c = max - Math.min(r, g, b);
  if (c === 0) return 0;
  const h = max === r ? ((g - b) / c) % 6 : max === g ? (b - r) / c + 2 : (r - g) / c + 4;
  return (h * 60 + 360) % 360;
};
/** Quantité de clé magenta d'un pixel, exactement comme dans le shader. */
export const keyOf = (r: number, g: number, b: number): number => Math.max(0, Math.min(r, b) - g);
/** `key` = part de tissu magenta ; `stray` = part de violet ou de rose parasite (tons voisins de la clé sans en être). */
export function colors(i: Img): ColorReport {
  let solid = 0, key = 0, stray = 0;
  for (let p = 0; p < i.data.length; p += 4) {
    if (i.data[p + 3]! < SOLID) continue;
    solid++;
    const r = i.data[p]!, g = i.data[p + 1]!, b = i.data[p + 2]!, max = Math.max(r, g, b), sat = max ? (max - Math.min(r, g, b)) / max : 0, h = hue(r, g, b);
    // Le magenta du modèle va de 300° (pleine lumière) à 320° (ombre) : relevé sur les images validées.
    if (keyOf(r, g, b) > 50 && h > 285 && h < 326) key++;
    else if (max > 60 && ((sat > 0.35 && h > 250 && h <= 285) || (sat > 0.5 && h >= 326 && h < 345))) stray++;
  }
  return { solid, key: solid ? key / solid : 0, stray: solid ? stray / solid : 0 };
}
/**
 * Remet la clé d'aplomb. Image teintée : rouge et bleu égalisés, sinon le remplacement laisse un reflet rose.
 * Image non teintée : tout magenta devient rouge sceau, car il ne serait jamais remplacé.
 */
export function fixKey(i: Img, team: boolean): void {
  const d = i.data;
  for (let p = 0; p < d.length; p += 4) {
    if (d[p + 3] === 0) continue;
    const r = d[p]!, g = d[p + 1]!, b = d[p + 2]!, k = keyOf(r, g, b), h = hue(r, g, b);
    if (k < 18 || h < 255 || h > 345) continue;
    if (team && h > 272) { const v = (r + b) / 2; d[p] = v; d[p + 2] = v; continue; }
    // Violet franc dans une image teintée : il virerait à la couleur du joueur ; on le ramène vers un gris-bleu.
    if (team) { d[p] = g + (r - g) * 0.15; d[p + 2] = g + (b - g) * 0.55; continue; }
    d[p] = r - k + k * 0.7; d[p + 1] = g + k * 0.22; d[p + 2] = b - k + k * 0.17;
  }
}

// ───────────── Textures ─────────────
/** Rend une texture répétable : bandes opposées fondues l'une dans l'autre, sur les deux axes. L'image rétrécit du recouvrement. */
export function tileable(src: Img, share = 0.16): Img {
  const n = Math.min(src.w, src.h), m = Math.floor(n * share), s = n - m;
  const at = (img: Img, x: number, y: number, c: number): number => img.data[(y * img.w + x) * 4 + c]!;
  // Fondu à puissance constante : une simple moyenne effacerait le grain le long du raccord.
  const mix = (a: number, b: number, t: number, mean: number): number => { const u = Math.sin((t * Math.PI) / 2), v = Math.cos((t * Math.PI) / 2); return mean + (a - mean) * u + (b - mean) * v; };
  const mean = [0, 0, 0];
  for (let p = 0; p < src.data.length; p += 4) for (let c = 0; c < 3; c++) mean[c]! += src.data[p + c]!;
  for (let c = 0; c < 3; c++) mean[c]! /= src.w * src.h;
  const a = blank(s, n), o = blank(s, s);
  for (let y = 0; y < n; y++) for (let x = 0; x < s; x++) { const p = (y * s + x) * 4; a.data[p + 3] = 255; for (let c = 0; c < 3; c++) a.data[p + c] = x < m ? mix(at(src, x, y, c), at(src, x + s, y, c), x / m, mean[c]!) : at(src, x, y, c); }
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const p = (y * s + x) * 4; o.data[p + 3] = 255; for (let c = 0; c < 3; c++) o.data[p + c] = y < m ? mix(at(a, x, y, c), at(a, x, y + s, c), y / m, mean[c]!) : at(a, x, y, c); }
  return o;
}
/** Écart moyen entre bords opposés, rapporté à l'écart ordinaire entre pixels voisins (1 = raccord invisible). Un écart minime ne compte pas. */
export function seam(i: Img): number {
  let across = 0, inside = 0;
  const { w, h, data: d } = i, diff = (p: number, q: number): number => Math.abs(d[p]! - d[q]!) + Math.abs(d[p + 1]! - d[q + 1]!) + Math.abs(d[p + 2]! - d[q + 2]!);
  for (let y = 0; y < h; y++) { across += diff((y * w) * 4, (y * w + w - 1) * 4); inside += diff((y * w + (w >> 1)) * 4, (y * w + (w >> 1) + 1) * 4); }
  for (let x = 0; x < w; x++) { across += diff(x * 4, ((h - 1) * w + x) * 4); inside += diff(((h >> 1) * w + x) * 4, (((h >> 1) + 1) * w + x) * 4); }
  return across < 9 * (w + h) ? Math.min(1, across / Math.max(1, inside)) : across / Math.max(1, inside);
}
