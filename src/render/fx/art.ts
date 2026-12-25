/**
 * Petites découpes des effets, dessinées en code avec la même plume que les images provisoires du jeu.
 * Chaque dessin occupe w × h cases de 100 unités.
 */
import { BONE, CREAM, FIRE, GOLD, INK, IRON, RED, SPECTRE, STEEL, WOOD, tone, type Tone } from '../../assets/placeholder/color.ts';
import type { Pen } from '../../assets/placeholder/pen.ts';
import { bomb, bone, coin, crown, eye, flame, hammer, heart, leaf, lute, mug, rune, shield, skull, star, sword, tombstone, tuft } from '../../assets/placeholder/props.ts';
import type { BiomeId } from '../../sim/types.ts';

export interface Art { w: number; h: number; ink?: number; border?: number; paint: (p: Pen) => void }
const FLAT = { ink: 0, shade: 0, drop: 0 } as const;
const SOFT = { drop: 0, light: 0.8 } as const;
const one = (paint: (p: Pen) => void, ink = 3.2, border = 5): Art => ({ w: 1, h: 1, paint, ink, border });

const WHITE = tone('#ffffff', 0.12, 0.2);
const SMOKE = tone('#cfc7b8'), DARKSMOKE = tone('#8a8177'), GREEN = tone('#8fc65a'), POISON = tone('#9fc24a');
const ICE: Tone = { b: '#cfe6f0', d: '#93b9cc', l: '#ffffff' }, STONE = tone('#a49c8f'), VINE = tone('#5f7f3c'), PETAL = tone('#f2a65a');

const puff = (t: Tone, seed: number) => (p: Pen): void => {
  const n = 5;
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + seed; p.ell(50 + Math.cos(a) * 19, 52 + Math.sin(a) * 16, 18 + (i % 2) * 4, 16 + (i % 2) * 3, t, { drop: 0, light: 0.8 }); }
  p.ell(50, 50, 23, 20, t, { ink: 0, drop: 0, shade: 0 });
  p.curve([36, 52, 44, 42, 56, 44, 58, 54, 50, 58], 0.9, t.d);
};
const burst = (t: Tone, n: number, inner: number, core?: Tone) => (p: Pen): void => {
  const v: number[] = [], w: number[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * 6.283, r = i % 2 ? inner : 46 - (i % 3) * 4;
    v.push(50 + Math.cos(a) * r, 50 + Math.sin(a) * r); w.push(50 + Math.cos(a) * r * 0.6, 50 + Math.sin(a) * r * 0.6);
  }
  p.poly(v, t, { light: 0.8 });
  if (core) p.poly(w, core, { ink: 0, shade: 0, drop: 0 });
};
const bramble = (flip: number) => (p: Pen): void => {
  p.tube([50 - 30 * flip, 96, 50 - 34 * flip, 60, 50, 38, 50 + 26 * flip, 52, 50 + 12 * flip, 70], [11, 10, 9, 7, 3], VINE, SOFT);
  p.tube([50 + 26 * flip, 96, 50 + 34 * flip, 66, 50 + 16 * flip, 30, 50 - 10 * flip, 14], [10, 9, 7, 3], VINE, SOFT);
  for (const [x, y, a] of [[-30, 70, -1.3], [-12, 44, -0.4], [14, 42, 0.6], [32, 66, 1.4], [22, 36, 1.2], [-2, 18, -0.8]] as const) {
    p.at(50 + x * flip, y, 1, a * flip, () => p.s('M-5 3 L0 -15 L5 3 Z', tone('#d9cf9d'), { drop: 0, shade: 0.5 }));
  }
};
const flower = (t: Tone, h: number) => (p: Pen): void => {
  p.tube([50, 98, 47, 70, 50, h + 6], [5, 5, 4], GREEN, { drop: 0 });
  p.s(`M49 82 Q28 78 22 62 Q42 62 49 82 Z`, GREEN, { drop: 0 }); p.s(`M50 74 Q70 72 78 56 Q58 54 50 74 Z`, GREEN, { drop: 0 });
  for (let i = 0; i < 6; i++) p.at(50, h, 1, (i * Math.PI) / 3, () => p.ell(0, -13, 8, 12, t, { drop: 0, light: 0.6 }));
  p.ell(50, h, 9, 9, GOLD, { drop: 0 });
};
const mist = (p: Pen): void => {
  const t = tone('#e7ebe4', 0.14);
  for (const [x, y, r] of [[34, 62, 24], [66, 48, 30], [104, 42, 34], [142, 52, 28], [170, 64, 20], [84, 66, 26], [124, 68, 24]] as const) p.ell(x, y, r, r * 0.72, t, { drop: 0, light: 0.6 });
  p.ell(100, 58, 62, 20, t, FLAT);
  p.curve([60, 56, 72, 44, 88, 48, 86, 60, 76, 60], 0.8, t.d); p.curve([116, 52, 130, 40, 146, 48, 140, 58], 0.8, t.d);
};
const ghost = (p: Pen): void => {
  p.s('M50 6 Q86 8 84 48 Q84 76 92 92 Q80 90 74 82 Q68 98 58 88 Q50 100 42 88 Q30 98 26 82 Q20 90 8 92 Q16 76 16 48 Q14 8 50 6 Z', SPECTRE, { light: 1.2 });
  p.ell(37, 40, 8, 11, INK, FLAT); p.ell(64, 40, 8, 11, INK, FLAT); p.ell(51, 64, 9, 13, INK, FLAT);
};
const boltArt = (p: Pen): void => {
  p.s('M58 0 L24 132 L52 128 L18 232 L46 226 L30 296 L88 196 L58 200 L92 104 L62 108 L86 0 Z', { b: '#ffe06a', d: '#f0a92e', l: '#fffbe0' }, { light: 1.6 });
  p.s('M66 10 L40 118 L64 116 L38 214 L58 210 L46 260 L72 190 L48 192 L76 100 L52 104 L74 10 Z', '#fffdf0', FLAT);
};
const bigSword = (p: Pen): void => {
  p.at(50, 100, 1, Math.PI, () => {
    p.s('M-15 34 L-15 -66 L0 -96 L15 -66 L15 34 Z', { b: '#fbe9a6', d: '#d9a93a', l: '#fffdf0' }, { light: 1.6 });
    p.line('M0 -74 L0 26', 1, GOLD.d);
    p.s('M-42 32 Q0 44 42 32 L42 46 Q0 56 -42 46 Z', GOLD, { light: 1 }); p.rect(-7, 50, 14, 32, RED); p.ell(0, 88, 11, 11, GOLD, { light: 1 });
  });
};
const hand = (p: Pen): void => {
  p.tube([50, 100, 48, 70, 50, 54], [17, 14, 20], BONE, SOFT);
  for (const [x, y, r] of [[26, 34, -0.5], [40, 18, -0.15], [56, 15, 0.1], [71, 24, 0.4]] as const) p.tube([50, 56, (50 + x) / 2 + r * 4, (56 + y) / 2, x, y], [9, 8, 6], BONE, SOFT);
  p.tube([56, 62, 76, 56, 86, 44], [9, 8, 5], BONE, SOFT);
};
/** Fissures à plat, pour séismes et coups au sol. */
const crack = (p: Pen): void => {
  const r = p.r;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.283 + r.range(-0.2, 0.2), v: number[] = [100, 100];
    let x = 100, y = 100, d = a;
    for (let k = 0; k < 4; k++) { d += r.range(-0.55, 0.55); x += Math.cos(d) * r.range(14, 26); y += Math.sin(d) * r.range(14, 26); v.push(x, y); }
    p.tube(v, [13, 9, 6, 1], '#35281d', { ink: 0, shade: 0, drop: 0 });
  }
};
const scorch = (p: Pen): void => {
  const v: number[] = [];
  for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283, k = i % 2 ? 58 : 88 - p.r.range(0, 22); v.push(100 + Math.cos(a) * k, 100 + Math.sin(a) * k); }
  p.poly(v, '#4a3a2c', FLAT); p.ell(100, 100, 40, 40, '#2f241b', FLAT);
};
const runeCircle = (p: Pen): void => {
  const c = p.ctx;
  c.strokeStyle = '#ffffff'; c.lineCap = 'round';
  for (const [r, w] of [[92, 4], [84, 2], [54, 3]] as const) { c.lineWidth = w; c.beginPath(); c.arc(100, 100, r, 0, 6.2832); c.stroke(); }
  c.lineWidth = 3;
  for (let k = 0; k < 2; k++) { c.beginPath(); for (let i = 0; i <= 3; i++) { const a = (i / 3) * 6.283 + k * Math.PI - 1.57; c.lineTo(100 + Math.cos(a) * 54, 100 + Math.sin(a) * 54); } c.stroke(); }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.283;
    c.save(); c.translate(100 + Math.cos(a) * 69, 100 + Math.sin(a) * 69); c.rotate(a + 1.57); c.lineWidth = 2.6;
    c.beginPath(); c.moveTo(-4, 8); c.lineTo(-4, -8);
    if (i % 3 !== 1) c.lineTo(5, -2);
    if (i % 2) { c.moveTo(-4, 0); c.lineTo(5, 7); }
    c.stroke(); c.restore();
  }
};
const splat = (p: Pen): void => {
  const v: number[] = [];
  for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283, k = i % 2 ? 44 : 78 - p.r.range(0, 24); v.push(100 + Math.cos(a) * k, 100 + Math.sin(a) * k); }
  p.blob(v, '#ffffff', FLAT);
  for (let i = 0; i < 6; i++) { const a = p.r.range(0, 6.28), d = p.r.range(78, 92); p.ell(100 + Math.cos(a) * d, 100 + Math.sin(a) * d, 5, 5, '#ffffff', FLAT); }
};
const swirl = (p: Pen): void => { p.tube([14, 74, 34, 86, 66, 78, 78, 52, 62, 30, 42, 36, 42, 52, 54, 54], [3, 8, 11, 10, 8, 7, 5, 2], WHITE, SOFT); };
const slash = (p: Pen): void => { p.s('M8 78 Q30 14 96 14 Q50 34 30 88 Q18 90 8 78 Z', WHITE, { ...SOFT, ink: 0.7 }); };

const LIST = {
  star: one((p) => star()(p, 50, 50, 88)),
  starWhite: one((p) => star(CREAM)(p, 50, 50, 84)),
  sparkle: one((p) => p.s('M50 4 Q54 44 96 50 Q54 56 50 96 Q46 56 4 50 Q46 44 50 4 Z', { b: '#ffe58a', d: '#eebf4a', l: '#fffbe6' }, { light: 1.2, drop: 0 })),
  coin: one((p) => coin(p, 50, 50, 84)),
  puff: one(puff(SMOKE, 0.4)),
  puffDark: one(puff(DARKSMOKE, 1.3)),
  puffWhite: one(puff(tone('#f4efe2', 0.12), 2.1)),
  puffGreen: one(puff(POISON, 0.9)),
  flame: one((p) => flame()(p, 50, 50, 92)),
  flame2: one((p) => flame({ b: '#f6b03a', d: '#e8722a', l: '#fff0a0' })(p, 50, 50, 92, 0, -1)),
  boom: one(burst(FIRE, 10, 27, { b: '#ffe27a', d: '#ffe27a', l: '#ffe27a' })),
  boomWhite: one(burst(CREAM, 9, 25)),
  spark: one((p) => p.s('M50 6 L60 42 L94 50 L60 58 L50 94 L40 58 L6 50 L40 42 Z', '#fff3b8', { drop: 0, shade: 0 })),
  confetti: one((p) => p.s('M18 34 L70 16 L84 62 L32 82 Z', WHITE, { drop: 0, light: 0.5 }), 2.4),
  curl: one((p) => p.tube([22, 18, 62, 24, 38, 48, 70, 58, 44, 84], [10, 12, 12, 12, 8], WHITE, SOFT), 2.4),
  leaf: one((p) => leaf(GREEN)(p, 50, 50, 92)),
  leafGold: one((p) => leaf(tone('#d9b84a'))(p, 50, 50, 92)),
  petal: one((p) => p.s('M50 8 Q86 40 62 84 Q50 96 38 84 Q14 40 50 8 Z', PETAL, SOFT)),
  heart: one((p) => heart(RED)(p, 50, 50, 88)),
  plus: one((p) => p.s('M36 8 L64 8 L64 36 L92 36 L92 64 L64 64 L64 92 L36 92 L36 64 L8 64 L8 36 L36 36 Z', tone('#7cbf5c'), { light: 1.2 })),
  skull: one((p) => skull(p, 50, 50, 90)),
  bone: one((p) => bone(p, 50, 50, 92)),
  rune0: one((p) => rune(SPECTRE, 0)(p, 50, 50, 90)), rune1: one((p) => rune(SPECTRE, 1)(p, 50, 50, 90)), rune2: one((p) => rune(SPECTRE, 3)(p, 50, 50, 90)),
  runeGold: one((p) => rune(GOLD, 2)(p, 50, 50, 90)),
  note: one((p) => { p.tube([64, 78, 64, 16], [7, 7], IRON); p.s('M60 14 Q86 22 88 48 Q78 36 60 36 Z', IRON); p.ell(48, 78, 19, 14, IRON, { light: 0.8 }, -0.3); }),
  lute: one((p) => lute(p, 50, 50, 92, 0.5)),
  shield: one((p) => shield(STEEL)(p, 50, 50, 90)),
  sword: one((p) => sword(p, 50, 50, 94)),
  hammer: one((p) => hammer(p, 50, 50, 92)),
  mug: one((p) => mug(p, 50, 50, 90)),
  crown: one((p) => crown(p, 50, 50, 88)),
  bomb: one((p) => bomb(p, 50, 50, 90)),
  tomb: one((p) => tombstone(STONE)(p, 50, 50, 96)),
  flake: one((p) => { for (let i = 0; i < 6; i++) p.at(50, 50, 1, (i * Math.PI) / 3, () => { p.tube([0, 0, 0, -42], [9, 6], ICE, { drop: 0, shade: 0.4 }); p.line('M0 -26 L12 -36', 1.6, ICE.d); p.line('M0 -26 L-12 -36', 1.6, ICE.d); }); p.ell(50, 50, 12, 12, ICE, { drop: 0 }); }),
  drop: one((p) => p.s('M50 6 Q86 52 70 78 Q50 100 30 78 Q14 52 50 6 Z', POISON, { light: 1.2 })),
  web: one((p) => { for (let i = 0; i < 8; i++) p.at(50, 50, 1, (i * Math.PI) / 4, () => p.line('M0 0 L0 -46', 1.3, '#ffffff', 0)); for (const r of [15, 28, 40]) for (let i = 0; i < 8; i++) p.at(50, 50, 1, (i * Math.PI) / 4, () => p.line(`M0 ${-r} Q${r * 0.35} ${-r * 0.75} ${r * 0.707} ${-r * 0.707}`, 1.1, '#ffffff', 0)); }, 2, 2.5),
  rock: one((p) => p.s('M10 70 L20 34 L46 14 L78 24 L92 58 L74 86 L30 88 Z', STONE, { light: 1.2 })),
  rock2: one((p) => p.s('M16 58 L34 24 L70 18 L88 48 L68 82 L28 80 Z', tone('#8b8378'), { light: 1.2 })),
  splinter: one((p) => p.s('M42 6 L62 14 L58 92 L40 86 Z', WOOD, { light: 0.8 })),
  slash: one(slash, 2.4, 3),
  swirl: one(swirl, 2.4, 4),
  anger: one((p) => { for (let i = 0; i < 4; i++) p.at(50, 50, 1, (i * Math.PI) / 2, () => p.s('M8 -10 Q10 -36 38 -40 Q34 -16 12 -8 Z', RED, SOFT)); }),
  bang: one((p) => { p.s('M38 6 L64 6 L58 62 L44 62 Z', GOLD, { light: 1 }); p.ell(51, 82, 11, 11, GOLD, { light: 1 }); }),
  halo: one((p) => { p.ell(50, 50, 46, 24, GOLD, { light: 1 }); p.ctx.globalCompositeOperation = 'destination-out'; p.ell(50, 50, 28, 11, '#000000', FLAT); p.ctx.globalCompositeOperation = 'source-over'; }),
  ghost: one(ghost),
  bramble: one(bramble(1)), bramble2: one(bramble(-1)),
  flower: one(flower(tone('#f6f0e2', 0.12), 34)), flower2: one(flower(PETAL, 44)),
  hand: one(hand),
  root: one((p) => { p.tube([20, 98, 26, 60, 50, 40, 58, 16], [13, 12, 9, 3], WOOD, SOFT); p.tube([82, 98, 74, 66, 54, 52], [12, 10, 4], WOOD, SOFT); p.at(60, 24, 0.3, 0.7, () => leaf(GREEN)(p, 0, 0, 100)); }),
  // Projectiles, pointe vers la droite
  arrow: one((p) => { p.line('M8 50 L74 50', 2.6, WOOD.d, 0); p.s('M96 50 L70 36 L76 50 L70 64 Z', STEEL); p.s('M4 36 L24 36 L30 50 L24 64 L4 64 L12 50 Z', RED, { shade: 0.7 }); }, 2.6),
  bolt: one((p) => { p.tube([14, 50, 72, 50], [11, 11], DARK, SOFT); p.s('M96 50 L68 32 L68 68 Z', STEEL, { light: 1 }); p.s('M6 34 L26 40 L26 60 L6 66 Z', IRON); }, 2.6),
  fireball: one((p) => { p.s('M96 50 Q92 80 62 80 Q30 78 4 60 Q22 56 26 50 Q14 42 6 30 Q34 34 44 24 Q54 18 66 20 Q92 22 96 50 Z', FIRE, { light: 1 }); p.ell(66, 50, 17, 17, '#fff0a0', FLAT); }),
  cannonball: one((p) => { p.ell(50, 50, 34, 34, tone('#4b4f56'), { light: 1.8 }); p.ell(39, 38, 7, 6, '#b9bec2', FLAT); }),
  magic: one((p) => { burst({ b: '#7fd3e6', d: '#3f9ec0', l: '#e6fbff' }, 8, 26)(p); p.ell(50, 50, 16, 16, '#ffffff', FLAT); }),
  leafDart: one((p) => { p.at(50, 50, 1, Math.PI / 2, () => leaf(tone('#b7d763'))(p, 0, 0, 96)); }),
  runeShot: one((p) => { p.s('M50 6 L94 50 L50 94 L6 50 Z', tone('#4d5a66'), { light: 1 }); rune(GOLD, 0)(p, 50, 50, 56); }),
  // Grands formats
  lightning: { w: 1, h: 3, ink: 3, border: 6, paint: boltArt },
  bigSword: { w: 1, h: 2, ink: 3, border: 5, paint: bigSword },
  eye: { w: 2, h: 1, ink: 3, border: 5, paint: (p: Pen) => p.at(100, 50, 1.9, 0, () => eye(tone('#4a86c4'))(p, 0, 0, 96)) },
  mist: { w: 2, h: 1, ink: 2.4, border: 5, paint: mist },
  // À plat, sans liseré
  crack: { w: 2, h: 2, border: 0, paint: crack },
  scorch: { w: 2, h: 2, border: 0, paint: scorch },
  runeCircle: { w: 2, h: 2, border: 0, paint: runeCircle },
  splat: { w: 2, h: 2, border: 0, paint: splat },
} satisfies Record<string, Art>;
const DARK = tone('#5d4a38');

export type FxName = keyof typeof LIST;
export const FX_ART: Readonly<Record<FxName, Art>> = LIST;

/** Menus détails semés au sol, propres à chaque ambiance (deux variantes de chaque). */
export function detailArt(biome: BiomeId): Art[] {
  const grass = (t: Tone, s: number) => one((p) => { tuft(p, 50, 92, s, t); }, 3, 3.6);
  const stones = (t: Tone) => one((p) => { p.ell(34, 78, 20, 15, t, { light: 1 }); p.ell(66, 82, 15, 11, t, { light: 1 }); p.ell(54, 66, 11, 9, t, { light: 1 }); }, 3, 3.6);
  const bloom = (t: Tone) => one((p) => { tuft(p, 50, 94, 34, tone('#7f9f4c')); for (const [x, y] of [[34, 54], [58, 40], [72, 62]] as const) { p.line(`M50 92 L${x} ${y}`, 0.8, '#5c7a38', 0); p.ell(x, y, 9, 9, t, { drop: 0, light: 0.8 }); p.dot(x, y, 3, GOLD.b); } }, 3, 3.6);
  switch (biome) {
    case 'meadow': return [grass(tone('#86a653'), 48), grass(tone('#9db865'), 40), stones(tone('#b3ab98')), bloom(tone('#f7f1e0', 0.12)), bloom(tone('#e98a5a'))];
    case 'snow': return [grass(tone('#b7b28c'), 40), stones(tone('#cdd6d8')), one((p) => p.s('M8 92 Q22 62 50 60 Q80 60 92 92 Q50 98 8 92 Z', tone('#ffffff', 0.13), { light: 0.6 }), 3, 3.6), grass(tone('#8fa39a'), 36), one((p) => { p.tube([48, 96, 50, 60, 40, 30], [7, 6, 3], DARK, SOFT); p.tube([50, 62, 66, 40], [5, 2], DARK, SOFT); }, 3, 3.6)];
    case 'desert': return [stones(tone('#cfa874')), grass(tone('#b9a35a'), 38), one((p) => { p.s('M36 94 Q26 56 42 44 Q58 40 62 60 Q64 82 58 94 Z', tone('#8aa35c'), { light: 0.8 }); for (const [x, y] of [[42, 58], [52, 66], [46, 78]] as const) p.line(`M${x} ${y} L${x + 5} ${y - 4}`, 0.8, '#fbf2d8'); p.ell(48, 42, 6, 5, tone('#d9654a'), SOFT); }, 3, 3.6), one((p) => bone(p, 50, 80, 56, 1.2), 3, 3.6), stones(tone('#b98f5e'))];
    case 'swamp': return [grass(tone('#6f7c45'), 48), one((p) => { for (const x of [34, 50, 66]) { p.tube([x, 96, x + 2, 40], [4, 3], tone('#6b7a48'), { drop: 0 }); p.tube([x + 2, 46, x + 2, 22], [9, 8], tone('#7a5a3a'), { drop: 0 }); } }, 3, 3.6), one((p) => { p.s('M44 94 L44 66 L58 66 L58 94 Z', CREAM, { drop: 0 }); p.s('M22 68 Q26 38 51 36 Q78 40 80 68 Q50 76 22 68 Z', tone('#b5573f'), { light: 1 }); p.dot(40, 54, 4, '#f6efdf'); p.dot(58, 48, 4, '#f6efdf'); p.dot(66, 60, 3, '#f6efdf'); }, 3, 3.6), stones(tone('#7f8577')), grass(tone('#8b8d4c'), 38)];
  }
}
