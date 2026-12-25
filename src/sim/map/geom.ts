/** Géométrie plane sans fonctions trigonométriques natives (leur dernier bit varie d'un moteur à l'autre). Angles en tours. */

export interface Vec { x: number; y: number }
export const vec = (x: number, y: number): Vec => ({ x, y });
export const add = (a: Vec, b: Vec): Vec => ({ x: a.x + b.x, y: a.y + b.y });
export const mul = (a: Vec, k: number): Vec => ({ x: a.x * k, y: a.y * k });
export const len = (a: Vec): number => Math.sqrt(a.x * a.x + a.y * a.y);
export const dist = (a: Vec, b: Vec): number => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));

const TAU = 6.283185307179586;
/** Série entière sur un huitième de tour : que des + et des *, donc bit à bit identique partout. */
const sin8 = (a: number): number => { const z = a * a; return a * (1 - z / 6 * (1 - z / 20 * (1 - z / 42 * (1 - z / 72 * (1 - z / 110))))); };
const cos8 = (a: number): number => { const z = a * a; return 1 - z / 2 * (1 - z / 12 * (1 - z / 30 * (1 - z / 56 * (1 - z / 90 * (1 - z / 132))))); };

/** Direction unitaire pour un angle en tours (0 = +x, 0.25 = +y). */
export function dir(turn: number): Vec {
  const t = turn - Math.floor(turn), q = Math.floor(t * 4 + 0.5), a = (t - q / 4) * TAU;
  const s = sin8(a), c = cos8(a);
  switch (q % 4) {
    case 0: return { x: c, y: s };
    case 1: return { x: -s, y: c };
    case 2: return { x: -c, y: -s };
    default: return { x: s, y: -c };
  }
}
export const polar = (turn: number, r: number): Vec => mul(dir(turn), r);
export function rotate(p: Vec, turn: number): Vec {
  const d = dir(turn);
  return { x: p.x * d.x - p.y * d.y, y: p.x * d.y + p.y * d.x };
}

/** Courbe de Catmull-Rom passant par tous les points, échantillonnée environ tous les `step`. */
export function spline(pts: readonly Vec[], step = 1.5): Vec[] {
  if (pts.length < 3) return [...pts];
  const out: Vec[] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const p1 = pts[i]!, p2 = pts[i + 1]!, p0 = pts[i - 1] ?? p1, p3 = pts[i + 2] ?? p2;
    const n = Math.max(1, Math.ceil(dist(p1, p2) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number): number =>
        0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
      out.push({ x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) });
    }
  }
  out.push(pts[pts.length - 1]!);
  return out;
}

/** Arc de cercle autour de `c`, de l'angle a à b (tours), en `n` points. */
export function arc(c: Vec, r: number, a: number, b: number, n = 7): Vec[] {
  return Array.from({ length: n }, (_, i) => add(c, polar(a + ((b - a) * i) / (n - 1), r)));
}
