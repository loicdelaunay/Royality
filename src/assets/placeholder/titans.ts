/** Les quatre colosses : statue du fondateur, grand cerf, chaudière, grand-oncle. Repère 200 × 200, sol à y = 188, regard à droite. */
import { BONE, CREAM, DARKWOOD, FIRE, GOLD, IRON, MOSS, SPECTRE, tone, type Tone } from './color.ts';
import type { Pen } from './pen.ts';
import { leaning, slash } from './puppet.ts';

const FLAT = { ink: 0, shade: 0, drop: 0 } as const, BIG = { light: 1.3, shade: 1.2 } as const;
const STONE: Tone = { b: '#e0d2b0', d: '#b3a27c', l: '#f7eed8' }, SLATE: Tone = { b: '#c6b792', d: '#978662', l: '#e2d5b4' };
const COPPER: Tone = { b: '#c27a42', d: '#8d5127', l: '#e4a973' }, GRANITE: Tone = { b: '#5f666e', d: '#41474e', l: '#868e95' };
const HIDE: Tone = { b: '#a9713f', d: '#7c4f29', l: '#cc9a63' }, HORN: Tone = { b: '#e3c794', d: '#b79862', l: '#f5e4bd' };
const two = (p: Pen, x: number, y: number, gap: number, r: number, c = '#2b2118'): void => { p.dot(x, y, r, c); p.dot(x + gap, y, r, c); };

/** Godefroy le Fondateur : grands blocs de pierre claire, une couronne trop neuve, une épée plus haute qu'une maison. */
export function founder(p: Pen, atk: boolean): void {
  const f = atk ? 12 : 0;
  p.s(`M58 70 Q${24 - f} 104 ${20 - f} 176 Q${54 - f * 0.5} 190 96 182 L140 178 Q152 110 142 70 Z`, p.cloth, BIG);
  p.poly([60, 146, 96, 146, 98 - f * 0.3, 187, 50 - f * 0.4, 187], SLATE, { light: 0.8 }); p.poly([102, 146, 138, 146, 150 + f * 0.6, 187, 104 + f * 0.6, 187], STONE, { light: 0.8 });
  leaning(p, atk, () => {
    const sword = (x: number, y: number, r: number): void => p.at(x, y, 1, r, () => { p.poly([-12, 18, 12, 18, 13, 82, 0, 100, -13, 82], SLATE, { light: 1.2 }); p.poly([0, 18, 12, 18, 13, 82, 0, 100], SLATE.d, FLAT); p.poly([-28, 8, 28, 8, 26, 20, -26, 20], GOLD, { light: 1 }); p.rect(-6, -18, 12, 28, STONE.d); p.ell(0, -22, 9, 9, GOLD); });
    if (atk) { slash(p, 108, 100, 78, -1.5, 0.55, 18, CREAM); sword(142, 104, -0.98); }
    p.poly([42, 74, 154, 74, 144, 150, 54, 150], STONE, BIG); p.poly([54, 134, 145, 134, 144, 150, 54, 150], GOLD, { drop: 0.6 });
    p.poly([84, 76, 114, 76, 112, 134, 86, 134], p.cloth, { drop: 0.6 });
    p.poly([34, 70, 70, 60, 78, 86, 40, 98], SLATE, BIG); p.poly([126, 60, 160, 70, 156, 98, 120, 86], SLATE, BIG);
    if (atk) { p.poly([128, 88, 158, 92, 162, 116, 132, 112], STONE, { light: 1 }); p.poly([40, 92, 66, 88, 116, 108, 108, 128], STONE, { light: 1 }); } else { p.poly([38, 96, 64, 92, 66, 138, 42, 142], STONE, { light: 1 }); p.poly([134, 94, 158, 96, 164, 120, 138, 126], STONE, { light: 1 }); sword(156, 90, 0.06); p.poly([142, 96, 170, 98, 168, 114, 142, 114], SLATE, { light: 1 }); }
    p.poly([74, 26, 128, 26, 132, 62, 120, 74, 82, 74, 70, 60], STONE, BIG);
    p.s('M72 54 L132 54 Q134 84 118 98 L102 108 L88 98 Q70 84 72 54 Z', SLATE, { light: 1 }); p.s('M80 62 Q92 52 106 62 Q120 52 130 62 Q118 74 106 67 Q92 74 80 62 Z', STONE, { drop: 0.7 });
    two(p, 100, 44, 20, 4.4); p.line('M90 35 L106 37', 2); p.line('M114 37 L129 34', 2);
    p.poly([68, 32, 64, 4, 82, 18, 100, -2, 118, 18, 136, 4, 133, 32], GOLD, { light: 1.2 }); p.ell(100, 22, 5, 5, tone('#b3372b'), { drop: 0 });
  }, 0.12);
}
/** Vieille-Ramure : un cerf haut comme une futaie, un petit bois et une maisonnette dans les andouillers. */
export function stag(p: Pen, atk: boolean): void {
  const leaf = (x: number, y: number, r: number, t: Tone): void => { p.ell(x, y, r, r * 0.92, t, { light: 1 }); p.ell(x - r * 0.25, y - r * 0.25, r * 0.5, r * 0.42, t.l, FLAT); };
  const leg = (x: number, x2: number, t: Tone, lift = 0): void => { p.poly([x - 11, 128, x + 12, 128, x2 + 8, 180 - lift, x2 - 7, 180 - lift], t, { light: 0.7 }); p.poly([x2 - 9, 177 - lift, x2 + 10, 177 - lift, x2 + 12, 188 - lift, x2 - 10, 188 - lift], DARKWOOD, { drop: 0 }); };
  const body = (): void => {
    if (atk) { leg(116, 150, tone('#85562e'), 26); leg(130, 172, HIDE, 40); } else { leg(118, 122, tone('#85562e')); leg(134, 140, HIDE); }
    p.s('M22 112 Q20 80 58 78 L118 76 Q146 78 144 112 Q142 140 108 142 L58 144 Q24 142 22 112 Z', HIDE, BIG); p.poly([20, 96, 8, 86, 14, 108], HIDE.d, { drop: 0 });
    p.s('M50 76 L98 74 L104 128 L92 138 L78 128 L64 140 L50 130 Z', p.cloth, { light: 1 }); p.s('M50 76 L98 74 L99 84 L50 86 Z', GOLD, { drop: 0.5 });
    // Andouillers, puis le bois qu'ils portent
    p.tube([128, 44, 104, 26, 84, 22, 62, 6], [10, 9, 8, 4], HORN, { light: 0.8 }); p.tube([102, 26, 98, 10, 104, -4], [8, 7, 3], HORN); p.tube([136, 42, 152, 24, 172, 18, 186, 2], [10, 9, 8, 4], HORN, { light: 0.8 }); p.tube([152, 24, 150, 8, 142, -4], [8, 7, 3], HORN);
    leaf(62, 8, 17, tone('#587f4c')); leaf(86, 16, 15, MOSS); leaf(104, -4, 16, tone('#6c9550')); leaf(186, 6, 16, tone('#587f4c')); leaf(166, 14, 14, MOSS);
    p.at(138, -2, 1, 0, () => { p.rect(-9, -8, 18, 16, CREAM, { drop: 0.6 }); p.poly([-13, -7, 0, -20, 13, -7], tone('#b3372b'), { light: 0.8 }); p.rect(-3, 0, 6, 8, DARKWOOD, FLAT); });
    p.s('M100 122 Q88 92 108 66 Q126 50 146 62 Q152 92 138 124 Q128 136 118 126 Q108 134 100 122 Z', MOSS, BIG); p.s('M106 110 Q100 92 112 76 Q118 98 128 116 Q116 122 106 110 Z', MOSS.d, FLAT);
    p.s('M118 48 Q130 36 146 42 L176 62 Q184 72 174 78 L142 82 Q116 78 118 48 Z', HIDE, BIG); p.ell(174, 68, 7, 6, DARKWOOD, { drop: 0 }); p.poly([122, 46, 100, 42, 116, 58], HIDE.d, { light: 0.6 });
    p.dot(146, 57, 4.4); p.dot(144.6, 55.4, 1.5, '#ffffff'); p.line('M138 50 L152 51', 1.6);
  };
  p.at(6, atk ? 30 : 14, atk ? 0.82 : 0.9, 0, () => {
    leg(58, 52, tone('#85562e')); leg(40, 34, HIDE);
    if (atk) p.at(44, 150, 1, -0.32, () => p.at(-44, -150, 1, 0, body)); else body();
  });
}
/** Père Piston : une chaudière de cuivre qui a pris des bras, une barbe et de l'avance. */
export function piston(p: Pen, atk: boolean): void {
  const steam = (x: number, y: number, r: number): void => { p.ell(x, y, r, r * 0.86, CREAM, { light: 0.6 }); };
  steam(92, 8, atk ? 17 : 13); steam(112, 2, atk ? 13 : 9); if (atk) steam(70, 12, 12);
  for (const x of atk ? [58, 142] : [70, 130]) { p.rect(x - 14, 150, 28, 26, GRANITE.d); p.poly([x - 20, 172, x + 22, 172, x + 26, 188, x - 22, 188], GRANITE, { light: 1 }); }
  const fist = (x: number, y: number, k: number, r: number): void => p.at(x, y, k, r, () => { p.poly([-28, -24, 24, -24, 32, -14, 32, 16, 24, 26, -28, 26], GRANITE, BIG); p.rect(-8, -28, 14, 58, COPPER, { light: 1 }); });
  leaning(p, atk, () => {
    if (atk) { p.tube([146, 92, 166, 84], [22, 20], IRON); } else { p.tube([146, 86, 172, 104, 170, 124], [20, 18, 18], IRON); fist(168, 142, 0.86, Math.PI / 2); }
    p.ell(100, 112, 58, 54, COPPER, { light: 1.6, shade: 1.4 }); p.s('M44 98 Q100 118 156 98 L157 110 Q100 131 43 110 Z', COPPER.d, { drop: 0.4 });
    p.poly([80, 118, 122, 118, 126, 172, 102, 180, 76, 172], p.cloth, { light: 0.8 });
    p.ell(100, 116, 23, 23, GRANITE, { light: 1 }); p.ell(100, 116, 16, 16, FIRE, { drop: 0 }); p.ell(97, 113, 8, 8, FIRE.l, FLAT);
    // Tête de fer, barbe en trois plaques, cheminée pour chapeau
    p.rect(82, 14, 34, 26, GRANITE, { light: 1 }); p.rect(76, 10, 46, 9, COPPER, { light: 1 });
    p.s('M66 70 Q64 34 100 32 Q138 34 136 70 Z', GRANITE, BIG); p.poly([72, 56, 132, 54, 132, 66, 72, 68], '#2c221b', FLAT); two(p, 102, 61, 20, 5, FIRE.l);
    p.s('M62 66 Q78 74 84 104 Q66 100 62 66 Z', COPPER, { light: 1 }); p.s('M138 66 Q124 74 118 104 Q136 100 138 66 Z', COPPER, { light: 1 }); p.s('M76 68 L128 68 Q124 100 102 112 Q80 100 76 68 Z', tone('#d58d51'), { light: 1.2 }); p.line('M94 78 L98 98', 1.4, COPPER.d); p.line('M112 78 L107 98', 1.4, COPPER.d);
    if (atk) { slash(p, 128, 104, 60, -1.1, 0.7, 14, CREAM); p.tube([52, 96, 90, 88, 134, 108], [22, 20, 20], IRON, { light: 1 }); fist(156, 112, 1.02, 0.15); } else { p.tube([54, 86, 26, 106, 28, 126], [20, 18, 18], IRON, { light: 1 }); fist(29, 146, 0.95, Math.PI / 2); }
  }, 0.1);
}
/** Grand-Oncle Fémur : squelette de famille, monocle, couronne de travers, un tibia pour canne. */
export function uncle(p: Pen, atk: boolean): void {
  const B = BONE, D: Tone = { b: '#cdc3a2', d: '#9e946f', l: '#e6dec4' }, f = atk ? 10 : 0;
  const femur = (x: number, y: number, r: number, len: number, w = 15, t: Tone = B): void => p.at(x, y, 1, r, () => { p.poly([-w * 0.4, 0, w * 0.4, 0, w * 0.4, len, -w * 0.4, len], t, { light: 1 }); for (const e of [0, len]) for (const s of [-1, 1]) p.ell(s * w * 0.42, e, w * 0.5, w * 0.48, t, { light: 0.8 }); });
  p.s(`M60 66 Q${22 - f} 100 ${24 - f} 166 L${36 - f} 156 L${46 - f * 0.7} 180 L62 162 L80 184 L98 164 L116 182 L136 160 Q146 100 132 66 Z`, p.cloth, BIG);
  femur(82, 138, atk ? 0.5 : 0.12, 42, 15, D); femur(116, 138, atk ? -0.6 : -0.08, 42);
  p.poly([atk ? 46 : 64, 180, atk ? 74 : 94, 180, atk ? 76 : 98, 189, atk ? 44 : 62, 189], D, { drop: 0 }); p.poly([atk ? 128 : 106, 178, atk ? 164 : 142, 180, atk ? 166 : 144, 189, atk ? 126 : 104, 189], B, { drop: 0 });
  leaning(p, atk, () => {
    if (atk) slash(p, 108, 112, 82, -0.9, 0.9, 18, SPECTRE.l);
    femur(134, 78, atk ? -1.1 : -0.35, 40, 13, D);
    p.s('M74 132 L126 132 L120 150 L100 156 L80 150 Z', D, { light: 0.8 });
    // Cage thoracique : la lueur de famille brûle dedans
    p.s('M56 72 Q100 60 144 72 Q152 108 128 134 L74 134 Q48 108 56 72 Z', tone('#33463f'), { light: 0.4 }); p.ell(100, 102, 24, 24, SPECTRE, { drop: 0 }); p.ell(98, 99, 12, 12, SPECTRE.l, FLAT);
    for (const y of [78, 96, 114]) for (const s of [-1, 1]) p.at(100, y, 1, 0, () => p.s(`M3 -4 Q28 -10 ${46 - (y - 78) * 0.24} 6 Q${44 - (y - 78) * 0.24} 14 ${36 - (y - 78) * 0.24} 13 Q24 4 3 7 Z`, B, { light: 0.8 }), s); p.rect(94, 70, 12, 64, B, { light: 1 });
    p.at(104, 40, 1.24, 0, () => {
      p.s('M-26 -4 Q-28 -32 2 -33 Q30 -32 30 -5 Q30 8 24 12 L23 26 Q12 32 0 28 L-2 14 Q-22 16 -26 -4 Z', B, BIG);
      p.ell(4, 0, 8, 9, '#2b2118', FLAT); p.ell(21, 0, 6.4, 8.6, '#2b2118', FLAT); p.dot(5, 1, 3.4, SPECTRE.b); p.dot(21.5, 1, 3, SPECTRE.b); p.s('M13 9 L17 15 L10 15 Z', '#2b2118', FLAT);
      p.curve([31, -1, 28, -9, 21, -11, 14, -8, 12, 0, 14, 8, 21, 11, 28, 8, 31, -1], 2, GOLD.b, 0); p.curve([31, 2, 38, 14, 32, 30], 1.2, GOLD.d); p.curve([4, 21, 13, 24, 22, 19], 1.8);
      p.at(-4, -31, 1, -0.3, () => p.poly([-24, 6, -27, -15, -15, -4, -8, -22, 0, -5, 9, -22, 15, -4, 27, -14, 23, 6], GOLD, { light: 1 }));
    });
    if (atk) { femur(122, 106, -1.35, 74, 22); femur(66, 78, -0.95, 60, 14); } else { femur(66, 78, 0.42, 34, 14); femur(52, 106, -0.24, 30, 12); femur(46, 116, 0.05, 68, 20); p.ell(60, 134, 9, 8, B, { light: 1 }); }
  }, 0.1);
}
