/** Petites découpes des effets : deux à quatre pièces de papier uni, jamais de contour. Cases de 100 unités. */
import type { BiomeId } from '../../sim/types.ts';
import { INK, TAU } from '../util.ts';
import { BOOK_ART } from './bookArt.ts';
import { LEGEND_ART } from './legendArt.ts';
import type { Cutter } from './paper.ts';

export interface Art { w: number; h: number; border: number; paint: (p: Cutter) => void }
type Two = readonly [base: string, second: string];
const one = (paint: (p: Cutter) => void, border = 5): Art => ({ w: 1, h: 1, paint, border });

const GOLD: Two = ['#e0a526', '#f2cb62'], WOOD: Two = ['#8a623c', '#a97c50'], STEEL: Two = ['#98a3a8', '#c3cbcc'], IRON: Two = ['#4d545b', '#6b737a'];
const RED: Two = ['#b3372b', '#cf5a45'], GREEN: Two = ['#6f8f4e', '#8fae62'], BONE: Two = ['#dccfae', '#f0e8d2'], SPECTRE: Two = ['#5fb588', '#9be0b4'];
const STONE: Two = ['#8d867a', '#aaa294'], SLATE: Two = ['#454f5a', '#5f6b77'], ICE: Two = ['#9fc3d4', '#dcedf3'], POISON: Two = ['#8ea63f', '#b4c95c'];
const VINE: Two = ['#566f38', '#6f8f4e'], WHITE: Two = ['#e6e6e6', '#ffffff'], FIRE = ['#d9582b', '#f0953a', '#fbd670'] as const;
const ringPts = (n: number, f: (i: number) => number, turn = -Math.PI / 2): number[] => {
  const v: number[] = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU + turn, r = f(i); v.push(50 + Math.cos(a) * r, 50 + Math.sin(a) * r); }
  return v;
};

/** Étoile pliée : une moitié de chaque branche est plus claire. */
const folded = (t: Two, n: number, out: number, inn: number) => (p: Cutter): void => {
  const v = ringPts(n * 2, (i) => (i % 2 ? inn : out));
  p.poly(v, t[0], 0);
  for (let i = 0; i < n * 2; i += 2) p.poly([50, 50, v[i * 2]!, v[i * 2 + 1]!, v[(i * 2 + 2) % v.length]!, v[(i * 2 + 3) % v.length]!], t[1], 0);
};
const puff = (t: Two) => (p: Cutter): void => {
  p.disc(33, 60, 25, 23, t[0]); p.disc(68, 60, 23, 22, t[0], 0); p.disc(50, 40, 27, 25, t[0], 0.6); p.disc(44, 60, 21, 19, t[1]);
};
const flame = (p: Cutter): void => {
  p.cut('M52 4 Q90 38 78 72 Q68 97 48 96 Q20 92 20 64 Q22 42 40 34 Q50 24 52 4 Z', FIRE[0]);
  p.cut('M52 42 Q72 62 64 80 Q56 92 46 90 Q32 86 34 70 Q38 58 52 42 Z', FIRE[2]);
};
const flame2 = (p: Cutter): void => {
  p.cut('M44 6 Q48 30 66 40 Q84 52 78 76 Q70 97 48 96 Q24 94 20 70 Q18 38 44 6 Z', FIRE[1]);
  p.cut('M50 44 Q66 60 62 78 Q56 91 46 90 Q34 86 34 72 Q38 60 50 44 Z', FIRE[2]);
};
const boom = (p: Cutter): void => {
  p.poly(ringPts(20, (i) => (i % 2 ? 30 : 47 - (i % 3) * 3)), FIRE[0]);
  p.poly(ringPts(18, (i) => (i % 2 ? 20 : 34 - (i % 4))), FIRE[1]); p.poly(ringPts(14, (i) => (i % 2 ? 11 : 20)), FIRE[2]);
};
const leaf = (t: Two) => (p: Cutter): void => { p.cut('M50 96 Q8 62 50 4 Q92 62 50 96 Z', t[0]); p.cut('M50 96 Q88 62 50 4 Z', t[1], 0); };
const skull = (p: Cutter): void => {
  p.cut('M32 62 L68 62 L64 92 L36 92 Z', BONE[0]); p.disc(50, 42, 38, 34, BONE[1]);
  p.disc(35, 46, 10, 11, INK, 0); p.disc(65, 46, 10, 11, INK, 0); p.cut('M50 56 L56 68 L44 68 Z', INK, 0);
};
const bone = (p: Cutter): void => {
  p.strip('M26 74 L74 26', 15, BONE[1]);
  for (const [x, y] of [[17, 72], [28, 84], [72, 16], [84, 28]] as const) p.disc(x, y, 11, 11, BONE[1], 0);
};
/** Signes inventés : un trait coudé et parfois un point. */
const RUNES = [['M68 14 Q24 24 26 54 Q30 86 72 84', 64, 50], ['M76 20 L26 20 L26 80 L76 80 L76 48 L50 48', 0, 0], ['M20 26 L50 84 L80 26', 50, 24], ['M50 12 L86 50 L50 88 L14 50 Z', 50, 50]] as const;
const rune = (t: Two, k: number) => (p: Cutter): void => {
  const [d, x, y] = RUNES[k]!;
  p.strip(d, 13, t[0], 1, 'butt');
  if (x) p.disc(x, y, 10, 10, t[0]);
};
const shield = (p: Cutter): void => {
  p.cut('M50 6 L90 16 Q92 70 50 96 Q8 70 10 16 Z', STEEL[0]); p.cut('M50 6 L90 16 Q92 70 50 96 Z', STEEL[1], 0); p.disc(50, 44, 13, 13, GOLD[0]);
};
const sword = (p: Cutter): void => p.at(50, 50, 1, Math.PI / 4, () => {
  p.poly([-8, 16, -8, -44, 0, -58, 0, 16], STEEL[0], 0); p.poly([0, 16, 0, -58, 8, -44, 8, 16], STEEL[1], 0);
  p.strip('M0 18 L0 44', 9, WOOD[0]); p.strip('M-20 18 L20 18', 10, GOLD[0]);
});
const mug = (p: Cutter): void => {
  p.strip('M66 44 Q92 42 88 62 Q84 78 66 76', 9, WOOD[0]); p.cut('M20 34 L70 34 L66 94 L24 94 Z', WOOD[1]);
  p.cut('M22 60 L68 60 L67 70 L23 70 Z', GOLD[0], 0); p.disc(28, 28, 14, 13, '#fbf5e6'); p.disc(48, 22, 16, 14, '#fbf5e6', 0); p.disc(66, 30, 12, 11, '#fbf5e6', 0);
};
const flake = (p: Cutter): void => {
  for (let i = 0; i < 3; i++) p.at(50, 50, 1, (i * Math.PI) / 3, () => p.strip('M0 -40 L0 40', 11, ICE[0], 0));
  p.disc(50, 50, 16, 16, ICE[1]);
};
const web = (p: Cutter): void => {
  const at = (i: number, r: number): string => { const a = (i * TAU) / 8; return `${50 + Math.cos(a) * r} ${50 + Math.sin(a) * r}`; };
  for (let i = 0; i < 4; i++) p.strip(`M${at(i, 46)} L${at(i + 4, 46)}`, 3.5, '#fbf7ec', 0, 'butt');
  for (const r of [18, 31, 44]) { let d = `M${at(0, r)}`; for (let i = 0; i < 8; i++) d += ` Q${at(i + 0.5, r * 0.72)} ${at(i + 1, r)}`; p.strip(d, 3.5, '#fbf7ec', 0); }
};
const ghost = (p: Cutter): void => {
  p.cut('M50 6 Q86 8 84 48 Q84 76 90 92 L72 82 L60 94 L46 82 L32 94 L24 82 L10 92 Q16 76 16 48 Q14 8 50 6 Z', SPECTRE[1]);
  p.disc(37, 42, 7, 10, INK, 0); p.disc(63, 42, 7, 10, INK, 0); p.disc(50, 64, 7, 10, INK, 0);
};
/** Touffe d'épines : trois griffes végétales. */
const bramble = (f: number) => (p: Cutter): void => {
  const claw = (x: number, w: number, tip: number, top: number, c: string): void => p.poly([50 + (x - w) * f, 97, 50 + (x - w * 0.9) * f, 62, 50 + tip * f, top, 50 + (x + w * 0.8) * f, 66, 50 + (x + w) * f, 97], c);
  claw(-20, 14, -42, 26, VINE[0]); claw(22, 14, 44, 34, VINE[0]); claw(2, 17, 14, 4, VINE[1]);
};
const flower = (t: Two, h: number) => (p: Cutter): void => {
  p.strip(`M50 98 L50 ${h}`, 6, GREEN[0], 0); p.cut('M50 84 Q26 80 20 60 Q46 60 50 84 Z', GREEN[1]);
  for (let i = 0; i < 5; i++) p.at(50, h, 1, (i * TAU) / 5, () => p.disc(0, -14, 10, 14, t[0], 0.6));
  p.disc(50, h, 10, 10, t[1]);
};
const hand = (p: Cutter): void => {
  p.strip('M50 100 L50 66', 20, BONE[0], 0, 'butt');
  ['M42 58 L22 32', 'M47 56 L40 12', 'M54 56 L62 12', 'M59 58 L80 28', 'M58 70 L88 58'].forEach((d, i) => p.strip(d, 10, BONE[i % 2]!, 1));
  p.disc(51, 62, 17, 15, BONE[1], 0);
};
const mist = (p: Cutter): void => {
  for (const [x, y, r] of [[36, 62, 24], [74, 44, 32], [122, 46, 34], [164, 62, 24]] as const) p.disc(x, y, r, r * 0.76, '#dfe5de', 0.6);
  p.disc(100, 66, 56, 20, '#f0f3ec');
};
const lightning = (p: Cutter): void => {
  p.cut('M62 0 L22 136 L52 132 L16 232 L46 228 L30 298 L90 192 L58 198 L92 104 L62 108 L88 0 Z', GOLD[0], 0); p.cut('M70 0 L42 120 L68 116 L40 214 L62 210 L42 268 L78 198 L52 204 L82 110 L56 114 L82 0 Z', '#fbe39a', 0);
};
const bigSword = (p: Cutter): void => p.at(50, 100, 1, Math.PI, () => {
  p.poly([-15, 34, -15, -66, 0, -96, 0, 34], GOLD[0], 0); p.poly([0, 34, 0, -96, 15, -66, 15, 34], GOLD[1], 0);
  p.strip('M0 40 L0 84', 13, RED[0]); p.strip('M-36 38 L36 38', 14, GOLD[0]); p.disc(0, 86, 11, 11, GOLD[1]);
});
const eye = (p: Cutter): void => {
  p.cut('M8 50 Q100 -34 192 50 Q100 134 8 50 Z', '#d6b98a'); p.cut('M22 52 Q100 -14 178 52 Q100 118 22 52 Z', '#fdf9ee');
  p.disc(100, 50, 32, 32, '#4d7fa8'); p.disc(100, 50, 15, 15, INK, 0); p.disc(110, 40, 7, 7, '#ffffff', 0);
};
/** Fissures à plat, pour séismes et coups au sol. */
const crack = (p: Cutter): void => {
  for (let i = 0; i < 6; i++) p.at(100, 100, 1, (i / 6) * TAU + (i % 2) * 0.3, () => p.poly([-8, 0, 6, -30, -7, -54, 5, -92 + (i % 3) * 14, 6, -52, 17, -30, 9, 0], '#000', 0));
  p.disc(100, 100, 13, 13, '#000', 0);
};
const blob = (n: number, a: number, b: number) => (p: Cutter): void => {
  for (let i = 0; i < n; i++) { const t = (i / n) * TAU, r = a + ((i * 7) % 5) * 2; p.disc(100 + Math.cos(t) * r, 100 + Math.sin(t) * r, b, b, '#000', 0); }
  p.disc(100, 100, a, a, '#000', 0);
};
/** Cercle de sort : un anneau, une couronne de huit rayons, un cœur. */
const runeCircle = (p: Cutter): void => {
  p.disc(100, 100, 94, 94, '#000', 0); p.hole(100, 100, 86, 86);
  for (let i = 0; i < 8; i++) p.at(100, 100, 1, (i * TAU) / 8, () => p.poly([-9, -42, 0, i % 2 ? -62 : -78, 9, -42], '#000', 0));
  p.disc(100, 100, 32, 32, '#000', 0); p.hole(100, 100, 24, 24); p.disc(100, 100, 10, 10, '#000', 0);
};

const LIST = {
  star: one(folded(GOLD, 5, 47, 21)),
  sparkle: one(folded(['#f2c94f', '#fdeba6'], 4, 48, 13)),
  coin: one((p) => { p.disc(50, 50, 43, 43, '#c98d1c'); p.disc(50, 50, 32, 32, GOLD[1]); p.strip('M50 36 L50 64', 11, '#c98d1c', 0); }),
  puff: one(puff(['#b9b1a2', '#d3ccbd'])),
  puffDark: one(puff(['#6f675d', '#8d8478'])),
  puffWhite: one(puff(['#dcd4c2', '#f7f1e3'])),
  puffGreen: one(puff(POISON)),
  flame: one(flame),
  flame2: one(flame2),
  boom: one(boom),
  spark: one(folded(['#f5cf6a', '#fff3c4'], 4, 46, 14), 3),
  dot: one((p) => p.disc(50, 50, 40, 40, '#ffffff', 0), 0),
  confetti: one((p) => p.poly([18, 34, 70, 16, 84, 62, 32, 82], WHITE[1], 0), 0),
  curl: one((p) => { p.strip('M24 16 Q74 18 52 46', 17, WHITE[0], 0, 'butt'); p.strip('M54 42 Q28 68 74 86', 17, WHITE[1], 0.6, 'butt'); }, 0),
  leaf: one(leaf(GREEN)),
  petal: one((p) => { p.cut('M50 8 Q88 44 60 88 Q50 96 40 88 Q12 44 50 8 Z', '#e79a55'); p.cut('M50 8 Q88 44 60 88 Q50 96 50 92 Z', '#f3b77b', 0); }),
  heart: one((p) => { p.cut('M50 92 Q2 56 10 28 Q24 2 50 28 Q76 2 90 28 Q98 56 50 92 Z', RED[0]); p.cut('M50 92 Q98 56 90 28 Q76 2 50 28 Z', RED[1], 0); }),
  plus: one((p) => { p.strip('M50 14 L50 86 M14 50 L86 50', 28, GREEN[0], 1, 'butt'); p.strip('M50 22 L50 78 M22 50 L78 50', 12, '#b9d48c', 0, 'butt'); }),
  skull: one(skull),
  bone: one(bone),
  rune0: one(rune(SPECTRE, 0)), rune1: one(rune(SPECTRE, 1)), rune2: one(rune(SPECTRE, 2)),
  runeGold: one(rune(GOLD, 3)),
  note: one((p) => { p.strip('M62 76 L62 14 L84 30', 9, IRON[0], 0, 'butt'); p.disc(46, 78, 20, 15, IRON[0], 0, -0.3); }),
  shield: one(shield),
  sword: one(sword),
  hammer: one((p) => p.at(50, 50, 1, 0.6, () => { p.strip('M0 -20 L0 46', 11, WOOD[0]); p.poly([-34, -44, 34, -44, 34, -12, -34, -12], IRON[0]); p.poly([-34, -44, -18, -44, -18, -12, -34, -12], IRON[1], 0); })),
  mug: one(mug),
  bomb: one((p) => { p.strip('M62 28 Q74 6 88 16', 6, WOOD[1]); p.disc(46, 58, 36, 36, IRON[0]); p.disc(34, 46, 10, 10, IRON[1], 0); p.disc(88, 16, 9, 9, FIRE[1]); }),
  tomb: one((p) => { p.cut('M16 96 L16 44 Q18 8 50 8 Q82 8 84 44 L84 96 Z', STONE[1]); p.strip('M34 42 L66 42 M34 58 L56 58', 8, STONE[0], 0, 'butt'); }),
  flake: one(flake),
  drop: one((p) => { p.cut('M50 6 Q86 52 74 78 Q50 104 26 78 Q14 52 50 6 Z', POISON[0]); p.disc(40, 66, 9, 12, POISON[1], 0); }),
  web: one(web, 2),
  rock: one((p) => { p.poly([10, 70, 20, 34, 46, 14, 78, 24, 92, 58, 74, 86, 30, 88], STONE[0]); p.poly([10, 70, 20, 34, 46, 14, 52, 50, 30, 88], STONE[1], 0); }),
  rock2: one((p) => { p.poly([16, 58, 34, 24, 70, 18, 88, 48, 68, 82, 28, 80], '#756e63'); p.poly([16, 58, 34, 24, 70, 18, 48, 52], '#928a7d', 0); }),
  splinter: one((p) => p.poly([42, 6, 62, 14, 58, 92, 40, 86], WOOD[1], 0)),
  slash: one((p) => p.cut('M8 78 Q30 14 96 14 Q50 34 30 88 Q18 90 8 78 Z', '#fffdf5', 0), 2),
  swirl: one((p) => p.strip('M14 74 Q58 96 76 62 Q84 32 54 30 Q36 34 42 52', 12, '#f7f6ee', 0)),
  anger: one((p) => { for (let i = 0; i < 4; i++) p.at(50, 50, 1, (i * Math.PI) / 2, () => p.cut('M8 -10 Q10 -38 40 -42 Q34 -16 12 -8 Z', RED[0], 0)); }),
  bang: one((p) => { p.poly([36, 6, 66, 6, 58, 62, 44, 62], GOLD[0]); p.disc(51, 82, 12, 12, GOLD[0]); }),
  halo: one((p) => { p.disc(50, 50, 46, 24, GOLD[0]); p.hole(50, 50, 30, 12); }),
  ghost: one(ghost),
  bramble: one(bramble(1)), bramble2: one(bramble(-1)),
  flower: one(flower(['#fbf6e9', GOLD[0]], 34)), flower2: one(flower(['#e79a55', '#fbf6e9'], 42)),
  hand: one(hand),
  root: one((p) => { p.strip('M22 98 Q26 50 60 14', 14, WOOD[0]); p.strip('M84 98 Q78 66 54 50', 12, WOOD[1]); p.at(66, 22, 0.32, 0.8, () => p.at(-50, -50, 1, 0, () => leaf(GREEN)(p))); }),
  // Projectiles, pointe vers la droite
  arrow: one((p) => { p.strip('M12 50 L76 50', 8, WOOD[0], 0, 'butt'); p.poly([98, 50, 68, 34, 68, 66], STEEL[0]); p.poly([2, 34, 24, 34, 34, 50, 24, 66, 2, 66, 12, 50], RED[0]); }),
  bolt: one((p) => { p.strip('M14 50 L72 50', 13, WOOD[0], 0, 'butt'); p.poly([98, 50, 66, 30, 66, 70], STEEL[0]); p.poly([4, 32, 26, 40, 26, 60, 4, 68], IRON[0]); }),
  fireball: one((p) => { p.cut('M96 50 Q92 82 62 82 Q30 78 2 62 L22 52 L4 28 Q34 34 44 22 Q92 14 96 50 Z', FIRE[0]); p.disc(64, 51, 24, 23, FIRE[1]); p.disc(68, 50, 13, 13, FIRE[2], 0); }),
  cannonball: one((p) => { p.disc(50, 50, 36, 36, IRON[0]); p.disc(40, 38, 11, 10, IRON[1], 0); }),
  magic: one((p) => { folded(['#3f94b8', '#7cc4d8'], 6, 46, 25)(p); p.disc(50, 50, 14, 14, '#ffffff'); }),
  leafDart: one((p) => p.at(50, 50, 1, Math.PI / 2, () => p.at(-50, -50, 1, 0, () => leaf(['#8fae62', '#b9d07f'])(p)))),
  runeShot: one((p) => { p.poly([50, 6, 94, 50, 50, 94, 6, 50], SLATE[0]); p.poly([50, 6, 94, 50, 50, 94], SLATE[1], 0); p.poly([50, 28, 66, 50, 50, 72, 34, 50], GOLD[0]); }),
  // Grands formats
  lightning: { w: 1, h: 3, border: 6, paint: lightning },
  bigSword: { w: 1, h: 2, border: 5, paint: bigSword },
  eye: { w: 2, h: 1, border: 5, paint: eye },
  mist: { w: 2, h: 1, border: 5, paint: mist },
  // À plat : seul le contour compte, la couleur est donnée au moment de poser.
  crack: { w: 2, h: 2, border: 0, paint: crack },
  scorch: { w: 2, h: 2, border: 0, paint: blob(9, 58, 27) },
  runeCircle: { w: 2, h: 2, border: 0, paint: runeCircle },
  splat: { w: 2, h: 2, border: 0, paint: blob(7, 52, 24) },
  ...LEGEND_ART,
  ...BOOK_ART,
} satisfies Record<string, Art>;

export type FxName = keyof typeof LIST;
export const FX_ART: Readonly<Record<FxName, Art>> = LIST;

/** Rares détails semés au sol, propres à chaque ambiance. */
export function detailArt(biome: BiomeId): Art[] {
  const small = (paint: (p: Cutter) => void): Art => one(paint, 4);
  const tuft = (t: Two): Art => small((p) => { p.cut('M40 94 Q34 60 14 42 Q44 50 52 94 Z', t[0]); p.cut('M58 94 Q64 56 88 40 Q62 72 66 94 Z', t[0]); p.cut('M44 94 Q42 48 54 16 Q62 52 60 94 Z', t[1]); });
  const stones = (t: Two): Art => small((p) => { p.disc(62, 78, 24, 15, t[0]); p.disc(38, 74, 25, 19, t[1]); });
  const bloom = (c: string): Art => small((p) => { p.strip('M50 96 L50 50', 5, GREEN[0], 0); p.cut('M50 88 Q30 84 24 68 Q46 68 50 88 Z', GREEN[1]); for (let i = 0; i < 5; i++) p.at(50, 42, 1, (i * TAU) / 5, () => p.disc(0, -13, 9, 12, c, 0.5)); p.disc(50, 42, 9, 9, GOLD[0]); });
  switch (biome) {
    case 'meadow': return [tuft(['#5f7f43', '#7a9a55']), tuft(['#6b8a4a', '#8bab60']), stones(['#8f8879', '#b0a897']), bloom('#fbf6e9'), bloom('#d9774d')];
    case 'snow': return [stones(['#7f8a96', '#a3adb7']), small((p) => { p.cut('M6 92 Q22 60 50 58 Q80 58 94 92 Z', '#e9f0f3'); p.cut('M40 92 Q58 68 94 92 Z', '#d2dee5'); }), tuft(['#7b8b86', '#97a7a0']), stones(['#7f8a96', '#a3adb7']), small((p) => p.strip('M48 96 L50 40 M50 64 L68 40 M50 74 L32 54', 7, WOOD[0], 0))];
    case 'desert': return [stones(['#a9774c', '#c4935f']), tuft(['#97873f', '#b3a256']), small((p) => { p.cut('M36 94 L36 52 Q50 30 64 52 L64 94 Z', '#7d9350'); p.cut('M50 94 L50 41 Q60 42 64 52 L64 94 Z', '#93a963', 0); p.disc(50, 40, 8, 7, '#d9654a'); }), small(bone), stones(['#a9774c', '#c4935f'])];
    case 'swamp': return [tuft(['#4f5d38', '#6b7a48']), small((p) => { for (const x of [34, 52, 70]) { p.strip(`M${x} 96 L${x} 40`, 5, '#5b6a3f', 0); p.strip(`M${x} 46 L${x} 24`, 12, '#7a5a3a'); } }), small((p) => { p.poly([42, 94, 44, 62, 60, 62, 62, 94], '#e9dfc6'); p.cut('M18 68 Q24 34 52 34 Q80 34 84 68 Z', '#b5573f'); p.disc(42, 54, 6, 5, '#f6efdf', 0); p.disc(62, 50, 6, 5, '#f6efdf', 0); }), stones(['#5f665a', '#7b8274']), tuft(['#5d6638', '#7a8449'])];
  }
}
