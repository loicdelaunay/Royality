/**
 * Marionnettes humanoïdes, tournées vers la droite. Repère 200 × 200, sol à y = 188.
 * Le bras proche porte l'arme et passe devant le torse ; le bras lointain sort à droite, derrière le torse.
 */
import { CREAM, INK, mix, tone, type Tone } from './color.ts';
import type { Fill, Pen, ShapeOpts } from './pen.ts';

export type Mood = 'calm' | 'fierce' | 'merry' | 'grim' | 'smug';
const FLAT: ShapeOpts = { ink: 0, shade: 0, drop: 0 };
const THIN: ShapeOpts = { ink: 0.7, drop: 0 };

/** Penche tout le haut du corps vers l'avant autour des pieds. */
export function leaning(p: Pen, atk: boolean, fn: () => void, angle = 0.13): void {
  if (atk) p.at(100, 188, 1, angle, () => p.at(-100, -188, 1, 0, fn)); else fn();
}

const BOOT = 'M-9 -13 L7 -13 L8 -5 Q19 -4 20 5 L-10 5 Z';
/** Jambes et bottes. Écart plus grand à l'attaque. `y` = hauteur des hanches. */
export function legs(p: Pen, atk: boolean, leg: Fill, boot: Fill, o: { y?: number; w?: number; cx?: number; spread?: number } = {}): void {
  const y = o.y ?? 148, w = o.w ?? 15, cx = o.cx ?? 98, s = (o.spread ?? 1) * (atk ? 1.9 : 1);
  const far = cx + 13 * s, near = cx - 13 * s;
  p.tube([cx + 8, y, cx + 8 + (atk ? 12 : 2), (y + 176) / 2, far, 176], [w, w - 2, w - 4], leg); p.at(far, 183, 1, 0, () => p.s(BOOT, boot));
  p.tube([cx - 8, y, cx - 8 - (atk ? 4 : 1), (y + 176) / 2, near, 176], [w, w - 2, w - 4], leg); p.at(near, 183, 1, atk ? 0.12 : 0, () => p.s(BOOT, boot));
}
/** Torse évasé vers la hanche. */
export function torso(p: Pen, fill: Fill, o: { cx?: number; y?: number; h?: number; w?: number; hip?: number; light?: number } = {}): void {
  const cx = o.cx ?? 98, y = o.y ?? 100, h = o.h ?? 54, w = (o.w ?? 44) / 2, hip = (o.hip ?? 48) / 2;
  p.s(`M${cx - w} ${y + 5} Q${cx - w * 0.7} ${y - 4} ${cx} ${y - 5} Q${cx + w * 0.7} ${y - 4} ${cx + w} ${y + 5} Q${cx + w * 0.92} ${y + h * 0.5} ${cx + hip} ${y + h} Q${cx} ${y + h + 7} ${cx - hip} ${y + h} Q${cx - w * 0.92} ${y + h * 0.5} ${cx - w} ${y + 5} Z`, fill, { light: o.light ?? 0.6 });
}
/** Robe jusqu'au sol, pan arrière soulevé à l'attaque. */
export function robe(p: Pen, atk: boolean, fill: Fill, o: { cx?: number; y?: number; w?: number; hem?: number } = {}): void {
  const cx = o.cx ?? 98, y = o.y ?? 100, w = (o.w ?? 42) / 2, k = (o.hem ?? 74) / 2, b = atk ? 12 : 0;
  p.at(cx + 14 + b, 184, 1, 0, () => p.s('M-8 -6 Q12 -8 15 4 L-8 4 Z', '#6b4629'));
  p.s(`M${cx - w} ${y + 4} Q${cx} ${y - 8} ${cx + w} ${y + 4} Q${cx + w + 2} ${y + 40} ${cx + k + b} 178 Q${cx + k * 0.7 + b} 188 ${cx + k * 0.35} 182 Q${cx} 190 ${cx - k * 0.4} 183 Q${cx - k * 0.8 - b * 0.6} 190 ${cx - k - b * 1.3} ${180 - b * 0.7} Q${cx - w - 3} ${y + 42} ${cx - w} ${y + 4} Z`, fill, { light: 0.7 });
  const t = typeof fill === 'string' ? tone(fill) : fill;
  p.curve([cx - 4, y + 48, cx - 8, 160, cx - 14, 178], 0.8, t.d); p.curve([cx + 9, y + 52, cx + 13, 162, cx + 16 + b * 0.5, 176], 0.8, t.d);
}
/** Cape tombant dans le dos (à gauche), flottante à l'attaque. */
export function cape(p: Pen, atk: boolean, fill: Fill, o: { x?: number; y?: number; len?: number; torn?: boolean } = {}): void {
  const x = o.x ?? 92, y = o.y ?? 98, b = y + (o.len ?? 76), f = atk ? 26 : 0;
  const hem = o.torn
    ? `L${x - 26 - f} ${b - 10} L${x - 22 - f * 0.8} ${b + 2 - f * 0.4} L${x - 12 - f * 0.6} ${b - 9} L${x - 6 - f * 0.4} ${b + 4} L${x + 4} ${b - 8} L${x + 12} ${b + 2}`
    : `Q${x - 30 - f} ${b - 4 - f * 0.5} ${x - 25 - f * 0.9} ${b + 2 - f * 0.5} Q${x - 10} ${b + 5} ${x + 14} ${b}`;
  p.s(`M${x + 12} ${y - 4} Q${x - 14} ${y - 4} ${x - 20 - f * 0.3} ${y + 26} Q${x - 26 - f} ${y + 46} ${x - 28 - f} ${b - 14} ${hem} Z`, fill, { light: 0.9 });
  const t = typeof fill === 'string' ? tone(fill) : fill;
  p.curve([x - 8, y + 14, x - 14 - f * 0.5, y + 40, x - 13 - f * 0.7, b - 14], 0.9, t.d);
}
export function belt(p: Pen, fill: Fill, o: { cx?: number; y?: number; w?: number; buckle?: Fill } = {}): void {
  const cx = o.cx ?? 98, y = o.y ?? 138, w = (o.w ?? 50) / 2;
  p.s(`M${cx - w} ${y} Q${cx} ${y + 7} ${cx + w} ${y} L${cx + w + 1} ${y + 8} Q${cx} ${y + 15} ${cx - w - 1} ${y + 8} Z`, fill, THIN);
  if (o.buckle) p.rect(cx + 2, y + 3, 9, 9, o.buckle, THIN);
}
/** Bras : épaule, coude, poignet. La main se dessine à part, par-dessus le manche tenu. */
export function arm(p: Pen, v: readonly [number, number, number, number, number, number], sleeve: Fill, w = 14, cuff?: Fill): void {
  p.tube(v, [w + 3, w + 1, w - 2], sleeve);
  if (cuff) { const dx = v[4] - v[2], dy = v[5] - v[3], l = Math.hypot(dx, dy) || 1; p.tube([v[4] - (dx / l) * 9, v[5] - (dy / l) * 9, v[4], v[5]], [w + 1, w + 2], cuff, THIN); }
}
export const hand = (p: Pen, x: number, y: number, skin: Fill, r = 7.4): void => p.ell(x, y, r, r * 0.95, skin, { drop: 0, ink: 0.9 });
/** Épaulière bombée. */
export function pauldron(p: Pen, x: number, y: number, r: number, fill: Fill): void {
  p.s(`M${x - r} ${y + r * 0.55} Q${x - r} ${y - r * 0.9} ${x} ${y - r * 0.9} Q${x + r} ${y - r * 0.9} ${x + r} ${y + r * 0.55} Q${x} ${y + r * 0.95} ${x - r} ${y + r * 0.55} Z`, fill, { light: 1 });
}

export interface HeadOpts {
  skin: Tone;
  mood?: Mood;
  ear?: 'round' | 'long' | 'none';
  /** Rayon relatif (1 = humain). */
  k?: number;
  eye?: string;
  /** Moustache, barbe... dessinées après le visage, avant le chapeau. */
  front?: () => void;
  blush?: boolean;
}
const FACE = 'M-23 -6 Q-24 -28 1 -29 Q26 -28 26 -6 Q28 3 25 11 Q20 27 5 27 Q-19 26 -23 -6 Z';
/** Tête de trois quarts, regard à droite. Origine = centre du crâne. */
export function head(p: Pen, x: number, y: number, o: HeadOpts): void {
  const S = o.skin, mood = o.mood ?? 'calm';
  p.at(x, y, o.k ?? 1, 0, () => {
    if (o.ear === 'long') p.s('M-15 -4 Q-34 -12 -50 -22 Q-42 2 -16 10 Z', S, { light: 0.6 });
    p.s(FACE, S, { light: 0.5 });
    if (!o.ear || o.ear === 'round') { p.ell(-17, 3, 6.4, 8, S, { drop: 0, ink: 0.9 }); p.curve([-19, 0, -15, 3, -18, 6], 0.6, S.d); }
    if (o.ear === 'long') p.curve([-17, 2, -28, -7, -39, -14], 0.8, S.d);
    if (o.blush !== false) p.ell(1, 10, 5, 3.4, mix(S.b, '#d8653a', 0.32), FLAT);
    face(p, mood, o.eye ?? INK, S);
    o.front?.();
  });
}
function face(p: Pen, mood: Mood, eye: string, S: Tone): void {
  for (const x of [5.5, 18.5]) {
    p.ell(x, 0, 3.7, mood === 'smug' ? 3.4 : 5.3, eye, FLAT); p.dot(x - 1, -2, 1.3, '#ffffff');
  }
  if (mood === 'fierce' || mood === 'grim') { p.line('M-2 -12 L10 -6', 1.7); p.line('M14.5 -6 L25 -11', 1.7); } else if (mood === 'smug') { p.line('M0 -5 L11 -4', 1.4); p.line('M14 -6 L24 -10', 1.4); } else { p.curve([0, -11, 5, -13.5, 10, -11], 1.2); p.curve([15, -11, 20, -13.5, 24, -11], 1.2); }
  p.s('M13 1 Q21 6 18 10 Q13 12 10 9 Z', S, { ink: 0.6, shade: 0.8, drop: 0 });
  if (mood === 'fierce') { p.s('M4 14 Q14 13 21 14 Q20 24 12 24 Q5 23 4 14 Z', '#5a2018', { ink: 0.7, shade: 0, drop: 0 }); p.s('M6 15 Q14 14 20 15 L19 18 L7 18 Z', '#fffaf0', FLAT); }
  else if (mood === 'merry') { p.s('M3 14 Q12 18 22 13 Q19 24 11 23 Q5 22 3 14 Z', '#7a2a1e', { ink: 0.7, shade: 0, drop: 0 }); p.s('M5 15.5 Q12 18.5 20 15 L19 18 Q12 21 6 18.5 Z', '#fffaf0', FLAT); }
  else if (mood === 'smug') p.curve([5, 17, 12, 19, 21, 13], 1.3);
  else if (mood === 'grim') p.curve([6, 19, 13, 16.5, 20, 19], 1.3);
  else p.curve([6, 16.5, 13, 19.5, 20, 16], 1.2);
}
/** Crâne nu tourné à droite (squelettes, liches). */
export function skullHead(p: Pen, x: number, y: number, k: number, bone: Tone, glow?: string): void {
  p.at(x, y, k, 0, () => {
    p.s('M-24 -4 Q-26 -29 2 -30 Q27 -29 27 -5 Q27 6 22 10 L22 22 Q12 27 0 24 L-1 13 Q-20 14 -24 -4 Z', bone, { light: 0.8 });
    p.ell(4, 0, 6.6, 7.8, INK, FLAT); p.ell(19, 0, 5.4, 7.6, INK, FLAT); p.s('M12 8 L16 14 L9 14 Z', INK, FLAT);
    if (glow) { p.dot(5, 0, 3.2, glow); p.dot(19.5, 0, 2.9, glow); }
    for (const a of [5, 10, 15, 19]) p.line(`M${a} 17 L${a} 24`, 0.7); p.line('M1 17 L22 17', 0.7);
  });
}
/** Longue barbe : contour en pointes, mèches. (x, y) = centre du crâne. */
export function beard(p: Pen, fill: Tone, len: number, w = 30, braid = 0): void {
  p.s(`M-14 6 Q-6 12 6 11 Q14 8 22 12 Q28 10 27 4 Q34 18 ${w * 0.72 + 6} ${len * 0.62} Q${w * 0.4 + 8} ${len} 8 ${len + 4} Q${-w * 0.35} ${len} ${-w * 0.62} ${len * 0.62} Q-24 20 -14 6 Z`, fill, { light: 0.9 });
  p.curve([-2, 18, -4, len * 0.6, 2, len - 4], 0.8, fill.d); p.curve([13, 20, 15, len * 0.6, 11, len - 4], 0.8, fill.d);
  p.s('M12 9 Q0 5 -8 15 Q0 18 12 14 Q22 18 30 12 Q24 5 12 9 Z', fill, { ink: 0.8, drop: 0.4, light: 0.8 });
  if (braid) for (const x of [0, 14]) { p.tube([x, len - 6, x - 1, len + 8, x, len + braid], [8, 7, 2], fill, THIN); p.rect(x - 4, len + 6, 8, 4, '#e0a526', THIN); }
}
/** Traînée de coup : croissant de papier clair. Angles en radians, sens horaire. */
export function slash(p: Pen, cx: number, cy: number, r: number, a0: number, a1: number, w = 13, fill: Fill = CREAM): void {
  const v: number[] = [], n = 7;
  for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; v.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
  p.tube(v, [0.5, w * 0.55, w, w * 0.8, 1], fill, { drop: 0, ink: 0.55, shade: 0.8 });
}
/** Petits éclats autour d'un point. */
export function sparks(p: Pen, x: number, y: number, r0: number, r1: number, n: number, color: string, w = 1.3, a0 = 0, span = 6.283): void {
  for (let i = 0; i < n; i++) { const a = a0 + (i / n) * span, c = Math.cos(a), s = Math.sin(a); p.line(`M${(x + c * r0).toFixed(1)} ${(y + s * r0).toFixed(1)} L${(x + c * r1).toFixed(1)} ${(y + s * r1).toFixed(1)}`, w, color, 0.8); }
}
