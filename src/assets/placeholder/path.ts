/** Géométrie à main levée : petits chemins façon SVG, courbes lissées, échantillonnage régulier. */

/** Points aplatis [x0, y0, x1, y1, ...]. */
export type Pts = number[];

export function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
/** Tirage déterministe propre au dessin (indépendant de la simulation). */
export class Rand {
  private s: number;
  constructor(seed: string | number) { this.s = (typeof seed === 'string' ? hashStr(seed) : seed) >>> 0; }
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number): number { return a + (b - a) * this.next(); }
  int(a: number, b: number): number { return Math.floor(this.range(a, b + 1)); }
  pick<T>(list: readonly T[]): T { return list[Math.floor(this.next() * list.length)] as T; }
  sign(): number { return this.next() < 0.5 ? -1 : 1; }
}

const STEP = 5;
function lineTo(out: Pts, x0: number, y0: number, x1: number, y1: number): void {
  const n = Math.max(1, Math.min(60, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (STEP * 1.6))));
  for (let i = 1; i <= n; i++) out.push(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n);
}
function cubicTo(out: Pts, x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number): void {
  const len = Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x3 - x2, y3 - y2);
  const n = Math.max(4, Math.min(40, Math.ceil(len / STEP)));
  for (let i = 1; i <= n; i++) {
    const t = i / n, u = 1 - t;
    const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    out.push(a * x0 + b * x1 + c * x2 + d * x3, a * y0 + b * y1 + c * y2 + d * y3);
  }
}

const parsed = new Map<string, Pts>();
/**
 * Mini-langage : M x y, L x y, Q cx cy x y, C ..., H x, V y, Z. Majuscules seulement, un seul sous-chemin.
 * `Z` ferme en ajoutant les points du dernier côté.
 */
export function parsePath(d: string): Pts {
  const hit = parsed.get(d);
  if (hit) return hit;
  const tok = d.match(/[A-Z]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? [];
  const out: Pts = [];
  let i = 0, cmd = 'M', x = 0, y = 0, sx = 0, sy = 0;
  const num = (): number => Number(tok[i++]);
  while (i < tok.length) {
    if (/[A-Z]/.test(tok[i]!)) cmd = tok[i++]!;
    if (cmd === 'Z') { if (Math.hypot(x - sx, y - sy) > 0.5) { lineTo(out, x, y, sx, sy); out.length -= 2; } break; }
    if (cmd === 'M') { x = num(); y = num(); sx = x; sy = y; out.push(x, y); cmd = 'L'; }
    else if (cmd === 'L') { const nx = num(), ny = num(); lineTo(out, x, y, nx, ny); x = nx; y = ny; }
    else if (cmd === 'H') { const nx = num(); lineTo(out, x, y, nx, y); x = nx; }
    else if (cmd === 'V') { const ny = num(); lineTo(out, x, y, x, ny); y = ny; }
    else if (cmd === 'Q') {
      const cx = num(), cy = num(), nx = num(), ny = num();
      cubicTo(out, x, y, x + (cx - x) * 2 / 3, y + (cy - y) * 2 / 3, nx + (cx - nx) * 2 / 3, ny + (cy - ny) * 2 / 3, nx, ny);
      x = nx; y = ny;
    } else if (cmd === 'C') {
      const a = num(), b = num(), c = num(), e = num(), nx = num(), ny = num();
      cubicTo(out, x, y, a, b, c, e, nx, ny); x = nx; y = ny;
    } else throw new Error(`chemin invalide : ${d}`);
  }
  if (parsed.size > 4000) parsed.clear();
  parsed.set(d, out);
  return out;
}

/** Polygone à côtés droits, subdivisé pour que le tremblé s'applique le long des arêtes. */
export function polyPts(v: readonly number[]): Pts {
  const out: Pts = [v[0]!, v[1]!];
  for (let i = 2; i < v.length; i += 2) lineTo(out, v[i - 2]!, v[i - 1]!, v[i]!, v[i + 1]!);
  lineTo(out, v[v.length - 2]!, v[v.length - 1]!, v[0]!, v[1]!);
  out.length -= 2;
  return out;
}
/** Courbe de Catmull-Rom passant par les points. */
export function smooth(v: readonly number[], closed: boolean, per = 5): Pts {
  const n = v.length / 2, out: Pts = [];
  const at = (i: number): number => (closed ? ((i % n) + n) % n : Math.max(0, Math.min(n - 1, i)));
  const segs = closed ? n : n - 1;
  if (!closed) out.push(v[0]!, v[1]!);
  for (let i = 0; i < segs; i++) {
    const a = at(i - 1) * 2, b = at(i) * 2, c = at(i + 1) * 2, d = at(i + 2) * 2;
    for (let k = 1; k <= per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      const q0 = -t3 + 2 * t2 - t, q1 = 3 * t3 - 5 * t2 + 2, q2 = -3 * t3 + 4 * t2 + t, q3 = t3 - t2;
      out.push((q0 * v[a]! + q1 * v[b]! + q2 * v[c]! + q3 * v[d]!) / 2, (q0 * v[a + 1]! + q1 * v[b + 1]! + q2 * v[c + 1]! + q3 * v[d + 1]!) / 2);
    }
  }
  return out;
}
export function ellipsePts(cx: number, cy: number, rx: number, ry: number, rot = 0): Pts {
  const n = Math.max(rx + ry < 5 ? 8 : 14, Math.min(48, Math.ceil(((rx + ry) * Math.PI) / STEP)));
  const out: Pts = [], c = Math.cos(rot), s = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    out.push(cx + x * c - y * s, cy + x * s + y * c);
  }
  return out;
}
/** Tube de largeur variable le long d'une courbe : membres, branches, queues. */
export function tubePts(v: readonly number[], widths: readonly number[], round = true): Pts {
  const c = v.length === 4 ? polyline(v) : smooth(v, false, 6), n = c.length / 2;
  const left: Pts = [], right: Pts = [];
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1) * 2, b = Math.min(n - 1, i + 1) * 2;
    let dx = c[b]! - c[a]!, dy = c[b + 1]! - c[a + 1]!;
    const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const f = (i / (n - 1)) * (widths.length - 1), k = Math.min(widths.length - 2, Math.floor(f));
    const w = widths.length === 1 ? widths[0]! / 2 : (widths[k]! + (widths[k + 1]! - widths[k]!) * (f - k)) / 2;
    if (i === 0 && round) cap(left, c[0]!, c[1]!, -dx, -dy, w);
    left.push(c[i * 2]! + dy * w, c[i * 2 + 1]! - dx * w);
    right.push(c[i * 2]! - dy * w, c[i * 2 + 1]! + dx * w);
    if (i === n - 1 && round) cap(left, c[i * 2]!, c[i * 2 + 1]!, dx, dy, w);
  }
  for (let i = right.length - 2; i >= 0; i -= 2) left.push(right[i]!, right[i + 1]!);
  return left;
}
function polyline(v: readonly number[]): Pts {
  const out: Pts = [v[0]!, v[1]!];
  for (let i = 2; i < v.length; i += 2) lineTo(out, v[i - 2]!, v[i - 1]!, v[i]!, v[i + 1]!);
  return out;
}
/** Bout arrondi : points intermédiaires autour de la direction (dx, dy). */
function cap(out: Pts, x: number, y: number, dx: number, dy: number, w: number): void {
  if (w < 0.8) { out.push(x + dx * w, y + dy * w); return; }
  for (let i = 1; i < 4; i++) {
    const a = (i / 4 - 0.5) * Math.PI, c = Math.cos(a) * w, s = Math.sin(a) * w;
    out.push(x + dx * c - dy * s, y + dy * c + dx * s);
  }
}
