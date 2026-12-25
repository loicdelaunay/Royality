/** Bêtes légendaires (sanglier de carton, grande chouette, chevalier sans visage) et dragonneau. Repère 200 × 200, sol à y = 188, regard à droite. */
import { BONE, CREAM, DARKWOOD, FIRE, GOLD, IRON, NIGHT, SEAL, SPECTRE, STEEL, tone, type Tone } from './color.ts';
import type { Pen } from './pen.ts';
import { arm, cape, leaning, legs, pauldron, slash, torso } from './puppet.ts';

const FLAT = { ink: 0, shade: 0, drop: 0 } as const;
const glare = (p: Pen, x: number, y: number, r: number, c = '#ffd23e'): void => { p.ell(x, y, r, r, c, FLAT); p.dot(x + r * 0.25, y, r * 0.42); };

/** Sanglier de carton ondulé, rafistolé au ruban adhésif, défenses pliées. */
export function boar(p: Pen, atk: boolean): void {
  const K: Tone = { b: '#b88a55', d: '#8a6238', l: '#dcb682' }, T: Tone = { b: '#e8dcb4', d: '#c3b383', l: '#fbf5dc' }, f = atk ? 12 : 0;
  for (const [a, b] of [[58, 48 - f], [126, 134 + f]] as const) p.poly([a - 12, 138, a + 12, 138, b + 9, 186, b - 11, 186], K.d);
  p.poly([14, 96, 2, 78, 10, 72, 22, 92], K, { drop: 0 });
  // Crinière en dents de carton
  p.poly([28, 88, 34, 58, 48, 72, 58, 42, 72, 62, 88, 34, 100, 58, 118, 34, 126, 62, 146, 50, 140, 92], K.d, { light: 0.8 });
  p.poly([14, 104, 34, 78, 80, 62, 128, 66, 152, 88, 150, 134, 122, 154, 58, 156, 24, 142], K, { light: 1.4, shade: 1.2 });
  for (let i = 0; i < 6; i++) p.line(`M${34 + i * 15} ${88 - i * 2} L${32 + i * 15} ${142 - i}`, 1, K.d);
  p.poly([44, 74, 62, 68, 76, 152, 56, 154], T, { drop: 0.5 }); p.poly([36, 112, 74, 100, 78, 112, 40, 124], T, { drop: 0.5 });
  for (const [a, b] of [[74, 66 - f], [112, 120 + f]] as const) { p.poly([a - 13, 138, a + 13, 138, b + 10, 186, b - 12, 186], K, { light: 0.8 }); p.rect(b - 12, 178, 23, 11, DARKWOOD, { drop: 0 }); }
  p.at(146, atk ? 116 : 104, 1, atk ? 0.22 : 0.04, () => {
    p.poly([-24, -26, -34, -58, -10, -38], K, { light: 0.8 }); p.poly([-38, -20, -14, -38, 22, -30, 50, -4, 50, 22, 20, 34, -22, 36, -40, 12], K, { light: 1.2 });
    p.poly([32, -8, 54, -6, 56, 22, 32, 24], tone('#c9866a'), { drop: 0.6 }); p.ell(48, 2, 3, 4, DARKWOOD.d, FLAT); p.ell(48, 15, 3, 4, DARKWOOD.d, FLAT);
    glare(p, 6, -10, 8, '#ff9a3e'); p.line('M-8 -24 L18 -15', 2.4);
    if (atk) p.poly([4, 26, 40, 26, 34, 40, 10, 40], '#6d2418', FLAT);
    p.s('M18 28 Q24 44 44 40 Q56 30 54 6 Q48 22 34 22 Z', BONE, { light: 1 }); p.s('M8 30 Q10 42 24 42 Q32 34 32 20 Q26 28 14 26 Z', BONE, { light: 0.8 });
    p.poly([-14, -36, -2, -39, -20, 34, -32, 30], T, { drop: 0.4 });
  });
}
/** Grande chouette de papier froissé, yeux comme des lunes, chapeau de professeur. */
export function owl(p: Pen, atk: boolean): void {
  const W: Tone = { b: '#e6e2d4', d: '#b3ae9c', l: '#ffffff' }, G: Tone = { b: '#8d99a6', d: '#626d79', l: '#b9c3cc' }, up = atk ? 1 : 0;
  p.poly([82, 172, 78, 188, 96, 188], GOLD.d); p.poly([118, 172, 106, 188, 126, 188], GOLD.d);
  const wing = (dir: number): void => p.at(100 + dir * 42, 100, 1, up ? dir * -0.25 : 0, () => {
    if (up) { p.s('M-8 16 Q14 -10 24 -54 Q34 -84 54 -88 Q54 -62 48 -44 Q58 -48 56 -30 Q52 -18 44 -10 Q50 -8 46 6 Q30 34 -4 44 Z', G, { light: 1 }); for (const [x, y] of [[30, -44], [28, -18], [20, 8]] as const) p.line(`M${x} ${y} L${x + 14} ${y - 12}`, 1.2, G.d); }
    else { p.s('M-14 -20 Q24 -16 28 30 Q28 62 6 80 Q8 62 0 66 Q-2 50 -10 54 Q-18 20 -14 -20 Z', G, { light: 1 }); for (const y of [16, 36, 54]) p.line(`M2 ${y} L18 ${y - 5}`, 1.2, G.d); }
  }, dir);
  wing(-1);
  p.s('M50 76 Q46 30 100 28 Q154 30 150 76 Q162 150 124 174 Q100 184 76 174 Q38 150 50 76 Z', W, { light: 1.4, shade: 1.2 });
  for (const [y, n, w] of [[116, 4, 17], [134, 5, 16], [152, 4, 16]] as const) for (let i = 0; i < n; i++) { const x = 100 + (i - (n - 1) / 2) * w; p.s(`M${x - 7} ${y} Q${x} ${y + 15} ${x + 7} ${y} Q${x} ${y + 4} ${x - 7} ${y} Z`, W.d, FLAT); }
  wing(1);
  p.poly([52, 58, 44, 14, 80, 36], G, { light: 0.8 }); p.poly([148, 58, 156, 14, 120, 36], G, { light: 0.8 });
  for (const x of [78, 124]) { p.ell(x, 70, 25, 25, CREAM, { light: 0.8 }); p.ell(x, 70, 17, 17, GOLD, { drop: 0.4 }); p.dot(x + 3, 70, 8.5); p.dot(x, 66, 3, '#ffffff'); }
  p.s('M92 78 L112 78 L102 100 Z', FIRE, { light: 0.8 }); if (atk) p.s('M94 92 Q102 98 110 92 L103 112 Z', '#6d2418', FLAT);
  p.line('M58 46 L92 56', 2.6, G.d); p.line('M146 46 L112 56', 2.6, G.d);
  p.poly([62, 30, 102, 14, 142, 28, 102, 42], NIGHT, { light: 1 }); p.curve([102, 28, 136, 32, 140, 50], 1.8, GOLD.b); p.ell(140, 53, 4, 6, GOLD, { drop: 0 });
}
/** Le Chevalier sans visage : une armure vide, une page blanche là où devrait être la tête. */
export function faceless(p: Pen, atk: boolean): void {
  const A: Tone = { b: '#5f6974', d: '#404852', l: '#8e99a4' };
  cape(p, atk, SEAL, { torn: true, len: 88, x: 88, y: 92 });
  legs(p, atk, A, A, { y: 146, w: 21, spread: 1.25 });
  const blade = (x: number, y: number, r: number): void => p.at(x, y, 1, r, () => { p.poly([-11, 6, -12, -74, 0, -96, 12, -74, 11, 6], STEEL, { light: 1.2 }); p.poly([0, 6, 0, -96, 12, -74, 11, 6], STEEL.d, FLAT); p.rect(-24, 4, 48, 10, GOLD, { light: 0.8 }); p.rect(-5, 14, 10, 28, DARKWOOD); p.ell(0, 46, 8, 8, GOLD); });
  leaning(p, atk, () => {
    if (atk) slash(p, 116, 100, 84, -1.9, 0.2, 18, SPECTRE.l);
    arm(p, atk ? [126, 104, 150, 112, 144, 92] : [126, 104, 146, 122, 142, 142], A, 20, IRON);
    torso(p, A, { w: 66, hip: 54, y: 94, h: 58, light: 1.2 }); p.s('M80 98 L116 98 L108 150 L98 158 L88 150 Z', SEAL, { drop: 0.6 }); p.ell(98, 120, 9, 9, GOLD, { drop: 0.5, light: 1 });
    p.at(102, 62, 1.12, 0, () => {
      p.s('M-30 22 Q-36 -36 0 -40 Q36 -36 30 22 Q0 36 -30 22 Z', A, { light: 1.2 }); p.s('M-18 16 Q-22 -24 4 -26 Q28 -24 24 16 Q4 26 -18 16 Z', CREAM, { drop: 0.8 });
      // Rien : ni œil ni bouche, un seul pli.
      p.line('M4 -20 L3 18', 1.1, '#c9bd9f'); p.poly([-6, -38, 0, -66, 8, -38], SEAL, { light: 0.8 }); p.poly([-32, -8, -52, -26, -32, -22], GOLD); p.poly([32, -8, 52, -26, 32, -22], GOLD);
    });
    pauldron(p, 68, 104, 20, A); pauldron(p, 128, 104, 18, A);
    if (atk) { blade(150, 78, 0.85); arm(p, [70, 110, 96, 118, 132, 92], A, 20, IRON); } else { arm(p, [68, 110, 52, 132, 54, 146], A, 20, IRON); blade(54, 134, -0.14); p.ell(54, 150, 10, 9, IRON, { drop: 0 }); }
  }, 0.1);
}
/** Dragonneau tout juste éclos, un morceau de coquille encore sur la tête. */
export function whelp(p: Pen, atk: boolean): void {
  const R: Tone = { b: '#6f9e63', d: '#4b7345', l: '#a4cb8d' }, Y: Tone = { b: '#f0dca0', d: '#c8ad65', l: '#fdf4d2' }, W: Tone = { b: '#d98a4c', d: '#a6622f', l: '#f0b581' }, y = atk ? -6 : 0;
  p.s(`M70 ${104 + y} Q40 ${80 + y} 12 ${54 + y} Q14 ${84 + y} 24 ${92 + y} Q16 ${98 + y} 22 ${110 + y} Q48 ${126 + y} 76 ${124 + y} Z`, W, { light: 1 });
  p.tube([66, 158, 36, 176, 16, 164, 20, 148], [24, 16, 9, 2], R); p.poly([22, 154, 10, 138, 30, 142], W, { drop: 0 });
  p.s('M52 176 Q50 116 92 108 Q134 112 136 156 Q134 186 96 188 Q62 188 52 176 Z', R, { light: 1.2 }); p.s('M86 186 Q78 136 108 124 Q130 134 128 166 Q120 188 86 186 Z', Y, { drop: 0.4 }); for (const a of [142, 156, 170]) p.line(`M90 ${a} L122 ${a - 2}`, 1, Y.d);
  p.s('M52 188 Q52 172 68 172 Q86 174 86 188 Z', R); p.s('M108 188 Q108 174 122 174 Q138 176 138 188 Z', R);
  p.at(116, 84 + y, 1, atk ? -0.12 : 0, () => {
    p.s('M-44 6 Q-48 -42 -4 -46 Q28 -46 34 -16 L62 -8 Q70 6 58 16 L12 26 Q-36 34 -44 6 Z', R, { light: 1.2 });
    if (atk) { p.poly([20, 12, 60, 8, 48, 30, 18, 30], '#6d2418', FLAT); p.s('M62 10 Q82 0 92 8 Q86 14 94 20 Q80 28 60 20 Z', FIRE, { drop: 0 }); p.s('M62 14 Q74 10 80 14 Q72 20 62 18 Z', '#fbd670', FLAT); } else p.curve([22, 16, 40, 16, 58, 8], 1.6);
    p.ell(4, -10, 14, 15, '#fffdf4', { drop: 0, shade: 0.4 }); p.dot(8, -8, 7.5); p.dot(5, -12, 2.6, '#ffffff'); p.dot(54, -2, 2.6);
    p.s('M-40 -20 Q-30 -56 4 -56 Q26 -54 30 -30 L20 -38 L10 -28 L-2 -40 L-14 -28 L-26 -36 Z', CREAM, { light: 1 }); p.poly([-46, 8, -62, 14, -44, 20], W, { drop: 0 });
  });
  p.s(`M84 ${116 + y} Q58 ${84 + y} 46 ${44 + y} Q64 ${54 + y} 70 ${66 + y} Q74 ${54 + y} 86 ${60 + y} Q104 ${88 + y} 102 ${116 + y} Z`, W, { light: 1.2 });
}
