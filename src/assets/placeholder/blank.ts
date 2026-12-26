/** Le Blanc du livre II : pelure, plumeau, gomme, Grande Gomme, Plumier ; et Rature, en marche pour tout retracer. Repère 200 × 200, sol à y = 188. */
import { CREAM, DARKWOOD, GOLD, HUMAN, INK, WOOD, tone, type Tone } from './color.ts';
import { INKY } from './ink.ts';
import { quill } from './items.ts';
import type { Pen } from './pen.ts';
import { ground } from './props.ts';
import { arm, hand, leaning, robe, sparks } from './puppet.ts';

const FLAT = { ink: 0, shade: 0, drop: 0 } as const;
/** Papier trop propre : blanc mat, ombre froide, une bande bleue. */
export const CLEAN: Tone = { b: '#f7f9f9', d: '#c3cfd7', l: '#ffffff' }, COOL: Tone = { b: '#d5dfe5', d: '#a9b9c3', l: '#eef4f6' }, BAND: Tone = { b: '#5b8db3', d: '#3f6b8d', l: '#8fb7d3' };
/** Yeux mi-clos et sourire de guichet. */
export const calm = (p: Pen, x: number, y: number, k: number, gap = 22): void => p.at(x, y, k, 0, () => {
  for (const s of [-gap / 2, gap / 2]) { p.dot(s, 0, 4.2); p.poly([s - 6, -6, s + 6, -6, s + 6, -0.8, s - 6, -0.8], CLEAN, FLAT); p.line(`M${s - 5.5} -0.6 L${s + 5.5} -0.6`, 1.3); }
  p.curve([-6, 11, 0, 14.5, 7, 10.5], 1.4);
});
const crumbs = (p: Pen, list: readonly (readonly [number, number, number])[]): void => { for (const [x, y, r] of list) p.poly([x - r, y + r * 0.5, x - r * 0.4, y - r * 0.8, x + r * 0.8, y - r * 0.5, x + r, y + r * 0.6], CLEAN, { light: 0.6 }); };

/** Pelure : un copeau de gomme roulé sur lui-même, très poli. */
export function crumb(p: Pen, atk: boolean): void {
  const body = (): void => {
    if (!atk) for (const x of [80, 124]) p.s(`M${x - 15} 188 Q${x - 14} 174 ${x} 174 Q${x + 17} 175 ${x + 18} 188 Z`, COOL);
    p.s('M30 140 Q24 74 90 66 Q164 62 172 124 Q172 176 108 180 Q38 182 30 140 Z', CLEAN, { light: 1.2, shade: 1.6 });
    p.s('M34 128 Q36 84 82 76 Q58 98 60 130 Q66 160 104 168 Q44 172 34 128 Z', COOL, { light: 0.5 });
    p.s('M150 82 Q178 70 184 92 Q176 104 162 100 Z', CLEAN, { light: 0.8 }); p.s('M136 68 L150 74 L164 172 L150 176 Z', BAND, { drop: 0.5 });
  };
  if (atk) { crumbs(p, [[24, 150, 10], [16, 116, 8], [36, 180, 9]]); p.at(104, 118, 0.94, 0.5, () => p.at(-100, -124, 1, 0, body)); calm(p, 132, 112, 1.5); } else { body(); calm(p, 116, 116, 1.5); crumbs(p, [[22, 184, 6], [182, 182, 7]]); }
}
/** Plumeau : une tête de grands pétales blancs, tenue droite par l'habitude. */
export function brush(p: Pen, atk: boolean): void {
  p.at(100, 188, 1, atk ? 0.42 : 0, () => p.at(-100, -188, 1, 0, () => {
    p.tube([100, 188, 100, 104], [11, 13], CLEAN, { light: 1 }); p.rect(91, 128, 18, 14, BAND, { light: 0.8 }); p.poly([78, 188, 122, 188, 114, 178, 86, 178], COOL);
    for (let i = 0; i < 9; i++) p.at(100, 68, 1, (i / 9) * 6.283 + 0.2, () => p.s('M-16 -8 Q-24 -42 0 -58 Q24 -42 16 -8 Z', i % 2 ? COOL : CLEAN, { light: 0.8 }));
    p.ell(100, 70, 32, 30, CLEAN, { light: 1.2 }); calm(p, 106, 66, 1.25); p.curve([99, 84, 106, 81, 113, 84], 1.6);
  }));
  if (atk) for (const [x, y, r] of [[176, 120, 13], [184, 150, 9], [164, 160, 7]] as const) p.ell(x, y, r, r * 0.9, CLEAN, { light: 0.6 });
}
/** Gomme : un bloc debout, un coin usé, deux bras courts. */
export function eraser(p: Pen, atk: boolean): void {
  if (atk) crumbs(p, [[176, 178, 11], [188, 158, 8], [156, 186, 8], [184, 134, 7]]);
  for (const x of [72, 128]) p.s(`M${x - 20} 188 Q${x - 19} 168 ${x} 168 Q${x + 21} 170 ${x + 22} 188 Z`, COOL, { light: 0.8 });
  p.at(100, 178, 1, atk ? 0.3 : 0, () => p.at(-100, -178, 1, 0, () => {
    p.s(atk ? 'M146 96 Q178 104 180 128 Q170 142 150 130 Z' : 'M146 104 Q174 112 172 138 Q160 148 148 134 Z', CLEAN, { light: 1 });
    p.s('M44 172 L40 44 Q40 26 60 24 L122 22 Q136 24 142 36 L158 58 Q162 64 161 76 L156 172 Q100 184 44 172 Z', CLEAN, { light: 1.4, shade: 1.6 });
    p.poly([42, 104, 159, 100, 157, 142, 43, 146], BAND, { light: 1, drop: 0.6 }); p.poly([124, 24, 141, 36, 159, 60, 140, 52], COOL, FLAT);
    calm(p, 108, 74, 1.7); p.s(atk ? 'M46 96 Q20 74 26 52 Q42 48 54 74 Z' : 'M46 106 Q18 116 22 142 Q34 152 50 134 Z', CLEAN, { light: 1 });
  }));
}
/** La Grande Gomme : un bloc large comme un château, le visage reposé, des maisonnettes à demi effacées sous le ventre. */
export function boss(p: Pen, atk: boolean): void {
  p.s('M4 188 Q20 172 60 176 Q120 170 180 178 L196 188 Q100 197 4 188 Z', COOL, { drop: 0, shade: 0 });
  const glove = (d: string): void => p.s(d, CLEAN, { light: 1.3, shade: 1.5 });
  if (atk) glove('M140 84 Q174 74 186 92 Q198 104 188 116 Q194 128 182 134 Q160 138 144 116 Z'); else glove('M150 116 Q186 118 192 146 Q196 168 178 174 Q160 176 154 158 Z');
  p.at(100, 184, 1, atk ? 0.1 : 0, () => p.at(-100, -184, 1, 0, () => {
    p.s('M22 178 Q12 92 22 44 Q28 18 58 16 L138 14 Q168 18 176 46 Q188 104 178 178 Q100 192 22 178 Z', CLEAN, { light: 1.6, shade: 1.8 });
    p.poly([17, 112, 183, 108, 182, 150, 18, 154], BAND, { light: 1.2 }); p.s('M148 15 Q168 20 176 48 L178 66 Q160 40 134 34 Z', COOL, FLAT);
    for (const x of [92, 128]) p.curve([x - 9, 68, x, 74, x + 9, 68], 2.4); p.curve([100, 86, 111, 92, 122, 85], 2);
  }));
  for (const [x, k, c] of [[62, 1, '#b3372b'], [104, 0.8, '#4b6f9b']] as const) p.at(x, 184, k, -0.08, () => { p.poly([-15, 2, -15, -18, 4, -20, 8, -8, 2, 3], HUMAN.wall, { drop: 0.7 }); p.poly([-20, -16, -4, -34, 9, -18], tone(c), { light: 0.8 }); });
  if (atk) { glove('M22 96 Q40 66 74 76 Q104 70 116 92 Q124 108 112 120 Q92 132 70 122 Q40 128 22 96 Z'); crumbs(p, [[178, 160, 14], [190, 178, 11], [160, 182, 12], [142, 186, 8], [194, 146, 7]]); } else { glove('M48 118 Q12 118 8 148 Q6 170 24 176 Q42 176 48 160 Z'); crumbs(p, [[148, 182, 9], [170, 186, 7], [30, 186, 8]]); }
}
/** Dame Rature en route : carré noir, mèche crème, col raide, la plume sur l'épaule comme une pique. */
export function rature(p: Pen, atk: boolean): void {
  const H: Tone = { b: '#2f3238', d: '#1d1f23', l: '#565c66' }, S = tone('#ecd3b8');
  quill(p, 58, 62, 138, -0.42, CREAM); robe(p, true, INKY, { cx: 100, y: 98, w: 40, hem: 70 });
  leaning(p, atk, () => {
    p.at(132, 130, 1, 0.5, () => { p.rect(-26, -8, 50, 16, CREAM, { light: 0.8 }); p.ell(24, 0, 5, 8, CREAM.d, { drop: 0 }); p.rect(-4, -9, 7, 18, tone('#b3372b'), { drop: 0 }); });
    arm(p, [114, 108, 134, 124, 126, 138], INKY, 13); hand(p, 124, 139, S, 6.4);
    p.s('M74 104 L84 70 L128 70 L132 104 L104 114 Z', CREAM, { light: 1.2 });
    p.at(106, 66, 1.1, 0, () => {
      p.s('M-22 -6 Q-22 -28 2 -29 Q26 -28 26 -6 Q26 24 6 28 Q-18 24 -22 -6 Z', S, { light: 0.6 });
      for (const x of [6, 20]) { p.rect(x - 6, -6, 12, 11, GOLD, { drop: 0 }); p.rect(x - 4, -4, 8, 7, '#fbf7ea', FLAT); p.dot(x + 1, -0.5, 2.5); }
      p.line('M0 -12 L11 -9', 1.6); p.line('M16 -9 L26 -12', 1.6); p.line('M8 17 L18 15', 1.6);
    });
    p.s('M74 100 Q68 30 108 24 Q142 28 138 58 L118 44 L100 52 Q92 76 96 104 Z', H, { light: 1 }); p.s('M112 26 Q132 30 138 58 L126 49 Z', CREAM, { drop: 0 });
    arm(p, [84, 108, 72, 126, 74, 104], INKY, 14); hand(p, 75, 100, S, 7);
  });
  if (atk) sparks(p, 160, 104, 5, 16, 6, INK, 1.8);
}
/** Plumier : une grande boîte de bois au couvercle entrouvert, d'où débordent gommes et crayons taillés. */
export function pencase(p: Pen): void {
  ground(p, COOL);
  const pencil = (x: number, y: number, r: number, t: Tone): void => p.at(x, y, 1, r, () => { p.rect(-9, -52, 18, 72, t, { light: 1 }); p.poly([-9, -52, 9, -52, 0, -74], CREAM); p.poly([-3, -67, 3, -67, 0, -74], INK, FLAT); });
  pencil(56, 72, -0.24, tone('#c9973c')); pencil(142, 66, 0.2, BAND);
  p.at(100, 74, 1, 0.06, () => { p.s('M-27 40 L-29 -34 Q-28 -46 -16 -47 L14 -48 L29 -32 L28 40 Z', CLEAN, { light: 1.2, shade: 1.4 }); p.poly([-29, 0, 29, -2, 29, 18, -28, 20], BAND, { drop: 0.5 }); calm(p, 2, -20, 1.1); });
  p.poly([14, 184, 20, 98, 180, 98, 186, 184], WOOD, { light: 1.4, shade: 1.4 }); p.poly([20, 98, 180, 98, 176, 84, 26, 84], DARKWOOD, { light: 0.8 });
  p.poly([20, 112, 128, 112, 134, 92, 28, 92], tone('#b98654'), { light: 1.2 }); p.poly([130, 112, 180, 112, 181, 128, 134, 128], '#2f241b', FLAT);
  p.s('M132 116 Q150 108 178 116 L184 150 Q172 160 164 148 Q152 168 142 150 Q130 150 132 116 Z', CLEAN, { light: 1 }); p.rect(66, 136, 48, 22, CREAM, { drop: 0.6 }); p.line('M74 147 L106 147', 2.4, BAND.b);
  crumbs(p, [[146, 178, 12], [170, 184, 10], [186, 170, 8], [122, 186, 9], [28, 186, 8], [104, 188, 6]]);
}
