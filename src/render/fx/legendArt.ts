/** Découpes des légendes : objets, repères de mission, encre, et une image par nouveau pouvoir. Cases de 100 unités. */
import { INK, TAU } from '../util.ts';
import type { Art } from './art.ts';
import type { Cutter } from './paper.ts';

type Two = readonly [base: string, second: string];
const one = (paint: (p: Cutter) => void, border = 5): Art => ({ w: 1, h: 1, paint, border });
const two = (paint: (p: Cutter) => void, border = 5): Art => ({ w: 2, h: 2, paint, border });
const GOLD: Two = ['#e0a526', '#f2cb62'], RED: Two = ['#b3372b', '#cf5a45'], STEEL: Two = ['#98a3a8', '#c3cbcc'], STONE: Two = ['#8d867a', '#aaa294'], WOOD: Two = ['#8a623c', '#a97c50'];
const INKY: Two = ['#2f3644', '#46516a'], CREAM: Two = ['#e9ddc0', '#fbf5e6'], ICE: Two = ['#a9c9d6', '#e3f1f5'], FIRE = ['#d9582b', '#f0953a', '#fbd670'] as const, GLOSS = '#8fa0b8';

/** Grosse flèche qui pointe vers le bas, une pastille en son cœur. */
const arrowDown = (t: Two, heart: string): Art => one((p) => {
  p.poly([32, 6, 68, 6, 68, 46, 92, 46, 50, 96, 8, 46, 32, 46], t[0]); p.poly([50, 6, 68, 6, 68, 46, 92, 46, 50, 96], t[1], 0); p.disc(50, 40, 12, 12, heart);
}, 6);
const wingUp = (p: Cutter): void => { p.cut('M44 52 Q24 34 26 6 Q54 10 66 46 Z', '#cfd6da'); };
/** Pigeon voyageur, de profil, bec à droite. */
const pigeon = (up: boolean) => (p: Cutter): void => {
  p.poly([4, 58, 30, 52, 30, 66, 8, 70], '#7f8c96'); p.cut('M18 60 Q30 40 58 42 Q64 26 78 28 Q90 32 88 46 Q88 74 52 78 Q28 78 18 60 Z', '#98a5ae'); p.poly([87, 40, 98, 45, 87, 49], GOLD[0], 0); p.disc(79, 39, 4, 4, INK, 0);
  if (up) wingUp(p); else p.cut('M36 54 Q60 48 68 58 Q56 92 30 94 Q28 72 36 54 Z', '#cfd6da');
};
/** Feuille d'édit : titre, trois lignes, cachet, coins relevés. */
const edict = (p: Cutter): void => {
  p.cut('M34 20 L166 14 L172 176 L30 184 Z', CREAM[1]); p.poly([30, 184, 34, 160, 60, 182], CREAM[0], 0.6); p.poly([166, 14, 168, 40, 142, 15], CREAM[0], 0.6);
  p.strip('M62 50 L138 46', 13, '#5d4d3c', 0, 'butt'); for (const y of [80, 102, 124]) p.strip(`M54 ${y} L${y === 124 ? 104 : 146} ${y - 3}`, 7, '#b5a583', 0, 'butt');
  p.poly([118, 146, 128, 192, 138, 178, 150, 190, 152, 146], RED[1], 0.6); p.disc(134, 142, 24, 23, RED[0]); p.disc(134, 142, 14, 13, RED[1], 0);
};
const blobby = (c: string, second: string) => (p: Cutter): void => { p.cut('M50 8 Q72 6 78 26 Q96 34 90 56 Q94 80 70 84 Q56 98 38 88 Q12 88 12 62 Q2 40 22 28 Q30 8 50 8 Z', c); p.disc(36, 34, 11, 7, second, 0, -0.6); };
/** Grand oiseau de flammes, ailes ouvertes, vu de face. */
const phoenix = (p: Cutter): void => {
  for (const f of [-1, 1]) {
    const x = (v: number): number => 100 + v * f;
    p.poly([x(6), 104, x(40), 40, x(92), 14, x(80), 48, x(96), 60, x(74), 80, x(82), 98, x(54), 106, x(52), 124, x(10), 134], FIRE[0]);
    p.poly([x(6), 108, x(36), 60, x(66), 44, x(58), 66, x(68), 76, x(46), 90, x(46), 104, x(10), 126], FIRE[1]);
  }
  p.poly([84, 120, 66, 190, 92, 160, 100, 198, 108, 160, 134, 190, 116, 120], FIRE[1]); p.cut('M100 34 Q124 44 118 78 Q126 116 100 136 Q74 116 82 78 Q76 44 100 34 Z', FIRE[2]);
  p.poly([92, 36, 84, 10, 98, 26, 104, 4, 106, 28, 118, 14, 110, 40], FIRE[0]); p.poly([92, 62, 108, 62, 100, 78], '#c9741f', 0.5); p.disc(91, 54, 4.5, 5, INK, 0); p.disc(109, 54, 4.5, 5, INK, 0);
};
const bat = (p: Cutter): void => { p.cut('M50 42 Q40 26 36 38 Q18 14 2 28 Q12 36 10 58 Q22 50 28 64 Q38 56 50 74 Q62 56 72 64 Q78 50 90 58 Q88 36 98 28 Q82 14 64 38 Q60 26 50 42 Z', '#5a3036'); p.disc(45, 48, 3, 3, '#ffd23e', 0); p.disc(55, 48, 3, 3, '#ffd23e', 0); };
const SHIELD = 'M50 6 L90 16 Q92 70 50 96 Q8 70 10 16 Z';
const mirror = (p: Cutter): void => { p.cut(SHIELD, GOLD[0]); p.at(50, 48, 0.8, 0, () => p.at(-50, -48, 1, 0, () => p.cut(SHIELD, ICE[1], 0.8))); p.poly([22, 56, 62, 18, 74, 20, 28, 68], '#ffffff', 0); p.poly([38, 76, 80, 36, 78, 46, 46, 80], '#ffffff', 0); };
const hourglass = (p: Cutter): void => {
  p.poly([26, 14, 74, 14, 56, 50, 74, 86, 26, 86, 44, 50], ICE[1]); p.poly([31, 22, 69, 22, 53, 47, 47, 47], '#4a86c4', 0.6); p.disc(50, 60, 3.5, 5, '#4a86c4', 0); p.strip('M18 11 L82 11', 13, GOLD[0]); p.strip('M18 89 L82 89', 13, GOLD[0]);
};
/** Grand étendard royal qui claque. */
const banner = (p: Cutter): void => {
  p.strip('M18 198 L18 12', 9, WOOD[1]); p.disc(18, 10, 9, 9, GOLD[1]); p.cut('M20 24 Q50 10 94 26 L84 52 L96 78 L78 92 L92 116 Q50 104 20 122 Z', RED[0]); p.cut('M20 24 Q34 17 48 18 L46 112 Q32 114 20 122 Z', RED[1], 0);
  p.poly([34, 82, 32, 50, 44, 64, 54, 44, 64, 64, 77, 50, 74, 82], GOLD[1]);
};
const bigHammer = (p: Cutter): void => p.at(100, 104, 0.92, 0.35, () => {
  p.strip('M0 -30 L0 92', 18, WOOD[0]); p.poly([-78, -88, 74, -88, 84, -70, 84, -22, 72, -8, -76, -8, -86, -24, -86, -72], STONE[0]); p.poly([-78, -88, -46, -88, -46, -8, -76, -8, -86, -24, -86, -72], STONE[1], 0); p.poly([-20, -96, 20, -96, 20, 0, -20, 0], GOLD[0]); p.poly([0, -70, 14, -48, 0, -26, -14, -48], RED[0]);
});
const cloud = (p: Cutter): void => { p.disc(50, 62, 34, 28, '#56626c', 0); p.disc(148, 60, 36, 30, '#56626c', 0); p.disc(100, 50, 50, 40, '#56626c', 0); p.disc(86, 46, 34, 24, '#6f7d88', 0.8); p.disc(140, 58, 22, 17, '#6f7d88', 0); };
/** Cadran à plat : douze marques et deux aiguilles arrêtées. */
const dial = (p: Cutter): void => {
  p.disc(100, 100, 96, 96, '#000', 0); p.hole(100, 100, 87, 87);
  for (let i = 0; i < 12; i++) p.at(100, 100, 1, (i * TAU) / 12, () => p.poly([-4, -80, 4, -80, 4, i % 3 ? -66 : -54, -4, i % 3 ? -66 : -54], '#000', 0));
  p.strip('M100 100 L100 44', 9, '#000', 0); p.strip('M100 100 L138 122', 11, '#000', 0); p.disc(100, 100, 11, 11, '#000', 0);
};
const spiral = (p: Cutter): void => {
  let d = 'M100 100';
  for (let i = 1; i <= 90; i++) { const a = (i / 90) * 2.75 * TAU, r = (i / 90) * 88; d += ` L${100 + Math.cos(a) * r} ${100 + Math.sin(a) * r}`; }
  p.strip(d, 13, '#000', 0);
};
const swords = (p: Cutter): void => { for (const f of [-1, 1]) p.at(50, 50, 1, f * 0.72, () => { p.poly([-7, 16, -7, -36, 0, -48, 7, -36, 7, 16], STEEL[1]); p.strip('M-17 18 L17 18', 9, GOLD[0]); p.strip('M0 22 L0 42', 8, WOOD[0]); }); };

export const LEGEND_ART = {
  markMain: arrowDown(GOLD, RED[0]),
  markSide: arrowDown(['#c9c2b2', '#f3ede0'], '#4a7da3'),
  pigeon: one(pigeon(true)), pigeon2: one(pigeon(false)),
  crossedSwords: one(swords),
  lock: one((p) => { p.strip('M30 50 L30 34 Q30 12 50 12 Q70 12 70 34 L70 50', 11, STEEL[0]); p.poly([16, 46, 84, 46, 80, 94, 20, 94], INKY[1]); p.disc(50, 66, 8, 8, CREAM[1], 0); p.poly([46, 66, 54, 66, 57, 84, 43, 84], CREAM[1], 0); }),
  inkDrop: one((p) => { p.cut('M50 6 Q86 52 74 78 Q50 104 26 78 Q14 52 50 6 Z', INKY[0]); p.disc(40, 66, 8, 12, GLOSS, 0); }),
  inkBlob: one(blobby(INKY[0], GLOSS)),
  inkPlate: one((p) => { p.cut('M8 74 Q10 22 50 10 Q90 22 92 74 Q72 90 50 90 Q28 90 8 74 Z', INKY[1]); p.cut('M22 68 Q24 34 50 24 Q76 34 78 68 Q64 78 50 78 Q36 78 22 68 Z', INKY[0], 0.7); p.disc(38, 42, 8, 5, GLOSS, 0, -0.6); }),
  feather: one((p) => { p.cut('M20 92 Q14 48 40 22 Q58 4 88 8 Q88 40 66 62 Q46 82 20 92 Z', FIRE[0]); p.cut('M20 92 Q34 54 88 8 Q88 40 66 62 Q46 82 20 92 Z', FIRE[1], 0); p.strip('M14 96 L52 48', 4, FIRE[2], 0); }),
  /** La Plume qui n'a jamais raturé : objet de mission, sans icône au catalogue. */
  quill: one((p) => p.at(50, 50, 1, 0.5, () => { p.cut('M0 34 Q-24 8 -16 -20 Q-8 -42 14 -52 Q26 -28 20 -6 Q14 18 0 34 Z', CREAM[1]); p.cut('M0 34 Q14 18 20 -6 Q26 -28 14 -52 Q8 -8 0 34 Z', CREAM[0], 0); p.strip('M4 -22 L0 14 L-4 50', 4, GOLD[0], 0); p.poly([-7, 42, 0, 42, -6, 56], INKY[0], 0); })),
  bat: one(bat),
  fang: one((p) => { p.cut('M22 10 L78 10 Q80 58 46 94 Q18 60 22 10 Z', CREAM[1]); p.cut('M54 10 L78 10 Q80 58 46 94 Q62 52 54 10 Z', '#cdbf9b', 0); p.strip('M18 12 L82 12', 11, GOLD[0]); }),
  mirror: one(mirror),
  hourglass: one(hourglass),
  snowball: one((p) => { p.disc(50, 50, 42, 42, ICE[1]); p.disc(60, 60, 30, 28, ICE[0], 0); p.disc(44, 42, 30, 28, '#f7fcfd', 0); }),
  eggTop: one((p) => { p.poly([14, 62, 18, 34, 34, 12, 50, 6, 66, 12, 82, 34, 86, 62, 74, 50, 62, 66, 50, 50, 38, 66, 26, 50], '#a8432f'); p.disc(36, 34, 8, 7, FIRE[1], 0); p.disc(62, 26, 7, 6, FIRE[1], 0); }),
  eggLow: one((p) => { p.poly([14, 32, 26, 20, 38, 36, 50, 20, 62, 36, 74, 20, 86, 32, 84, 62, 70, 88, 50, 94, 30, 88, 16, 62], '#a8432f'); p.disc(34, 60, 8, 7, FIRE[1], 0); p.disc(64, 66, 9, 8, FIRE[1], 0); }),
  stoneHeart: one((p) => { p.cut('M50 92 Q2 56 10 28 Q24 2 50 28 Q76 2 90 28 Q98 56 50 92 Z', STONE[0]); p.cut('M50 92 Q98 56 90 28 Q76 2 50 28 Z', STONE[1], 0); p.poly([46, 28, 58, 42, 47, 54, 57, 68, 48, 84, 40, 66, 48, 56, 38, 42], FIRE[1], 0); }),
  bell: one((p) => { p.cut('M50 8 Q78 12 78 46 Q80 66 92 78 L8 78 Q20 66 22 46 Q22 12 50 8 Z', GOLD[0]); p.cut('M50 8 Q78 12 78 46 Q80 66 92 78 L58 78 Q66 40 50 8 Z', GOLD[1], 0); p.disc(50, 86, 11, 9, GOLD[0]); }),
  /** Faisceau : clair, à teinter ; posé derrière un objet pour le montrer de loin. */
  beam: { w: 1, h: 3, border: 0, paint: (p) => { p.poly([22, 300, 14, 40, 40, 300], '#ffffff', 0); p.poly([34, 300, 50, 2, 66, 300], '#ffffff', 0); p.poly([60, 300, 88, 74, 78, 300], '#ffffff', 0); } },
  /** Éventail de lumière : sort du coffre, pointe en bas. */
  fan: { w: 2, h: 1, border: 0, paint: (p) => { for (let i = -3; i <= 3; i++) p.at(100, 100, 1, i * 0.38, () => p.poly([-3, 0, -13, -96 + Math.abs(i) * 8, 13, -96 + Math.abs(i) * 8, 3, 0], '#ffffff', 0)); } },
  stormCloud: { w: 2, h: 1, border: 5, paint: cloud },
  kingBanner: { w: 1, h: 2, border: 5, paint: banner },
  /** Soleil de papier derrière un objet légendaire : douze rayons dorés, tourne lentement. */
  sunburst: two((p) => { for (let i = 0; i < 12; i++) p.at(100, 100, 1, (i * TAU) / 12, () => p.poly([-9, -20, i % 2 ? -15 : -20, i % 2 ? -74 : -94, i % 2 ? 15 : 20, i % 2 ? -74 : -94, 9, -20], i % 2 ? '#fbe29a' : GOLD[1], 0)); p.disc(100, 100, 46, 46, '#fdf0c4'); }, 3),
  edict: two(edict),
  phoenix: two(phoenix),
  bigHammer: two(bigHammer),
  // À plat, teintés au moment de poser
  inkSplat: two((p) => {
    p.cut('M100 30 Q128 26 134 52 Q160 44 168 70 Q176 96 156 108 Q176 128 154 148 Q132 164 118 146 Q104 172 82 158 Q66 146 72 130 Q40 138 32 110 Q26 82 54 78 Q50 48 76 50 Q86 30 100 30 Z', '#000', 0);
    for (const [a, r, s] of [[0.4, 84, 10], [1.5, 82, 7], [2.5, 86, 11], [3.6, 82, 6], [4.4, 84, 9], [5.5, 86, 7]] as const) p.disc(100 + Math.cos(a) * r, 98 + Math.sin(a) * r, s, s, '#000', 0);
  }, 0),
  dial: two(dial, 0),
  spiral: two(spiral, 0),
} satisfies Record<string, Art>;
