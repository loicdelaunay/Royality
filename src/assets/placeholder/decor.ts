/** Décors par ambiance et objets neutres. Hauteur 200, largeur selon les proportions ; sol à y = 188. */
import { BONE, CREAM, DARKWOOD, GOLD, IRON, MOSS, RED, SPECTRE, WOOD, tone, type Tone } from './color.ts';
import { crown as foliage } from './elf.ts';
import type { Pen } from './pen.ts';
import { bone, crossed, crystal, eye, flame, lantern, shield, skull, star, sword, tombstone, tuft } from './props.ts';

const FLAT = { ink: 0, shade: 0, drop: 0 } as const;
const BARK: Tone = { b: '#8f6540', d: '#66462c', l: '#b88c60' }, OAK: Tone = { b: '#7fa14f', d: '#587a38', l: '#a9c673' }, PINE: Tone = { b: '#4f7d58', d: '#355a3f', l: '#79a478' };
const SNOW: Tone = { b: '#f3f6f5', d: '#c5d5dc', l: '#ffffff' }, GREY: Tone = { b: '#9b9a90', d: '#6f6f69', l: '#c5c3b6' }, SAND: Tone = { b: '#d9a467', d: '#ad7640', l: '#f0c996' }, MURK: Tone = { b: '#77806b', d: '#535b4b', l: '#9ea68c' };
const ICE: Tone = { b: '#a9d5e2', d: '#6ea7bf', l: '#e6f7fb' }, GLOW: Tone = { b: '#9fe07a', d: '#62a84e', l: '#e0ffc0' }, DRY: Tone = { b: '#c7ab5e', d: '#94793a', l: '#e4cf91' };

const trunk = (p: Pen, x: number, y: number, w: number, top: number, t: Tone = BARK): void => { p.s(`M${x - w * 0.9} ${y} Q${x - w * 0.45} ${y - 10} ${x - w * 0.42} ${y - 34} L${x - w * 0.3} ${top} L${x + w * 0.3} ${top} L${x + w * 0.42} ${y - 34} Q${x + w * 0.45} ${y - 10} ${x + w * 0.9} ${y} Q${x} ${y - 6} ${x - w * 0.9} ${y} Z`, t, { light: 0.8 }); };
/** Conifère à étages, enneigé ou non. */
function fir(p: Pen, x: number, w: number, top: number, n: number, t: Tone, snow: boolean): void {
  trunk(p, x, 189, 13, 150);
  const h = 164 - top;
  for (let i = n - 1; i >= 0; i--) {
    const y0 = top + (h * i * 0.78) / n, y1 = top + (h * (i + 1.45)) / (n + 0.45), a = (w / 2) * ((i + 1.1) / (n + 0.1));
    p.s(`M${x} ${y0} Q${x + a * 0.36} ${(y0 + y1) / 2} ${x + a} ${y1 - 3} L${x + a * 0.62} ${y1 - 2} L${x + a * 0.45} ${y1 + 6} L${x + a * 0.12} ${y1 - 1} L${x - a * 0.18} ${y1 + 7} L${x - a * 0.46} ${y1 - 1} L${x - a * 0.7} ${y1 + 5} L${x - a} ${y1 - 3} Q${x - a * 0.36} ${(y0 + y1) / 2} ${x} ${y0} Z`, t, { light: 0.9 });
    if (snow) p.s(`M${x} ${y0 - 2} Q${x + a * 0.3} ${(y0 + y1) / 2 - 6} ${x + a * 0.74} ${y1 - 13} Q${x + a * 0.5} ${y1 - 9} ${x + a * 0.36} ${y1 - 16} Q${x + a * 0.2} ${y1 - 6} ${x} ${y1 - 15} Q${x - a * 0.26} ${y1 - 4} ${x - a * 0.4} ${y1 - 15} Q${x - a * 0.56} ${y1 - 8} ${x - a * 0.76} ${y1 - 13} Q${x - a * 0.3} ${(y0 + y1) / 2 - 6} ${x} ${y0 - 2} Z`, SNOW, { drop: 0.4, ink: 0.8 });
  }
}
/** Arbre mort tordu. */
function dead(p: Pen, x: number, t: Tone, k = 1): void {
  p.at(x, 188, k, 0, () => {
    p.tube([0, -12, -6, -50, 8, -96, -4, -150], [26, 20, 14, 3], t, { light: 0.8 }); p.tube([-4, -60, -34, -86, -40, -124], [13, 9, 2], t); p.tube([-30, -82, -52, -90, -58, -106], [7, 5, 1.5], t, { drop: 0 }); p.tube([6, -84, 34, -104, 46, -142], [12, 8, 2], t); p.tube([30, -100, 52, -100, 60, -112], [6, 4, 1.5], t, { drop: 0 }); p.tube([0, -112, 14, -134, 12, -156], [7, 4, 1.5], t, { drop: 0 });
    p.s('M-24 1 Q-10 -12 0 -10 Q12 -12 26 1 Q10 -3 0 3 Q-12 -3 -24 1 Z', t, { drop: 0 });
  });
}
function boulders(p: Pen, w: number, t: Tone): void {
  p.poly([w * 0.5, 190, w * 0.52, 118, w * 0.66, 84, w * 0.84, 96, w * 0.95, 144, w * 0.96, 190], t, { light: 1.3 }); p.line(`M${w * 0.7} 104 L${w * 0.74} 134 L${w * 0.7} 160`, 0.9, t.d);
  p.poly([w * 0.05, 190, w * 0.08, 118, w * 0.22, 62, w * 0.38, 48, w * 0.56, 78, w * 0.64, 134, w * 0.62, 190], t, { light: 1.4 }); p.poly([w * 0.38, 48, w * 0.4, 88, w * 0.3, 112, w * 0.44, 128, w * 0.56, 78], t.d, FLAT); p.line(`M${w * 0.3} 112 L${w * 0.24} 150`, 0.9, t.d);
  p.poly([w * 0.4, 191, w * 0.44, 158, w * 0.54, 148, w * 0.66, 162, w * 0.68, 191], t, { light: 1.2 });
}
/** Pic : grande masse à facettes. `cap` = calotte (neige, herbe...). */
function peak(p: Pen, t: Tone, cap: Tone | null): void {
  p.poly([96, 190, 108, 92, 132, 62, 150, 74, 172, 122, 190, 190], t, { light: 1.2 }); p.poly([132, 62, 134, 104, 150, 130, 144, 190, 190, 190, 172, 122, 150, 74], t.d, FLAT);
  if (cap) p.poly([132, 60, 150, 72, 160, 96, 150, 92, 142, 104, 134, 90, 124, 100, 116, 84], cap, { light: 0.8, drop: 0.5 });
  p.poly([8, 190, 24, 126, 42, 96, 56, 48, 76, 14, 96, 36, 112, 88, 130, 126, 144, 190], t, { light: 1.5 }); p.poly([76, 14, 80, 60, 68, 92, 90, 128, 84, 190, 144, 190, 130, 126, 112, 88, 96, 36], t.d, FLAT); p.line('M68 92 L54 130', 0.9, t.d); p.line('M42 96 L48 124', 0.9, t.d); p.line('M106 116 L114 150', 1, t.b);
  if (cap) p.poly([76, 12, 97, 34, 108, 74, 96, 66, 88, 84, 78, 64, 68, 82, 58, 62, 48, 74, 57, 46], cap, { light: 1, drop: 0.6 });
  p.poly([30, 192, 36, 172, 52, 164, 64, 176, 66, 192], t, { light: 1 });
}
const bushBlob = (p: Pen, t: Tone, t2: Tone): void => { foliage(p, 74, 140, 58, 44, t, 9); foliage(p, 168, 142, 56, 42, t, 9); foliage(p, 120, 116, 66, 56, t2, 10); p.s('M20 180 Q60 168 120 176 Q180 168 222 180 Q220 192 120 191 Q22 192 20 180 Z', t.d, { ink: 0.8, drop: 0, shade: 0 }); };
const berries = (p: Pen, c: string, pts: readonly (readonly [number, number])[]): void => { for (const [x, y] of pts) p.ell(x, y, 6.5, 6.5, c, { ink: 0.8, drop: 0, light: 1.4 }); };
const mushroom = (p: Pen, x: number, y: number, h: number, w: number, cap: Tone, stem: Tone = CREAM, dots = true): void => {
  p.s(`M${x - w * 0.16} ${y} Q${x - w * 0.1} ${y - h * 0.5} ${x - w * 0.13} ${y - h * 0.7} L${x + w * 0.13} ${y - h * 0.7} Q${x + w * 0.1} ${y - h * 0.5} ${x + w * 0.17} ${y} Z`, stem, { light: 0.7 });
  p.s(`M${x - w * 0.5} ${y - h * 0.58} Q${x - w * 0.46} ${y - h} ${x} ${y - h} Q${x + w * 0.46} ${y - h} ${x + w * 0.5} ${y - h * 0.58} Q${x} ${y - h * 0.47} ${x - w * 0.5} ${y - h * 0.58} Z`, cap, { light: 1.1 });
  if (dots) for (const [a, b, r] of [[-0.26, 0.74, 0.07], [0.02, 0.86, 0.085], [0.27, 0.72, 0.06]] as const) p.ell(x + a * w, y - b * h, r * w, r * w * 0.8, cap.l, { ink: 0.5, drop: 0, shade: 0 });
};

type Art = (p: Pen) => void;
const meadow: Record<string, Art> = {
  tree1: (p) => { trunk(p, 75, 189, 24, 110); foliage(p, 75, 74, 62, 56, OAK, 11); foliage(p, 48, 66, 34, 28, { ...OAK, b: '#93b45c' }, 8); foliage(p, 98, 54, 36, 30, { ...OAK, b: '#93b45c' }, 8); },
  tree2: (p) => { trunk(p, 75, 189, 14, 140); p.s('M75 8 Q112 54 108 112 Q104 160 75 166 Q46 160 42 112 Q38 54 75 8 Z', { b: '#6f9a4c', d: '#4c7338', l: '#9ec172' }, { light: 1.2 }); for (const [x, y] of [[62, 60], [84, 48], [74, 86], [92, 104], [58, 112], [78, 134]] as const) p.curve([x - 7, y, x, y + 7, x + 8, y], 1, '#4c7338'); },
  tree3: (p) => { trunk(p, 80, 189, 20, 112); foliage(p, 80, 76, 64, 50, { b: '#a3b858', d: '#768b3a', l: '#cbdb85' }, 11); berries(p, '#cf4533', [[48, 72], [70, 54], [92, 84], [112, 64], [66, 96], [102, 44], [120, 90]]); p.ell(38, 186, 6, 5.6, '#cf4533', { drop: 0, light: 1.2 }); },
  rock1: (p) => { boulders(p, 220, GREY); p.s('M46 74 Q66 46 86 50 Q106 56 112 78 Q96 72 88 82 Q74 68 62 82 Q54 72 46 74 Z', MOSS, { light: 0.8, drop: 0.5 }); tuft(p, 24, 191, 16, MOSS); tuft(p, 206, 191, 14, MOSS); },
  rock2: (p) => { peak(p, GREY, MOSS); tuft(p, 16, 191, 13, MOSS); tuft(p, 182, 191, 12, MOSS); },
  bush: (p) => { bushBlob(p, OAK, { b: '#93b45c', d: '#6b8c40', l: '#bcd584' }); berries(p, '#cf4533', [[70, 126], [104, 98], [134, 128], [168, 124], [150, 94], [88, 150]]); },
  prop1: (p) => { for (const [x, h, c] of [[42, 76, '#d2493a'], [76, 112, '#f3ead0'], [112, 88, '#e6b133'], [146, 122, '#d2493a'], [166, 72, '#f3ead0']] as const) { p.curve([x + 2, 188, x - 3, 188 - h * 0.5, x, 188 - h], 2.6, MOSS.d, 0.2); p.s(`M${x} ${188 - h * 0.3} Q${x + 22} ${188 - h * 0.58} ${x + 26} ${188 - h * 0.4} Q${x + 16} ${188 - h * 0.22} ${x} ${188 - h * 0.3} Z`, MOSS, { ink: 0.8, drop: 0 }); for (let i = 0; i < 6; i++) { const a = i * 1.047; p.ell(x + Math.cos(a) * 13, 188 - h + Math.sin(a) * 12, 10, 8.5, c, { ink: 0.8, drop: 0 }, a); } p.ell(x, 188 - h, 7.5, 7.5, GOLD, { ink: 0.8, drop: 0 }); } tuft(p, 60, 190, 22, MOSS); tuft(p, 128, 190, 24, MOSS); },
  prop2: (p) => { p.s('M44 188 Q52 150 48 112 L152 108 Q150 150 162 188 Q130 178 104 190 Q74 178 44 188 Z', BARK, { light: 1 }); p.ell(100, 110, 53, 17, tone('#dcb987'), { light: 0.6 }); p.ell(100, 110, 34, 10, '#dcb987', { ink: 0.5, shade: 0, drop: 0 }); p.ell(100, 110, 15, 4.4, '#dcb987', { ink: 0.5, shade: 0, drop: 0 }); p.curve([72, 136, 76, 154, 70, 172], 0.9, BARK.d); p.curve([116, 134, 112, 152, 118, 170], 0.9, BARK.d); mushroom(p, 150, 160, 50, 46, RED); mushroom(p, 172, 188, 40, 38, RED); mushroom(p, 40, 189, 46, 42, RED); p.s('M100 100 L104 40 L112 42 L108 102 Z', WOOD, { drop: 0 }); p.s('M96 48 Q112 22 134 22 Q142 44 124 62 Q108 62 96 48 Z', IRON, { light: 1.2 }); },
};
const snow: Record<string, Art> = {
  tree1: (p) => fir(p, 75, 112, 8, 4, PINE, true),
  tree2: (p) => { fir(p, 104, 76, 62, 3, PINE, true); fir(p, 58, 100, 26, 4, { b: '#5b8a72', d: '#3d6552', l: '#88b096' }, true); },
  tree3: (p) => { const B: Tone = { b: '#e4e0d4', d: '#aeb4b0', l: '#ffffff' }; p.tube([80, 180, 78, 130, 84, 80, 80, 18], [20, 16, 11, 3], B, { light: 0.8 }); p.tube([79, 120, 48, 92, 40, 54], [10, 7, 2], B); p.tube([82, 96, 112, 72, 124, 38], [10, 7, 2], B); p.tube([56, 98, 34, 92, 20, 78], [6, 4, 1.5], B, { drop: 0 }); p.tube([106, 78, 130, 78, 144, 66], [6, 4, 1.5], B, { drop: 0 }); for (const y of [104, 126, 146, 168, 84]) p.line(`M${74 + (y % 3) * 2} ${y} L${84 + (y % 3) * 2} ${y + 2}`, 1.6, '#4a4640'); for (const [x, y, w] of [[48, 88, 13], [112, 68, 13], [30, 86, 9], [132, 74, 9], [84, 58, 7]] as const) p.s(`M${x - w} ${y + 3} Q${x - w * 0.6} ${y - 7} ${x} ${y - 7} Q${x + w * 0.7} ${y - 7} ${x + w} ${y + 2} Q${x} ${y + 6} ${x - w} ${y + 3} Z`, SNOW, { ink: 0.8, drop: 0 }); p.s('M44 190 Q58 176 82 178 Q108 176 118 190 Z', SNOW, { drop: 0 }); },
  rock1: (p) => { boulders(p, 220, { b: '#98a4aa', d: '#6d7a82', l: '#c3ccce' }); p.s('M36 78 Q52 46 84 44 Q112 52 124 84 Q112 78 104 92 Q92 76 80 90 Q66 74 54 90 Q46 78 36 78 Z', SNOW, { light: 0.8, drop: 0.6 }); p.s('M118 100 Q134 78 156 82 Q184 88 194 116 Q180 106 170 116 Q158 102 144 112 Q132 100 118 100 Z', SNOW, { light: 0.8, drop: 0.6 }); p.s('M6 191 Q34 176 70 184 Q116 176 214 190 Z', SNOW, { drop: 0 }); },
  rock2: (p) => { peak(p, { b: '#92a2ad', d: '#667784', l: '#c0ccd2' }, SNOW); p.s('M4 191 Q40 178 86 185 Q140 176 196 191 Z', SNOW, { drop: 0 }); },
  bush: (p) => { bushBlob(p, PINE, { b: '#5b8a72', d: '#3d6552', l: '#88b096' }); p.s('M58 104 Q70 62 120 58 Q172 62 184 106 Q168 98 156 112 Q142 96 126 110 Q108 94 92 110 Q76 98 58 104 Z', SNOW, { light: 0.9, drop: 0.5 }); berries(p, '#cf4533', [[72, 138], [112, 130], [150, 136], [176, 146], [92, 156]]); },
  prop1: (p) => { crystal(ICE)(p, 100, 112, 160); crystal(ICE)(p, 164, 156, 66, 0.12, -1); p.s('M12 191 Q50 172 100 180 Q160 172 190 191 Z', SNOW, { drop: 0 }); },
  prop2: (p) => { p.ell(100, 150, 47, 41, SNOW, { light: 1 }); p.ell(100, 96, 34, 31, SNOW, { light: 1 }); p.ell(102, 50, 26, 25, SNOW, { light: 1 }); p.dot(104, 45, 3.6); p.dot(118, 45, 3.2); p.s('M112 50 L142 56 L112 60 Z', '#e08a2e', { drop: 0 }); p.curve([98, 62, 108, 67, 118, 62], 1.2); p.s('M74 72 Q102 88 128 70 L130 82 Q102 98 74 84 Z', RED, { drop: 0.4 }); p.s('M80 80 L92 84 L88 112 L74 108 Z', RED, { drop: 0.4 }); p.dot(108, 98, 3); p.dot(108, 110, 3); p.tube([68, 98, 42, 82, 26, 86], [5, 4, 2], DARKWOOD, { drop: 0 }); p.tube([132, 98, 160, 78, 174, 84], [5, 4, 2], DARKWOOD, { drop: 0 }); p.s('M80 34 L76 12 L90 22 L102 4 L114 22 L128 12 L124 34 Q102 42 80 34 Z', GOLD, { light: 1 }); },
};
const desert: Record<string, Art> = {
  tree1: (p) => { p.tube([62, 180, 68, 140, 82, 100, 76, 66], [18, 14, 12, 11], { b: '#b98a54', d: '#8a6238', l: '#dab582' }, { light: 0.8 }); for (let i = 0; i < 6; i++) p.curve([58 + i * 3.6, 168 - i * 17, 68 + i * 3.4, 172 - i * 17, 77 + i * 2.6, 166 - i * 17], 0.9, '#8a6238'); const G: Tone = { b: '#83a552', d: '#5a7a38', l: '#b2cd7d' }; for (const [a, k] of [[-2.7, 1], [-0.45, 1], [-2.1, 0.9], [-1.05, 0.9], [2.85, 0.86], [0.3, 0.86], [-1.57, 0.7]] as const) p.at(76, 64, k * 0.8, a, () => { p.s('M0 -5 Q34 -26 66 -4 Q74 6 72 22 L62 10 L58 20 L48 6 L42 15 L32 3 L25 10 L16 2 L0 6 Z', G, { light: 0.8 }); p.curve([2, 0, 32, -10, 66, 6], 0.8, G.d); }); berries(p, '#a5642f', [[69, 70], [82, 72], [75, 77]]); },
  tree2: (p) => { const C: Tone = { b: '#7ea35a', d: '#567a3f', l: '#abc985' }; p.tube([44, 120, 20, 116, 20, 84], [17, 18, 16], C, { light: 0.8 }); p.tube([106, 104, 132, 100, 130, 62], [17, 18, 15], C, { light: 0.8 }); p.s('M52 190 L50 44 Q52 18 75 18 Q98 18 100 44 L98 190 Z', C, { light: 1.1 }); for (const x of [64, 76, 88]) p.line(`M${x} 38 L${x - 1} 180`, 0.8, C.d); for (const [x, y] of [[58, 60], [82, 74], [70, 100], [92, 122], [60, 140], [82, 160], [20, 100], [131, 84]] as const) { p.line(`M${x - 4} ${y - 3} L${x + 4} ${y + 3}`, 0.7, CREAM.b); p.line(`M${x + 4} ${y - 3} L${x - 4} ${y + 3}`, 0.7, CREAM.b); } for (const [x, y] of [[72, 14], [84, 18], [130, 58]] as const) p.ell(x, y, 8, 7, '#e07b4a', { ink: 0.9, light: 1, drop: 0 }); },
  tree3: (p) => { const B: Tone = { b: '#8a6a48', d: '#614931', l: '#b2926b' }; p.tube([80, 181, 74, 140, 84, 104], [17, 13, 11], B, { light: 0.8 }); p.tube([82, 112, 54, 84, 38, 70], [10, 7, 4], B); p.tube([84, 108, 108, 82, 126, 70], [10, 7, 4], B); foliage(p, 48, 64, 34, 17, DRY, 8); foliage(p, 114, 62, 34, 17, DRY, 8); foliage(p, 82, 44, 46, 19, { ...DRY, b: '#b7b05c', d: '#868038' }, 9); },
  rock1: (p) => { boulders(p, 220, SAND); for (const y of [92, 116, 140]) p.curve([26, y + 6, 66, y, 112, y + 4], 1, SAND.d); for (const y of [122, 146]) p.curve([140, y, 170, y - 4, 200, y + 2], 1, SAND.d); },
  rock2: (p) => { const M: Tone = { b: '#cf8b54', d: '#9c5f33', l: '#ecb884' }; p.poly([6, 190, 26, 150, 34, 60, 44, 34, 92, 26, 146, 32, 160, 58, 166, 148, 194, 190], M, { light: 1.5 }); p.poly([92, 26, 96, 70, 86, 110, 104, 150, 100, 190, 194, 190, 166, 148, 160, 58, 146, 32], M.d, FLAT); for (const [y, a, b] of [[56, 38, 158], [84, 34, 162], [112, 32, 164], [140, 28, 166]] as const) p.curve([a, y, 74, y + 5, 112, y - 2, b, y + 3], 1.4, y % 56 ? '#e7b27d' : '#8a5029', 0.2); p.poly([150, 191, 156, 164, 176, 158, 188, 176, 190, 191], M, { light: 1 }); },
  bush: (p) => { const A: Tone = { b: '#8fae74', d: '#64844f', l: '#bdd3a0' }; for (const [a, k] of [[-1.45, 0.9], [1.45, 0.9], [-1.1, 1], [1.1, 1], [-0.72, 1.08], [0.72, 1.08], [-0.36, 1.12], [0.36, 1.12], [0, 1.18]] as const) p.at(120, 184, k, a, () => { p.s('M-15 0 Q-20 -52 0 -108 Q20 -52 15 0 Z', A, { light: 0.9 }); p.line('M0 -8 L0 -92', 0.8, A.d); }); p.s('M50 190 Q120 172 192 190 Z', SAND, { drop: 0 }); },
  prop1: (p) => { p.s('M18 191 Q70 172 184 190 Z', SAND, { drop: 0 }); p.tube([70, 92, 38, 84, 26, 52], [15, 11, 3], BONE, { light: 0.8 }); p.tube([130, 92, 162, 84, 174, 52], [15, 11, 3], BONE, { light: 0.8 }); p.s('M62 96 Q64 72 100 70 Q136 72 138 96 Q136 122 122 132 L118 172 Q100 184 82 172 L78 132 Q64 122 62 96 Z', BONE, { light: 1.1 }); p.ell(80, 106, 10, 12, '#3a2d22', FLAT); p.ell(120, 106, 10, 12, '#3a2d22', FLAT); p.ell(93, 160, 4, 7, '#3a2d22', FLAT); p.ell(107, 160, 4, 7, '#3a2d22', FLAT); p.line('M100 78 L98 98 L103 112', 0.9, BONE.d); },
  prop2: (p) => { const S: Tone = { b: '#e3cda0', d: '#b2986a', l: '#f7e9c8' }; p.poly([40, 190, 46, 174, 116, 172, 120, 190], S, { light: 0.8 }); p.poly([54, 174, 56, 86, 66, 76, 78, 84, 92, 66, 104, 88, 106, 173], S, { light: 1 }); for (const x of [68, 80, 93]) p.line(`M${x} 92 L${x} 168`, 0.9, S.d); const A: Tone = { b: '#c8703f', d: '#934a26', l: '#e8a272' }; p.at(150, 158, 1, 0.5, () => { p.s('M-11 -44 L13 -44 L10 -32 Q34 -16 28 12 Q22 32 2 34 Q-22 32 -28 10 Q-32 -16 -9 -32 Z', A, { light: 1.2 }); p.line('M-26 -4 L27 -4', 1.8, CREAM.b, 0); p.line('M-27 4 L-14 10 L0 3 L14 10 L28 4', 1.1, CREAM.b, 0); p.ell(1, -44, 13, 4, '#4b2a17', { drop: 0, shade: 0 }); }); p.s('M20 192 Q90 178 188 191 Z', SAND, { drop: 0 }); },
};
const swamp: Record<string, Art> = {
  tree1: (p) => { const B: Tone = { b: '#6b6455', d: '#484338', l: '#928b77' }; dead(p, 74, B); for (const [x, y, h] of [[34, 78, 40], [46, 100, 30], [112, 82, 38], [98, 92, 28], [124, 80, 24]] as const) p.s(`M${x - 6} ${y} Q${x} ${y - 5} ${x + 6} ${y} L${x + 4} ${y + h * 0.6} L${x} ${y + h} L${x - 4} ${y + h * 0.7} Z`, '#83935a', { drop: 0, ink: 0.8 }); },
  tree2: (p) => { const L: Tone = { b: '#6b7d4c', d: '#485934', l: '#93a56c' }; trunk(p, 75, 189, 26, 76, { b: '#6f5f4b', d: '#4c4032', l: '#968470' }); foliage(p, 75, 60, 64, 42, L, 11); for (let i = 0; i < 8; i++) { const x = 18 + i * 16.4, y = 74 - Math.abs(i - 3.5) * 3; p.tube([x, y, x - 2, y + 26, x + 2, y + 50 + (i % 3) * 12], [11, 8, 2], i % 2 ? L : L.d, { drop: 0, ink: 0.8 }); } foliage(p, 75, 44, 46, 26, { ...L, b: '#7c8f58' }, 9); },
  tree3: (p) => { mushroom(p, 88, 190, 168, 124, { b: '#7f9a86', d: '#566f60', l: '#cfe8b8' }, { b: '#d8d3bc', d: '#a5a088', l: '#f2eedd' }); for (let i = -4; i <= 4; i++) p.line(`M${90 + i * 13} ${97 + Math.abs(i)} L${90 + i * 6} 108`, 0.9, '#6b665a'); mushroom(p, 34, 190, 66, 52, { b: '#7f9a86', d: '#566f60', l: '#cfe8b8' }, { b: '#d8d3bc', d: '#a5a088', l: '#f2eedd' }); },
  rock1: (p) => { boulders(p, 220, MURK); p.s('M42 78 Q64 46 90 50 Q112 58 120 88 L112 116 L104 90 L94 112 L84 84 L72 118 L62 86 L52 100 Z', GLOW, { light: 1, drop: 0.5 }); tuft(p, 30, 191, 20, { b: '#8b9a58', d: '#626f3b', l: '#b5c181' }); },
  rock2: (p) => { p.poly([112, 190, 122, 96, 140, 54, 152, 90, 168, 128, 184, 190], MURK, { light: 1.2 }); p.poly([10, 190, 30, 120, 44, 58, 62, 12, 74, 50, 88, 44, 98, 84, 118, 122, 134, 190], MURK, { light: 1.5 }); p.poly([62, 12, 66, 66, 56, 102, 78, 140, 72, 190, 134, 190, 118, 122, 98, 84, 88, 44, 74, 50], MURK.d, FLAT); p.curve([40, 106, 50, 122, 44, 146], 1.6, GLOW.b); p.curve([92, 104, 100, 128, 96, 150], 1.6, GLOW.b); skull(p, 158, 176, 34); tuft(p, 20, 191, 16, { b: '#8b9a58', d: '#626f3b', l: '#b5c181' }); },
  bush: (p) => { const J: Tone = { b: '#8b9a58', d: '#626f3b', l: '#b5c181' }; for (const [x, h, l] of [[40, 110, -14], [66, 146, -8], [92, 126, -4], [120, 168, 0], [148, 132, 6], [174, 152, 10], [202, 108, 16]] as const) p.s(`M${x - 8} 190 Q${x - 4 + l * 0.4} ${190 - h * 0.5} ${x + l} ${190 - h} Q${x + 6 + l * 0.6} ${190 - h * 0.5} ${x + 9} 190 Z`, J, { light: 0.8 }); for (const [x, h] of [[80, 150], [134, 164], [188, 134]] as const) { p.line(`M${x} 188 L${x + 3} ${190 - h}`, 1.8, J.d, 0); p.s(`M${x - 5} ${190 - h + 4} Q${x + 3} ${190 - h - 8} ${x + 10} ${190 - h + 4} L${x + 9} ${190 - h + 40} Q${x + 2} ${190 - h + 46} ${x - 5} ${190 - h + 40} Z`, '#7a5230', { drop: 0.4 }); } p.s('M16 190 Q120 174 226 190 Q120 197 16 190 Z', '#6d7f5a', { drop: 0, shade: 0.6 }); },
  prop1: (p) => { mushroom(p, 84, 189, 120, 96, GLOW, { b: '#cfd8b4', d: '#9aa680', l: '#f0f6dc' }); mushroom(p, 152, 189, 80, 66, GLOW, { b: '#cfd8b4', d: '#9aa680', l: '#f0f6dc' }); mushroom(p, 36, 190, 58, 48, GLOW, { b: '#cfd8b4', d: '#9aa680', l: '#f0f6dc' }); tuft(p, 118, 190, 20, MOSS); },
  prop2: (p) => { p.tube([46, 190, 50, 120, 46, 48], [10, 8, 7], DARKWOOD); p.tube([46, 56, 66, 50, 82, 56], [6, 5, 4], DARKWOOD); lantern(SPECTRE)(p, 82, 84, 58); tombstone({ b: '#8d9488', d: '#626a60', l: '#b5bbab' })(p, 130, 136, 106, 0.1); skull(p, 172, 176, 30); p.s('M108 100 Q124 84 142 96 Q138 108 128 102 Q118 114 108 100 Z', GLOW, { drop: 0, ink: 0.8 }); tuft(p, 96, 190, 20, { b: '#8b9a58', d: '#626f3b', l: '#b5c181' }); },
};
export const biomeDecor: Record<string, Record<string, Art>> = { meadow, snow, desert, swamp };

/** Grand drapeau de prime : couleurs du royaume, symbole sur médaillon de papier. */
const bounty = (device: (p: Pen, x: number, y: number, s: number) => void): Art => (p) => {
  p.ell(58, 187, 26, 7, tone('#8f7a58'), { drop: 0 }); p.tube([58, 184, 56, 20], [10, 8], WOOD, { light: 0.8 }); p.ell(56, 16, 9, 9, GOLD, { light: 1.2, drop: 0 });
  p.s('M58 24 Q90 10 122 24 Q150 35 182 24 L170 63 L184 103 Q150 117 122 106 Q90 95 58 108 Z', p.cloth, { light: 1.2, shade: 1.2 }); p.line('M60 26 L60 104', 2, p.cloth.d, 0);
  p.ell(118, 64, 34, 34, CREAM, { light: 0.8 }); device(p, 118, 64, 50);
};
export const objects: Record<string, Art> = {
  deposit: (p) => {
    const R: Tone = { b: '#a3917a', d: '#73644f', l: '#cbbba3' };
    p.poly([106, 190, 112, 122, 134, 88, 158, 96, 180, 138, 192, 190], R, { light: 1.2 }); p.poly([8, 190, 18, 128, 40, 84, 66, 56, 96, 62, 118, 100, 128, 150, 132, 190], R, { light: 1.4 }); p.poly([66, 56, 74, 92, 62, 120, 84, 148, 80, 190, 132, 190, 128, 150, 118, 100, 96, 62], R.d, FLAT);
    for (const [x, y, s, r] of [[42, 112, 34, 0], [82, 90, 40, 0.5], [100, 132, 36, -0.3], [50, 154, 38, 0.8], [140, 122, 32, 0.2], [164, 152, 34, -0.5]] as const) p.at(x, y, s / 40, r, () => { p.poly([-16, 8, -11, -12, 5, -17, 17, -2, 7, 15], GOLD, { light: 1.8 }); p.line('M-11 -12 L2 0 L7 15', 0.7, GOLD.d); p.line('M2 0 L17 -2', 0.7, GOLD.d); });
    for (const [x, y] of [[24, 182], [72, 184], [150, 183], [116, 186]] as const) p.poly([x - 10, y + 6, x - 6, y - 7, x + 5, y - 8, x + 11, y + 6], GOLD, { light: 1.4, drop: 0 }); star(CREAM)(p, 84, 82, 20); star(CREAM)(p, 148, 112, 14);
  },
  flag_attack: bounty((p, x, y, s) => crossed(sword, sword)(p, x, y, s)),
  flag_explore: bounty((p, x, y, s) => eye({ b: '#4a86c4', d: '#2f5f94', l: '#9cc6e6' })(p, x, y, s)),
  flag_defend: bounty((p, x, y, s) => shield(tone('#4a86c4'))(p, x, y + 2, s)),
  scaffold: (p) => {
    for (const x of [22, 78, 128, 180]) p.tube([x, 190, x + (x < 100 ? 2 : -2), 24 + (x % 7) * 3], [9, 8], WOOD, { light: 0.6 }); for (const y of [64, 112, 158]) p.s(`M10 ${y} L190 ${y - 3} L190 ${y + 7} L10 ${y + 10} Z`, tone('#c79a63'), { light: 0.6 }); p.tube([24, 154, 78, 72], [6, 6], WOOD); p.tube([180, 106, 130, 26], [6, 6], WOOD); p.tube([128, 154, 180, 120], [6, 6], WOOD);
    for (const [x, y] of [[24, 66], [79, 114], [128, 66], [179, 112], [24, 160], [128, 160]] as const) { p.line(`M${x - 6} ${y - 4} L${x + 6} ${y + 6}`, 1.4, CREAM.d); p.line(`M${x + 6} ${y - 4} L${x - 6} ${y + 6}`, 1.4, CREAM.d); }
    p.tube([92, 190, 98, 62], [5, 5], DARKWOOD, { drop: 0.5 }); p.tube([114, 190, 118, 62], [5, 5], DARKWOOD, { drop: 0.5 }); for (let y = 76; y < 188; y += 15) p.line(`M${97 - (y - 62) * 0.045} ${y} L${118 - (y - 62) * 0.03} ${y}`, 1.7, DARKWOOD.b, 0); p.poly([34, 111, 36, 94, 60, 93, 62, 111], tone('#b2603f'), { drop: 0 }); p.poly([44, 94, 45, 80, 66, 79, 67, 93], tone('#b2603f'), { drop: 0 }); p.s('M142 62 L168 62 L164 42 L146 42 Z', IRON, { drop: 0 }); p.curve([146, 42, 155, 26, 164, 42], 1.2, IRON.d);
  },
  rubble: (p) => {
    const S: Tone = { b: '#a8a194', d: '#78726a', l: '#cdc7ba' }; p.s('M6 190 Q30 150 78 134 Q120 122 152 146 Q184 164 196 190 Z', tone('#8b8070'), { light: 0.8 }); p.tube([60, 176, 92, 118, 112, 74], [10, 9, 8], DARKWOOD); p.tube([138, 170, 128, 128, 142, 96], [9, 8, 7], DARKWOOD); p.tube([28, 180, 70, 152, 124, 160], [9, 8, 7], WOOD);
    for (const [x, y, s, r] of [[36, 172, 1.2, 0.2], [74, 156, 1.35, -0.3], [118, 150, 1.2, 0.5], [156, 168, 1.35, -0.1], [98, 176, 1.4, 0.1], [178, 182, 0.8, 0.4], [18, 186, 0.8, 0]] as const) p.at(x, y, s, r, () => p.poly([-15, 10, -16, -9, 13, -12, 17, 9], S, { light: 1.2 })); p.poly([76, 116, 84, 98, 116, 104, 110, 122], tone('#a5573d'), { light: 0.8 }); p.s('M112 74 L140 82 L130 94 L142 106 L108 98 Z', tone('#8f8776'), { drop: 0.5 });
    p.ell(60, 118, 11, 9, '#cfc8bb', { ink: 0.8, drop: 0 }); p.ell(48, 98, 13, 11, '#d8d2c6', { ink: 0.8, drop: 0 }); p.ell(58, 74, 10, 8, '#e3ded3', { ink: 0.8, drop: 0 });
  },
  campfire: (p) => {
    p.glow(100, 120, 60, '#ffb14a', 0.6); flame()(p, 100, 92, 150); p.tube([38, 180, 158, 152], [17, 15], WOOD, { light: 0.8 }); p.tube([162, 182, 44, 152], [17, 15], WOOD, { light: 0.8 }); p.ell(40, 181, 8, 8, tone('#dcb987'), { drop: 0 }); p.ell(160, 183, 8, 8, tone('#dcb987'), { drop: 0 });
    for (const [x, r] of [[22, 13], [52, 12], [82, 14], [114, 13], [146, 13], [178, 12]] as const) p.ell(x, 183, r, r * 0.72, GREY, { light: 1 });
  },
  bones: (p) => { p.ell(100, 184, 84, 9, tone('#a59878'), { drop: 0, shade: 0.5 }); for (let i = 0; i < 4; i++) p.tube([60 + i * 22, 184, 48 + i * 24, 134 + i * 3, 78 + i * 20, 104 + i * 6], [9, 8, 3], BONE, { light: 0.8 }); bone(p, 58, 172, 70, 1.25); bone(p, 146, 176, 60, -1.2); skull(p, 142, 128, 74, 0.12); },
};
