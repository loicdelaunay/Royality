/** Découpes du livre II et des colosses : une image par grand pouvoir, copeaux, plaques de gomme, lettres volées. Cases de 100 unités. */
import { INK, TAU } from '../util.ts';
import type { Art } from './art.ts';
import type { Cutter } from './paper.ts';

type Two = readonly [base: string, second: string];
const one = (paint: (p: Cutter) => void, border = 5): Art => ({ w: 1, h: 1, paint, border });
const two = (paint: (p: Cutter) => void, border = 5): Art => ({ w: 2, h: 2, paint, border });
const GOLD: Two = ['#e0a526', '#f2cb62'], COPPER: Two = ['#b26c37', '#d58d51'], IRON: Two = ['#4b525a', '#6a727a'], BONE: Two = ['#cdc3a2', '#efe8cf'], WOOD: Two = ['#a97c50', '#d3a670'], GREEN: Two = ['#587f4c', '#8bb064'];
const CLEAN: Two = ['#d3dde3', '#fbfcfc'], BAND = '#5b8db3', SEAL = '#b3372b';

/** Couronne grande comme une fontaine : elle tombe à plat sur les têtes. */
const verdict = (p: Cutter): void => {
  p.poly([18, 150, 6, 40, 56, 92, 100, 18, 144, 92, 194, 40, 182, 150], GOLD[1]); p.poly([100, 18, 144, 92, 194, 40, 182, 150, 100, 158], GOLD[0], 0);
  p.cut('M18 138 Q100 162 182 138 L180 176 Q100 200 20 176 Z', GOLD[1]); for (const [x, y] of [[8, 38], [100, 16], [192, 38]] as const) p.disc(x, y, 9, 9, SEAL); for (const [x, y, c] of [[54, 166, SEAL], [100, 172, '#4a86c4'], [146, 166, SEAL]] as const) p.disc(x, y, 11, 10, c, 0.6);
};
/** Andouillers plantés dans le sol, déjà en feuilles. */
const antlers = (p: Cutter): void => {
  for (const f of [-1, 1]) {
    const x = (v: number): number => 100 + v * f;
    p.strip(`M${x(12)} 196 Q${x(16)} 130 ${x(46)} 104 Q${x(76)} 82 ${x(78)} 34`, 17, '#cfae74'); p.strip(`M${x(42)} 108 Q${x(26)} 80 ${x(30)} 40`, 13, '#e3c794'); p.strip(`M${x(66)} 84 Q${x(92)} 78 ${x(94)} 58`, 11, '#e3c794');
    for (const [a, b, r] of [[78, 32, 20], [30, 36, 18], [90, 58, 14]] as const) { p.disc(x(a), b, r, r * 0.92, GREEN[0]); p.disc(x(a) - 5, b - 5, r * 0.5, r * 0.42, GREEN[1], 0); }
  }
};
/** Poing de forge lancé à toute vapeur, vers la droite. */
const fist = (p: Cutter): void => {
  p.poly([4, 78, 62, 72, 62, 128, 4, 122], IRON[1]); p.poly([54, 60, 78, 60, 78, 140, 54, 140], COPPER[1]);
  p.cut('M76 50 L160 44 Q186 50 188 74 L190 128 Q186 154 158 156 L76 150 Z', IRON[0]); for (const y of [74, 98, 122]) p.strip(`M140 ${y} L186 ${y - 1}`, 5, '#363c43', 0, 'butt'); p.poly([84, 52, 108, 50, 108, 152, 84, 150], COPPER[0], 0.6); p.disc(96, 101, 8, 8, GOLD[1], 0);
};
/** Portrait de famille : trois crânes, un cadre doré, personne ne sourit moins que les autres. */
const family = (p: Cutter): void => {
  p.poly([14, 26, 186, 20, 190, 182, 10, 186], GOLD[0]); p.poly([28, 40, 172, 35, 175, 168, 25, 171], '#33463f', 1.2);
  const skull = (x: number, y: number, s: number): void => p.at(x, y, s, 0, () => { p.cut('M-24 -2 Q-26 -28 0 -29 Q26 -28 24 -2 Q23 9 15 12 L14 24 Q0 30 -14 24 L-15 12 Q-23 9 -24 -2 Z', BONE[1]); p.disc(-9, -2, 6.5, 7.5, INK, 0); p.disc(9, -2, 6.5, 7.5, INK, 0); p.strip('M-8 19 Q0 23 8 19', 2.4, INK, 0); });
  p.cut('M42 170 Q46 128 70 126 Q92 128 96 170 Z', SEAL); p.cut('M104 170 Q108 128 132 126 Q156 128 160 170 Z', '#4b7a72'); p.cut('M72 172 Q76 142 100 140 Q124 142 128 172 Z', '#6f8894');
  skull(70, 96, 1.05); skull(132, 94, 1.1); skull(100, 124, 0.8); p.poly([114, 66, 118, 48, 128, 60, 134, 44, 140, 60, 150, 50, 150, 68], GOLD[1], 0.8);
};
/** Main gantée, paume ouverte, qui essuie vers la droite. */
const glove = (p: Cutter): void => {
  p.cut('M10 84 L58 76 Q70 40 92 50 Q98 62 92 78 L160 58 Q176 58 174 72 Q190 76 184 92 Q194 100 184 114 Q188 128 172 132 L96 146 Q70 148 58 128 L12 130 Z', CLEAN[1]); for (const [a, b] of [[88, 108], [104, 126]] as const) p.strip(`M126 ${a} L178 ${b - 26}`, 4, CLEAN[0], 0); p.poly([4, 76, 34, 72, 34, 138, 4, 138], BAND);
};
const block = (sides: Two, draw: (p: Cutter) => void): Art => one((p) => { p.poly([10, 26, 74, 26, 92, 12, 28, 12], sides[1]); p.poly([74, 26, 92, 12, 92, 76, 74, 92], '#8a623c'); p.poly([10, 26, 74, 26, 74, 92, 10, 92], sides[0]); p.poly([18, 34, 66, 34, 66, 84, 18, 84], '#fbf5e6', 0.6); draw(p); });

export const BOOK_ART = {
  verdict: two(verdict),
  antlers: two(antlers),
  steamFist: two(fist),
  family: two(family),
  glove: two(glove),
  sapling: one((p) => { p.strip('M50 98 L50 62', 9, WOOD[0]); p.disc(50, 40, 30, 27, GREEN[0]); p.disc(41, 32, 15, 12, GREEN[1], 0); }),
  gear: one((p) => { for (let i = 0; i < 8; i++) p.at(50, 50, 1, (i * TAU) / 8, () => p.poly([-8, -44, 8, -44, 11, -28, -11, -28], COPPER[0])); p.disc(50, 50, 33, 33, COPPER[0]); p.disc(50, 50, 22, 22, COPPER[1], 0.6); p.disc(50, 50, 9, 9, IRON[0], 0); }),
  /** Copeau de gomme qui frise. */
  shaving: one((p) => { p.cut('M10 62 Q14 20 54 18 Q92 22 88 56 Q82 80 58 74 Q46 66 54 56 Q66 58 66 48 Q58 34 42 42 Q28 54 34 86 Q12 84 10 62 Z', CLEAN[1]); p.cut('M10 62 Q14 20 54 18 Q26 34 26 60 Q26 76 34 86 Q12 84 10 62 Z', CLEAN[0], 0); }),
  crumb: one((p) => { p.poly([14, 66, 28, 26, 62, 18, 88, 44, 80, 80, 40, 86], CLEAN[1]); p.poly([80, 80, 40, 86, 14, 66, 52, 62, 88, 44], CLEAN[0], 0); }, 4),
  /** Plaque de gomme de la carapace, sa bande bleue au milieu. */
  blankPlate: one((p) => { p.cut('M10 84 L14 24 Q16 12 30 12 L72 12 Q86 14 87 26 L90 84 Q50 94 10 84 Z', CLEAN[1]); p.poly([12, 48, 88, 48, 89, 70, 11, 70], BAND, 0.6); }),
  rubber: one((p) => { p.cut('M14 88 L10 26 Q12 10 28 10 L66 8 L88 28 L88 88 Q50 96 14 88 Z', CLEAN[1]); p.poly([11, 40, 88, 38, 88, 62, 12, 64], BAND, 0.7); p.poly([66, 8, 88, 28, 70, 26], CLEAN[0], 0); }),
  letterA: block(['#c9473a', '#e07a6a'], (p) => { p.strip('M28 80 L42 40 L56 80', 9, INK, 0, 'butt'); p.strip('M33 68 L51 68', 7, INK, 0, 'butt'); }),
  letterB: block(['#4a86c4', '#86b3dd'], (p) => { p.strip('M30 40 L30 78 L42 78 Q56 76 54 67 Q52 59 38 59 Q50 58 50 49 Q50 40 38 40 L28 40', 8, INK, 0, 'butt'); }),
  letterC: block(['#6f9a4e', '#a3c37e'], (p) => { p.strip('M56 48 Q48 37 38 41 Q27 47 27 59 Q27 72 38 77 Q49 80 57 70', 9, INK, 0, 'butt'); }),
} satisfies Record<string, Art>;
