/** Héros et gens du royaume mort-vivant : os, lueurs vertes, étoffes en lambeaux. */
import { BONE, DARKWOOD, GOLD, INK, IRON, LEATHER, SPECTRE, UNDEAD, WOOD, tone, type Tone } from './color.ts';
import type { Pen } from './pen.ts';
import { bone, coin, coins, flame, hammer, lantern, skull, wisp } from './props.ts';
import { arm, belt, cape, hand, head, leaning, legs, pauldron, robe, skullHead, slash, torso } from './puppet.ts';

const SK = UNDEAD.skin, G = SPECTRE, DK: Tone = { b: '#4b545c', d: '#30373d', l: '#7f8b93' }, HOOD: Tone = { b: '#3c4a50', d: '#28343a', l: '#607279' };
const FLAT = { ink: 0, shade: 0, drop: 0 } as const;
const GFLAME = flame({ b: G.b, d: G.d, l: G.l });
/** Main de squelette : paume et doigts d'os. */
const claw = (p: Pen, x: number, y: number, r = 0, k = 1, t: Tone = BONE): void => p.at(x, y, k, r, () => { for (const a of [-0.5, 0, 0.5]) p.at(0, 0, 1, a, () => p.tube([0, -2, 1, -9, -1, -16], [5, 4, 1.5], t, { drop: 0, ink: 0.8 })); p.ell(0, 0, 6, 6, t, { drop: 0, ink: 0.9 }); });

export function deathknight(p: Pen, atk: boolean): void {
  const great = (x: number, y: number, r: number): void => p.at(x, y, 1, r, () => {
    p.s('M-10 -8 L-11 -74 L-15 -80 L-8 -88 L0 -106 L8 -88 L15 -80 L11 -74 L10 -8 Z', DK, { light: 1.4 }); p.s('M-3 -12 L-3 -78 L0 -86 L3 -78 L3 -12 Z', G, { ink: 0.5, drop: 0, shade: 0.5 }); p.glow(0, -48, 30, G.b, 0.35);
    p.s('M-26 -14 Q-20 -2 0 -4 Q20 -2 26 -14 L22 0 Q0 8 -22 0 Z', BONE, { drop: 0 }); p.tube([0, 2, 0, 26], [7, 7], LEATHER, { drop: 0 }); skull(p, 0, 30, 14);
  });
  leaning(p, atk, () => cape(p, atk, p.cloth, { len: 84, torn: true, x: 94 }));
  legs(p, atk, DK, IRON, { w: 17, spread: 1.15 });
  leaning(p, atk, () => {
    if (atk) slash(p, 116, 96, 80, -1.8, 0.2, 18, G.l);
    arm(p, atk ? [116, 108, 132, 116, 134, 108] : [116, 108, 130, 122, 126, 130], DK, 15, IRON);
    torso(p, DK, { w: 52, hip: 50, light: 1 }); skull(p, 100, 122, 24); p.s('M78 142 L120 142 L124 168 L114 160 L106 172 L98 160 L90 172 L84 160 L72 168 Z', p.cloth, { light: 0.7 }); belt(p, LEATHER, { y: 138, w: 50, buckle: BONE });
    // Heaume cornu, regard vert
    p.tube([84, 56, 64, 46, 60, 22], [13, 9, 2], BONE, { light: 0.8 }); p.tube([124, 54, 144, 44, 146, 20], [13, 9, 2], BONE, { light: 0.8 });
    p.s('M77 76 Q74 40 106 38 Q138 42 136 74 L132 96 L118 102 L112 90 L104 104 Q84 100 77 76 Z', DK, { light: 1.2 }); p.s('M98 70 L118 76 L118 84 Q104 84 98 70 Z', G.b, FLAT); p.s('M124 77 L135 70 L134 81 L124 84 Z', G.b, FLAT); p.glow(118, 77, 22, G.b, 0.45); p.s('M108 40 L116 40 L124 78 L118 90 L112 78 Z', IRON, { drop: 0 });
    pauldron(p, 78, 106, 17, DK); p.poly([68, 98, 62, 80, 76, 92], BONE, { drop: 0 }); p.poly([80, 92, 82, 76, 90, 94], BONE, { drop: 0 }); pauldron(p, 122, 106, 13, DK);
    if (atk) { great(136, 92, 0.72); hand(p, 134, 98, DK, 8); arm(p, [80, 112, 98, 122, 116, 112], DK, 15, IRON); hand(p, 122, 108, DK, 8); }
    else { great(134, 128, 0.52); hand(p, 131, 133, DK, 8); arm(p, [80, 112, 72, 132, 104, 144], DK, 15, IRON); hand(p, 111, 143, DK, 8); }
  }, 0.11);
}
export function ghoul(p: Pen, atk: boolean): void {
  const P: Tone = { b: '#9db391', d: '#6f8767', l: '#c5d6b6' }, NAIL = tone('#4c4a3f');
  const paw = (x: number, y: number, r: number): void => p.at(x, y, 1, r, () => { for (const a of [-0.55, -0.1, 0.35]) p.at(0, 0, 1, a, () => p.s('M-4 -3 Q-5 -16 2 -26 Q5 -14 4 -3 Z', NAIL, { drop: 0, ink: 0.8 })); p.ell(0, 0, 9, 8.5, P, { drop: 0 }); });
  const f = atk ? 10 : 0;
  // Dos voûté, jambes repliées
  p.tube([92, 142, 74 - f, 150, 80 - f, 180], [18, 14, 10], P); p.s(`M${70 - f} 178 L${90 - f} 176 L${102 - f} 188 L${66 - f} 188 Z`, P, { drop: 0 }); p.tube([106, 142, 122 + f, 152, 116 + f, 180], [18, 14, 10], P); p.s(`M${108 + f} 178 L${126 + f} 176 L${138 + f} 188 L${104 + f} 188 Z`, P, { drop: 0 });
  arm(p, atk ? [122, 110, 144, 92, 156, 78] : [124, 112, 144, 124, 148, 144], P, 13); paw(atk ? 159 : 149, atk ? 73 : 150, atk ? 0.75 : 2.7);
  p.s(`M74 152 Q50 118 72 92 Q92 74 122 88 Q136 100 128 122 Q122 144 112 156 Z`, P, { light: 1.1 }); for (const [x, y] of [[66, 106], [74, 94], [88, 85]] as const) p.poly([x - 5, y + 2, x - 8, y - 9, x + 4, y - 4], BONE, { drop: 0, ink: 0.8 });
  for (const y of [112, 122, 132]) p.curve([96, y, 108, y + 4, 121, y - 1], 0.9, P.d); p.s('M70 138 Q94 150 122 140 L128 160 L118 154 L112 172 L102 158 L92 174 L84 158 L74 168 L66 156 Z', p.cloth, { light: 0.8 }); p.tube([74, 96, 98, 118, 122, 134], [8, 8, 8], tone('#d9cfb0'), { drop: 0.4, ink: 0.8 });
  // Tête en avant, gueule béante
  p.at(atk ? 134 : 130, atk ? 86 : 90, 1.02, atk ? -0.08 : 0.06, () => {
    p.s('M-16 -8 Q-34 -22 -42 -40 Q-22 -34 -8 -22 Z', P, { light: 0.8 }); p.s('M-24 -4 Q-24 -30 4 -30 Q30 -28 31 -4 L33 8 L24 10 L20 26 Q6 32 -6 24 Q-22 18 -24 -4 Z', P, { light: 1 });
    p.s(atk ? 'M0 6 L33 4 Q32 14 25 18 L20 28 Q6 30 -2 20 Z' : 'M2 8 L32 7 Q30 18 20 20 Q8 22 2 8 Z', '#4a1d18', { ink: 0.9, shade: 0, drop: 0 }); for (let i = 0; i < 4; i++) p.poly([4 + i * 7, 6.5, 10 + i * 7, 6, 7.5 + i * 7, 13], BONE, { drop: 0, ink: 0.5 }); for (let i = 0; i < 3; i++) p.poly([5 + i * 6, atk ? 25 : 19, 11 + i * 6, atk ? 25 : 19, 8 + i * 6, atk ? 18 : 14], BONE, { drop: 0, ink: 0.5 });
    p.ell(8, -8, 7.5, 7, '#fff3a6', { ink: 0.9, shade: 0, drop: 0 }); p.ell(24, -8, 6, 6.4, '#fff3a6', { ink: 0.9, shade: 0, drop: 0 }); p.dot(10, -7, 2.4); p.dot(25, -7, 2.2); p.line('M-4 -20 L14 -14', 1.8); p.line('M19 -14 L32 -19', 1.8); p.line('M17 1 L19 3', 1.4); p.line('M23 1 L22 3', 1.4); p.curve([-14, 6, -8, 10, -10, 16], 0.8, P.d);
  });
  arm(p, atk ? [82, 114, 100, 126, 134, 118] : [80, 112, 60, 130, 70, 152], P, 14); paw(atk ? 141 : 73, atk ? 116 : 158, atk ? 1.25 : 2.9);
  if (atk) { p.curve([170, 96, 186, 112, 188, 134], 1.8, BONE.d); p.curve([178, 90, 194, 108, 196, 126], 1.5, BONE.d); }
}
export function necromancer(p: Pen, atk: boolean): void {
  const st = (x: number, y: number, r: number): void => p.at(x, y, 1, r, () => { p.tube([0, 76, 3, 30, -2, -10, 1, -46], [6, 7, 7, 8], DARKWOOD); p.tube([0, -44, -15, -52, -16, -68], [6, 4, 1.5], BONE, { drop: 0 }); p.tube([1, -44, 16, -52, 17, -68], [6, 4, 1.5], BONE, { drop: 0 }); GFLAME(p, 1, -78, 34); skull(p, 1, -58, 26); });
  if (!atk) st(146, 112, 0.03);
  leaning(p, atk, () => cape(p, atk, HOOD, { len: 80, torn: true, x: 92 }));
  robe(p, atk, HOOD, { hem: 76, w: 44 });
  leaning(p, atk, () => {
    p.s('M88 102 L112 102 L118 178 L108 170 L100 182 L92 170 L82 176 Z', p.cloth, { light: 0.7 }); p.line('M96 112 L95 168', 0.8, p.cloth.d); for (const y of [124, 136]) p.tube([82, y, 100, y + 5, 118, y], [4, 5, 4], BONE, { drop: 0.4, ink: 0.8 }); skull(p, 100, 152, 17);
    if (atk) { st(142, 100, 0.62); arm(p, [112, 110, 128, 120, 136, 110], HOOD, 15, p.cloth); claw(p, 139, 106, 0.4); } else { arm(p, [112, 110, 130, 122, 140, 114], HOOD, 15, p.cloth); claw(p, 146, 111, -0.2); }
    skullHead(p, 105, 74, 0.98, BONE, G.b);
    // Capuchon pointu
    p.s('M74 108 Q60 54 96 36 Q108 28 122 34 Q136 44 136 62 Q124 48 108 52 Q94 60 94 78 Q94 94 104 102 Q92 114 74 108 Z', HOOD, { light: 1.1 }); p.s('M94 78 Q93 58 108 51 Q124 48 136 62 L136 68 Q122 55 110 58 Q99 64 100 80 Q101 92 106 99 L103 103 Q94 94 94 78 Z', p.cloth, { drop: 0, ink: 0.7 }); p.s('M96 37 Q80 24 66 30 Q74 42 86 44 Z', HOOD, { drop: 0 });
    p.s('M70 112 Q78 98 98 104 Q120 98 128 112 Q112 122 98 118 Q84 122 70 112 Z', p.cloth, { light: 0.8 }); p.ell(100, 111, 6, 6, G, { drop: 0, light: 1.4 });
    if (atk) { arm(p, [82, 112, 66, 104, 56, 90], HOOD, 15, p.cloth); claw(p, 53, 84, -0.4, 1.1); GFLAME(p, 48, 58, 30); } else { arm(p, [82, 112, 72, 130, 82, 142], HOOD, 15, p.cloth); claw(p, 87, 145, 1.8); }
  }, 0.07);
}
export function banshee(p: Pen, atk: boolean): void {
  const D: Tone = { b: '#cfeedd', d: '#8fc6ab', l: '#f4fff8' }, HAIR: Tone = { b: '#e9f3e6', d: '#a9c9b6', l: '#ffffff' };
  const f = atk ? 14 : 0;
  // Chevelure flottante
  p.s(`M112 40 Q74 30 64 62 Q${46 - f} 72 ${26 - f * 0.6} ${62 - f} Q${34 - f} 82 ${50 - f} 86 Q${36 - f} 98 ${22 - f * 0.4} 98 Q${40 - f} 114 ${58 - f * 0.6} 104 Q${56 - f} 120 ${44 - f} 130 Q74 132 86 104 L112 74 Z`, HAIR, { light: 1 }); p.curve([90, 56, 70, 72, 50 - f, 74], 0.8, HAIR.d); p.curve([88, 76, 72, 92, 48 - f, 98], 0.8, HAIR.d);
  arm(p, atk ? [114, 106, 134, 92, 152, 78] : [114, 108, 132, 118, 142, 108], D, 11); claw(p, atk ? 157 : 146, atk ? 73 : 103, atk ? 0.9 : 0.4, 0.95, SK);
  // Robe effilochée sans jambes
  p.s(`M82 100 Q98 92 116 100 Q124 128 ${132 - f} 150 Q${128 - f} 162 ${118 - f} 156 Q${122 - f} 172 ${108 - f * 1.4} 170 Q${106 - f * 1.6} 186 ${90 - f * 1.8} 180 Q${72 - f * 1.8} 190 ${58 - f * 1.4} 178 Q${72 - f} 176 74 164 Q${62 - f * 0.4} 166 62 154 Q74 146 82 100 Z`, D, { light: 1.1 });
  p.s(`M80 104 Q98 116 118 104 L124 132 L116 128 L112 146 L102 132 L94 150 L86 132 L76 138 Z`, p.cloth, { light: 0.8 }); p.curve([94, 150, 88 - f * 0.4, 164, 78 - f, 176], 0.9, D.d); p.curve([110, 146, 108 - f * 0.5, 158, 102 - f, 168], 0.9, D.d);
  p.s('M78 100 Q98 88 120 100 Q112 112 98 112 Q84 112 78 100 Z', p.cloth, { drop: 0.5 }); p.ell(100, 106, 5, 5, G, { drop: 0, light: 1.4 });
  p.at(106, 72, 0.98, atk ? 0.05 : 0, () => {
    p.s('M-22 -6 Q-22 -28 2 -28 Q26 -27 26 -4 Q27 12 18 24 Q10 32 2 26 Q-18 20 -22 -6 Z', '#d9ead9', { light: 0.8 });
    for (const x of [5, 19]) { p.ell(x, -2, 5.6, 7, '#2c4a40', FLAT); p.dot(x + 0.6, -1, 2.7, G.b); } p.line('M-2 -15 L9 -11', 1.3); p.line('M15 -11 L25 -15', 1.3);
    p.ell(13, 16, atk ? 6.6 : 4, atk ? 9 : 5.2, '#2c4a40', { ink: 0.7, shade: 0, drop: 0 });
  });
  p.s('M82 80 Q76 40 108 38 Q136 42 133 62 Q122 52 112 52 Q98 56 95 68 Q92 80 86 90 Z', HAIR, { light: 1 }); p.s('M84 62 Q104 44 134 58 L134 63 Q106 50 86 68 Z', p.cloth, { drop: 0, ink: 0.7 });
  arm(p, atk ? [84, 108, 74, 126, 100, 132] : [84, 108, 72, 124, 82, 136], D, 11); claw(p, atk ? 106 : 85, atk ? 131 : 141, atk ? 1.4 : 2.4, 0.95, SK);
  if (atk) for (const [r, w] of [[34, 2.4], [48, 2], [62, 1.5]] as const) { const v: number[] = []; for (let i = -3; i <= 3; i++) { const a = i * 0.2; v.push(128 + Math.cos(a) * r, 90 + Math.sin(a) * r); } p.curve(v, w, G.d); }
  else wisp(p, 146, 176, 24, G, 1);
}
export function collector(p: Pen): void {
  legs(p, false, BONE, IRON, { w: 9 });
  // Cercueil-tirelire porté sur le dos
  p.at(52, 124, 1, -0.16, () => { p.poly([-15, -42, 13, -42, 25, -18, 15, 42, -16, 42, -26, -18], DARKWOOD, { light: 0.8 }); p.poly([-9, -33, 8, -33, 16, -16, 9, 33, -10, 33, -17, -16], WOOD, { drop: 0, light: 0.6 }); coin(p, 0, -6, 24); p.s('M-13 -44 Q-6 -56 0 -48 Q8 -58 12 -44 Z', GOLD, { drop: 0 }); });
  arm(p, [114, 110, 126, 122, 134, 116], HOOD, 11); coins(p, 142, 104, 26); claw(p, 138, 116, 0);
  torso(p, p.cloth, { w: 42, hip: 50, h: 50 }); p.s('M92 102 L106 102 L106 150 L92 150 Z', HOOD, { drop: 0, ink: 0.7 }); for (const y of [112, 124, 136]) p.dot(99, y, 2, BONE.b); belt(p, LEATHER, { y: 138, w: 46, buckle: GOLD }); p.line('M82 102 L74 142', 2, LEATHER.d, 0);
  skullHead(p, 105, 74, 0.96, BONE, G.b); p.s('M78 54 L136 54 L142 61 L72 61 Z', HOOD); p.s('M84 54 L88 22 L126 22 L130 54 Z', HOOD, { light: 1 }); p.rect(85, 44, 44, 9, p.cloth, { drop: 0 });
  arm(p, [82, 110, 70, 126, 84, 134], HOOD, 11); claw(p, 88, 135, 1.6);
}
export function builder(p: Pen): void {
  legs(p, false, tone('#6b6a58'), DARKWOOD, { w: 13 }); arm(p, [114, 110, 128, 122, 136, 124], SK, 11); p.at(144, 118, 1, 1.4, () => bone(p, 0, 0, 74)); hand(p, 138, 124, SK);
  torso(p, tone('#8f8d78'), { w: 44, hip: 50 }); p.s('M82 114 L114 114 L122 156 L112 152 L104 164 L94 152 L84 162 L74 154 Z', p.cloth, { light: 0.7 }); p.line('M84 114 L82 100', 1.5, p.cloth.d, 0); p.line('M112 114 L114 100', 1.5, p.cloth.d, 0);
  head(p, 105, 76, { skin: SK, mood: 'grim', blush: false }); for (const [x, y] of [[92, 88], [122, 56]] as const) { p.line(`M${x - 6} ${y} L${x + 6} ${y + 1}`, 0.9); p.line(`M${x - 3} ${y - 3} L${x - 3} ${y + 4}`, 0.7); p.line(`M${x + 2} ${y - 3} L${x + 2} ${y + 4}`, 0.7); }
  p.s('M78 62 Q78 42 106 42 Q132 42 134 58 L144 64 Q108 56 74 70 Z', p.cloth, { light: 0.9 }); lantern(G)(p, 74, 154, 26);
  hammer(p, 58, 102, 62, -0.3); arm(p, [82, 112, 66, 126, 64, 121], SK, 11); hand(p, 64, 119, SK, 8);
}
export function guard(p: Pen, atk: boolean): void {
  legs(p, atk, BONE, IRON, { w: 9 });
  leaning(p, atk, () => {
    arm(p, [114, 110, 126, 124, 132, 130], BONE, 8);
    torso(p, DK, { w: 44, hip: 48, h: 50, light: 1 }); p.s('M84 102 L112 102 L118 166 L108 158 L100 170 L92 158 L80 166 Z', p.cloth, { light: 0.7 }); belt(p, LEATHER, { y: 136, w: 46, buckle: BONE });
    skullHead(p, 105, 74, 0.96, BONE, G.b); p.s('M76 82 Q72 42 106 40 Q138 42 136 64 L128 62 Q110 56 98 66 L96 84 Q84 90 76 82 Z', IRON, { light: 1 }); p.poly([98, 42, 106, 18, 114, 42], IRON, { drop: 0 });
    p.ell(atk ? 142 : 136, 136, 23, 25, IRON, { light: 1 }); p.ell(atk ? 142 : 136, 136, 17, 19, p.cloth, { drop: 0 }); skull(p, atk ? 142 : 136, 136, 23);
    const scythe = (x: number, y: number, r: number): void => p.at(x, y, 1, r, () => { p.tube([0, 86, 2, 10, -1, -66], [5, 5, 5], DARKWOOD); p.s('M-4 -70 Q32 -84 50 -46 Q26 -62 -3 -56 Z', tone('#b9c5c4'), { light: 1 }); p.rect(-6, -72, 11, 16, IRON, { drop: 0 }); });
    if (atk) { slash(p, 116, 104, 74, -1.6, 0.2, 14); scythe(126, 104, 0.8); arm(p, [82, 112, 90, 128, 108, 118], BONE, 8); claw(p, 112, 117, 1.1); } else { scythe(62, 104, 0); arm(p, [82, 110, 66, 124, 63, 124], BONE, 8); claw(p, 62, 122, 0.3); }
  }, 0.08);
}
/** Cheval squelette et corbillard. */
export function caravan(p: Pen): void {
  p.curve([98, 148, 118, 136, 138, 134], 2.2, DARKWOOD.b, 0);
  p.s('M10 92 L16 70 L34 78 L56 60 L78 78 L96 70 L102 92 Z', HOOD, { light: 1 }); p.poly([14, 92, 98, 92, 96, 146, 16, 146], DK, { light: 0.8 }); p.poly([34, 106, 78, 104, 86, 118, 78, 138, 34, 140, 26, 120], WOOD, { light: 0.8 }); coin(p, 56, 122, 24); p.s('M12 92 L100 92 L102 108 L94 101 L86 110 L76 101 L66 110 L56 101 L46 110 L36 101 L26 110 L18 101 L10 108 Z', p.cloth, { light: 0.8 }); lantern(G)(p, 104, 100, 28); skull(p, 56, 72, 20); p.poly([8, 144, 104, 144, 98, 158, 14, 158], DARKWOOD);
  for (const x of [30, 82]) { p.ell(x, 166, 21, 21, DARKWOOD); p.ell(x, 166, 14, 14, tone('#30383a'), { drop: 0 }); for (let i = 0; i < 4; i++) p.at(x, 166, 1, (i * Math.PI) / 4, () => p.line('M0 -14 L0 14', 1.7, BONE.b, 0)); p.ell(x, 166, 5, 5, BONE, { drop: 0 }); }
  for (const [a, b] of [[126, 121], [160, 166]] as const) p.tube([a + 2, 140, a + 4, 162, b, 187], [8, 5, 7], BONE.d);
  p.blob([112, 130, 124, 114, 156, 114, 170, 124, 166, 138, 142, 132, 122, 144], BONE, { light: 1 }); for (let i = 0; i < 5; i++) p.tube([128 + i * 8, 122, 131 + i * 8, 136, 126 + i * 8, 146], [5, 4, 3], BONE, { drop: 0, ink: 0.8 });
  for (const [a, b] of [[118, 117], [156, 160]] as const) p.tube([a + 2, 138, a, 162, b, 187], [9, 5, 8], BONE); p.tube([162, 126, 168, 106, 172, 92], [14, 9, 11], BONE, { light: 0.6 });
  p.s('M160 92 Q158 76 174 74 L188 84 Q199 92 197 103 L184 106 L176 100 Q164 102 160 92 Z', BONE, { light: 0.8 }); p.ell(174, 86, 4.6, 5, INK, FLAT); p.dot(174.5, 86, 2.3, G.b); p.dot(192, 96, 1.8); p.line('M182 104 L194 100', 0.9); p.s('M164 80 Q152 84 150 104 L156 100 L156 114 L163 106 L166 92 Z', G, { drop: 0, light: 0.8 }); p.poly([166, 78, 164, 62, 174, 74], BONE, { drop: 0 });
  p.s('M120 114 Q140 106 158 112 L162 136 L152 131 L146 142 L138 131 L130 142 L120 134 Z', p.cloth, { light: 0.8 }); p.tube([113, 128, 102, 138, 100, 156], [6, 4, 1.5], G, { drop: 0 });
}
/** Squelette relevé : simple, sans tissu hormis un lambeau de royaume. */
export function skeleton(p: Pen, atk: boolean): void {
  legs(p, atk, BONE, BONE, { w: 8 });
  leaning(p, atk, () => {
    arm(p, atk ? [112, 108, 126, 122, 138, 116] : [112, 108, 124, 122, 130, 134], BONE, 7); claw(p, atk ? 142 : 131, atk ? 114 : 138, atk ? 1.2 : 2.6);
    p.tube([98, 98, 96, 124, 98, 150], [8, 8, 8], BONE); for (const y of [104, 114, 124]) p.s(`M${78 + (y - 104) * 0.2} ${y} Q98 ${y - 7} ${118 - (y - 104) * 0.2} ${y} Q116 ${y + 9} 98 ${y + 6} Q80 ${y + 9} ${78 + (y - 104) * 0.2} ${y} Z`, BONE, { drop: 0.5, light: 0.6 });
    p.s('M82 144 Q98 136 114 144 L108 158 Q98 152 88 158 Z', BONE, { light: 0.6 }); p.s('M84 146 Q98 154 114 146 L118 168 L108 160 L100 174 L92 160 L80 168 Z', p.cloth, { light: 0.7 }); p.s('M80 98 Q98 88 118 98 L122 110 L108 104 L96 114 L88 104 L74 112 Z', p.cloth, { light: 0.7 });
    skullHead(p, 105, 72, 1, BONE, G.b); p.line('M86 50 L94 58 L88 66', 1);
    const rusty = (x: number, y: number, r: number): void => p.at(x, y, 1, r, () => { p.s('M-6 -6 L-7 -40 L-2 -48 L-7 -56 L0 -76 L7 -60 L7 -6 Z', tone('#a08d74'), { light: 1 }); p.rect(-14, -8, 28, 7, IRON, { drop: 0 }); p.tube([0, 0, 0, 18], [6, 6], LEATHER, { drop: 0 }); });
    if (atk) { slash(p, 114, 100, 70, -1.7, 0.1, 13); rusty(136, 98, 1.05); arm(p, [84, 108, 100, 120, 122, 106], BONE, 7); claw(p, 128, 102, 0.8); } else { rusty(68, 136, -0.35); arm(p, [84, 108, 70, 122, 68, 136], BONE, 7); claw(p, 69, 138, 0.2); }
  }, 0.1);
}
