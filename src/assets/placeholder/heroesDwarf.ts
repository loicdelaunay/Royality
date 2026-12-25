/** Héros et gens du royaume nain : trapus, barbus, cuivre et fer. Épaules basses, tête large. */
import { CREAM, DARKWOOD, DWARF, FIRE, GOLD, IRON, LEATHER, STEEL, WOOD, tone, type Tone } from './color.ts';
import type { Pen } from './pen.ts';
import { axe, barrel, bomb, coin, coins, flame, gear, hammer, rune, shield, STAR_D } from './props.ts';
import { arm, beard, belt, hand, head, leaning, legs, pauldron, robe, slash, torso, type Mood } from './puppet.ts';

const SK = DWARF.skin, CU = DWARF.roof, G = DWARF.glow, RED = tone('#c25a28'), WHITE = tone('#e4e1d6'), JET = tone('#4a4039'), ORANGE = tone('#d9822f'), PANTS = tone('#6d5a45');
const HX = 104, HY = 86;
const face = (p: Pen, mood: Mood, b: Tone, len: number, w = 40, braid = 0): void => head(p, HX, HY, { skin: SK, mood, k: 1.06, front: () => beard(p, b, len, w, braid) });
const stand = (p: Pen, atk: boolean, leg: Tone = PANTS, boot: Tone = IRON): void => legs(p, atk, leg, boot, { y: 156, w: 18, spread: 1.25 });
const body = (p: Pen, fill: Tone): void => torso(p, fill, { w: 66, hip: 64, y: 110, h: 54 });
/** Casque nain arrondi à nasal. */
const helm = (p: Pen, t: Tone): void => { p.s('M76 86 Q72 48 104 46 Q138 48 136 78 L126 74 L106 70 L98 74 L96 92 Q82 98 76 86 Z', t, { light: 1.1 }); p.s('M74 78 Q104 64 138 74 L137 82 Q104 72 75 87 Z', GOLD, { drop: 0 }); p.dot(86, 80, 1.8, GOLD.l); p.dot(104, 74, 1.8, GOLD.l); p.dot(122, 74, 1.8, GOLD.l); };

export function breaker(p: Pen, atk: boolean): void {
  const maul = (x: number, y: number, r: number): void => p.at(x, y, 1, r, () => { p.tube([0, 66, 0, -40], [8, 8], WOOD); p.rect(-34, -72, 68, 38, IRON, { light: 1.1 }); p.rect(-41, -76, 13, 46, CU, { light: 0.8 }); p.rect(28, -76, 13, 46, CU, { light: 0.8 }); p.rect(-9, -76, 18, 46, GOLD); rune(G, 0)(p, 0, -53, 24); });
  if (!atk) maul(56, 104, -0.18);
  stand(p, atk);
  leaning(p, atk, () => {
    if (atk) slash(p, 108, 108, 86, -2.1, -0.1, 19);
    arm(p, atk ? [128, 120, 144, 118, 134, 106] : [128, 120, 144, 134, 138, 146], CU, 17, IRON); if (!atk) hand(p, 136, 149, SK, 9);
    body(p, CU); p.s('M68 146 Q98 156 130 146 L134 176 L118 170 L100 180 L82 170 L64 176 Z', p.cloth, { light: 0.8 }); belt(p, LEATHER, { y: 142, w: 66, buckle: GOLD }); for (const x of [78, 120]) p.dot(x, 126, 2.2, CU.l);
    face(p, atk ? 'fierce' : 'grim', RED, 62, 40, 14); p.tube([84, 62, 62, 54, 54, 32], [13, 10, 3], CREAM, { light: 0.8 }); p.tube([126, 60, 148, 50, 152, 28], [13, 10, 3], CREAM, { light: 0.8 }); helm(p, IRON);
    pauldron(p, 70, 120, 17, p.cloth);
    if (atk) { maul(136, 80, 0.48); hand(p, 126, 100, SK, 9); arm(p, [72, 122, 88, 130, 110, 122], CU, 17, IRON); hand(p, 116, 118, SK, 9); }
    else { arm(p, [70, 122, 54, 134, 58, 128], CU, 17, IRON); hand(p, 58, 126, SK, 9); }
  }, 0.12);
}
export function crossbowman(p: Pen, atk: boolean): void {
  const xbow = (x: number, y: number, r: number): void => p.at(x, y, 1, r, () => { p.s('M-34 -6 L40 -6 L40 5 L-10 7 L-18 20 L-34 18 Z', WOOD, { light: 0.8 }); p.tube([30, -44, 46, -24, 48, 0, 46, 24, 30, 44], [5, 9, 11, 9, 5], IRON, { light: 0.8 }); p.line('M31 -43 L6 0', 0.8, '#eadfbf', 0); p.line('M6 0 L31 43', 0.8, '#eadfbf', 0); p.tube([4, -3, 62, -3], [4, 4], STEEL, { drop: 0 }); p.s('M60 -9 L76 -3 L60 3 Z', STEEL, { drop: 0 }); p.rect(-6, -11, 10, 7, GOLD, { drop: 0 }); });
  p.at(62, 122, 1, -0.25, () => { p.rect(-13, -26, 26, 48, LEATHER, { light: 0.7 }); for (const x of [-7, 0, 7]) p.s(`M${x - 4} -28 L${x} -42 L${x + 4} -28 Z`, CREAM, { ink: 0.7, drop: 0 }); });
  stand(p, atk);
  leaning(p, atk, () => {
    arm(p, atk ? [126, 122, 138, 126, 146, 117] : [126, 122, 144, 136, 148, 134], tone('#8f7b57'), 16, LEATHER);
    body(p, p.cloth); p.line('M98 128 L98 162', 1, p.cloth.d); for (const x of [84, 114]) for (const y of [126, 138]) p.dot(x, y, 2, GOLD.l); belt(p, LEATHER, { y: 146, w: 66, buckle: GOLD });
    face(p, atk ? 'fierce' : 'smug', JET, 46, 40);
    pauldron(p, 70, 121, 15, p.cloth);
    // Bonnet de cuir et lunettes
    p.s('M76 92 Q70 50 104 48 Q138 50 134 74 Q104 62 98 74 L98 98 Q84 104 76 92 Z', LEATHER, { light: 1 }); p.s('M76 74 Q104 60 136 70 L136 77 Q104 67 77 82 Z', DARKWOOD, { drop: 0, ink: 0.7 }); for (const x of [106, 125]) { p.ell(x, 66, 9.5, 9, GOLD, { drop: 0.4 }); p.ell(x, 66, 5.8, 5.4, { b: '#a6d7dc', d: '#5fa0aa', l: '#e8fbfc' }, { drop: 0, ink: 0.7, light: 1.5 }); }
    if (atk) { xbow(124, 110, -0.02); hand(p, 148, 117, SK, 8.5); arm(p, [72, 122, 74, 142, 104, 128], tone('#8f7b57'), 16, LEATHER); hand(p, 108, 126, SK, 8.5); p.s('M202 104 L216 98 L210 107 L220 110 L208 113 L213 121 L202 114 Z', FIRE, { drop: 0, ink: 0.6 }); }
    else { xbow(126, 144, -0.32); hand(p, 150, 137, SK, 8.5); arm(p, [72, 122, 72, 146, 96, 156], tone('#8f7b57'), 16, LEATHER); hand(p, 101, 157, SK, 8.5); }
  }, 0.05);
}
export function priest(p: Pen, atk: boolean): void {
  const mal = (x: number, y: number, r: number): void => p.at(x, y, 1, r, () => { p.tube([0, 44, 0, -26], [7, 7], WOOD); p.s('M-26 -52 L26 -52 L30 -44 L30 -30 L26 -22 L-26 -22 L-30 -30 L-30 -44 Z', STEEL, { light: 1.1 }); rune(G, 1)(p, 0, -37, 25); });
  robe(p, atk, WHITE, { hem: 92, w: 66, y: 112 });
  leaning(p, atk, () => {
    if (atk) slash(p, 114, 104, 80, -1.9, 0, 17);
    arm(p, atk ? [126, 122, 144, 136, 152, 132] : [126, 122, 144, 134, 150, 128], p.cloth, 17, GOLD);
    // Tablette runique lumineuse
    const tx = atk ? 160 : 156, ty = atk ? 124 : 116; p.at(tx, ty, 1, 0.08, () => { p.poly([-17, 24, -19, -18, -10, -26, 12, -26, 19, -16, 17, 24], DWARF.wall, { light: 1 }); p.glow(0, 0, 24, G.b, 0.6); rune(G, 2)(p, -6, -4, 22); rune(G, 3)(p, 8, 4, 18); }); hand(p, tx - 6, ty + 22, SK, 9);
    p.s('M66 122 Q68 104 98 104 Q130 104 132 122 L126 178 L108 172 L98 180 L88 172 L70 178 Z', p.cloth, { light: 0.8 }); p.s('M90 112 L108 112 L110 176 L98 180 L88 175 Z', GOLD, { drop: 0.4 }); rune(G, 0)(p, 99, 160, 20); belt(p, DARKWOOD, { y: 144, w: 60, buckle: GOLD });
    face(p, atk ? 'fierce' : 'calm', WHITE, 60, 40);
    p.s('M74 104 Q62 50 102 42 Q140 42 138 76 Q124 62 106 64 Q96 70 96 88 Q96 102 104 108 Q86 114 74 104 Z', p.cloth, { light: 1 }); p.s('M96 88 Q94 68 106 62 Q124 58 138 72 L137 78 Q122 66 108 68 Q100 74 101 90 Z', GOLD, { drop: 0, ink: 0.7 }); p.s('M108 62 Q114 59 118 62 Q114 70 108 62 Z', G, { drop: 0, ink: 0.6 });
    if (atk) { mal(148, 72, 0.7); arm(p, [72, 124, 92, 126, 118, 108], p.cloth, 17, GOLD); hand(p, 123, 104, SK, 9); }
    else { mal(56, 118, -0.12); arm(p, [70, 124, 54, 140, 58, 146], p.cloth, 17, GOLD); hand(p, 60, 146, SK, 9); }
  }, 0.1);
}
export function bombardier(p: Pen, atk: boolean): void {
  const cannon = (x: number, y: number, r: number): void => p.at(x, y, 1, r, () => { p.s('M-46 -13 Q-54 0 -46 14 L34 12 L34 -11 Z', IRON, { light: 1.1 }); p.rect(28, -16, 15, 33, CU, { light: 0.8 }); p.ell(43, 0, 4.5, 13, '#241c18', { drop: 0, shade: 0 }); p.rect(-34, -15, 8, 30, GOLD, { drop: 0 }); p.rect(2, -13, 7, 26, GOLD, { drop: 0 }); });
  leaning(p, atk, () => barrel(p, 54, 126, 52, 0.05));
  stand(p, atk);
  leaning(p, atk, () => {
    arm(p, atk ? [126, 122, 142, 112, 140, 98] : [126, 122, 144, 134, 150, 128], tone('#a08a63'), 16, LEATHER);
    if (!atk) { bomb(p, 158, 108, 46); hand(p, 152, 126, SK, 9); }
    body(p, tone('#a08a63')); p.s('M78 122 L120 122 L130 172 Q98 182 68 172 Z', p.cloth, { light: 0.8 }); p.line('M80 124 L74 108', 2, p.cloth.d, 0); p.line('M118 124 L124 110', 2, p.cloth.d, 0); belt(p, LEATHER, { y: 146, w: 64, buckle: GOLD }); bomb(p, 78, 162, 19); bomb(p, 118, 162, 19);
    face(p, atk ? 'fierce' : 'merry', ORANGE, 44, 42);
    // Casque à bougie
    p.s('M74 78 Q72 46 104 44 Q138 46 136 72 L146 78 Q104 66 66 86 Z', CU, { light: 1.1 }); p.rect(100, 34, 12, 14, CREAM, { drop: 0 }); flame()(p, 106, 24, 24); p.dot(84, 68, 2, CU.l); p.dot(124, 62, 2, CU.l);
    if (atk) { cannon(120, 108, -0.1); hand(p, 138, 104, SK, 9); arm(p, [72, 124, 78, 144, 100, 126], tone('#a08a63'), 16, LEATHER); hand(p, 104, 122, SK, 9); p.at(184, 101, 0.62, 0.1, () => p.s(STAR_D, FIRE, { drop: 0, light: 1.2 })); p.at(184, 101, 0.3, 0.5, () => p.s(STAR_D, FIRE.l, { drop: 0, ink: 0, shade: 0 })); }
    else { arm(p, [70, 124, 60, 142, 74, 152], tone('#a08a63'), 16, LEATHER); hand(p, 78, 153, SK, 9); }
  }, 0.05);
}
export function collector(p: Pen): void {
  // Coffre sur le dos
  p.rect(26, 96, 52, 50, WOOD, { light: 0.8 }); p.s('M24 98 Q26 76 52 76 Q78 76 80 98 Z', WOOD, { light: 0.8 }); p.rect(24, 94, 56, 8, GOLD); p.rect(46, 92, 12, 16, GOLD); p.line('M30 120 L76 120', 0.7, WOOD.d); coin(p, 52, 130, 20);
  stand(p, false);
  arm(p, [126, 122, 142, 134, 148, 124], CREAM, 16); coins(p, 156, 112, 30); hand(p, 152, 124, SK, 9);
  body(p, p.cloth); p.line('M74 108 L88 156', 2.4, LEATHER.d, 0); belt(p, LEATHER, { y: 146, w: 66, buckle: GOLD }); face(p, 'merry', tone('#8a5a34'), 44, 40);
  p.s('M72 80 Q74 48 106 46 Q136 48 138 74 Q104 60 72 80 Z', p.cloth, { light: 1 }); p.s('M70 78 Q104 58 140 74 L138 82 Q104 68 72 86 Z', CREAM, { drop: 0, ink: 0.8 }); p.ell(104, 44, 7, 7, CREAM);
  arm(p, [70, 124, 58, 140, 72, 150], CREAM, 16); hand(p, 76, 151, SK, 9);
}
export function builder(p: Pen): void {
  stand(p, false); arm(p, [126, 122, 144, 136, 150, 132], CREAM, 16); p.at(156, 120, 1, 0.2, () => { p.poly([-18, 12, -18, -14, 18, -14, 18, 12], DWARF.wall, { light: 1 }); p.line('M-10 -4 L6 -4', 0.7, DWARF.wall.d); }); hand(p, 152, 135, SK, 9);
  body(p, CREAM); p.s('M76 120 L122 120 L130 170 Q98 180 68 170 Z', LEATHER, { light: 0.8 }); belt(p, DARKWOOD, { y: 146, w: 64, buckle: GOLD }); gear(p, 99, 164, 19); face(p, 'smug', RED, 40, 40);
  p.s('M72 80 Q72 46 104 46 Q138 46 138 72 L150 80 Q104 68 66 88 Z', p.cloth, { light: 1.1 }); p.s('M98 48 L112 48 L112 68 L98 70 Z', GOLD, { drop: 0 });
  hammer(p, 46, 110, 66, -0.25); arm(p, [70, 124, 52, 140, 50, 134], CREAM, 16); hand(p, 50, 131, SK, 9);
}
export function guard(p: Pen, atk: boolean): void {
  stand(p, atk);
  leaning(p, atk, () => {
    if (atk) slash(p, 112, 108, 78, -1.9, 0, 16);
    arm(p, [126, 122, 140, 138, 146, 142], IRON, 16); body(p, IRON); p.s('M80 108 L118 108 L124 172 L100 180 L74 172 Z', p.cloth, { light: 0.8 }); belt(p, LEATHER, { y: 146, w: 66, buckle: GOLD }); face(p, atk ? 'fierce' : 'grim', tone('#7a4d2b'), 42, 40); helm(p, IRON); p.s('M100 50 L104 30 L114 34 L112 50 Z', p.cloth, { drop: 0 });
    shield()(p, atk ? 152 : 148, 146, 56); hammer(p, atk ? 152 : 148, 142, 28);
    if (atk) { axe(p, 152, 78, 82, 0.85); arm(p, [72, 124, 94, 124, 118, 108], IRON, 16); hand(p, 123, 105, SK, 9); } else { axe(p, 52, 110, 84, -0.12); arm(p, [70, 124, 54, 138, 54, 138], IRON, 16); hand(p, 54, 136, SK, 9); }
  }, 0.1);
}
/** Bélier de bât et wagonnet de minerai. */
export function caravan(p: Pen): void {
  const M = tone('#d8cdb6');
  p.line('M96 148 L134 140', 2.6, IRON.d, 0);
  p.s('M14 108 Q22 84 40 90 Q52 74 68 86 Q88 80 100 108 Z', GOLD, { light: 1.2 }); coin(p, 44, 94, 20); coin(p, 70, 92, 20); p.poly([6, 106, 108, 106, 98, 154, 18, 154], IRON, { light: 1 }); p.rect(2, 100, 110, 11, CU, { light: 0.8 }); p.s('M40 112 L74 112 L72 146 L57 138 L42 146 Z', p.cloth, { light: 0.8 }); hammer(p, 57, 125, 22); for (const x of [16, 28, 86, 98]) p.dot(x, 106, 1.8, GOLD.l);
  for (const x of [32, 84]) { p.ell(x, 168, 19, 19, IRON, { light: 1 }); p.ell(x, 168, 8, 8, CU, { drop: 0 }); }
  for (const [a, b] of [[126, 124], [160, 164]] as const) p.tube([a + 3, 144, a + 2, 168, b, 187], [11, 9, 9], tone('#8a7c68'));
  p.blob([110, 130, 122, 112, 142, 108, 162, 112, 176, 128, 174, 148, 152, 158, 124, 156, 110, 146], M, { light: 1 }); for (const [x, y] of [[126, 128], [142, 146], [160, 132], [132, 148]] as const) p.curve([x - 6, y, x, y + 5, x + 6, y], 0.8, M.d);
  for (const [a, b] of [[120, 118], [156, 160]] as const) p.tube([a + 2, 150, a, 170, b, 188], [12, 10, 10], tone('#a89882'));
  p.s('M160 118 Q156 94 172 90 Q190 94 197 112 Q196 124 184 126 Q168 128 160 118 Z', tone('#a89882'), { light: 0.7 }); p.ell(181, 106, 2.6, 3.2, '#2b2118', { ink: 0, shade: 0, drop: 0 }); p.dot(193, 116, 1.6); p.tube([172, 94, 152, 84, 140, 100, 150, 118, 164, 112, 160, 102], [13, 12, 10, 8, 5, 2], CREAM, { light: 1 });
  p.s('M118 114 Q138 104 156 112 L158 140 Q138 148 120 142 Z', p.cloth, { light: 0.8 }); barrel(p, 138, 98, 32, 1.571);
}
