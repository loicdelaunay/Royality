/** Monstres neutres et invocations géantes. Repère 200 × 200, sol à y = 188, regard à droite. Aucun magenta hors invocations. */
import { BONE, DARKWOOD, DWARF, ELF, FIRE, GOLD, INK, IRON, LEATHER, MOSS, SEAL, STEEL, WOOD, tone, type Tone } from './color.ts';
import type { Pen } from './pen.ts';
import { arrow, bone, bow, coin, rune, skull, STAR_D } from './props.ts';
import { arm, belt, hand, leaning, legs, slash, sparks, torso } from './puppet.ts';

const FLAT = { ink: 0, shade: 0, drop: 0 } as const;
const eye = (p: Pen, x: number, y: number, r: number, c = '#fff3a6', px = 0.25): void => { p.ell(x, y, r, r, c, { ink: 0.9, shade: 0, drop: 0 }); p.dot(x + r * px, y, r * 0.42); };
const teeth = (p: Pen, x: number, y: number, n: number, w: number, h: number): void => { for (let i = 0; i < n; i++) p.poly([x + i * w, y, x + (i + 0.85) * w, y, x + (i + 0.45) * w, y + h], BONE, { drop: 0, ink: 0.5, shade: 0.4 }); };

export function rat(p: Pen, atk: boolean): void {
  const F = tone('#8b7a69'), S = tone('#d99a80'), f = atk ? 10 : 0;
  p.tube([44, 162, 18, 160, 10, 136, 26, 118, 14, 100], [10, 8, 6, 4, 1.5], S);
  for (const [a, b] of [[62, 56 - f], [128, 136 + f]] as const) p.tube([a, 160, b, 184], [14, 9], F.d);
  p.blob(atk ? [34, 158, 52, 118, 96, 96, 138, 104, 150, 136, 122, 166, 70, 176] : [34, 160, 48, 122, 90, 104, 132, 116, 146, 146, 118, 172, 66, 178], F, { light: 1.1 }); for (const [x, y] of [[62, 134], [78, 122], [92, 138], [74, 152]] as const) p.line(`M${x} ${y} L${x - 8} ${y + 7}`, 0.9, F.d);
  for (const [a, b] of [[74, 74 - f], [118, 124 + f]] as const) { p.tube([a, 162, b, 184], [15, 9], F); p.s(`M${b - 7} 181 L${b + 12} 183 L${b + 15} 189 L${b - 7} 189 Z`, S, { drop: 0 }); }
  p.at(148, atk ? 116 : 134, 1, atk ? -0.15 : 0.06, () => {
    p.ell(-22, -26, 15, 17, F, { light: 0.8 }); p.ell(-21, -24, 9, 11, S, { drop: 0, ink: 0.6 });
    p.s('M-34 0 Q-32 -28 -4 -26 Q22 -22 44 2 Q46 9 38 12 L6 22 Q-28 24 -34 0 Z', F, { light: 1 }); if (atk) { p.s('M6 12 L38 10 L24 28 Q10 30 6 12 Z', '#5a1f1a', { ink: 0.8, shade: 0, drop: 0 }); teeth(p, 24, 10, 2, 6, 9); } else { p.curve([12, 14, 24, 14, 36, 9], 1); p.rect(28, 11, 7, 8, BONE, { drop: 0, ink: 0.6 }); }
    p.ell(43, 2, 5, 4.5, S, { drop: 0 }); eye(p, 8, -8, 6, '#ffd23e'); p.line('M-2 -18 L16 -13', 1.6); for (const y of [2, 7]) p.line(`M30 ${y} L54 ${y + (y - 5) * 2.4}`, 0.5, INK, 0.9); p.ell(-6, -25, 12, 14, F, { light: 0.8 }); p.ell(-5, -23, 7, 9, S, { drop: 0, ink: 0.6 });
  });
}
export function wolf(p: Pen, atk: boolean): void {
  const F = tone('#7b858c'), L = tone('#c9ccc6'), f = atk ? 16 : 0;
  p.s(`M46 116 Q18 ${104 - f} 8 ${76 - f} Q30 ${80 - f} 40 ${92 - f} Q56 98 60 118 Z`, F, { light: 1 }); p.s(`M8 ${76 - f} Q18 ${78 - f} 26 ${84 - f} L16 ${92 - f} Z`, L, { drop: 0, ink: 0.6 });
  p.tube([70, 138, 58 - f, 158, 64 - f * 1.4, 184], [20, 13, 9], F.d); p.tube([130, 138, 140 + f, 160, 134 + f * 1.8, atk ? 172 : 184], [18, 12, 9], F.d);
  p.blob(atk ? [40, 130, 62, 104, 110, 90, 144, 94, 152, 122, 120, 142, 66, 152] : [42, 128, 56, 106, 100, 102, 140, 98, 152, 124, 126, 148, 66, 150], F, { light: 1.1 }); p.s('M60 146 Q96 134 132 140 Q110 152 66 152 Z', L, { ink: 0, shade: 0, drop: 0 });
  p.poly([92, 104, 98, 88, 106, 100, 114, 84, 122, 98, 130, 82, 138, 98, 134, 112, 100, 112], F.d, { drop: 0, ink: 0.8 });
  p.tube([56, 136, 46 - f, 160, 52 - f * 1.3, 184], [22, 14, 10], F); p.s(`M${45 - f * 1.3} 180 L${64 - f * 1.3} 180 L${69 - f * 1.3} 189 L${44 - f * 1.3} 189 Z`, L, { drop: 0 }); p.tube([122, 136, 124 + f, 160, 122 + f * 1.7, atk ? 176 : 184], [19, 13, 10], F); p.s(`M${115 + f * 1.7} ${atk ? 172 : 180} L${134 + f * 1.7} ${atk ? 170 : 180} L${139 + f * 1.7} ${atk ? 180 : 189} L${114 + f * 1.7} ${atk ? 182 : 189} Z`, L, { drop: 0 });
  p.at(150, atk ? 92 : 98, 1.08, atk ? -0.1 : 0.05, () => {
    p.poly([-22, -14, -18, -44, -2, -24], F.d); p.s('M-32 14 Q-34 -22 -4 -28 Q14 -26 20 -12 L44 -4 Q48 4 42 9 L20 14 Q8 30 -14 28 L-22 36 L-24 24 L-34 26 Z', F, { light: 1 }); p.s('M8 4 L42 -1 Q46 6 40 9 L18 14 Q4 28 -12 26 Q-2 12 8 4 Z', L, { ink: 0, shade: 0, drop: 0 }); p.poly([-10, -20, 0, -48, 14, -20], F, { light: 0.8 }); p.poly([-3, -23, 1, -38, 8, -22], '#c98f78', { ink: 0.5, shade: 0.4, drop: 0 });
    if (atk) { p.s('M10 8 L42 4 L36 26 Q22 32 10 22 Z', '#5a1f1a', { ink: 0.9, shade: 0, drop: 0 }); teeth(p, 14, 7, 4, 7, 9); p.s('M12 18 L38 22 Q30 32 14 27 Z', F, { drop: 0 }); } else { p.curve([12, 12, 26, 11, 41, 7], 1.2); teeth(p, 28, 9, 2, 6, 6); }
    p.ell(43, -4, 5.5, 4.6, INK, FLAT); eye(p, 12, -8, 5.4, '#ffd23e'); p.line('M0 -18 L20 -12', 2);
  });
}
export function goblin(p: Pen, atk: boolean): void {
  const S: Tone = { b: '#8fb35a', d: '#64863d', l: '#bcd889' };
  legs(p, atk, S, DARKWOOD, { y: 154, w: 12, spread: 1.15 });
  leaning(p, atk, () => {
    if (atk) slash(p, 122, 112, 60, -1.7, 0.4, 13);
    arm(p, [114, 118, 128, 130, 134, 136], S, 11); p.ell(142, 136, 22, 23, WOOD, { light: 0.8 }); p.ell(142, 136, 7, 7, IRON, { drop: 0 }); p.line('M126 128 L158 146', 0.8, WOOD.d); p.line('M130 150 L154 122', 0.8, WOOD.d);
    torso(p, LEATHER, { w: 42, hip: 46, y: 112, h: 44 }); p.s('M76 148 L122 148 L126 168 L114 162 L104 172 L94 162 L82 170 L70 162 Z', tone('#8a6a45')); belt(p, DARKWOOD, { y: 142, w: 46, buckle: BONE }); bone(p, 84, 154, 18, 0.4);
    p.at(106, 88, 1.08, 0, () => {
      p.s('M-14 -6 Q-42 -26 -62 -22 Q-50 2 -16 10 Z', S, { light: 0.8 }); p.s('M-20 -4 Q-38 -16 -50 -17 Q-40 0 -18 5 Z', '#c98f6a', { ink: 0.5, drop: 0, shade: 0.5 }); p.s('M-24 -4 Q-24 -28 2 -28 Q28 -26 28 -4 Q28 10 18 20 Q6 30 -6 22 Q-22 16 -24 -4 Z', S, { light: 1 }); p.s('M22 -10 Q46 -22 54 -18 Q46 -2 27 4 Z', S, { light: 0.6 });
      eye(p, 6, -4, 7, '#ffe04a'); eye(p, 21, -4, 5.8, '#ffe04a'); p.line('M-4 -15 L12 -10', 1.8); p.line('M16 -10 L29 -15', 1.8); p.s('M12 2 Q26 2 28 10 Q20 14 11 9 Z', S, { drop: 0, ink: 0.8 });
      p.s('M0 13 Q12 17 24 12 Q20 23 10 23 Q2 21 0 13 Z', '#4f1d18', { ink: 0.7, shade: 0, drop: 0 }); teeth(p, 3, 13.5, 3, 7, 6);
    });
    p.s('M80 74 Q82 52 108 52 Q132 54 134 72 Q108 62 80 74 Z', IRON, { light: 1 }); p.poly([100, 54, 108, 36, 114, 54], BONE, { drop: 0 });
    const knife = (x: number, y: number, r: number): void => p.at(x, y, 1, r, () => { p.s('M-6 -6 L-8 -34 Q-6 -50 8 -56 L7 -40 L3 -34 L8 -28 L6 -6 Z', STEEL, { light: 1 }); p.rect(-10, -8, 20, 6, WOOD, { drop: 0 }); p.tube([0, -2, 0, 14], [6, 6], LEATHER, { drop: 0 }); });
    if (atk) { knife(140, 100, 1.05); arm(p, [84, 120, 100, 126, 126, 108], S, 11); hand(p, 131, 105, S); } else { knife(66, 136, -0.3); arm(p, [82, 120, 66, 132, 66, 138], S, 11); hand(p, 67, 139, S); }
  }, 0.12);
}
export function slime(p: Pen, atk: boolean): void {
  const S: Tone = { b: '#8fd06a', d: '#589f45', l: '#d4f5a8' }, x = atk ? 10 : 0;
  p.s(atk ? 'M10 184 Q14 146 48 124 Q70 78 118 62 Q170 54 184 100 Q188 142 166 164 Q180 182 172 188 L22 189 Z' : 'M16 186 Q10 150 40 118 Q58 74 100 72 Q144 74 162 118 Q190 150 184 186 Q170 192 148 187 Q120 194 96 187 Q70 194 48 188 Q28 192 16 186 Z', S, { light: 1.6, shade: 1.2 });
  p.ell(66 + x, 104 - x, 13, 8, '#f2ffdc', FLAT, -0.7); p.ell(54 + x, 122 - x, 5, 4, '#f2ffdc', FLAT);
  // Ce qu'elle a avalé
  p.at(62, 160, 1, 0.7, () => bone(p, 0, 0, 38)); coin(p, 92, 166, 20); p.ell(140, 164, 6, 6, S.l, { ink: 0.5, drop: 0 }); p.ell(152, 150, 4, 4, S.l, { ink: 0.5, drop: 0 }); p.ell(40, 150, 5, 5, S.l, { ink: 0.5, drop: 0 });
  const ex = atk ? 136 : 118, ey = atk ? 96 : 112; for (const d of [-15, 15]) { p.ell(ex + d, ey, 11, 13, '#ffffff', { drop: 0, shade: 0.5 }); p.dot(ex + d + 3.5, ey + 1, 5.4); p.dot(ex + d + 1.5, ey - 2, 1.8, '#ffffff'); } if (atk) { p.line(`M${ex - 28} ${ey - 18} L${ex - 6} ${ey - 10}`, 2); p.line(`M${ex + 6} ${ey - 10} L${ex + 28} ${ey - 18}`, 2); }
  p.s(atk ? 'M116 116 Q138 122 162 112 Q162 140 140 144 Q120 142 116 116 Z' : 'M100 132 Q118 140 138 131 Q134 148 118 149 Q104 147 100 132 Z', '#2f5a2a', { ink: 0.9, shade: 0, drop: 0 }); p.poly(atk ? [124, 118, 134, 119, 129, 129] : [106, 134, 114, 136, 110, 143], BONE, { drop: 0, ink: 0.5 }); p.poly(atk ? [144, 119, 154, 116, 151, 127] : [124, 136, 132, 134, 129, 142], BONE, { drop: 0, ink: 0.5 });
}
export function spider(p: Pen, atk: boolean): void {
  const B: Tone = { b: '#4f4a52', d: '#333036', l: '#857f85' };
  const leg = (x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, t: Tone | string): void => p.tube([x0, y0, x1, y1, x2, y2], [9, 8, 2], t);
  for (const [a, b, c, d] of [[62, 104, 30, 186], [84, 92, 74, 186], [140, 90, 152, 186], [152, 98, 186, 182]] as const) leg(104, 134, a, b, c, d, B.d);
  p.ell(64, 118, 46, 42, B, { light: 1.3 }); p.s('M44 92 Q64 80 84 94 L74 108 L88 124 Q66 142 42 124 L56 108 Z', SEAL, { drop: 0, light: 0.8 }); p.poly([58, 100, 72, 100, 65, 109, 72, 118, 58, 118, 65, 109], GOLD, { ink: 0.6, drop: 0 }); for (const [x, y] of [[26, 104], [34, 138], [94, 146]] as const) p.line(`M${x} ${y} L${x - 5} ${y - 7}`, 1.1);
  p.ell(122, 128, 27, 25, B, { light: 1.2 });
  if (atk) { leg(128, 118, 158, 66, 190, 88, B); leg(122, 116, 138, 58, 172, 58, B); } else { leg(130, 136, 164, 106, 172, 187, B); } leg(112, 140, 122, 104, 130, 188, B); leg(100, 140, 84, 112, 92, 188, B); leg(92, 138, 40, 118, 14, 178, B);
  for (const [x, y, r] of [[130, 118, 7.4], [144, 122, 6], [120, 114, 4], [136, 108, 4], [147, 111, 3.4]] as const) { p.ell(x, y, r, r, '#e94f35', { drop: 0, light: 1.4, ink: 0.8 }); p.dot(x - r * 0.3, y - r * 0.35, r * 0.28, '#ffffff'); }
  p.s('M128 138 Q134 156 126 166 Q140 160 142 142 Z', BONE, { drop: 0 }); p.s('M142 138 Q152 154 148 164 Q158 154 152 138 Z', BONE, { drop: 0 }); if (atk) { p.dot(128, 176, 3, '#8fd06a'); p.dot(150, 172, 2.4, '#8fd06a'); }
}
export function bandit(p: Pen, atk: boolean): void {
  const S = tone('#dba67a'), C = tone('#6d5c49'), H = tone('#4f5a48');
  legs(p, atk, C, DARKWOOD);
  leaning(p, atk, () => {
    if (atk) arm(p, [112, 108, 134, 105, 154, 102], C, 13, LEATHER); else { bow(p, 138, 120, 98, 0.06); arm(p, [113, 108, 126, 120, 140, 122], C, 13, LEATHER); hand(p, 143, 121, S); }
    torso(p, C, { hip: 52 }); p.s('M80 100 L92 98 L120 150 L106 156 Z', LEATHER, { ink: 0.8, drop: 0.5 }); belt(p, LEATHER, { y: 138, w: 52, buckle: IRON }); p.s('M112 148 Q126 146 128 160 Q120 170 110 162 Z', tone('#c9a55c'), { drop: 0.5 });
    p.at(104, 73, 1, 0, () => { p.s('M-23 -6 Q-24 -28 1 -29 Q26 -28 26 -6 Q28 3 25 11 Q20 27 5 27 Q-19 26 -23 -6 Z', S); eye(p, 6, -2, 4.6, '#ffffff'); eye(p, 19, -2, 4, '#ffffff'); p.line('M-3 -12 L11 -7', 2); p.line('M14 -7 L26 -12', 2); p.s('M-22 6 L13 4 L28 7 Q24 26 6 30 Q-16 28 -22 6 Z', SEAL, { light: 0.8 }); p.line('M4 14 L10 22', 0.8, SEAL.d); });
    p.s('M74 100 Q64 56 86 42 Q108 32 130 50 L134 62 Q118 52 104 58 Q94 68 96 84 Q96 96 100 102 Q88 110 74 100 Z', H, { light: 1 }); p.s('M88 42 Q74 30 60 36 Q68 48 78 52 Z', H, { drop: 0 });
    if (atk) { bow(p, 158, 102, 104, 0); p.line('M143 51 L102 102 L143 153', 0.7, '#d9cba6', 0); arrow(p, 134, 102, 82, 1.571); hand(p, 160, 102, S); arm(p, [84, 108, 72, 92, 98, 100], C, 13, LEATHER); hand(p, 102, 101, S); } else { arm(p, [82, 108, 72, 126, 82, 140], C, 13, LEATHER); hand(p, 84, 142, S); }
  }, 0.03);
}
export function orc(p: Pen, atk: boolean): void {
  const S: Tone = { b: '#7fa067', d: '#587548', l: '#aac791' };
  legs(p, atk, LEATHER, DARKWOOD, { y: 150, w: 18, spread: 1.3 });
  leaning(p, atk, () => {
    if (atk) slash(p, 114, 100, 82, -1.9, 0.1, 18);
    arm(p, atk ? [128, 108, 148, 116, 146, 104] : [128, 108, 146, 124, 146, 142], S, 18, IRON); if (!atk) hand(p, 146, 147, S, 9);
    torso(p, S, { w: 68, hip: 58, y: 98, h: 56, light: 1 }); p.curve([80, 118, 98, 124, 116, 118], 0.9, S.d); p.s('M68 100 L84 96 L126 142 L112 152 Z', LEATHER, { drop: 0.6 }); skull(p, 98, 124, 20); p.s('M68 142 Q98 154 128 142 L132 172 L116 164 L100 178 L84 164 L66 172 Z', tone('#7a5a3c'), { light: 0.8 }); belt(p, DARKWOOD, { y: 140, w: 62, buckle: BONE });
    p.at(106, 72, 1.1, 0, () => {
      p.s('M-16 -4 L-36 -16 L-18 10 Z', S, { light: 0.6 }); p.s('M-24 -2 Q-24 -26 2 -27 Q26 -26 28 -4 L32 12 Q26 28 8 28 Q-22 26 -24 -2 Z', S, { light: 1 }); eye(p, 7, -4, 4.8, '#ffe04a'); eye(p, 21, -4, 4.2, '#ffe04a'); p.s('M-6 -14 L14 -8 L28 -14 L28 -9 L14 -3 L-5 -9 Z', S.d, { drop: 0, ink: 0.8, shade: 0 }); p.s('M12 2 Q22 4 20 10 Q14 12 9 9 Z', S, { drop: 0, ink: 0.7 });
      p.s('M-2 15 Q14 11 31 14 Q26 24 12 24 Q0 23 -2 15 Z', '#4f1d18', { ink: 0.8, shade: 0, drop: 0 }); p.s('M0 20 Q1 8 6 5 Q9 12 9 20 Z', BONE, { drop: 0, ink: 0.7 }); p.s('M22 19 Q23 8 28 5 Q31 12 29 19 Z', BONE, { drop: 0, ink: 0.7 });
      p.s('M-6 -26 Q-14 -44 -34 -46 Q-30 -34 -18 -24 Z', '#3a302a', { shade: 0, light: 0 });
    });
    p.s('M56 116 Q56 92 78 92 Q92 94 92 110 Q74 118 56 116 Z', IRON, { light: 1 }); p.poly([62, 96, 58, 78, 72, 92], BONE, { drop: 0 }); p.poly([76, 92, 78, 74, 86, 94], BONE, { drop: 0 });
    const cleaver = (x: number, y: number, r: number): void => p.at(x, y, 1, r, () => { p.tube([0, 40, 0, -40], [8, 8], WOOD); p.s('M-4 -76 L22 -84 Q42 -64 34 -34 L20 -40 L4 -32 L-4 -34 Z', STEEL, { light: 1.2 }); p.rect(-7, -44, 14, 9, LEATHER, { drop: 0 }); });
    if (atk) { cleaver(142, 84, 0.78); hand(p, 142, 100, S, 9); arm(p, [72, 112, 92, 122, 118, 108], S, 18, LEATHER); hand(p, 126, 102, S, 9); } else { cleaver(56, 122, -0.2); arm(p, [70, 112, 54, 130, 56, 140], S, 18, LEATHER); hand(p, 58, 143, S, 9); }
  }, 0.12);
}
export function mummy(p: Pen, atk: boolean): void {
  const W: Tone = { b: '#e3d7b4', d: '#b3a47c', l: '#f8f1da' }, wrap = (v: readonly (readonly [number, number, number, number])[]): void => { for (const [a, b, c, d] of v) p.curve([a, b, (a + c) / 2, (b + d) / 2 + 2.5, c, d], 0.9, W.d, 0.3); };
  legs(p, atk, W, W, { w: 16 }); wrap([[78, 166, 92, 162], [104, 164, 118, 168], [80, 176, 92, 174]]);
  leaning(p, atk, () => {
    const L = atk ? [114, 110, 140, 108, 164, 100] : [114, 110, 136, 116, 156, 112]; arm(p, L as [number, number, number, number, number, number], W, 14); hand(p, L[4]! + 5, L[5]! - 1, W, 9); p.curve([L[4]! - 8, L[5]! + 6, L[4]! - 14, L[5]! + 24, L[4]! - 8, L[5]! + 38], 3.4, W.b, 0.8); p.curve([L[4]! - 8, L[5]! + 6, L[4]! - 14, L[5]! + 24, L[4]! - 8, L[5]! + 38], 0.8, W.d, 0.8);
    torso(p, W, { w: 50, hip: 50, h: 56, light: 1 }); wrap([[76, 112, 120, 106], [77, 122, 120, 120], [76, 134, 121, 130], [76, 146, 122, 146], [82, 104, 118, 114], [80, 140, 119, 152]]); p.ell(98, 126, 11, 8, { b: '#2f8f94', d: '#1f676c', l: '#86d3d3' }, { drop: 0.5, light: 1.2 }); p.curve([90, 122, 98, 126, 106, 122], 0.8);
    p.at(105, 72, 1.04, 0, () => { p.s('M-23 -6 Q-24 -29 1 -30 Q26 -29 26 -6 Q28 8 22 20 Q14 29 2 27 Q-19 24 -23 -6 Z', W, { light: 1 }); p.s('M-6 -10 Q12 -4 27 -9 L27 6 Q12 10 -5 5 Z', '#2f2620', { ink: 0.6, shade: 0, drop: 0 }); p.ell(6, -2, 4.6, 5, '#ffb52e', FLAT); p.ell(20, -2, 4, 4.8, '#ffb52e', FLAT); p.dot(7, -2, 1.7); p.dot(21, -2, 1.6); p.glow(12, -2, 18, '#ffb52e', 0.3); });
    wrap([[84, 60, 124, 50], [84, 68, 98, 63], [88, 86, 126, 90], [90, 94, 120, 98], [88, 50, 122, 60]]); p.tube([84, 86, 68, 94, 58, 114, 64, 128], [6, 6, 5, 2], W, { drop: 0, ink: 0.8 }); p.s('M88 108 Q104 94 118 108 Q104 114 88 108 Z', GOLD, { ink: 0.8, drop: 0 });
    const N = atk ? [82, 112, 112, 122, 142, 122] : [82, 112, 104, 126, 132, 130]; arm(p, N as [number, number, number, number, number, number], W, 14); wrap([[N[2]! - 6, N[3]! - 8, N[2]! - 1, N[3]! + 8], [N[2]! + 9, N[3]! - 7, N[2]! + 12, N[3]! + 7]]); hand(p, N[4]! + 6, N[5]!, W, 9);
    if (atk) sparks(p, 178, 104, 8, 18, 6, '#a88f4a', 1.8, -0.9, 2.2);
  }, 0.1);
}
export function troll(p: Pen, atk: boolean): void {
  const S: Tone = { b: '#8aa39a', d: '#5f7970', l: '#b7cbc1' };
  const club = (x: number, y: number, r: number): void => p.at(x, y, 1, r, () => { p.s('M-7 52 L-9 0 L-19 -46 Q-16 -72 2 -72 Q20 -70 19 -44 L8 0 L7 52 Z', WOOD, { light: 1 }); for (const [a, b] of [[-14, -52], [10, -58], [-6, -34], [12, -36]] as const) p.poly([a - 5, b + 4, a + (a < 0 ? -9 : 9), b - 5, a + 4, b - 6], BONE, { drop: 0, ink: 0.8 }); });
  if (atk) slash(p, 104, 90, 86, -2.1, 0.1, 20);
  p.tube([116, 146, 130, 164, 126, 182], [30, 24, 20], S.d); p.s('M112 176 L140 174 L154 189 L108 189 Z', S.d, { drop: 0 }); arm(p, atk ? [138, 84, 164, 74, 150, 52] : [142, 86, 166, 112, 158, 142], S, 24); if (!atk) hand(p, 157, 150, S, 13);
  p.s('M44 150 Q28 100 56 68 Q92 42 136 62 Q160 84 150 124 Q144 160 122 168 Q78 176 44 150 Z', S, { light: 1.3, shade: 1.2 }); p.ell(112, 126, 28, 30, S.l, { ink: 0, shade: 0, drop: 0 }); p.curve([100, 136, 113, 142, 126, 135], 1, S.d); for (const [x, y] of [[62, 82], [76, 70], [56, 98]] as const) p.ell(x, y, 5, 4, MOSS, { ink: 0.6, drop: 0 });
  p.s('M48 142 Q92 164 140 144 L144 172 L126 164 L110 180 L92 164 L74 178 L62 162 L44 168 Z', tone('#8c6a45'), { light: 0.9 }); p.tube([46, 142, 94, 158, 142, 143], [9, 9, 9], DARKWOOD, { drop: 0 }); skull(p, 98, 156, 20);
  p.tube([70, 148, 60, 166, 66, 182], [32, 25, 21], S); p.s('M50 175 L80 174 L96 189 L46 189 Z', S, { drop: 0 }); for (const x of [78, 86]) p.line(`M${x} 182 L${x + 2} 188`, 1);
  p.at(136, atk ? 66 : 70, 1.12, atk ? 0.02 : 0.08, () => {
    p.s('M-22 -6 Q-22 -26 2 -27 Q26 -24 28 -4 L34 14 Q26 30 6 28 Q-20 24 -22 -6 Z', S, { light: 1 }); p.s('M-12 -4 L-34 -10 L-14 10 Z', S, { drop: 0 }); eye(p, 8, -6, 4, '#ffe04a'); eye(p, 21, -6, 3.6, '#ffe04a'); p.s('M-4 -14 L28 -15 L30 -8 L-2 -8 Z', S.d, { drop: 0, ink: 0.8, shade: 0 }); p.s('M12 -4 Q34 -2 34 10 Q24 16 11 9 Z', S, { drop: 0, light: 0.8 });
    if (atk) { p.s('M0 14 Q16 18 32 15 Q30 30 16 31 Q4 29 0 14 Z', '#4f1d18', { ink: 0.9, shade: 0, drop: 0 }); teeth(p, 5, 15, 3, 8, 7); } else p.curve([2, 20, 16, 18, 30, 20], 1.4); p.s('M2 24 Q3 12 8 9 Q12 16 11 24 Z', BONE, { drop: 0, ink: 0.7 }); p.s('M-14 -20 Q-18 -38 -8 -42 L-4 -30 L4 -44 L8 -30 L18 -40 L16 -24 Q0 -30 -14 -20 Z', MOSS, { light: 0.8 });
  });
  if (atk) { club(130, 44, 0.75); hand(p, 128, 60, S, 13); arm(p, [66, 90, 80, 70, 100, 70], S, 26); hand(p, 108, 70, S, 13); } else { arm(p, [62, 88, 34, 112, 42, 134], S, 26); club(44, 118, -0.12); hand(p, 44, 142, S, 13); }
}
/** Colosse de blocs, réutilisé par le golem nain. */
function colossus(p: Pen, atk: boolean, o: { rock: Tone; dark: Tone; glow: Tone; deco?: () => void; crown?: () => void }): void {
  const R = o.rock, B = { light: 1.3 };
  const fist = (x: number, y: number, k = 1): void => p.at(x, y, k, 0, () => { p.poly([-20, -14, -10, -21, 14, -19, 22, -4, 19, 15, -2, 21, -19, 13], R, B); p.line('M4 -2 L20 0', 0.9, R.d); p.line('M3 8 L18 9', 0.9, R.d); });
  p.poly([106, 142, 134, 140, 142, 188, 102, 188], o.dark, B);
  if (atk) { p.poly([130, 58, 152, 44, 170, 62, 158, 84, 136, 86], o.dark, B); p.poly([148, 34, 166, 24, 182, 44, 168, 66, 152, 58], o.dark, B); fist(168, 24, 0.95); } else { p.poly([136, 76, 160, 82, 166, 112, 146, 118, 132, 98], o.dark, B); p.poly([148, 112, 166, 110, 172, 138, 152, 142], o.dark, B); fist(162, 150, 0.9); }
  p.poly([42, 76, 66, 50, 120, 46, 150, 70, 146, 116, 122, 148, 74, 150, 46, 120], R, { light: 1.4, shade: 1.2 });
  p.poly([66, 50, 96, 74, 88, 104, 60, 92, 42, 76], R.l, { ink: 0, shade: 0, drop: 0 }); p.line('M96 74 L128 66', 0.9, R.d); p.line('M88 104 L78 128', 0.9, R.d); p.line('M124 96 L134 118', 0.9, R.d);
  p.glow(108, 104, 36, o.glow.b, 0.7); o.deco?.();
  p.poly([62, 142, 94, 144, 92, 188, 52, 188], R, B); p.line('M58 166 L90 166', 0.9, R.d);
  p.poly([100, 40, 112, 22, 140, 22, 154, 40, 148, 64, 118, 68, 102, 58], R, B); p.s('M118 40 L132 44 L132 52 Q120 52 118 40 Z', o.glow.b, FLAT); p.s('M138 44 L151 40 Q150 52 138 52 Z', o.glow.b, FLAT); p.glow(134, 46, 20, o.glow.b, 0.6); p.poly([112, 34, 152, 33, 153, 41, 134, 45, 114, 40], o.dark, { drop: 0, shade: 0, ink: 0.8 }); p.line('M124 60 L146 59', 1.4); o.crown?.();
  if (atk) { p.poly([38, 60, 66, 44, 80, 66, 62, 92, 40, 86], R, B); p.poly([54, 30, 80, 24, 92, 44, 78, 62, 60, 56], R, B); fist(92, 22, 1.05); for (const [x, y] of [[182, 178], [170, 170], [16, 176]] as const) p.poly([x - 7, y + 6, x - 4, y - 7, x + 6, y - 5, x + 8, y + 6], R, { drop: 0 }); p.curve([150, 186, 168, 180, 190, 187], 1.6, R.d); }
  else { p.poly([26, 86, 44, 62, 72, 72, 72, 100, 48, 112, 28, 104], R, B); p.poly([24, 110, 50, 108, 54, 140, 28, 142], R, B); fist(40, 154, 1.05); }
}
export function golem(p: Pen, atk: boolean): void {
  const R: Tone = { b: '#a19a8b', d: '#736d61', l: '#c8c2b3' }, G: Tone = { b: '#ffc247', d: '#d98a1f', l: '#fff0b0' };
  colossus(p, atk, { rock: R, dark: { b: '#857e71', d: '#5d584e', l: '#a9a294' }, glow: G, deco: () => { p.poly([98, 90, 112, 82, 124, 96, 118, 116, 102, 116, 94, 104], G, { light: 1.5 }); for (const [x, y] of [[66, 56], [136, 78], [54, 112]] as const) p.s(`M${x - 12} ${y + 3} Q${x - 8} ${y - 6} ${x} ${y - 5} Q${x + 10} ${y - 6} ${x + 12} ${y + 3} L${x + 5} ${y + 9} L${x - 2} ${y + 4} L${x - 7} ${y + 10} Z`, MOSS, { drop: 0, light: 0.8 }); }, crown: () => p.s('M108 26 Q118 14 130 20 Q144 14 146 25 L138 30 L128 25 L118 31 Z', MOSS, { drop: 0, light: 0.8 }) });
}
export function dwarfGolem(p: Pen, atk: boolean): void {
  const K = DWARF.dark;
  colossus(p, atk, { rock: DWARF.wall, dark: K, glow: DWARF.glow, deco: () => { p.s('M58 118 Q100 136 144 114 L142 140 Q100 160 60 142 Z', p.cloth, { light: 0.8 }); p.ell(108, 98, 21, 21, DWARF.roof, { light: 1 }); p.ell(108, 98, 13, 13, DWARF.glow, { drop: 0, shade: 0.6 }); rune(DWARF.dark, 0)(p, 108, 98, 20); for (const [x, y] of [[92, 84], [124, 84], [92, 112], [124, 112]] as const) p.dot(x, y, 2, GOLD.l); }, crown: () => { p.poly([104, 34, 108, 16, 146, 16, 152, 34, 128, 28], DWARF.roof, { drop: 0.5, light: 1 }); p.s('M104 58 L112 84 L122 72 L130 88 L138 72 L148 80 L149 58 Q126 70 104 58 Z', DWARF.roof, { light: 0.9 }); } });
}
export function treant(p: Pen, atk: boolean): void {
  const B: Tone = { b: '#9a7449', d: '#6d4f30', l: '#c29c6c' }, L = ELF.roof, D = ELF.deep;
  const foliage = (x: number, y: number, r: number, t: Tone): void => { let d = ''; for (let i = 0; i <= 9; i++) { const a = (i / 9) * 6.283, b = a + 0.35; d += i === 0 ? `M${(x + Math.cos(a) * r * 0.88).toFixed(1)} ${(y + Math.sin(a) * r * 0.75).toFixed(1)}` : ` Q${(x + Math.cos(b - 0.7) * r * 1.28).toFixed(1)} ${(y + Math.sin(b - 0.7) * r * 1.08).toFixed(1)} ${(x + Math.cos(a) * r * 0.88).toFixed(1)} ${(y + Math.sin(a) * r * 0.75).toFixed(1)}`; } p.s(d + ' Z', t, { light: 1 }); };
  foliage(100, 44, 48, D);
  p.tube([116, 140, 134, 160, 130, 176], [28, 22, 24], B.d); p.s('M116 182 L146 178 L160 189 L112 189 Z', B.d, { drop: 0 });
  p.tube(atk ? [132, 92, 160, 82, 172, 54] : [132, 92, 158, 104, 162, 136], [22, 17, 12], B.d); for (const a of [-0.6, 0, 0.6]) p.at(atk ? 173 : 163, atk ? 50 : 140, 1, a + (atk ? 0.2 : 3), () => p.tube([0, 2, 1, -12, -2, -24], [8, 6, 1.5], B, { drop: 0 }));
  p.s('M62 150 Q54 100 66 60 L134 58 Q148 100 138 150 Q100 162 62 150 Z', B, { light: 1.3 }); for (const [x, y] of [[76, 118], [88, 134], [126, 128], [72, 90]] as const) p.curve([x, y, x + 3, y + 10, x - 1, y + 20], 0.9, B.d);
  foliage(70, 48, 32, L); foliage(130, 46, 32, L); foliage(100, 32, 30, L);
  p.s('M96 84 Q106 78 114 86 Q106 94 96 84 Z', '#33261a', FLAT); p.s('M122 86 Q130 78 138 84 Q132 94 122 86 Z', '#33261a', FLAT); p.dot(107, 86, 3.4, ELF.glow.b); p.dot(130, 86, 3.2, ELF.glow.b); p.curve([90, 78, 104, 74, 116, 80], 2.2, B.d); p.curve([120, 80, 130, 73, 141, 76], 2.2, B.d); p.s('M112 88 L122 88 L128 104 L112 104 Z', B, { drop: 0, ink: 0.8 }); p.s(atk ? 'M94 112 Q116 118 138 110 Q134 130 116 131 Q100 130 94 112 Z' : 'M100 114 Q118 120 134 112 Q128 122 116 123 Q106 122 100 114 Z', '#33261a', { ink: 0.8, shade: 0, drop: 0 });
  p.s('M59 126 Q100 144 141 124 L146 156 L130 150 L118 170 L102 154 L88 170 L74 152 L56 158 Z', p.cloth, { light: 0.8 }); p.tube([60, 128, 100, 142, 140, 127], [7, 7, 7], L, { drop: 0 });
  p.tube([80, 142, 66, 162, 72, 176], [30, 24, 26], B); p.s('M52 182 L88 178 L102 189 L48 189 Z', B, { drop: 0 });
  p.tube(atk ? [70, 92, 46, 72, 56, 38] : [70, 92, 40, 106, 38, 138], [24, 19, 13], B); for (const a of [-0.6, 0, 0.6]) p.at(atk ? 58 : 38, atk ? 33 : 142, 1, a + (atk ? 0.3 : 3.1), () => p.tube([0, 2, 1, -13, -2, -26], [9, 7, 1.5], B, { drop: 0 })); p.s('M52 90 Q60 76 76 84 Q80 96 66 100 Z', L, { drop: 0.5, light: 0.8 });
}
/** Dragon : grande silhouette, ailes déployées, cou en S. */
export function dragon(p: Pen, atk: boolean): void {
  const R: Tone = { b: '#c2492f', d: '#8a2e20', l: '#e98a5c' }, W: Tone = { b: '#e08a45', d: '#ad5e28', l: '#f6bd80' }, Y: Tone = { b: '#efcf8a', d: '#c49c54', l: '#fbeabf' };
  const wing = (x: number, y: number, t: Tone, bone: Tone, k: number, r: number): void => p.at(x, y, k, r, () => {
    p.s('M0 0 Q-10 -46 -46 -92 Q-60 -72 -92 -66 Q-78 -46 -84 -18 Q-62 -24 -56 2 Q-38 -14 -26 12 Q-14 4 0 0 Z', t, { light: 1, shade: 1.2 }); for (const [a, b] of [[-92, -66], [-84, -18], [-56, 2]] as const) p.tube([-44, -88, (a - 44) / 2 + 6, (b - 88) / 2 + 4, a, b], [6, 5, 2], bone, { drop: 0, ink: 0.8 }); p.tube([2, 2, -12, -44, -46, -92], [13, 10, 7], bone, { drop: 0 }); p.poly([-50, -88, -48, -106, -40, -90], BONE, { drop: 0 });
  });
  wing(122, 98, tone('#b96a34'), tone('#9c3a27'), atk ? 0.86 : 0.8, atk ? 0.62 : 0.5);
  // Queue
  p.tube([62, 138, 34, 158, 14, 142, 16, 116, 32, 108], [30, 20, 13, 8, 4], R, { light: 1 }); p.s('M30 118 L22 100 L40 92 L46 108 Z', W, { drop: 0 });
  p.tube([112, 142, 126, 160, 120, 180], [26, 18, 14], R.d); p.s('M108 176 L132 174 L144 188 L104 188 Z', R.d, { drop: 0 });
  p.blob([46, 144, 60, 112, 96, 96, 126, 104, 138, 128, 120, 154, 80, 166], R, { light: 1.2 }); p.s('M136 116 Q142 136 118 154 Q96 166 78 164 Q104 148 112 128 Q120 112 136 116 Z', Y, { drop: 0, ink: 0.7 }); for (const [a, b, c, d] of [[116, 132, 136, 136], [106, 146, 126, 150], [94, 156, 110, 160]] as const) p.line(`M${a} ${b} L${c} ${d}`, 0.8, Y.d);
  // Cou et tête
  const N = atk ? [120, 114, 146, 98, 138, 66, 150, 52] : [120, 116, 144, 104, 132, 72, 144, 54]; p.tube(N, [36, 29, 24, 22], R, { light: 1.1 }); p.tube(atk ? [132, 118, 154, 98, 147, 72, 156, 60] : [132, 120, 152, 104, 141, 78, 150, 62], [12, 13, 11, 8], Y, { drop: 0, ink: 0.6 });
  for (const [x, y, s] of [[122, 92, 8], [122, 76, 8], [126, 60, 7], [106, 98, 9], [88, 98, 9], [70, 106, 8]] as const) p.poly([x - s, y + 4, x - s * 0.9, y - s * 1.3, x + s * 0.8, y + 1], W, { drop: 0, ink: 0.8 });
  p.at(atk ? 156 : 152, atk ? 44 : 46, 1.05, atk ? 0.12 : 0.05, () => {
    p.tube([-12, -10, -30, -20, -36, -36], [9, 6, 2], BONE); if (atk) { p.s('M0 6 L36 10 L30 24 Q10 28 -6 16 Z', R, { light: 0.6 }); p.s('M2 4 L38 2 L32 16 L6 16 Z', '#5a1712', { ink: 0.7, shade: 0, drop: 0 }); teeth(p, 10, 3, 4, 6.5, 6); }
    p.s('M-22 2 Q-22 -20 0 -20 Q14 -20 20 -10 L38 -8 Q44 -2 41 5 L10 9 Q-14 18 -22 2 Z', R, { light: 1.1 }); if (!atk) { p.s('M-8 10 L38 5 Q36 13 28 14 L2 17 Z', R, { drop: 0 }); teeth(p, 18, 6, 3, 6, 6); }
    p.s('M2 -10 Q12 -14 18 -7 Q10 -2 2 -10 Z', '#ffe04a', { ink: 0.9, shade: 0, drop: 0 }); p.line('M10 -11 L11 -5', 1.4); p.line('M-2 -14 L20 -8', 1.8); p.dot(37, -3, 1.8); p.tube([-4, -16, -18, -30, -16, -46], [9, 6, 2], BONE, { light: 0.8 }); p.poly([-20, 6, -34, 12, -20, 16], W, { drop: 0 });
  });
  if (atk) { p.s('M192 48 Q178 44 170 54 Q178 58 176 68 Q186 64 188 76 Q194 66 197 70 Z', FIRE, { drop: 0, ink: 0.8 }); p.at(188, 60, 0.2, 0.2, () => p.s(STAR_D, FIRE.l, { ...FLAT })); }
  wing(94, 104, W, R, atk ? 1.02 : 0.98, atk ? 0.3 : 0.06);
  p.tube([78, 146, 60, 160, 72, 180], [32, 21, 16], R, { light: 1 }); p.s('M58 175 L84 173 L98 188 L54 188 Z', R, { drop: 0 }); for (const x of [84, 92, 76]) p.poly([x, 182, x + 9, 189, x - 2, 189], BONE, { drop: 0, ink: 0.7 }); for (const x of [122, 131, 139]) p.poly([x, 182, x + 8, 189, x - 2, 189], BONE, { drop: 0, ink: 0.7 });
}
