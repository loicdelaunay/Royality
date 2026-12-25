/** Accessoires dessinés dans une boîte de −50 à 50, réutilisés par les bâtiments, les unités, les icônes et les scènes. */
import { BONE, CREAM, DARKWOOD, FIRE, GOLD, INK, IRON, LEATHER, RED, SEAL, SPECTRE, STEEL, WOOD, tone, type Tone } from './color.ts';
import type { Fill, Pen } from './pen.ts';

type Prop = (p: Pen, x: number, y: number, s: number, rot?: number, sx?: number) => void;
/** `s` = taille finale en unités de dessin (l'accessoire fait 100 de côté). */
const prop = (fn: (p: Pen) => void): Prop => (p, x, y, s, rot = 0, sx = 1) => p.at(x, y, s / 100, rot, () => fn(p), sx);
const FLAT = { ink: 0, shade: 0, drop: 0 } as const;

// ── Armes ── (poignée en bas, pointe en haut)
export const sword = prop((p) => {
  p.s('M-7 18 L-7 -34 L0 -50 L7 -34 L7 18 Z', STEEL, { shade: 1.4 });
  p.line('M0 -36 L0 12', 0.5, STEEL.d);
  p.s('M-20 16 Q0 22 20 16 L20 25 Q0 30 -20 25 Z', GOLD);
  p.rect(-4.5, 27, 9, 15, LEATHER, { shade: 0.6 });
  p.ell(0, 46, 6, 6, GOLD);
});
export const axe = prop((p) => {
  p.tube([-2, 50, 0, 0, 2, -48], [8, 7, 8], WOOD);
  p.s('M4 -42 Q34 -52 44 -30 Q46 -12 34 2 Q22 -14 4 -14 Z', STEEL, { shade: 1.2 });
  p.s('M-3 -36 L-16 -32 L-16 -20 L-3 -18 Z', IRON);
});
export const hammer = prop((p) => {
  p.tube([0, 50, 0, -20], [9, 9], WOOD);
  p.s('M-32 -44 L26 -44 L34 -36 L34 -20 L26 -12 L-32 -12 Z', IRON, { light: 1 });
  p.rect(-8, -47, 16, 38, GOLD);
});
export const bow = prop((p) => {
  p.tube([-14, -50, 12, -34, 20, 0, 12, 34, -14, 50], [5, 9, 11, 9, 5], WOOD, { light: 0.6 });
  p.line('M-14 -49 L-14 49', 0.55, '#8a7a5e', 0);
  p.rect(14, -9, 11, 18, LEATHER, { shade: 0.5 });
});
export const arrow = prop((p) => {
  p.line('M0 46 L0 -36', 1.5, WOOD.d, 0);
  p.s('M0 -50 L9 -30 L0 -35 L-9 -30 Z', STEEL);
  p.s('M0 26 L10 36 L10 50 L0 42 L-10 50 L-10 36 Z', RED, { shade: 0.7 });
});
export const crossbow = prop((p) => {
  p.rect(-7, -34, 14, 80, WOOD);
  p.tube([-48, -8, -30, -30, 0, -38, 30, -30, 48, -8], [5, 9, 12, 9, 5], IRON);
  p.line('M-46 -8 L0 8 L46 -8', 0.7, '#d9cba6', 0);
  p.line('M0 8 L0 -48', 1.5, STEEL.b, 0);
  p.s('M0 -54 L7 -38 L-7 -38 Z', STEEL);
});
export const staff = (tip: Tone): Prop => prop((p) => {
  p.tube([0, 50, 1, 0, -1, -26], [6, 7, 8], WOOD);
  p.tube([-1, -26, -16, -34, -8, -50], [7, 5, 3], WOOD);
  p.tube([-1, -26, 14, -34, 8, -50], [7, 5, 3], WOOD);
  p.ell(0, -38, 9, 9, tip, { light: 1.5 });
});
export const crossed = (a: Prop, b: Prop): Prop => prop((p) => { a(p, 0, 0, 100, -0.75, -1); b(p, 0, 0, 100, 0.75); });

// ── Protection ──
export const SHIELD_D = 'M-38 -44 Q0 -34 38 -44 Q44 8 0 50 Q-44 8 -38 -44 Z';
export const shield = (fill?: Fill, device?: (p: Pen) => void): Prop => prop((p) => {
  p.s(SHIELD_D, GOLD);
  p.at(0, 0, 0.82, 0, () => p.s(SHIELD_D, fill ?? p.cloth, { light: 0.8 }));
  device?.(p);
});
export const helmet = prop((p) => {
  p.s('M-34 40 L-36 -4 Q-34 -44 0 -46 Q34 -44 36 -4 L34 40 L14 44 L8 12 L-8 12 L-14 44 Z', STEEL, { light: 1 });
  p.s('M-26 -8 L-6 -4 L-6 6 L-26 2 Z', INK, FLAT); p.s('M26 -8 L6 -4 L6 6 L26 2 Z', INK, FLAT);
  p.rect(-4, -48, 8, 46, GOLD, { shade: 0.6 });
});
export const cuirass = prop((p) => {
  p.s('M-20 -44 Q0 -28 20 -44 L44 -34 L36 -8 L30 -10 L32 40 Q0 52 -32 40 L-30 -10 L-36 -8 L-44 -34 Z', STEEL, { light: 1 });
  p.line('M0 -32 L0 44', 0.7); p.line('M-28 14 Q0 22 28 14', 0.7); p.line('M-28 28 Q0 36 28 28', 0.7);
  p.dot(-24, -28, 3, GOLD.b); p.dot(24, -28, 3, GOLD.b);
});

// ── Commerce, auberge, forge ──
export const coin = prop((p) => {
  p.ell(0, 0, 46, 46, GOLD, { light: 1.2 });
  p.ell(0, 0, 32, 32, GOLD.l, { ink: 0.5, shade: 0.5, drop: 0 });
  p.s('M-18 12 L-20 -12 L-9 -2 L0 -18 L9 -2 L20 -12 L18 12 Z', GOLD, { ink: 0.6 });
});
export const coins = prop((p) => {
  const put = (x: number, y: number): void => { p.ell(x, y, 19, 9, GOLD, { ink: 0.8, drop: 0, light: 1 }); p.ell(x, y - 1, 11, 4, GOLD.l, { ink: 0.35, shade: 0, drop: 0 }); };
  p.s('M-50 42 Q-30 12 0 4 Q34 12 50 42 Q0 56 -50 42 Z', GOLD);
  for (const [x, y] of [[-30, 36], [30, 36], [0, 40], [-16, 24], [18, 24], [-2, 12], [0, 2], [0, -7]] as const) put(x, y);
});
export const barrel = prop((p) => {
  p.s('M-28 -44 Q-42 0 -28 46 Q0 52 28 46 Q42 0 28 -44 Q0 -50 -28 -44 Z', WOOD, { light: 0.8 });
  p.line('M-12 -46 Q-20 0 -12 48', 0.55); p.line('M10 -46 Q18 0 10 48', 0.55);
  p.s('M-34 -26 Q0 -20 34 -26 L36 -16 Q0 -10 -36 -16 Z', IRON, { drop: 0 }); p.s('M-36 18 Q0 24 36 18 L34 28 Q0 34 -34 28 Z', IRON, { drop: 0 });
});
export const crate = prop((p) => {
  p.rect(-40, -36, 80, 76, WOOD, { light: 0.6 });
  p.poly([-40, -36, -26, -36, 40, 30, 40, 40, 26, 40, -40, -26], WOOD.l, { ink: 0.6, shade: 0.4, drop: 0 });
  p.rect(-44, -42, 88, 13, WOOD, { ink: 0.9 }); p.rect(-44, 32, 88, 13, WOOD, { ink: 0.9 });
});
export const sack = prop((p) => {
  p.s('M-14 -26 Q-50 6 -36 40 Q0 54 36 40 Q50 6 14 -26 Z', { b: '#d3b684', d: '#a98b58', l: '#ecd7ae' }, { light: 0.7 });
  p.s('M-20 -46 Q0 -36 20 -46 L13 -26 Q0 -22 -13 -26 Z', '#d3b684'); p.line('M-15 -27 Q0 -21 15 -27', 1.4, DARKWOOD.b);
  p.ell(0, 14, 13, 13, GOLD, { ink: 0.7, drop: 0 });
});
export const mug = prop((p) => {
  p.s('M22 -18 Q50 -20 48 8 Q46 30 22 30 L22 18 Q34 18 35 6 Q35 -6 22 -6 Z', WOOD);
  p.rect(-32, -28, 56, 74, WOOD, { light: 0.8 });
  p.line('M-14 -20 L-14 44', 0.6); p.line('M6 -20 L6 44', 0.6);
  p.rect(-34, 26, 60, 11, GOLD, { drop: 0 });
  p.s('M-40 -20 Q-46 -36 -30 -38 Q-26 -52 -8 -46 Q8 -56 18 -42 Q36 -40 30 -22 Q26 -8 18 -18 Q10 -8 4 -18 Q-6 -4 -14 -18 Q-26 -10 -40 -20 Z', CREAM);
});
export const anvil = prop((p) => {
  p.s('M-20 44 L-14 20 Q-10 10 -20 4 Q-44 2 -50 -18 L-30 -20 L-30 -28 L40 -28 L40 -6 Q20 0 14 10 Q12 20 20 44 Z', IRON, { light: 1.2 });
  p.rect(-28, 38, 56, 11, IRON);
});
export const scales = prop((p) => {
  p.tube([0, 46, 0, -40], [7, 6], GOLD); p.tube([-40, -26, 0, -36, 40, -26], [5, 7, 5], GOLD); p.ell(0, -42, 7, 7, GOLD); p.rect(-20, 40, 40, 9, GOLD);
  for (const x of [-38, 38]) { p.line(`M${x} -26 L${x - 13} 6`, 0.5); p.line(`M${x} -26 L${x + 13} 6`, 0.5); p.s(`M${x - 17} 5 L${x + 17} 5 Q${x} 26 ${x - 17} 5 Z`, GOLD); }
});
export const lantern = (light: Tone): Prop => prop((p) => {
  p.line('M0 -50 L0 -34', 1.2);
  p.s('M-20 -20 L0 -38 L20 -20 Z', IRON);
  p.rect(-15, -20, 30, 44, light, { shade: 0.5, light: 1.4 }); p.line('M0 -20 L0 24', 0.8);
  p.rect(-20, 23, 40, 9, IRON);
});
export const gem = (t: Tone): Prop => prop((p) => {
  p.s('M-34 -20 L-16 -44 L16 -44 L34 -20 L0 46 Z', t, { light: 1 });
  p.line('M-34 -20 L34 -20', 0.6); p.line('M-12 -20 L0 44', 0.5); p.line('M12 -20 L0 44', 0.5); p.line('M-12 -20 L-4 -44', 0.5); p.line('M12 -20 L4 -44', 0.5);
});
export const pickaxe = prop((p) => {
  p.tube([0, 50, 0, -30], [8, 8], WOOD);
  p.s('M-50 -14 Q-30 -46 0 -46 Q30 -46 50 -14 Q26 -30 0 -30 Q-26 -30 -50 -14 Z', IRON, { light: 1 });
});
/** Pépite et minerai d'or dans la roche. */
export const ore = prop((p) => {
  p.s('M-48 44 L-40 -2 L-16 -34 L14 -44 L42 -14 L48 44 Z', { b: '#a59a86', d: '#7a7060', l: '#c8beaa' }, { light: 1 });
  p.s('M-26 20 L-20 -6 L-4 -10 L4 8 L-8 24 Z', GOLD, { light: 1.5 }); p.s('M8 -20 L22 -26 L30 -8 L18 2 Z', GOLD, { light: 1.5 }); p.s('M14 22 L28 14 L36 30 L22 38 Z', GOLD, { light: 1.5 });
});

// ── Nature, magie ──
export const STAR_D = 'M0 -48 L13 -16 L47 -14 L21 8 L30 42 L0 23 L-30 42 L-21 8 L-47 -14 L-13 -16 Z';
export const star = (t: Tone = GOLD): Prop => prop((p) => p.s(STAR_D, t, { light: 1 }));
export const sun = (t: Tone = GOLD): Prop => prop((p) => {
  for (let i = 0; i < 12; i++) p.at(0, 0, 1, (i * Math.PI) / 6, () => p.s(i % 2 ? 'M-7 -26 L0 -48 L7 -26 Z' : 'M-8 -26 L0 -40 L8 -26 Z', t, { drop: 0, shade: 0.6 }));
  p.ell(0, 0, 27, 27, t, { light: 1.2 });
});
export const moon = (t: Tone): Prop => prop((p) => p.s('M12 -46 Q-44 -38 -42 6 Q-36 48 14 46 Q-14 30 -14 0 Q-14 -30 12 -46 Z', t, { light: 1 }));
export const leaf = (t: Tone): Prop => prop((p) => { p.s('M0 -50 Q42 -18 24 22 Q14 40 0 44 Q-14 40 -24 22 Q-42 -18 0 -50 Z', t, { light: 0.8 }); p.line('M0 -38 L0 50', 0.8, t.d, 0.6); p.line('M0 -8 L14 -20', 0.5, t.d); p.line('M0 -8 L-14 -20', 0.5, t.d); p.line('M0 14 L15 2', 0.5, t.d); p.line('M0 14 L-15 2', 0.5, t.d); });
export const flame = (t: Tone = FIRE): Prop => prop((p) => {
  p.s('M0 -50 Q8 -28 26 -14 Q46 12 30 34 Q0 58 -30 34 Q-44 12 -24 -10 Q-18 6 -10 4 Q-16 -26 0 -50 Z', { b: t.b, d: t.d, l: t.l }, { shade: 1.2 });
  p.s('M4 -10 Q22 14 16 30 Q0 46 -16 30 Q-22 16 -8 6 Q0 4 4 -10 Z', t.l, { ink: 0, shade: 0, drop: 0 });
});
export const crystal = (t: Tone): Prop => prop((p) => {
  p.s('M-38 44 L-44 10 L-30 -8 L-18 44 Z', t); p.s('M38 44 L46 0 L30 -20 L16 44 Z', t);
  p.s('M-20 46 L-18 -24 L2 -50 L20 -20 L20 46 Z', t, { light: 1.4 }); p.line('M2 -46 L4 44', 0.6, t.d);
});
export const skull = prop((p) => {
  p.s('M-40 -6 Q-42 -46 0 -47 Q42 -46 40 -6 Q40 12 26 16 L24 40 Q0 48 -24 40 L-26 16 Q-40 12 -40 -6 Z', BONE, { light: 0.8 });
  p.ell(-17, -2, 11, 12, INK, FLAT); p.ell(17, -2, 11, 12, INK, FLAT); p.s('M0 10 L6 22 L-6 22 Z', INK, FLAT);
  p.line('M-10 28 L-10 42', 0.8); p.line('M0 28 L0 44', 0.8); p.line('M10 28 L10 42', 0.8);
});
export const bone = prop((p) => {
  p.s('M-8 -30 Q-24 -30 -22 -42 Q-14 -54 0 -42 Q14 -54 22 -42 Q24 -30 8 -30 L8 30 Q24 30 22 42 Q14 54 0 42 Q-14 54 -22 42 Q-24 30 -8 30 Z', BONE, { light: 0.6 });
});
export const potion = (t: Tone): Prop => prop((p) => {
  p.s('M-12 -28 L-12 -8 Q-42 8 -34 34 Q-24 48 0 48 Q24 48 34 34 Q42 8 12 -8 L12 -28 Z', { b: '#e3ece6', d: '#b9cbc4', l: '#ffffff' });
  p.s('M-33 14 Q0 22 33 14 Q38 34 22 42 Q0 48 -22 42 Q-38 34 -33 14 Z', t, { ink: 0.6, drop: 0, light: 1 });
  p.rect(-17, -34, 34, 9, { b: '#e3ece6', d: '#b9cbc4', l: '#ffffff' }); p.rect(-10, -48, 20, 15, LEATHER);
  p.line('M-22 8 Q-26 20 -22 30', 1.2, '#ffffff');
});
export const book = (t: Tone): Prop => prop((p) => {
  p.s('M-44 34 L-36 -36 Q-14 -44 0 -32 Q14 -44 36 -36 L44 34 Q14 28 0 40 Q-14 28 -44 34 Z', t);
  p.s('M-34 26 L-29 -30 Q-12 -36 0 -24 L0 32 Q-14 22 -34 26 Z', CREAM, { ink: 0.7, drop: 0 }); p.s('M34 26 L29 -30 Q12 -36 0 -24 L0 32 Q14 22 34 26 Z', CREAM, { ink: 0.7, drop: 0, shade: 0.4 });
  for (const y of [-16, -4, 8]) { p.line(`M-26 ${y} L-8 ${y + 4}`, 0.5, '#8b7a5c'); p.line(`M26 ${y} L8 ${y + 4}`, 0.5, '#8b7a5c'); }
});
export const amulet = prop((p) => {
  p.curve([-30, -48, -24, -14, 0, 4, 24, -14, 30, -48], 2, GOLD.d, 0); p.curve([-30, -48, -24, -14, 0, 4, 24, -14, 30, -48], 1, GOLD.l, 0);
  p.ell(0, 24, 23, 23, GOLD, { light: 1 }); p.ell(0, 24, 13, 13, { b: '#3fae9f', d: '#24786d', l: '#a5e6da' }, { light: 1.6, drop: 0 });
});
export const heart = (t: Tone): Prop => prop((p) => p.s('M0 44 Q-50 8 -44 -18 Q-36 -42 -14 -38 Q-2 -34 0 -20 Q2 -34 14 -38 Q36 -42 44 -18 Q50 8 0 44 Z', t, { light: 1.4 }));
export const eye = (t: Tone): Prop => prop((p) => {
  p.s('M-50 0 Q0 -46 50 0 Q0 46 -50 0 Z', CREAM); p.ell(0, 0, 19, 19, t, { drop: 0, light: 1 }); p.dot(0, 0, 8); p.dot(-5, -6, 4, '#ffffff');
  for (const [a, b, c, d] of [[-32, -26, -40, -40], [0, -34, 0, -50], [32, -26, 40, -40]] as const) p.line(`M${a} ${b} L${c} ${d}`, 1.2, INK, 0.6);
});
export const gear = prop((p) => {
  for (let i = 0; i < 8; i++) p.at(0, 0, 1, (i * Math.PI) / 4, () => p.s('M-10 -26 L-8 -48 L8 -48 L10 -26 Z', IRON, { drop: 0 }));
  p.ell(0, 0, 34, 34, IRON, { light: 1, drop: 0 }); p.ell(0, 0, 13, 13, CREAM, { drop: 0 });
});
export const hourglass = prop((p) => {
  const g: Tone = { b: '#dfeae6', d: '#b2c6c0', l: '#ffffff' };
  p.s('M-26 -40 L26 -40 Q26 -14 5 0 Q26 14 26 40 L-26 40 Q-26 14 -5 0 Q-26 -14 -26 -40 Z', g);
  p.s('M-18 -20 L18 -20 Q14 -8 0 0 Q-14 -8 -18 -20 Z', GOLD, { ink: 0.4, drop: 0 }); p.s('M-22 38 Q-14 18 0 18 Q14 18 22 38 Z', GOLD, { ink: 0.4, drop: 0 }); p.line('M0 0 L0 20', 0.8, GOLD.b);
  p.rect(-34, -50, 68, 12, WOOD); p.rect(-34, 38, 68, 12, WOOD);
});
export const crown = prop((p) => {
  p.s('M-44 30 L-48 -22 L-24 0 L0 -40 L24 0 L48 -22 L44 30 Q0 40 -44 30 Z', GOLD, { light: 1.2 });
  p.s('M-44 20 Q0 30 44 20 L43 34 Q0 44 -43 34 Z', GOLD.d, { ink: 0.7, shade: 0, drop: 0 });
  p.ell(-48, -24, 6, 6, RED); p.ell(48, -24, 6, 6, RED); p.ell(0, -42, 7, 7, RED); p.ell(0, 14, 7, 7, { b: '#4a86c4', d: '#2f5f94', l: '#9cc6e6' }, { drop: 0 });
});
export const lute = prop((p) => {
  p.tube([0, 0, 0, -44], [9, 7], WOOD); p.s('M-9 -40 L9 -40 L14 -52 L-6 -52 Z', DARKWOOD);
  p.s('M0 -16 Q34 -6 34 20 Q30 48 0 48 Q-30 48 -34 20 Q-34 -6 0 -16 Z', { b: '#cf9350', d: '#9c6630', l: '#edbd80' }, { light: 1 });
  p.ell(0, 14, 9, 9, DARKWOOD.d, { ink: 0.5, drop: 0, shade: 0 }); p.rect(-14, 32, 28, 6, DARKWOOD, { ink: 0.5, drop: 0 });
  for (const x of [-4, 0, 4]) p.line(`M${x} -40 L${x} 33`, 0.3, '#fdf3d6', 0);
});
export const bomb = prop((p) => {
  p.ell(-4, 10, 36, 36, { b: '#4c5158', d: '#30343a', l: '#8b939a' }, { light: 1.4 }); p.s('M8 -26 L24 -18 L18 -6 L2 -14 Z', IRON);
  p.curve([16, -20, 24, -36, 38, -34], 1.6, '#cdb98c'); p.at(42, -34, 0.34, 0.3, () => p.s(STAR_D, FIRE, { light: 1 }));
});
export const target = prop((p) => {
  p.ell(0, 0, 48, 48, CREAM, { light: 0.6 }); p.ell(0, 0, 35, 35, SEAL, { ink: 0.5, drop: 0 }); p.ell(0, 0, 23, 23, CREAM, { ink: 0.5, drop: 0 }); p.ell(0, 0, 11, 11, SEAL, { ink: 0.5, drop: 0 });
});
export const bell = prop((p) => {
  p.ell(0, 36, 9, 10, GOLD.d); p.s('M-40 30 Q-28 20 -28 -8 Q-26 -40 0 -42 Q26 -40 28 -8 Q28 20 40 30 Q0 40 -40 30 Z', GOLD, { light: 1.2 }); p.ell(0, -44, 6, 6, GOLD);
});
export const tombstone = (t: Tone): Prop => prop((p) => {
  p.s('M-30 48 L-30 -14 Q-28 -44 0 -46 Q28 -44 30 -14 L30 48 Z', t, { light: 1 });
  p.line('M0 -30 L0 6', 1.2, t.d, 0.4); p.line('M-13 -18 L13 -18', 1.2, t.d, 0.4); p.line('M-16 20 L14 20', 0.7, t.d); p.line('M-10 30 L10 30', 0.7, t.d);
});
export const rune = (glow: Tone, n = 0): Prop => prop((p) => {
  const paths = ['M-14 40 L-14 -40 L18 -12 L-14 8', 'M0 42 L0 -42', 'M-20 40 L0 -40 L20 40', 'M-16 -40 L16 -8 L-16 8 L16 40'];
  p.line(paths[n % 4]!, 3.4, glow.b, 0.3); p.line(paths[n % 4]!, 1.4, glow.l, 0.3);
  if (n % 4 === 1) { p.line('M0 -36 L22 -14', 3, glow.b, 0.3); p.line('M0 -6 L22 14', 3, glow.b, 0.3); }
});

// ── Étoffes et enseignes ──
/** Mât et fanion : pied en (x, y), hauteur h, étoffe vers la gauche (vent) ou la droite. */
export function flag(p: Pen, x: number, y: number, h: number, w = 26, dir = -1): void {
  p.tube([x, y, x, y - h], [3.2, 2.6], WOOD, { drop: 0, ink: 0.8 });
  const t = y - h + 3, d = dir * w, e = w * 0.62;
  p.s(`M${x} ${t} Q${x + d * 0.35} ${t - e * 0.22} ${x + d * 0.62} ${t + e * 0.1} Q${x + d * 0.82} ${t + e * 0.24} ${x + d * 1.08} ${t + e * 0.12} L${x + d * 0.8} ${t + e * 0.52} L${x + d} ${t + e * 0.98} Q${x + d * 0.6} ${t + e * 1.12} ${x + d * 0.35} ${t + e * 0.86} Q${x + d * 0.15} ${t + e * 0.78} ${x} ${t + e * 0.92} Z`, p.cloth, { drop: 0.6, light: 0.6 });
  p.ell(x, y - h - 2, 3.3, 3.3, GOLD, { drop: 0 });
}
/** Bannière verticale suspendue à une barre dorée. */
export function banner(p: Pen, x: number, y: number, w: number, h: number, device?: (p: Pen, x: number, y: number, s: number) => void): void {
  p.s(`M${x - w / 2} ${y} L${x + w / 2} ${y} L${x + w / 2} ${y + h} L${x} ${y + h - w * 0.42} L${x - w / 2} ${y + h} Z`, p.cloth, { light: 0.7 });
  p.tube([x - w / 2 - 3, y, x + w / 2 + 3, y], [3.4, 3.4], GOLD, { drop: 0, ink: 0.8 });
  if (device) device(p, x, y + h * 0.4, w * 0.66); else if (w > 9) { p.ell(x, y + h * 0.4, w * 0.24, w * 0.24, GOLD, { ink: 0.7, drop: 0 }); }
}
/** Auvent rayé à festons, étoffe du royaume et papier. */
export function awning(p: Pen, x: number, y: number, w: number, h: number, n: number, slope = 6): void {
  const step = w / n;
  for (let i = 0; i < n; i++) {
    const a = x + i * step, b = a + step, ta = x + slope + (i * (w - slope * 2)) / n, tb = x + slope + ((i + 1) * (w - slope * 2)) / n;
    p.s(`M${ta} ${y} L${tb} ${y} L${b} ${y + h} Q${(a + b) / 2} ${y + h + step * 0.62} ${a} ${y + h} Z`, i % 2 ? CREAM : p.cloth, { shade: 0.7, drop: 1 });
  }
  p.tube([x + slope - 2, y, x + w - slope + 2, y], [3.6, 3.6], WOOD, { drop: 0, ink: 0.8 });
}
/** Enseigne ronde suspendue à une potence. */
export function sign(p: Pen, x: number, y: number, s: number, draw: Prop, board: Fill = WOOD, dir = 1): void {
  p.tube([x - dir * s * 0.75, y - s * 0.72, x + dir * s * 0.45, y - s * 0.72], [3, 3], IRON, { drop: 0, ink: 0.8 });
  p.line(`M${x - s * 0.22} ${y - s * 0.7} L${x - s * 0.22} ${y - s * 0.4}`, 0.7); p.line(`M${x + s * 0.22} ${y - s * 0.7} L${x + s * 0.22} ${y - s * 0.4}`, 0.7);
  p.ell(x, y, s * 0.5, s * 0.5, board, { light: 0.6 });
  draw(p, x, y, s * 0.66);
}
/** Volutes de fumée découpées, du bas vers le haut. */
export function smoke(p: Pen, x: number, y: number, s: number, t: Tone = tone('#d9d3c6'), lean = 1): void {
  const o = { drop: 0, ink: 0.75, light: 0.5 };
  p.ell(x + lean * s * 0.95, y - s * 2.1, s * 0.62, s * 0.5, t, o);
  p.ell(x + lean * s * 0.4, y - s * 1.3, s * 0.72, s * 0.6, t, o);
  p.ell(x, y - s * 0.45, s * 0.5, s * 0.46, t, o);
}
/** Volute spectrale en S, enroulée à la pointe. */
export function wisp(p: Pen, x: number, y: number, s: number, t: Tone = SPECTRE, dir = 1): void {
  const q = (v: readonly number[]): number[] => v.map((n, i) => (i % 2 ? y - n * s : x + dir * n * s));
  p.tube(q([0, 0, 0.26, 0.18, 0.4, 0.45, 0.22, 0.72, -0.02, 0.92, -0.04, 1.2, 0.2, 1.36, 0.42, 1.22, 0.3, 1.08]), [s * 0.04, s * 0.26, s * 0.42, s * 0.4, s * 0.32, s * 0.24, s * 0.17, s * 0.1, s * 0.03], t, { drop: 0, ink: 0.7, light: 0.8 });
}
/** Socle au sol : langue de papier irrégulière qui assoit le bâtiment. */
export function ground(p: Pen, t: Tone, x0 = 8, x1 = 192, y = 186, h = 8): void {
  const w = x1 - x0, r = p.r;
  p.blob([x0, y + r.range(-1, 1), x0 + w * 0.2, y - h, x0 + w * 0.5, y - h * 1.15, x0 + w * 0.8, y - h, x1, y + r.range(-1, 1), x1 - w * 0.12, y + h * 0.72, x0 + w * 0.6, y + h * 0.95, x0 + w * 0.3, y + h * 0.85, x0 + w * 0.1, y + h * 0.7], t, { shade: 0.6, drop: 0 });
}
/** Touffe de brins. */
export function tuft(p: Pen, x: number, y: number, s: number, t: Tone): void {
  p.s(`M${x - s * 0.5} ${y} Q${x - s * 0.5} ${y - s * 0.5} ${x - s * 0.8} ${y - s * 0.8} Q${x - s * 0.2} ${y - s * 0.6} ${x - s * 0.1} ${y - s * 0.35} Q${x} ${y - s * 0.8} ${x + s * 0.15} ${y - s * 1.15} Q${x + s * 0.25} ${y - s * 0.7} ${x + s * 0.2} ${y - s * 0.35} Q${x + s * 0.5} ${y - s * 0.6} ${x + s * 0.85} ${y - s * 0.65} Q${x + s * 0.5} ${y - s * 0.4} ${x + s * 0.5} ${y} Z`, t, { ink: 0.7, shade: 0.6, drop: 0 });
}
/** Points de rivets ou de clous. */
export function rivets(p: Pen, list: readonly number[], r = 1.6, color = GOLD.l): void {
  for (let i = 0; i < list.length; i += 2) p.dot(list[i]!, list[i + 1]!, r, color);
}
/** Joints de pierre tirés au sort dans un rectangle, discrets. */
export function stones(p: Pen, x: number, y: number, w: number, h: number, color: string, n = 6): void {
  for (let i = 0; i < n; i++) {
    const a = p.r.range(x + 4, x + w - 12), b = p.r.range(y + 4, y + h - 5), l = p.r.range(6, 12);
    p.line(`M${a} ${b} L${a + l} ${b}`, 0.55, color); if (p.r.next() < 0.6) p.line(`M${a + l * 0.6} ${b} L${a + l * 0.6} ${b + 5}`, 0.5, color);
  }
}
