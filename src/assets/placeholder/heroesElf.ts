/** Héros et gens du royaume elfe : silhouettes élancées, oreilles longues, feuilles et bois clair. */
import { CREAM, ELF, GOLD, LEATHER, STEEL, WOOD, tone, type Tone } from './color.ts';
import type { Pen } from './pen.ts';
import { arrow, coin, hammer, leaf, lute, star } from './props.ts';
import { arm, belt, cape, hand, head, leaning, legs, robe, slash, torso } from './puppet.ts';

const SK = ELF.skin, BLOND = tone('#e8c56a'), COPPER = tone('#c8703a'), SILVER = tone('#dfe2da'), LF = ELF.roof, DEEP = ELF.deep, TAN = tone('#c79a63');
const AQUA: Tone = { b: '#86dcb8', d: '#46a583', l: '#dcfbec' };

/** Lame courbe elfique, poignée en (0, 0), pointe vers le haut. */
const blade = (p: Pen, x: number, y: number, r: number, sx = 1): void => p.at(x, y, 1, r, () => {
  p.s('M-5 -8 Q-12 -46 12 -82 Q14 -42 6 -8 Z', STEEL, { light: 1.2, shade: 1.2 }); p.curve([0, -14, -2, -44, 8, -70], 0.7, STEEL.d); p.s('M-13 -10 Q0 -2 13 -12 L12 -4 Q0 4 -13 -2 Z', GOLD, { drop: 0 }); p.tube([0, -4, 0, 16], [6, 7], LEATHER, { drop: 0 }); p.ell(0, 18, 4.5, 4.5, GOLD, { drop: 0 });
}, sx);
/** Grand arc à double courbure. */
const longbow = (p: Pen, x: number, y: number, k: number, drawn: number): void => p.at(x, y, k, 0, () => {
  p.line(`M-22 -66 L${-22 - drawn} 0`, 0.7, '#efe3c0', 0); p.line(`M${-22 - drawn} 0 L-22 66`, 0.7, '#efe3c0', 0);
  p.tube([-28, -72, -8, -58, 8, -30, 0, 0, 8, 30, -8, 58, -28, 72], [3, 7, 9, 8, 9, 7, 3], TAN, { light: 0.8 }); p.rect(-4, -9, 9, 18, DEEP, { drop: 0 });
  p.s('M4 -34 Q20 -44 24 -34 Q16 -24 4 -28 Z', LF, { drop: 0, ink: 0.7 }); p.s('M4 34 Q20 44 24 34 Q16 24 4 28 Z', LF, { drop: 0, ink: 0.7 });
});
/** Mèche et chevelure dans le dos. */
const mane = (p: Pen, atk: boolean, t: Tone, len = 50): void => p.s(`M112 42 Q78 34 76 66 Q${atk ? 52 : 68} ${66 + len * 0.5} ${atk ? 44 : 70} ${72 + len} Q${atk ? 60 : 80} ${70 + len} ${atk ? 66 : 86} ${64 + len} Q${atk ? 72 : 88} ${76 + len} ${atk ? 78 : 96} ${68 + len} Q92 88 106 60 Z`, t, { light: 1 });
const bangs = (p: Pen, t: Tone): void => p.s('M80 74 Q76 42 106 40 Q134 42 131 66 Q126 58 116 56 Q120 62 118 64 Q106 60 100 52 Q100 66 92 72 Q90 84 84 92 Q78 86 80 74 Z', t, { light: 1 });

export function bladeDancer(p: Pen, atk: boolean): void {
  leaning(p, atk, () => {
    p.s(atk ? 'M90 98 Q58 92 34 112 Q28 118 18 114 Q26 134 48 126 Q66 116 90 110 Z' : 'M90 98 Q70 104 66 130 Q64 146 54 154 Q72 160 80 140 Q84 122 94 110 Z', p.cloth, { light: 0.9 }); mane(p, atk, BLOND, 46);
  });
  legs(p, atk, tone('#8d7a55'), DEEP, { y: 146, w: 13, spread: 1.15 });
  leaning(p, atk, () => {
    if (atk) { slash(p, 110, 118, 72, -1.5, 0.75, 15); blade(p, 144, 126, 1.3); arm(p, [110, 108, 124, 124, 140, 127], SK, 11, DEEP); hand(p, 143, 127, SK); }
    else { blade(p, 140, 128, 0.42); arm(p, [110, 108, 126, 122, 136, 128], SK, 11, DEEP); hand(p, 139, 129, SK); }
    torso(p, DEEP, { w: 36, hip: 42, y: 100, h: 48 }); p.s('M78 144 L118 144 L126 168 L112 162 L104 172 L96 162 L86 172 L82 160 L70 166 Z', p.cloth, { light: 0.7 });
    p.s('M82 100 Q98 112 114 100 L112 124 Q98 134 84 124 Z', LF, { light: 0.8, drop: 0.5 }); p.line('M98 108 L98 128', 0.7, LF.d); belt(p, GOLD, { y: 138, w: 40 }); leaf(LF)(p, 98, 145, 14, 3.14);
    p.s('M82 98 Q98 90 116 98 Q112 108 98 108 Q86 108 82 98 Z', p.cloth, { drop: 0.6 });
    head(p, 105, 70, { skin: SK, mood: atk ? 'fierce' : 'calm', ear: 'long', k: 0.94 }); bangs(p, BLOND); p.s('M88 58 Q106 48 130 60 L130 65 Q106 54 88 64 Z', GOLD, { drop: 0, ink: 0.7 }); leaf(p.cloth)(p, 118, 55, 13);
    if (atk) { blade(p, 66, 86, -0.55); arm(p, [84, 108, 70, 106, 66, 94], SK, 11, DEEP); hand(p, 65, 89, SK); }
    else { blade(p, 62, 138, -0.5); arm(p, [84, 108, 70, 122, 65, 134], SK, 11, DEEP); hand(p, 63, 138, SK); }
  }, 0.1);
}
export function archer(p: Pen, atk: boolean): void {
  leaning(p, atk, () => { cape(p, atk, p.cloth, { len: 74, x: 94 }); p.at(76, 108, 1, -0.45, () => { p.rect(-7, -26, 14, 46, TAN, { light: 0.6 }); for (const x of [-4, 1, 5]) { p.line(`M${x} -26 L${x} -40`, 0.9, WOOD.d); p.s(`M${x - 3.5} -34 L${x} -46 L${x + 3.5} -34 Z`, LF, { ink: 0.6, drop: 0 }); } }); }, 0.04);
  legs(p, atk, CREAM, DEEP, { y: 146, w: 13 });
  leaning(p, atk, () => {
    if (atk) arm(p, [111, 108, 134, 105, 156, 102], DEEP, 11, LEATHER); else { longbow(p, 142, 112, 1.02, 0); arm(p, [111, 108, 126, 120, 138, 114], DEEP, 11, LEATHER); hand(p, 142, 113, SK); }
    torso(p, LF, { w: 36, hip: 44, h: 50 }); p.s('M76 146 L120 146 L124 164 L110 158 L98 167 L88 158 L72 165 Z', LF, { light: 0.7 }); belt(p, LEATHER, { y: 137, w: 42, buckle: GOLD }); p.s('M80 102 L88 97 L117 140 L108 144 Z', LEATHER, { ink: 0.7, drop: 0.4 });
    head(p, 105, 70, { skin: SK, mood: atk ? 'fierce' : 'smug', ear: 'long', k: 0.94 }); bangs(p, SILVER); leaf(DEEP)(p, 96, 42, 17, -0.6); leaf(LF)(p, 108, 40, 17, 0.4);
    // Longue tresse argentée, couronne de feuilles
    p.tube(atk ? [86, 70, 70, 88, 52, 92, 38, 104] : [84, 74, 76, 96, 80, 118, 74, 136], [17, 15, 12, 5], SILVER, { light: 0.9 }); for (const f of atk ? [[66, 88], [54, 93]] : [[78, 100], [79, 116]]) p.ell(f[0]!, f[1]!, 6, 3, SILVER.d, { ink: 0 });
    p.s('M78 98 Q94 86 120 98 Q114 110 98 110 Q84 110 78 98 Z', p.cloth, { light: 0.7 }); leaf(GOLD)(p, 104, 104, 13);
    if (atk) { longbow(p, 164, 102, 1.02, 58); arrow(p, 136, 102, 92, 1.571); hand(p, 163, 102, SK); arm(p, [84, 108, 72, 92, 98, 100], DEEP, 11, LEATHER); hand(p, 102, 101, SK); } else { arm(p, [84, 108, 76, 126, 86, 138], DEEP, 11, LEATHER); hand(p, 88, 139, SK); }
  }, 0.03);
}
export function druid(p: Pen, atk: boolean): void {
  const BR = tone('#8d6b45'), MOSSY = tone('#7f9a4f');
  const staffArt = (x: number, y: number, r: number): void => p.at(x, y, 1, r, () => { p.tube([2, 74, -3, 30, 3, -10, -2, -48], [7, 8, 8, 9], BR); p.tube([-2, -46, -18, -58, -14, -76, 2, -82, 12, -72, 6, -64], [9, 8, 6, 5, 4, 2], BR); p.ell(-1, -64, 8.5, 8.5, AQUA, { light: 1.4 }); p.s('M4 -38 Q18 -50 22 -38 Q14 -28 4 -32 Z', LF, { drop: 0, ink: 0.7 }); });
  if (!atk) staffArt(146, 112, 0.04);
  leaning(p, atk, () => cape(p, atk, p.cloth, { len: 78, x: 92 }));
  robe(p, atk, p.cloth, { hem: 74, w: 44 });
  leaning(p, atk, () => {
    for (const [x, y, r] of [[76, 160, 0.4], [92, 166, 0.1], [108, 162, -0.2], [122, 158, -0.5], [84, 146, 0.3], [100, 148, 0], [116, 144, -0.3]] as const) p.at(x, y, 0.2, r + 3.14, () => p.s('M0 -50 Q42 -18 24 22 Q14 40 0 44 Q-14 40 -24 22 Q-42 -18 0 -50 Z', MOSSY, { drop: 0 }));
    if (atk) { staffArt(140, 98, 0.62); arm(p, [112, 110, 126, 118, 136, 106], BR, 14, MOSSY); hand(p, 139, 101, SK); } else { arm(p, [112, 110, 130, 122, 142, 114], BR, 14, MOSSY); hand(p, 146, 112, SK); }
    p.s('M70 112 Q76 94 98 94 Q122 94 128 112 Q114 122 98 120 Q82 122 70 112 Z', p.cloth, { light: 0.8 }); leaf(GOLD)(p, 99, 110, 15);
    head(p, 105, 74, { skin: SK, mood: atk ? 'fierce' : 'calm', ear: 'long', k: 0.96, front: () => {
      p.s('M-14 6 Q-4 13 8 11 Q16 8 22 12 Q28 10 27 4 Q34 18 24 32 L18 28 L16 42 L8 34 L2 46 L-3 34 L-12 38 L-12 26 Q-20 16 -14 6 Z', MOSSY, { light: 0.9 }); p.curve([2, 18, 1, 28, 2, 38], 0.7, MOSSY.d); p.curve([14, 18, 15, 28, 15, 34], 0.7, MOSSY.d);
      p.s('M12 9 Q0 5 -8 14 Q0 17 12 13 Q22 17 30 11 Q24 5 12 9 Z', MOSSY, { ink: 0.8, drop: 0.4 });
    } });
    // Coiffe : bois de cerf et feuilles
    p.tube([90, 50, 76, 34, 74, 12], [7, 5, 2], CREAM); p.tube([79, 36, 64, 30, 58, 18], [5, 4, 1.5], CREAM, { drop: 0 }); p.tube([118, 48, 132, 32, 134, 10], [7, 5, 2], CREAM); p.tube([129, 35, 146, 30, 152, 18], [5, 4, 1.5], CREAM, { drop: 0 });
    p.s('M78 76 Q74 42 104 40 Q134 42 132 62 L124 56 L118 66 L110 56 L102 66 L95 57 L92 78 L84 90 Z', DEEP, { light: 1 });
    if (atk) { for (const [x, y, r] of [[158, 104, 0.6], [180, 96, 2], [168, 128, 3], [150, 48, -0.4]] as const) leaf(LF)(p, x, y, 17, r); arm(p, [82, 112, 64, 104, 52, 112], BR, 14, MOSSY); hand(p, 48, 113, SK); } else { arm(p, [82, 112, 72, 128, 84, 142], BR, 14, MOSSY); hand(p, 88, 143, SK); }
  }, 0.07);
}
export function bard(p: Pen, atk: boolean): void {
  leaning(p, atk, () => cape(p, atk, tone('#d9a441'), { len: 58, x: 94 }), 0.05);
  legs(p, atk, CREAM, TAN, { y: 146, w: 13, spread: 1.1 });
  leaning(p, atk, () => {
    arm(p, [112, 108, 132, 112, 142, 98], p.cloth, 13, CREAM);
    torso(p, p.cloth, { w: 38, hip: 46, h: 50 }); p.s('M92 98 L104 98 L106 150 L94 150 Z', CREAM, { ink: 0.7, drop: 0 }); for (const y of [108, 118, 128]) p.dot(99, y, 1.8, GOLD.b); belt(p, GOLD, { y: 140, w: 44 }); p.s('M80 98 Q98 88 118 98 L112 106 L104 100 L98 108 L92 100 L84 107 Z', CREAM, { ink: 0.8 });
    p.s('M108 40 Q80 38 80 64 Q70 78 76 94 Q84 98 88 88 Q92 78 90 62 Z', COPPER, { light: 1 });
    head(p, 105, 70, { skin: SK, mood: atk ? 'merry' : 'smug', ear: 'long', k: 0.94 }); p.s('M82 66 Q82 50 100 50 Q96 60 90 64 Q90 74 84 78 Z', COPPER, { drop: 0 });
    // Bonnet à longue plume
    p.s('M74 58 Q80 34 108 34 Q136 38 142 58 Q124 50 104 52 Q86 52 74 58 Z', p.cloth, { light: 1 }); p.s('M96 40 Q70 30 60 8 Q88 8 106 36 Z', CREAM, { light: 1 }); p.curve([101, 38, 84, 26, 68, 13], 0.8, CREAM.d);
    // Luth en bandoulière
    p.at(110, 126, 1, 0.95, () => lute(p, 0, 0, 82)); hand(p, 145, 97, SK); arm(p, atk ? [82, 108, 74, 128, 98, 142] : [82, 108, 76, 128, 94, 136], p.cloth, 13, CREAM); hand(p, atk ? 103 : 98, atk ? 143 : 136, SK);
    if (atk) { const note = (x: number, y: number, s: number): void => p.at(x, y, s, 0.15, () => { p.ell(-6, 12, 7, 5.4, GOLD, { ink: 0.8, drop: 0 }, -0.3); p.tube([-0.5, 11, 0, -16], [3, 3], GOLD, { ink: 0.7, drop: 0 }); p.s('M0 -18 Q8 -8 14 -8 Q12 2 6 4 Q8 -4 0 -6 Z', GOLD, { ink: 0.7, drop: 0 }); }); note(170, 62, 1.15); note(188, 96, 0.9); note(164, 122, 0.95); }
  }, 0.05);
}
export function collector(p: Pen): void {
  legs(p, false, TAN, DEEP, { y: 146, w: 12 });
  // Hotte de feuilles pleine d'or
  p.s('M34 92 L82 88 L78 152 Q58 160 42 152 Z', TAN, { light: 0.9 }); for (const y of [106, 122, 138]) p.line(`M37 ${y} L80 ${y - 2}`, 0.8, TAN.d); p.s('M32 92 Q40 74 58 78 Q74 70 86 88 Q58 98 32 92 Z', GOLD, { light: 1 }); coin(p, 48, 80, 17); coin(p, 66, 78, 17); coin(p, 58, 124, 22);
  arm(p, [110, 108, 124, 120, 134, 114], DEEP, 11); coin(p, 142, 106, 20); hand(p, 138, 114, SK);
  torso(p, p.cloth, { w: 36, hip: 46, h: 50 }); belt(p, LEATHER, { y: 138, w: 42, buckle: GOLD }); p.line('M84 100 L92 146', 2, LEATHER.d, 0);
  mane(p, false, SILVER, 22); head(p, 105, 70, { skin: SK, mood: 'merry', ear: 'long', k: 0.94 }); bangs(p, SILVER); p.s('M80 58 Q90 32 116 26 Q134 34 134 56 Q106 46 80 58 Z', p.cloth, { light: 0.8 }); leaf(LF)(p, 116, 24, 22, 0.5);
  arm(p, [84, 108, 74, 124, 86, 128], DEEP, 11); hand(p, 89, 128, SK);
}
export function builder(p: Pen): void {
  legs(p, false, TAN, DEEP, { y: 146, w: 12 });
  arm(p, [110, 108, 124, 122, 132, 124], CREAM, 12); p.at(140, 118, 1, 1.35, () => { p.rect(-6, -30, 12, 62, TAN, { light: 0.6 }); p.s('M6 -22 Q20 -30 22 -18 Q14 -10 6 -14 Z', LF, { drop: 0, ink: 0.7 }); }); hand(p, 135, 124, SK);
  torso(p, CREAM, { w: 36, hip: 44, h: 50 }); p.s('M82 112 L114 112 L122 158 Q98 168 76 158 Z', p.cloth, { light: 0.7 }); p.line('M84 112 L84 98', 1.4, p.cloth.d, 0); p.line('M112 112 L112 98', 1.4, p.cloth.d, 0); p.rect(89, 134, 19, 13, p.cloth, { ink: 0.7, drop: 0 });
  head(p, 105, 70, { skin: SK, mood: 'smug', ear: 'long', k: 0.94 }); bangs(p, tone('#8a5a34')); p.s('M80 60 Q104 44 132 58 L131 66 Q104 52 81 68 Z', p.cloth, { drop: 0.5 }); p.s('M80 62 Q66 62 58 74 Q70 78 82 68 Z', p.cloth, { drop: 0 });
  hammer(p, 62, 104, 56, -0.3); arm(p, [84, 108, 70, 122, 67, 120], CREAM, 12); hand(p, 67, 118, SK);
}
export function guard(p: Pen, atk: boolean): void {
  legs(p, atk, TAN, DEEP, { y: 146, w: 13 });
  leaning(p, atk, () => {
    mane(p, atk, BLOND, 26); arm(p, [111, 108, 124, 122, 132, 128], DEEP, 11);
    torso(p, p.cloth, { w: 38, hip: 48, h: 52 }); p.s('M80 100 Q98 114 116 100 L114 122 Q98 134 82 122 Z', LF, { light: 0.8 }); belt(p, LEATHER, { y: 138, w: 44, buckle: GOLD });
    head(p, 105, 70, { skin: SK, mood: atk ? 'fierce' : 'grim', ear: 'long', k: 0.94 }); p.s('M80 82 Q74 40 106 38 Q136 42 134 64 L124 58 L112 66 L104 56 L96 66 L94 86 Z', LF, { light: 1 }); p.s('M100 46 Q104 22 118 14 Q124 32 112 48 Z', GOLD, { drop: 0.5 }); p.curve([90, 52, 86, 66, 88, 80], 0.7, LF.d);
    p.s('M112 116 Q136 100 158 116 Q160 146 136 164 Q112 146 112 116 Z', GOLD, {}); p.s('M117 119 Q136 106 153 119 Q154 142 136 157 Q117 142 117 119 Z', p.cloth, { drop: 0, light: 0.8 }); leaf(GOLD)(p, 136, 132, 24);
    const glaive = (x: number, y: number, r: number): void => p.at(x, y, 1, r, () => { p.tube([0, 86, 0, -52], [5, 5], TAN); p.s('M-4 -48 Q-12 -76 10 -98 Q12 -70 5 -48 Z', STEEL, { light: 1 }); p.rect(-6, -52, 13, 7, GOLD, { drop: 0 }); });
    if (atk) { glaive(112, 112, 1.42); arm(p, [84, 110, 86, 128, 106, 118], DEEP, 11); hand(p, 110, 115, SK); } else { glaive(62, 104, 0); arm(p, [84, 108, 68, 122, 64, 122], DEEP, 11); hand(p, 62, 121, SK); }
  }, 0.08);
}
/** Cerf attelé à un char à claire-voie. */
export function caravan(p: Pen): void {
  const M = tone('#b98553');
  p.curve([92, 148, 112, 130, 138, 132], 2.2, WOOD.d, 0);
  p.s('M10 156 Q2 120 22 96 Q28 118 60 120 Q94 118 104 98 Q112 130 98 156 Z', TAN, { light: 0.9 }); p.s('M22 112 Q26 80 60 74 Q94 80 100 112 Q60 128 22 112 Z', p.cloth, { light: 0.9 }); p.curve([42, 78, 36, 96, 40, 116], 0.8, p.cloth.d); p.curve([78, 78, 86, 96, 82, 116], 0.8, p.cloth.d); leaf(GOLD)(p, 60, 98, 26); p.curve([16, 138, 58, 144, 102, 136], 0.8, TAN.d); for (const x of [26, 94]) leaf(LF)(p, x, 92, 18, x < 60 ? -0.6 : 0.6);
  for (const x of [32, 82]) { p.ell(x, 166, 21, 21, TAN); p.ell(x, 166, 14, 14, tone('#5f7f45'), { drop: 0 }); star(GOLD)(p, x, 166, 24); }
  for (const [a, b] of [[126, 122], [162, 166]] as const) p.tube([a + 3, 138, a + 2, 162, b, 187], [10, 7, 6], M.d);
  p.blob([112, 126, 130, 112, 156, 112, 170, 122, 168, 142, 148, 150, 124, 148, 112, 138], M, { light: 1 }); for (const [a, b] of [[120, 118], [156, 160]] as const) p.tube([a + 2, 140, a, 164, b, 187], [11, 8, 7], M); p.ell(114, 124, 7, 5, CREAM, { drop: 0 });
  p.tube([160, 126, 168, 102, 172, 88], [22, 16, 15], M, { light: 0.6 }); p.s('M160 86 Q160 72 174 73 Q190 80 195 92 Q193 101 181 99 Q165 98 160 86 Z', M, { light: 0.6 }); p.s('M162 78 Q148 74 142 64 Q158 62 168 74 Z', M); p.ell(176, 85, 2.5, 3.2, '#2b2118', { ink: 0, shade: 0, drop: 0 }); p.dot(192, 91, 2);
  p.tube([168, 74, 158, 52, 164, 28], [5, 4, 1.5], CREAM); p.tube([160, 54, 146, 46, 142, 32], [4, 3, 1.3], CREAM, { drop: 0 }); p.tube([175, 73, 182, 52, 180, 30], [5, 4, 1.5], CREAM); p.tube([182, 54, 193, 46, 194, 36], [4, 3, 1.3], CREAM, { drop: 0 });
  p.s('M120 114 Q140 106 158 112 L160 136 Q140 144 122 138 Z', p.cloth, { light: 0.8 }); leaf(LF)(p, 140, 125, 18, 1.57); p.tube([164, 116, 176, 108], [7, 7], GOLD, { drop: 0 });
}
