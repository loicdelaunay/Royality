/** Objets légendaires : une découpe reconnaissable par objet, centrée en (0, 0) dans une boîte de −50 à 50. */
import { BLUE, BONE, CREAM, DARKWOOD, FIRE, GOLD, IRON, LEATHER, NIGHT, RED, SEAL, STEEL, WOOD, tone, type Tone } from './color.ts';
import type { Pen } from './pen.ts';
import { crown, SHIELD_D } from './props.ts';

type Art = (p: Pen) => void;
const FLAT = { ink: 0, shade: 0, drop: 0 } as const;
const ICE: Tone = { b: '#cfe3ea', d: '#93b6c4', l: '#f6fcfd' }, STONE: Tone = { b: '#98938a', d: '#6b665e', l: '#c2bdb2' }, WHITE: Tone = { b: '#f3efe2', d: '#cfc6ae', l: '#ffffff' };

/** Spirale d'Archimède, en points de courbe. */
export function spiral(turns: number, r: number, n = 26): number[] {
  const v: number[] = [];
  for (let i = 0; i <= n; i++) { const t = i / n, a = t * turns * 6.2832; v.push(Math.cos(a) * r * t, Math.sin(a) * r * t); }
  return v;
}

const ITEMS: Record<string, Art> = {
  crown_storm: (p) => {
    p.s('M-40 -8 Q-52 -28 -30 -34 Q-24 -54 -2 -46 Q18 -58 30 -38 Q52 -34 42 -10 Q30 0 0 -4 Q-30 0 -40 -8 Z', tone('#9fb0bf'), { light: 1 });
    p.s('M-42 46 L-46 6 L-24 24 L0 -2 L24 24 L46 6 L42 46 Z', GOLD, { light: 1 }); p.rect(-42, 36, 84, 12, GOLD.d, { drop: 0 });
    for (const [x, t] of [[-24, RED], [0, BLUE], [24, RED]] as const) p.ell(x, 41, 5, 5, t, { drop: 0 });
    // L'éclair passe devant la couronne.
    for (const [x, y] of [[-46, 4], [46, 4]] as const) p.ell(x, y, 6, 6, GOLD, { light: 1 });
    p.s('M8 -30 L-20 8 L-3 7 L-10 34 L22 -2 L5 0 L20 -30 Z', '#fdeba6', { light: 1, drop: 1.4 });
  },
  phoenix_feather: (p) => p.at(0, 0, 1, 0.5, () => {
    p.s('M0 52 Q-34 14 -26 -18 Q-20 -44 4 -54 Q28 -34 28 -8 Q28 24 0 52 Z', FIRE, { light: 1 });
    p.s('M0 44 Q-20 12 -14 -14 Q-8 -34 4 -42 Q18 -26 17 -6 Q16 20 0 44 Z', '#fbd670', { drop: 0.6 });
    p.s('M0 32 Q-9 10 -5 -8 Q0 -22 5 -24 Q10 -10 8 2 Q6 20 0 32 Z', RED, { drop: 0.5 });
    p.poly([-28, -4, -12, 2, -26, 12], RED, { drop: 0 }); p.poly([30, 6, 14, 10, 24, 22], RED, { drop: 0 }); p.poly([-20, 22, -8, 24, -13, 34], RED, { drop: 0 });
    p.tube([2, 30, 0, 44, -4, 58], [3, 5, 4], CREAM);
  }),
  titan_hammer: (p) => p.at(-2, 0, 0.92, 0.55, () => {
    p.tube([0, 54, 0, -10], [12, 12], WOOD, { light: 0.8 }); for (const y of [24, 36, 48]) p.rect(-8, y - 3, 16, 6, LEATHER, { drop: 0 });
    p.s('M-46 -46 L36 -50 L48 -38 L48 -10 L38 -2 L-44 -4 L-50 -14 L-52 -36 Z', STONE, { light: 1.4 }); p.poly([-46, -46, -30, -47, -30, -4, -44, -4, -50, -14, -52, -36], STONE.l, FLAT);
    p.rect(-12, -54, 24, 54, GOLD, { light: 1 }); p.poly([0, -38, 9, -26, 0, -14, -9, -26], RED, { drop: 0.5, light: 1 });
  }),
  league_boots: (p) => {
    const boot = (x: number, y: number, k: number): void => p.at(x, y, k, 0, () => {
      p.s('M-20 -44 L14 -44 L12 8 Q36 12 42 30 L42 38 L-22 38 L-20 8 Z', LEATHER, { light: 1 }); p.s('M-24 36 L43 36 L44 46 L-22 46 Z', DARKWOOD, { drop: 0 });
      p.s('M-24 -50 L18 -50 L18 -34 L-24 -34 Z', GOLD, { light: 1 }); p.s('M-18 6 L12 4 L13 12 L-18 14 Z', GOLD, { drop: 0 });
    });
    boot(12, -4, 0.86); boot(-10, 6, 0.96);
    p.s('M-24 10 Q-58 6 -58 -26 Q-46 -14 -36 -14 Q-46 -26 -42 -38 Q-28 -20 -20 -10 Z', WHITE, { light: 1 });
  },
  mirror_shield: (p) => {
    p.s(SHIELD_D, GOLD, { light: 1 }); p.at(0, 1, 0.8, 0, () => { p.s(SHIELD_D, ICE, { drop: 0.7 }); p.poly([-30, 6, 18, -40, 34, -40, -22, 18], '#ffffff', FLAT); p.poly([-10, 30, 38, -18, 36, -6, -4, 36], '#ffffff', FLAT); });
    for (const [x, y] of [[-32, -36], [32, -36], [0, 42]] as const) p.ell(x, y, 5, 5, SEAL, { light: 1 });
  },
  spiral_tome: (p) => {
    p.s('M-32 -44 L38 -48 L40 40 L-30 46 Z', tone('#3f7f6a'), { light: 1 }); p.s('M-28 38 L38 34 L40 46 L-26 50 Z', CREAM, { drop: 0 }); p.s('M-32 -44 L-18 -45 L-16 45 L-30 46 Z', tone('#2c5c4d'), { drop: 0 });
    p.ell(12, -4, 23, 23, CREAM, { light: 0.6 }); p.at(12, -4, 1, 0, () => p.curve(spiral(2.4, 17), 3, '#3f7f6a', 0.4));
    for (let i = 0; i < 6; i++) p.tube([-40, -36 + i * 15, -30, -41 + i * 15, -21, -35 + i * 15], [4, 5, 4], STEEL);
  },
  still_hourglass: (p) => p.at(0, 0, 0.9, 0.42, () => {
    p.s('M-26 -40 L26 -40 Q26 -12 6 0 Q26 12 26 40 L-26 40 Q-26 12 -6 0 Q-26 -12 -26 -40 Z', ICE, { light: 0.8 });
    // Le sable reste en haut : le temps ne passe plus.
    p.s('M-24 -34 L24 -34 Q22 -14 4 -4 L-4 -4 Q-22 -14 -24 -34 Z', BLUE, { drop: 0.5, light: 1 }); p.ell(0, 12, 3.4, 4.6, BLUE, { drop: 0 });
    p.rect(-34, -52, 68, 13, GOLD, { light: 1 }); p.rect(-34, 39, 68, 13, GOLD, { light: 1 });
    for (const x of [-30, 30]) p.tube([x, -40, x, 40], [5, 5], GOLD, { drop: 0.6 });
  }),
  dragon_egg: (p) => {
    const E = tone('#6f9e63');
    p.s('M-44 44 Q-30 28 0 30 Q30 28 44 44 Q20 56 -10 53 Q-34 53 -44 44 Z', tone('#c79a63'), { light: 0.8 });
    p.s('M0 -52 Q34 -34 36 6 Q34 42 0 46 Q-34 42 -36 6 Q-34 -34 0 -52 Z', E, { light: 1.4 });
    for (const [x, y] of [[-16, -22], [10, -30], [22, 2], [-24, 8], [-6, 26], [18, 26]] as const) p.s(`M${x - 8} ${y - 4} Q${x} ${y - 9} ${x + 8} ${y - 4} Q${x + 6} ${y + 7} ${x} ${y + 9} Q${x - 6} ${y + 7} ${x - 8} ${y - 4} Z`, E.d, { drop: 0, shade: 0 });
    p.s('M-26 -10 L-10 -18 L4 -6 L18 -16 L31 -8 L26 12 L10 6 L-4 16 L-18 6 L-30 10 Z', '#2f241c', { drop: 0, shade: 0 }); p.ell(-8, -1, 8, 8, '#ffd84a', FLAT); p.ell(14, -2, 7, 7, '#ffd84a', FLAT); p.dot(-7, -1, 3.2); p.dot(14, -2, 3);
  },
  lost_banner: (p) => {
    p.tube([-32, 54, -30, -46], [7, 7], WOOD, { light: 0.8 }); p.s('M-31 -58 L-22 -46 L-31 -36 L-40 -46 Z', GOLD, { light: 1 });
    p.s('M-30 -40 Q0 -50 44 -38 L36 -20 L46 -4 L30 2 L40 20 L18 14 L12 30 L-4 16 L-16 26 L-29 18 Z', SEAL, { light: 1.2 }); p.ell(28, -22, 4, 5, SEAL.d, FLAT);
    crown(p, 2, -10, 40);
  },
  golden_goose: (p) => {
    p.ell(-22, 40, 13, 10, GOLD, { light: 1.4 }); p.s('M-34 16 L-54 0 L-34 0 Z', WHITE); p.tube([2, 34, 2, 48], [4, 4], FIRE); p.tube([16, 34, 18, 48], [4, 4], FIRE);
    p.s('M-40 8 Q-28 -8 -2 -4 Q10 -6 12 -24 Q12 -46 28 -46 Q42 -44 38 -28 Q30 -18 34 0 Q38 26 14 36 Q-30 40 -40 8 Z', WHITE, { light: 1.2 });
    p.s('M-26 8 Q-8 -2 12 8 Q6 26 -10 24 Q-22 22 -26 8 Z', WHITE.d, { drop: 0.5 }); p.poly([37, -38, 54, -32, 37, -27], FIRE, { drop: 0 }); p.dot(29, -36, 3); p.s('M10 -20 Q22 -12 36 -18 L36 -10 Q22 -6 11 -11 Z', GOLD, { drop: 0.4 });
  },
  vampire_fang: (p) => {
    p.curve([-34, -50, -24, -26, 0, -18, 24, -26, 34, -50], 4, GOLD.d, 0); p.s('M-18 -24 L18 -24 L14 -8 L-14 -8 Z', GOLD, { light: 1 });
    p.s('M-13 -10 L13 -10 Q14 20 -2 44 Q-16 18 -13 -10 Z', BONE, { light: 1.4 }); p.s('M3 -10 L13 -10 Q14 20 -2 44 Q6 16 3 -10 Z', BONE.d, FLAT);
    p.s('M20 14 Q34 32 28 42 Q20 50 12 42 Q8 32 20 14 Z', RED, { light: 1 });
  },
  avalanche_horn: (p) => {
    p.tube([-46, 22, -28, 34, 0, 30, 22, 8, 32, -26], [7, 14, 22, 30, 36], tone('#e2d3ae'), { light: 1.2 }); p.ell(33, -30, 22, 11, IRON, { light: 0.8 }, 0.25); p.ell(33, -31, 15, 6.5, NIGHT, { drop: 0 }, 0.25);
    p.tube([-24, 24, -18, 42], [6, 6], GOLD, { drop: 0 }); p.tube([4, 14, 18, 34], [6, 6], GOLD, { drop: 0 }); p.ell(-48, 21, 6, 6, GOLD);
    p.at(-20, -18, 1, 0.3, () => { for (let i = 0; i < 3; i++) p.at(0, 0, 1, (i * Math.PI) / 3, () => p.rect(-3.4, -24, 6.8, 48, ICE, { drop: 0.5 })); p.ell(0, 0, 8, 8, '#ffffff', { drop: 0 }); });
  },
};
export const itemArt = (id: string): Art | null => ITEMS[id] ?? null;
/** La plume du dossier, pour les scènes de campagne. */
export const quill: (p: Pen, x: number, y: number, s: number, rot?: number, t?: Tone) => void = (p, x, y, s, rot = 0, t = WHITE) => p.at(x, y, s / 100, rot, () => {
  p.s('M0 34 Q-22 6 -14 -22 Q-8 -44 14 -54 Q24 -30 18 -6 Q14 18 0 34 Z', t, { light: 1 }); p.poly([-16, -6, -4, -2, -15, 8], t.d, FLAT); p.poly([19, -14, 8, -8, 17, 0], t.d, FLAT);
  p.tube([4, -20, 1, 14, -3, 48], [2, 5, 3], CREAM, { drop: 0 }); p.poly([-6, 40, 1, 41, -5, 56], '#2b2118', FLAT);
});
