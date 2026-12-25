/** Héros et gens du royaume humain. Repère 200 × 200, sol à y = 188, regard à droite. */
import { BLUE, CREAM, DARKWOOD, GOLD, HUMAN, LEATHER, STEEL, WOOD, tone, type Tone } from './color.ts';
import type { Pen } from './pen.ts';
import { arrow, book, bow, coin, coins, hammer, sack, shield, star, sun, sword } from './props.ts';
import { arm, beard, belt, cape, hand, head, leaning, legs, pauldron, robe, slash, sparks, torso } from './puppet.ts';

const SK = HUMAN.skin, BROWN = tone('#7a4d2b'), GREY = tone('#c9c5ba'), GREEN = tone('#6f8450');

export function knight(p: Pen, atk: boolean): void {
  leaning(p, atk, () => cape(p, atk, p.cloth, { len: 68 }));
  legs(p, atk, STEEL, tone('#8d999f'));
  leaning(p, atk, () => {
    if (atk) slash(p, 122, 96, 74, -1.7, 0.3, 17);
    arm(p, atk ? [114, 108, 128, 122, 134, 128] : [114, 108, 124, 122, 130, 130], STEEL, 13);
    torso(p, STEEL, { hip: 52 }); p.s('M80 100 L116 100 L121 158 L108 164 L98 158 L88 164 L75 158 Z', p.cloth, { light: 0.7 }); sun()(p, 98, 124, 24); belt(p, LEATHER, { y: 140, buckle: GOLD });
    // Heaume ouvert, plumet
    p.s('M96 44 Q70 26 58 44 Q52 58 60 70 Q68 52 92 50 Z', p.cloth, { light: 1 }); p.curve([90, 47, 72, 42, 62, 56], 0.8, p.cloth.d);
    head(p, 104, 72, { skin: SK, mood: atk ? 'fierce' : 'calm', ear: 'none' });
    p.s('M80 88 Q74 44 104 41 Q134 43 133 66 L120 64 L104 58 L100 66 L98 92 Q88 96 80 88 Z', STEEL, { light: 1 }); p.s('M100 60 L104 38 L112 38 L114 62 L104 58 Z', GOLD, { drop: 0 }); p.dot(90, 74, 2.2, GOLD.b); p.dot(90, 84, 2.2, GOLD.b);
    shield()(p, atk ? 140 : 132, 134, 54, atk ? 0.1 : -0.04); sun(GOLD)(p, atk ? 140 : 132, 132, 25);
    pauldron(p, 80, 108, 14, STEEL);
    if (atk) { sword(p, 164, 88, 92, 1.2); arm(p, [82, 110, 100, 116, 122, 105], STEEL, 13, GOLD); hand(p, 126, 103, STEEL, 8); }
    else { sword(p, 60, 98, 92, -0.12); arm(p, [80, 110, 66, 128, 66, 138], STEEL, 13, GOLD); hand(p, 65, 140, STEEL, 8); }
  });
}
export function ranger(p: Pen, atk: boolean): void {
  leaning(p, atk, () => { cape(p, atk, p.cloth, { len: 72 }); p.at(74, 112, 1, -0.4, () => { p.rect(-8, -26, 16, 50, LEATHER, { light: 0.6 }); for (const x of [-4, 1, 5]) { p.line(`M${x} -26 L${x} -38`, 0.9, WOOD.d); p.s(`M${x - 3} -34 L${x} -44 L${x + 3} -34 Z`, CREAM, { ink: 0.6, drop: 0 }); } }); }, 0.04);
  legs(p, atk, GREEN, BROWN);
  leaning(p, atk, () => {
    if (atk) { arm(p, [112, 108, 132, 106, 152, 102], GREEN, 13, LEATHER); }
    else { bow(p, 138, 120, 104, 0.06); arm(p, [113, 108, 126, 120, 141, 122], GREEN, 13, LEATHER); hand(p, 144, 121, SK); }
    torso(p, GREEN, { hip: 50 }); p.s('M78 104 L90 98 L120 148 L108 152 Z', LEATHER, { ink: 0.8, drop: 0.5 }); belt(p, LEATHER, { y: 138, buckle: GOLD });
    head(p, 104, 73, { skin: SK, mood: atk ? 'fierce' : 'smug', ear: 'none', blush: false, front: () => { for (let i = 0; i < 9; i++) p.dot(2 + i * 2.6, 20 + (i % 3) * 2, 0.9, BROWN.d); } });
    // Capuche
    p.s('M76 100 Q66 60 84 44 Q104 32 126 46 Q116 48 108 56 Q98 66 98 82 Q98 94 104 102 Q88 108 76 100 Z', p.cloth, { light: 1 }); p.s('M100 60 Q106 50 124 47 Q120 58 112 60 Q106 58 100 60 Z', BROWN, { ink: 0.7, drop: 0 }); p.s('M80 46 Q66 40 56 48 Q64 58 74 58 Z', p.cloth, { drop: 0 });
    if (atk) { bow(p, 158, 102, 110, 0); p.line('M142 48 L100 102 L142 156', 0.7, '#d9cba6', 0); arrow(p, 134, 102, 84, 1.571); hand(p, 160, 102, SK); arm(p, [84, 108, 72, 92, 98, 100], GREEN, 13, LEATHER); hand(p, 101, 101, SK); }
    else { arm(p, [82, 108, 74, 126, 82, 142], GREEN, 13, LEATHER); hand(p, 83, 144, SK); }
  }, 0.03);
}
export function cleric(p: Pen, atk: boolean): void {
  const RB: Tone = CREAM;
  leaning(p, atk, () => p.ell(102, 66, 41, 41, GOLD, { light: 1.2 }));
  robe(p, atk, RB, { hem: 80, w: 48 });
  leaning(p, atk, () => {
    if (atk) slash(p, 118, 98, 72, -1.9, 0.1, 17);
    arm(p, atk ? [114, 110, 130, 130, 140, 136] : [114, 110, 126, 126, 132, 130], RB, 15, GOLD); book(tone('#a5452f'))(p, atk ? 146 : 138, atk ? 130 : 126, 38, 0.1); hand(p, atk ? 142 : 134, atk ? 142 : 138, SK);
    p.s('M84 102 L98 118 L112 102 L120 106 L108 126 L112 172 L98 176 L96 130 L88 176 L74 170 L84 126 L77 106 Z', p.cloth, { light: 0.7 }); sun()(p, 97, 128, 20); p.line('M76 164 L86 168', 1.4, GOLD.b, 0); p.line('M98 168 L111 165', 1.4, GOLD.b, 0);
    head(p, 104, 74, { skin: SK, mood: atk ? 'fierce' : 'merry', ear: 'none' });
    // Guimpe
    p.s('M78 98 Q66 40 104 38 Q134 40 132 66 Q122 52 104 54 Q92 58 92 76 Q92 92 104 101 Q90 110 78 98 Z', p.cloth, { light: 0.9 }); p.s('M84 62 Q88 48 106 46 Q124 46 131 62 Q120 52 104 54 Q92 56 84 62 Z', CREAM, { ink: 0.8, drop: 0 });
    const mace = (x: number, y: number, r: number): void => p.at(x, y, 1, r, () => { p.tube([0, 40, 0, -22], [6, 6], WOOD); for (let i = 0; i < 8; i++) p.at(0, -34, 1, (i * Math.PI) / 4, () => p.s('M-5 -12 L0 -23 L5 -12 Z', GOLD, { drop: 0, ink: 0.8 })); p.ell(0, -34, 15, 15, GOLD, { light: 1.2 }); });
    if (atk) { mace(152, 88, 1.15); arm(p, [82, 112, 100, 116, 124, 101], RB, 15, GOLD); hand(p, 128, 99, SK); }
    else { mace(66, 116, -0.1); arm(p, [80, 112, 66, 130, 68, 140], RB, 15, GOLD); hand(p, 69, 142, SK); }
  });
}
export function mage(p: Pen, atk: boolean): void {
  const orb: Tone = { b: '#7fd0e8', d: '#3f94bb', l: '#e6fbff' }, HAT = BLUE;
  if (!atk) { p.tube([146, 188, 144, 120, 146, 52], [7, 6, 7], WOOD); p.s('M130 40 Q126 62 146 62 Q166 62 162 40 L156 48 Q146 56 136 48 Z', WOOD); p.ell(146, 36, 13, 13, orb, { light: 1.4 }); }
  robe(p, atk, p.cloth, { hem: 78, w: 42 });
  leaning(p, atk, () => {
    arm(p, atk ? [112, 110, 134, 104, 150, 98] : [112, 110, 128, 122, 142, 122], p.cloth, 15, GOLD);
    hand(p, atk ? 155 : 145, atk ? 96 : 121, SK);
    if (atk) { p.glow(172, 92, 30, '#bff2ff', 0.8); star({ b: '#a9ecfb', d: '#5fb9d6', l: '#ffffff' })(p, 172, 90, 46, 0.2); star({ b: '#ffffff', d: '#d5f3fa', l: '#ffffff' })(p, 172, 90, 22); }
    belt(p, LEATHER, { y: 134, w: 46, buckle: GOLD }); star()(p, 84, 166, 14); star()(p, 112, 160, 11); star()(p, 98, 176, 9);
    head(p, 104, 76, { skin: SK, mood: atk ? 'fierce' : 'calm', front: () => beard(p, GREY, 58, 30) });
    // Grand chapeau étoilé
    p.s('M64 66 Q84 54 92 34 Q88 14 56 10 Q92 0 112 14 Q122 28 124 50 Q140 54 150 60 Q134 72 104 68 Q80 70 64 66 Z', HAT, { light: 1 }); p.s('M88 48 Q106 56 124 48 L126 57 Q106 65 84 57 Z', GOLD, { drop: 0 }); star()(p, 104, 34, 17); star()(p, 78, 13, 8);
    p.s('M98 66 Q104 62 111 66 Q104 72 98 66 Z', GREY, { ink: 0.7, drop: 0 }); p.s('M116 65 Q122 61 128 65 Q122 71 116 65 Z', GREY, { ink: 0.7, drop: 0 });
    if (atk) { p.at(70, 92, 1, -0.55, () => { p.tube([0, 72, 0, -44], [7, 6], WOOD); p.ell(0, -54, 13, 13, orb, { light: 1.4 }); }); arm(p, [82, 110, 66, 108, 62, 98], p.cloth, 15, GOLD); hand(p, 62, 95, SK); sparks(p, 172, 90, 27, 36, 9, '#4fb0d0', 1.6); }
    else { arm(p, [82, 110, 74, 128, 88, 140], p.cloth, 15, GOLD); hand(p, 92, 141, SK); }
  }, 0.06);
}
export function collector(p: Pen): void {
  legs(p, false, tone('#8f7a58'), BROWN);
  arm(p, [114, 112, 126, 124, 132, 118], CREAM, 13); coins(p, 142, 108, 26); hand(p, 138, 118, SK);
  torso(p, p.cloth, { w: 50, hip: 58, h: 50 }); for (const y of [114, 124, 134]) p.dot(112, y, 2, GOLD.b); belt(p, LEATHER, { y: 140, w: 58, buckle: GOLD });
  head(p, 104, 76, { skin: SK, mood: 'merry', front: () => p.s('M12 10 Q0 6 -8 16 Q2 20 12 15 Q22 20 31 13 Q24 6 12 10 Z', BROWN, { ink: 0.8, drop: 0.4 }) });
  p.s('M76 62 Q74 42 104 40 Q132 42 134 56 L140 62 Q110 54 76 62 Z', p.cloth, { light: 0.9 }); p.tube([84, 48, 66, 34, 54, 36], [7, 6, 1], CREAM, { drop: 0 });
  // Sacoche de l'impôt
  p.line('M112 104 L72 148', 2.2, DARKWOOD.b, 0); p.s('M44 142 Q46 134 72 134 Q96 134 98 142 L100 176 Q72 186 42 176 Z', LEATHER, { light: 0.9 }); p.s('M44 140 Q72 130 98 140 L94 158 Q72 168 48 158 Z', LEATHER, { light: 0.8 }); coin(p, 71, 158, 20); p.s('M52 136 Q60 122 72 126 Q84 120 92 136 Q72 130 52 136 Z', GOLD, { ink: 0.8, drop: 0 });
  arm(p, [82, 112, 70, 126, 78, 136], CREAM, 13); hand(p, 80, 137, SK);
}
export function builder(p: Pen): void {
  legs(p, false, tone('#7b6a4d'), BROWN);
  p.at(136, 128, 1, 1.45, () => p.rect(-6, -34, 12, 74, WOOD, { light: 0.6 })); arm(p, [114, 112, 126, 126, 132, 128], CREAM, 14); hand(p, 134, 126, SK);
  torso(p, CREAM, { w: 48, hip: 52 }); p.s('M84 116 L112 116 L120 160 Q98 168 76 160 Z', LEATHER, { light: 0.7 }); p.line('M86 116 L82 100', 1.5, LEATHER.d, 0); p.line('M110 116 L114 100', 1.5, LEATHER.d, 0); p.rect(88, 138, 20, 14, LEATHER, { ink: 0.7, drop: 0 });
  head(p, 104, 76, { skin: SK, mood: 'smug', front: () => p.s('M-14 8 Q2 14 14 12 Q24 12 27 6 Q28 26 8 28 Q-12 26 -14 8 Z', BROWN, { ink: 0.8, drop: 0.3 }) }); p.curve([108, 94, 116, 95, 123, 91], 1.2);
  p.s('M76 60 Q78 38 106 38 Q132 40 132 56 L148 62 Q132 66 104 62 Q84 62 76 60 Z', p.cloth, { light: 0.9 });
  hammer(p, 58, 104, 62, -0.3); arm(p, [82, 112, 66, 126, 64, 122], CREAM, 14); hand(p, 64, 120, SK, 8);
}
export function guard(p: Pen, atk: boolean): void {
  legs(p, atk, tone('#7a7f88'), BROWN);
  leaning(p, atk, () => {
    arm(p, [114, 110, 126, 124, 132, 130], tone('#8d939b'), 13);
    torso(p, p.cloth, { w: 48, hip: 54 }); p.line('M98 100 L98 156', 1, p.cloth.d); belt(p, LEATHER, { y: 138, w: 52, buckle: GOLD });
    head(p, 104, 76, { skin: SK, mood: atk ? 'fierce' : 'grim', ear: 'none' }); p.s('M76 88 Q72 44 104 42 Q136 44 134 66 L144 68 Q140 74 128 70 L104 64 L98 70 L96 92 Q84 96 76 88 Z', STEEL, { light: 1 }); p.rect(100, 40, 8, 24, STEEL.d, { ink: 0.6, shade: 0, drop: 0 });
    shield()(p, atk ? 138 : 134, 136, 46); star()(p, atk ? 138 : 134, 134, 20);
    const spear = (x: number, y: number, r: number): void => p.at(x, y, 1, r, () => { p.tube([0, 86, 0, -62], [5, 5], WOOD); p.s('M0 -92 L9 -66 L0 -58 L-9 -66 Z', STEEL, { light: 0.8 }); });
    if (atk) { spear(124, 116, 1.45); arm(p, [82, 110, 84, 130, 104, 121], tone('#8d939b'), 13); hand(p, 108, 119, SK); } else { spear(62, 104, 0); arm(p, [80, 110, 64, 126, 62, 128], tone('#8d939b'), 13); hand(p, 62, 126, SK); }
  }, 0.08);
}
/** Mule et chariot bâché. */
export function caravan(p: Pen): void {
  const M = tone('#a48a6c');
  p.line('M96 150 L142 134', 2, WOOD.d, 0);
  p.s('M12 134 Q10 76 56 74 Q102 76 102 134 Z', CREAM, { light: 1 }); p.curve([34, 132, 30, 100, 44, 80], 0.9, CREAM.d); p.curve([78, 132, 82, 100, 70, 80], 0.9, CREAM.d); p.s('M44 134 Q40 90 57 76 Q74 90 70 134 Z', p.cloth, { drop: 0.5, light: 0.6 }); coin(p, 57, 108, 24);
  p.s('M8 130 L106 130 L100 158 L14 158 Z', WOOD, { light: 0.8 }); p.line('M12 144 L102 144', 0.8, WOOD.d); for (const x of [30, 84]) { p.ell(x, 166, 21, 21, WOOD); p.ell(x, 166, 14, 14, tone('#5b4634'), { drop: 0 }); for (let i = 0; i < 4; i++) p.at(x, 166, 1, (i * Math.PI) / 4, () => p.line('M0 -15 L0 15', 1.6, WOOD.l, 0)); p.ell(x, 166, 5, 5, GOLD, { drop: 0 }); }
  for (const [a, b] of [[128, 126], [164, 168]] as const) p.tube([a + 2, 142, a + 1, 164, b, 186], [11, 9, 9], M.d);
  p.blob([116, 128, 132, 114, 158, 116, 172, 126, 170, 146, 150, 154, 126, 152, 115, 142], M, { light: 1 }); for (const [a, b] of [[122, 120], [158, 160]] as const) p.tube([a + 2, 144, a, 166, b, 187], [12, 10, 10], M);
  p.tube([160, 130, 170, 108, 176, 94], [24, 18, 16], M, { light: 0.6 }); p.s('M164 92 Q166 78 178 80 Q196 88 197 102 Q194 111 182 108 Q168 106 164 92 Z', M, { light: 0.6 }); p.s('M166 84 Q152 62 158 56 Q170 62 174 80 Z', M); p.s('M174 82 Q168 60 176 55 Q184 64 181 82 Z', M); p.ell(181, 92, 2.6, 3.4, '#2b2118', { ink: 0, shade: 0, drop: 0 }); p.dot(192, 101, 1.5); p.line('M168 92 L194 97', 1.3, LEATHER.d, 0);
  p.s('M124 118 Q142 112 158 118 L160 140 Q142 146 124 140 Z', p.cloth, { light: 0.8 }); sack(p, 140, 112, 30); p.curve([116, 130, 106, 138, 108, 154], 1.8, M.d);
}
