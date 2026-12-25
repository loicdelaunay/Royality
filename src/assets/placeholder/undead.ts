/** Bâtiments morts-vivants : gothique de guingois, ardoise sombre, os, lueurs spectrales. Repère 200 × 200, sol à y = 186. */
import { BONE, DARKWOOD, IRON, SPECTRE, UNDEAD, WOOD, tone, type Tone } from './color.ts';
import type { Pen } from './pen.ts';
import { anvil, banner, barrel, bone, book, coin, coins, crown, crystal, flag, flame, gem, ground, hammer, lantern, moon, mug, ore, potion, scales, shield, skull, smoke, stones, sword, tombstone, wisp } from './props.ts';

const W = UNDEAD.wall, R = UNDEAD.roof, K = UNDEAD.dark, G = SPECTRE;
const HOLE: Tone = { b: '#26302f', d: '#182020', l: '#45544f' };
const DEAD: Tone = { b: '#6e6555', d: '#4b4539', l: '#968b77' };
const FLAT = { ink: 0, shade: 0, drop: 0 } as const;
const base = (p: Pen): void => { ground(p, tone('#77796a')); bone(p, 18, 186, 13, 1.2); skull(p, 184, 184, 11); };

/** Mur de guingois : `lean` décale le sommet. */
export function wall(p: Pen, x: number, y: number, w: number, h: number, lean = 0, t: Tone = W): void {
  p.poly([x + lean, y, x + w + lean, y, x + w, y + h, x, y + h], t, { light: 0.5 });
  stones(p, x + 2, y, w - 2, h, t.d, Math.max(2, Math.round((w * h) / 480)));
  if (w > 30) { const a = x + w * p.r.range(0.25, 0.7), b = y + h * 0.12; p.line(`M${a} ${b} L${a + 5} ${b + 9} L${a + 1} ${b + 16} L${a + 6} ${b + 26}`, 0.7, t.d, 0.5); }
}
/** Flèche creusée, pointe recourbée. */
export function spire(p: Pen, cx: number, y: number, w: number, h: number, bend = 6, t: Tone = R): void {
  const a = w / 2;
  p.s(`M${cx - a - 3} ${y + 4} Q${cx - a * 0.4} ${y - h * 0.16} ${cx - a * 0.22} ${y - h * 0.55} Q${cx - 1} ${y - h * 0.85} ${cx + bend} ${y - h} Q${cx + a * 0.18} ${y - h * 0.72} ${cx + a * 0.26} ${y - h * 0.5} Q${cx + a * 0.44} ${y - h * 0.14} ${cx + a + 3} ${y + 4} L${cx + a * 0.5} ${y + 1} L${cx + a * 0.3} ${y + 6} L${cx} ${y + 1} L${cx - a * 0.35} ${y + 7} L${cx - a * 0.55} ${y + 1} Z`, t, { light: 0.8 });
  p.curve([cx + bend * 0.4, y - h * 0.7, cx - a * 0.14, y - h * 0.3, cx - a * 0.4, y - 1], 0.6, t.d); p.curve([cx + bend * 0.4, y - h * 0.6, cx + a * 0.16, y - h * 0.25, cx + a * 0.3, y], 0.6, t.d);
}
/** Toit long affaissé, ardoises manquantes. */
export function roof(p: Pen, x: number, y: number, w: number, h: number, inset = 16, t: Tone = R): void {
  p.s(`M${x - 3} ${y + 3} Q${x + inset * 0.8} ${y - h * 0.25} ${x + inset} ${y - h} L${x + inset + 6} ${y - h - 7} L${x + inset + 11} ${y - h + 1} Q${x + w / 2} ${y - h + 9} ${x + w - inset - 11} ${y - h + 1} L${x + w - inset - 6} ${y - h - 7} L${x + w - inset} ${y - h} Q${x + w - inset * 0.8} ${y - h * 0.25} ${x + w + 3} ${y + 3} L${x + w * 0.82} ${y} L${x + w * 0.74} ${y + 6} L${x + w * 0.5} ${y + 1} L${x + w * 0.3} ${y + 6} L${x + w * 0.2} ${y} Z`, t, { light: 0.7 });
  for (let i = 0; i < Math.round((w * h) / 700); i++) { const a = p.r.range(x + inset + 6, x + w - inset - 14), b = p.r.range(y - h * 0.75, y - 6); p.line(`M${a} ${b} L${a + 6} ${b + 1} L${a + 6} ${b + 6}`, 0.55, p.r.next() < 0.6 ? t.d : t.l); }
}
/** Lancette gothique à lueur verte. */
export function win(p: Pen, x: number, y: number, w: number, h: number, lit = true): void {
  const c = lit ? G : HOLE;
  p.s(`M${x - w / 2} ${y + h / 2} L${x - w / 2} ${y - h * 0.12} Q${x - w * 0.4} ${y - h * 0.44} ${x} ${y - h * 0.66} Q${x + w * 0.4} ${y - h * 0.44} ${x + w / 2} ${y - h * 0.12} L${x + w / 2} ${y + h / 2} Z`, c, { shade: 0.7, drop: 0, ink: 1 });
  if (w > 7) { p.line(`M${x} ${y - h * 0.56} L${x} ${y + h / 2}`, 0.7); p.line(`M${x - w / 2} ${y} L${x + w / 2} ${y}`, 0.6); }
}
export function door(p: Pen, x: number, y: number, w: number, h: number, t: Tone = DARKWOOD): void {
  const d = (a: number, b: number): string => `M${x - a} ${y} L${x - a} ${y - b * 0.5} Q${x - a * 0.8} ${y - b * 0.85} ${x} ${y - b} Q${x + a * 0.8} ${y - b * 0.85} ${x + a} ${y - b * 0.5} L${x + a} ${y} Z`;
  p.s(d(w / 2 + 5, h + 8), BONE); p.s(d(w / 2, h), t, { drop: 0 });
  for (const f of [0.3, 0.7]) p.line(`M${x - w / 2 + w * f} ${y - h * 0.8} L${x - w / 2 + w * f} ${y - 1}`, 0.6); p.rect(x - w / 2, y - h * 0.5, w, 3.5, IRON, { drop: 0, ink: 0.5, shade: 0.4 }); p.dot(x + w * 0.24, y - h * 0.36, 1.8, G.b);
}
/** Arbre mort. */
export function deadTree(p: Pen, x: number, y: number, h: number, dir = 1, t: Tone = DEAD): void {
  const u = h / 100, q = (a: number, b: number): [number, number] => [x + a * u * dir, y - b * u];
  p.tube([...q(0, 0), ...q(-3, 34), ...q(6, 62), ...q(0, 100)], [15 * u, 11 * u, 7 * u, 2 * u], t);
  p.tube([...q(-1, 40), ...q(-22, 58), ...q(-26, 82)], [8 * u, 5 * u, 1.6 * u], t); p.tube([...q(5, 60), ...q(24, 72), ...q(38, 94)], [7 * u, 4.5 * u, 1.5 * u], t); p.tube([...q(20, 70), ...q(36, 68), ...q(44, 74)], [4 * u, 3 * u, 1.2 * u], t, { drop: 0 });
}
const lamp = lantern(G);
/** Rang d'os ou de piques. */
function spikes(p: Pen, x: number, y: number, w: number, n: number, h: number, t: Tone = BONE): void { for (let i = 0; i < n; i++) { const a = x + (i * w) / n; p.poly([a, y, a + w / n / 2 + p.r.range(-1.5, 1.5), y - h * p.r.range(0.8, 1.15), a + w / n - 1, y], t, { shade: 0.7, drop: 0, ink: 0.8 }); } }

function palace(p: Pen, lv: number): void {
  base(p);
  if (lv >= 3) { wall(p, 50, 62, 22, 90, 3); spire(p, 64, 64, 32, 48, 8); wall(p, 128, 62, 22, 90, -3); spire(p, 136, 64, 32, 48, -8); win(p, 63, 84, 8, 15); win(p, 137, 84, 8, 15); }
  const top = lv >= 2 ? 78 : 92;
  if (lv >= 2) { wall(p, 86, 48, 28, 40, 1); spire(p, 101, 50, 44, lv >= 3 ? 40 : 38, 5); win(p, 101, 66, 9, 17); }
  wall(p, 66, top, 68, 186 - top); if (lv === 1) { spire(p, 100, top + 3, 86, 62, 8); flag(p, 82, top - 18, 26, 26, 1); } else spikes(p, 64, top + 2, 72, 7, 15, K);
  // Grande rosace-crâne
  const sy = lv === 1 ? 110 : top + 26, ss = lv === 1 ? 24 : 32;
  p.ell(100, sy, ss * 0.66, ss * 0.66, K); skull(p, 100, sy, ss); p.dot(100 - ss * 0.17, sy - 1, ss * 0.08, G.b); p.dot(100 + ss * 0.17, sy - 1, ss * 0.08, G.b);
  wall(p, 40, 134, 120, 52, 0, K); spikes(p, 38, 136, 124, 12, 13);
  for (const s of [-1, 1]) {
    const x = 100 + s * 72, th = lv >= 3 ? 98 : 106;
    wall(p, x - 15, th, 30, 186 - th, s * -3); spire(p, x - s * 3, th + 2, 46, lv >= 2 ? 52 : 42, s * -7); win(p, x - s * 2, th + 22, 9, 17); banner(p, x, th + 42, 14, 34); if (lv >= 2) flag(p, x - s * 12, th - 6, 26, 20, s);
  }
  door(p, 100, 186, 34, 42); banner(p, 64, 140, 14, 36); banner(p, 136, 140, 14, 36);
  if (lv >= 2) { lamp(p, 78, 162, 17); lamp(p, 122, 162, 17); }
  if (lv >= 3) { crown(p, 100, top + 7, 24); wisp(p, 12, 150, 22, G, 1); wisp(p, 188, 150, 22, G, -1); }
}
/** Donjon des chevaliers noirs : heaume cornu en façade. */
function guild1(p: Pen, lv: number): void {
  base(p);
  wall(p, 44, 92, 112, 94, 0, K); spikes(p, 42, 94, 116, 9, 18, IRON);
  for (const s of [-1, 1]) { const x = 100 + s * 66; wall(p, x - 15, 82, 30, 104, s * -2); if (lv >= 2) { spire(p, x - s * 2, 84, 46, 52, s * -7); } else { spikes(p, x - 17, 84, 34, 4, 16); } banner(p, x, 104, 16, 44); }
  // Heaume géant
  p.tube([76, 82, 54, 66, 52, 40], [15, 11, 3], BONE, { light: 0.8 }); p.tube([124, 82, 146, 66, 148, 40], [15, 11, 3], BONE, { light: 0.8 });
  p.s('M70 118 L70 78 Q74 48 100 46 Q126 48 130 78 L130 118 L112 124 L106 100 L94 100 L88 124 Z', IRON, { light: 1.1 }); p.s('M78 84 L96 90 L95 98 L78 93 Z', G.b, { ...FLAT }); p.s('M122 84 L104 90 L105 98 L122 93 Z', G.b, { ...FLAT }); p.glow(100, 91, 30, G.b, 0.35);
  p.s('M96 44 L104 44 L104 88 L96 88 Z', K, { drop: 0 }); door(p, 100, 186, 30, 42);
  if (lv >= 2) { sword(p, 72, 158, 46, Math.PI); sword(p, 128, 158, 46, Math.PI); flag(p, 100, 45, 24, 26, 1); } else { flag(p, 34, 72, 34, 24, 1); flag(p, 166, 72, 34, 24); }
}
/** Charnier des goules : terrier d'os, cage et griffes. */
function guild2(p: Pen, lv: number): void {
  base(p);
  p.s('M14 188 Q22 118 62 94 Q100 72 142 96 Q180 120 188 188 Z', tone('#6d6858'), { light: 0.9 });
  for (const [x, y, r] of [[50, 126, 0.6], [150, 128, -0.5], [72, 104, 1.2], [168, 160, 0.2]] as const) bone(p, x, y, 28, r);
  // Côtes géantes en arche
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const o = i * 17; p.tube([100 + s * (38 + o), 187, 100 + s * (48 + o), 132 - i * 2, 100 + s * (34 + o * 0.8), 84 + i * 12, 100 + s * (9 + o * 0.7), 66 + i * 15], [10, 9, 7, 3], BONE, { light: 0.8 }); }
  p.s('M66 188 Q66 130 100 124 Q134 130 134 188 Z', HOLE, { shade: 0 }); p.glow(100, 172, 34, G.b, 0.55);
  for (const [x, y, s] of [[84, 156, 5], [112, 148, 4.4], [104, 170, 3.6]] as const) { p.ell(x - s, y, s * 0.72, s, G.l, { ink: 0.5, shade: 0, drop: 0 }); p.ell(x + s, y, s * 0.72, s, G.l, { ink: 0.5, shade: 0, drop: 0 }); p.dot(x - s * 0.8, y, 1.2); p.dot(x + s * 1.2, y, 1.2); }
  spikes(p, 68, 189, 64, 6, 13); skull(p, 100, lv >= 2 ? 78 : 84, lv >= 2 ? 50 : 40);
  if (lv >= 2) { p.tube([82, 62, 66, 48, 64, 30], [9, 7, 2], BONE); p.tube([118, 62, 134, 48, 136, 30], [9, 7, 2], BONE); flag(p, 28, 146, 78, 26, 1); flag(p, 172, 146, 78, 26); lamp(p, 56, 150, 20); lamp(p, 144, 150, 20); } else { flag(p, 32, 146, 62, 26, 1); flag(p, 168, 146, 56, 24); }
  banner(p, 100, 104, 18, 26);
}
/** Flèche du nécromancien. */
function guild3(p: Pen, lv: number): void {
  base(p);
  if (lv >= 2) { wall(p, 26, 112, 28, 74, 3); spire(p, 43, 114, 46, 44, -6); win(p, 42, 134, 9, 17); wall(p, 146, 112, 28, 74, -3); spire(p, 157, 114, 46, 44, 6); win(p, 158, 134, 9, 17); } else { p.ell(38, 176, 22, 13, K); tombstone(tone('#8d9a9c'))(p, 38, 158, 40, -0.1); tombstone(tone('#8d9a9c'))(p, 164, 162, 36, 0.1); }
  p.s('M62 186 Q74 130 72 74 L126 74 Q126 130 140 186 Z', W, { light: 0.7 }); stones(p, 78, 84, 44, 90, W.d, 10); p.line('M88 90 L94 104 L88 114 L95 128', 0.7, W.d);
  p.poly([62, 76, 70, 62, 130, 62, 138, 76], K); spikes(p, 64, 64, 72, 6, 12);
  // Flamme verte dans un crâne-brasero
  p.glow(100, 36, 34, G.b, 0.5); flame({ b: G.b, d: G.d, l: G.l })(p, 100, 32, 50); skull(p, 100, 58, 36); p.dot(94, 57, 2.6, G.b); p.dot(106, 57, 2.6, G.b);
  book(tone('#6b3a34'))(p, 100, 106, 30); door(p, 100, 186, 28, 42); banner(p, 78, 122, 13, 38); banner(p, 122, 122, 13, 38);
  if (lv >= 2) { wisp(p, 62, 60, 24, G, -1); wisp(p, 138, 60, 24, G, 1); flag(p, 28, 112, 40, 22, 1); flag(p, 172, 112, 40, 22); } else { flag(p, 136, 64, 34, 24, 1); }
}
/** Manoir hanté des banshees. */
function guild4(p: Pen, lv: number): void {
  base(p);
  deadTree(p, 166, 187, 92, -1);
  wall(p, 34, 104, 96, 82, 2); roof(p, 26, 108, 116, 40, 24); wall(p, 106, 70, 44, 116, -2); spire(p, 126, 74, 66, lv >= 2 ? 58 : 48, 7);
  // Grande baie brisée et apparition
  p.s('M112 146 L112 104 Q116 90 128 82 Q140 90 144 104 L144 146 Z', G, { shade: 0.6 }); p.line('M128 84 L128 146', 0.8); p.line('M112 118 L144 118', 0.8); p.line('M112 104 L122 112 L118 120', 0.8);
  p.s('M118 142 Q116 106 128 102 Q140 106 138 142 L133 136 L128 143 L123 136 Z', '#f0fff4', { shade: 0.5, ink: 0.8, drop: 0 }); p.dot(125, 114, 1.9); p.dot(131.5, 114, 1.9); p.ell(128, 121, 2.6, 4, '#2b2118', FLAT);
  door(p, 82, 186, 26, 42); win(p, 54, 138, 14, 26); banner(p, 40, 112, 13, 36); banner(p, 102, 112, 13, 38); p.s('M66 104 L82 78 L98 104 Z', K); win(p, 82, 95, 9, 13);
  wisp(p, 22, 132, 34, tone('#d5f5df'), 1); if (lv >= 2) { wisp(p, 164, 92, 36, tone('#d5f5df'), 1); wisp(p, 66, 58, 30, tone('#d5f5df'), -1); moon(BONE)(p, 40, 34, 32); flag(p, 50, 70, 24, 24, 1); lamp(p, 100, 166, 17); } else flag(p, 46, 70, 34, 26, 1);
}
function market(p: Pen, lv: number): void {
  base(p);
  wall(p, 40, 82, 120, 62, 0); roof(p, 30, 86, 140, 38, 24); win(p, 62, 110, 11, 20); win(p, 138, 110, 11, 20); scales(p, 100, 108, 32);
  if (lv >= 2) { wall(p, 82, 40, 36, 26, 2); spire(p, 102, 42, 52, 34, 5); coin(p, 101, 52, 16); flag(p, 58, 48, 34, 24, 1); flag(p, 150, 48, 30, 22, 1); } else flag(p, 100, 54, 34, 28, 1);
  p.rect(18, 140, 164, 46, HOLE, { drop: 0 }); p.rect(20, 160, 74, 26, DEAD, { light: 0.5 }); p.rect(106, 160, 74, 26, DEAD, { light: 0.5 }); for (const x of [16, 100, 184]) p.tube([x, 187, x, 126], [6, 5], BONE);
  // Étoffes en lambeaux
  for (const x0 of [10, 104]) { const w = 86; p.s(`M${x0 + 6} 114 L${x0 + w - 6} 114 L${x0 + w} 134 L${x0 + w - 8} 146 L${x0 + w - 17} 135 L${x0 + w - 26} 143 L${x0 + w - 38} 134 L${x0 + 40} 147 L${x0 + 31} 135 L${x0 + 20} 143 L${x0 + 10} 134 L${x0} 141 Z`, p.cloth, { light: 0.8 }); p.line(`M${x0 + 30} 116 L${x0 + 28} 132`, 0.6, p.cloth.d); p.line(`M${x0 + 58} 116 L${x0 + 60} 132`, 0.6, p.cloth.d); p.tube([x0 + 2, 114, x0 + w - 2, 114], [5, 5], BONE, { drop: 0 }); }
  potion(G)(p, 34, 154, 17); potion(tone('#c9473a'))(p, 50, 154, 17); potion(tone('#e0a526'))(p, 66, 154, 17); skull(p, 82, 154, 14); skull(p, 118, 154, 14); coins(p, 138, 154, 18); bone(p, 156, 154, 18, 0.8); gem(G)(p, 170, 154, 13);
  if (lv >= 2) { lamp(p, 100, 142, 19); skull(p, 28, 178, 18); }
}
function forge(p: Pen, lv: number): void {
  base(p);
  p.poly([140, 44, 164, 44, 168, 110, 138, 110], K, { light: 0.6 }); spikes(p, 138, 46, 28, 3, 11); smoke(p, 150, 38, 11, G); if (lv >= 2) { p.poly([38, 60, 56, 60, 58, 110, 36, 110], K, { light: 0.6 }); smoke(p, 47, 58, 9, G); }
  wall(p, 30, 104, 140, 82, 0); roof(p, 20, 109, 160, 36, 24);
  // Fourneau-crâne
  p.s('M58 134 Q56 90 100 88 Q144 90 142 134 Q142 152 130 158 L130 187 L70 187 L70 158 Q58 152 58 134 Z', BONE, { light: 0.9 }); p.ell(82, 128, 11, 13, HOLE, { shade: 0, drop: 0 }); p.ell(118, 128, 11, 13, HOLE, { shade: 0, drop: 0 }); p.glow(82, 130, 15, G.b, 0.95); p.glow(118, 130, 15, G.b, 0.95); p.s('M100 138 L107 151 L93 151 Z', HOLE, FLAT);
  p.s('M76 187 L78 162 L122 162 L124 187 Z', HOLE, { shade: 0, drop: 0 }); p.glow(100, 182, 30, G.b, 1); flame({ b: G.b, d: G.d, l: G.l })(p, 100, 172, 26); for (let i = 0; i < 5; i++) p.poly([78 + i * 9.4, 160, 86 + i * 9.4, 160, 82 + i * 9.4, 169], BONE, { drop: 0, ink: 0.7 });
  anvil(p, 34, 172, 38); hammer(p, 34, 146, 28, 0.8); sword(p, 160, 156, 46, 0.2); banner(p, 158, 112, 14, 26); flag(p, 78, 78, 36, 26, 1);
  if (lv >= 2) { shield()(p, 178, 168, 28); flag(p, 124, 78, 34, 24, 1); }
}
/** Taverne sans joie. */
function inn(p: Pen): void {
  base(p);
  wall(p, 36, 86, 120, 100, 4); roof(p, 28, 92, 142, 48, 28); p.poly([128, 40, 144, 38, 148, 66, 130, 66], K); smoke(p, 135, 40, 10, tone('#9aa39c'));
  win(p, 62, 118, 13, 24); win(p, 128, 118, 13, 24, false); p.line('M120 112 L136 126', 1.6, WOOD.b, 0); p.line('M136 110 L120 126', 1.6, WOOD.b, 0); win(p, 128, 160, 18, 26); win(p, 56, 160, 13, 24, false);
  door(p, 92, 186, 28, 46); skull(p, 92, 122, 22); p.tube([154, 126, 190, 122], [4, 3], BONE, { drop: 0 });
  // Enseigne-cercueil
  p.line('M172 124 L172 134', 0.9); p.poly([164, 134, 180, 134, 188, 146, 181, 178, 163, 178, 156, 146], DEAD, { light: 0.6 }); mug(p, 173, 154, 24); flag(p, 60, 58, 38, 28, 1); banner(p, 110, 102, 13, 34); barrel(p, 24, 172, 28); lamp(p, 112, 144, 17);
}
function tower(p: Pen, lv: number): void {
  ground(p, tone('#77796a'), 8, 116, 187, 7); skull(p, 18, 185, 11);
  const top = lv >= 2 ? 80 : 86;
  p.s(`M30 186 Q40 130 38 ${top} L88 ${top} Q88 130 96 186 Z`, W, { light: 0.7 }); stones(p, 44, top + 10, 38, 160 - top, W.d, 9); p.line(`M50 ${top + 12} L56 ${top + 24} L49 ${top + 34}`, 0.7, W.d);
  p.poly([26, top + 2, 34, top - 12, 92, top - 12, 100, top + 2], K);
  if (lv >= 2) { spikes(p, 24, top - 8, 78, 6, 13); wall(p, 44, top - 42, 36, 34, 1, W); spire(p, 63, top - 40, 56, 34, 6); win(p, 62, top - 24, 10, 18); flag(p, 26, top - 6, 44, 22, 1); }
  else { spire(p, 63, top - 10, 74, 56, 8); win(p, 62, top + 14, 11, 20); flag(p, 30, top - 10, 40, 24, 1); }
  for (const s of [-1, 1]) { p.tube([62 + s * 30, top + 4, 62 + s * 44, top + 12, 62 + s * 42, top + 28], [8, 6, 2], BONE); }
  banner(p, 62, top + (lv >= 2 ? 10 : 30), 26, 44, (q, x, y, s) => skull(q, x, y, s)); door(p, 62, 187, 18, 26); if (lv >= 2) { lamp(p, 98, 142, 17); lamp(p, 28, 142, 17); }
}
function sanctum(p: Pen, lv: number): void {
  base(p);
  for (const [y, w] of [[187, 156], [177, 134]] as const) p.rect(100 - w / 2, y - 9, w, 10, K);
  // Portail spectral tenu par deux mains d'os
  p.ell(100, 106, lv >= 2 ? 54 : 46, lv >= 2 ? 62 : 54, K, { light: 0.8 }); p.ell(100, 106, lv >= 2 ? 43 : 36, lv >= 2 ? 51 : 44, G, { shade: 0.6 });
  p.curve([100, 68, 124, 82, 122, 116, 96, 130, 78, 112, 86, 90, 106, 92, 108, 108, 96, 110], 2.4, G.l, 0.7); p.curve([74, 124, 86, 142, 110, 142, 128, 126], 1.8, G.d, 0.7); p.glow(100, 106, 40, '#ffffff', 0.45); skull(p, 100, 108, lv >= 2 ? 34 : 28);
  for (const s of [-1, 1]) {
    p.tube([100 + s * 74, 186, 100 + s * 78, 140, 100 + s * 66, 104], [16, 12, 12], BONE, { light: 0.8 });
    for (let i = 0; i < 4; i++) p.tube([100 + s * (66 - i * 2), 108 - i * 12 + 8, 100 + s * (54 - i * 1.5), 98 - i * 13, 100 + s * (40 + i * 1.5), 100 - i * 14], [8, 6, 3], BONE, { drop: 0.6 });
    banner(p, 100 + s * 82, 142, 14, 34);
  }
  if (lv >= 2) { spikes(p, 66, 52, 68, 5, 26, K); flag(p, 100, 34, 18, 26, 1); crystal(G)(p, 40, 170, 28); crystal(G)(p, 160, 170, 28, 0, -1); wisp(p, 24, 92, 28, G, 1); wisp(p, 176, 92, 28, G, -1); } else flag(p, 100, 54, 34, 28, 1);
  p.s('M88 178 L92 164 L108 164 L112 178 Z', BONE); flame({ b: G.b, d: G.d, l: G.l })(p, 60, 164, 24); flame({ b: G.b, d: G.d, l: G.l })(p, 140, 164, 24);
}
function post(p: Pen, lv: number): void {
  base(p);
  ore(p, 160, 156, 64); ore(p, 26, 172, 36, 0, -1);
  wall(p, 44, 108, 76, 78, 4); roof(p, 36, 113, 98, 38, 20); door(p, 72, 186, 24, 40); win(p, 104, 144, 12, 24); coin(p, 76, 128, 18);
  p.tube([134, 186, 130, 120, 146, 84, 182, 82], [10, 8, 6, 3], BONE); p.line('M176 84 L176 104', 0.9); p.s('M160 102 L192 102 L186 122 L166 122 Z', K); coins(p, 176, 98, 25); skull(p, 142, 90, 18);
  if (lv >= 2) { wall(p, 64, 54, 36, 26, 3); spire(p, 85, 56, 54, 36, 6); win(p, 84, 68, 9, 15); flag(p, 46, 80, 34, 26, 1); banner(p, 54, 120, 12, 32); lamp(p, 122, 132, 18); barrel(p, 18, 172, 24); } else flag(p, 86, 78, 46, 32, 1);
}
/** Puits des Âmes : tourbillon spectral dans une margelle d'ossements. */
function unique(p: Pen, lv: number): void {
  base(p);
  const big = lv >= 2;
  // Colonne d'âmes
  p.s(`M58 140 Q66 108 ${big ? 48 : 56} 84 Q${big ? 40 : 52} 58 74 46 Q${big ? 78 : 80} 30 ${big ? 104 : 100} ${big ? 10 : 20} Q118 34 ${big ? 134 : 128} 48 Q152 62 ${big ? 150 : 142} 86 Q134 108 142 140 Z`, G, { light: 1.2, shade: 1.2 });
  p.curve([72, 136, 80, 108, 70, 84, 88, 60, 102, 34], 2.2, G.l, 0.7); p.curve([126, 136, 116, 112, 130, 86, 114, 62], 2.2, G.l, 0.7); p.curve([98, 138, 104, 116, 96, 98], 1.8, G.d, 0.7);
  for (const [x, y, s] of [[84, 92, 24], [120, 78, 22], [102, 58, 20], ...(big ? [[70, 70, 17], [134, 104, 18]] as const : [])] as const) { p.s(`M${x - s * 0.4} ${y + s * 0.6} Q${x - s * 0.6} ${y - s * 0.5} ${x} ${y - s * 0.55} Q${x + s * 0.6} ${y - s * 0.5} ${x + s * 0.4} ${y + s * 0.6} Q${x} ${y + s * 0.3} ${x - s * 0.4} ${y + s * 0.6} Z`, '#f2fff5', { shade: 0.5, ink: 0.8, drop: 0 }); p.dot(x - s * 0.17, y - s * 0.08, s * 0.09); p.dot(x + s * 0.17, y - s * 0.08, s * 0.09); p.ell(x, y + s * 0.18, s * 0.08, s * 0.13, '#2b2118', FLAT); }
  // Margelle
  p.poly([34, 187, 40, 142, 160, 142, 166, 187], W, { light: 0.8 }); stones(p, 44, 150, 112, 34, W.d, 10); p.poly([30, 146, 36, 132, 164, 132, 170, 146], K, { light: 0.7 }); for (const x of [54, 85, 116, 146]) skull(p, x, 137, 19);
  for (const s of [-1, 1]) { p.tube([100 + s * 74, 187, 100 + s * 84, 130, 100 + s * 72, big ? 72 : 88], [14, 10, 3], BONE, { light: 0.8 }); if (big) p.tube([100 + s * 84, 187, 100 + s * 91, 152, 100 + s * 86, 124], [9, 7, 2], BONE); }
  banner(p, 100, 148, 26, 36, (q, x, y, s) => skull(q, x, y, s)); banner(p, 62, 150, 13, 32); banner(p, 138, 150, 13, 32); if (big) { lamp(p, 24, 168, 20); lamp(p, 176, 168, 20); }
}
function house(p: Pen): void {
  base(p);
  wall(p, 46, 112, 104, 74, 6); roof(p, 36, 118, 132, 60, 34); p.poly([124, 58, 140, 54, 144, 84, 126, 86], K); smoke(p, 131, 54, 11, tone('#9aa39c')); door(p, 98, 186, 28, 48); win(p, 66, 152, 14, 26); win(p, 134, 152, 14, 26); flag(p, 74, 72, 40, 30, 1); banner(p, 98, 108, 14, 28); deadTree(p, 24, 187, 62); lamp(p, 118, 142, 17); bone(p, 168, 184, 20, 1.4);
}
function graveyard(p: Pen): void {
  base(p);
  deadTree(p, 46, 187, 112); wall(p, 68, 100, 64, 86, 0, K); p.s('M58 104 L100 62 L142 104 L134 108 L66 108 Z', R, { light: 0.8 }); skull(p, 100, 90, 24); p.ell(100, 58, 5, 5, BONE); door(p, 100, 186, 30, 52, IRON); banner(p, 76, 114, 11, 38); banner(p, 124, 114, 11, 38);
  const T = tone('#93a3a5'); tombstone(T)(p, 160, 158, 50, 0.1); tombstone(T)(p, 184, 170, 32, -0.08); tombstone(T)(p, 54, 170, 34, -0.1); wisp(p, 162, 122, 30, G, 1); for (const x of [6, 18, 30]) p.tube([x, 190, x, 168], [3.4, 2.4], IRON, { drop: 0 });
  p.s('M134 188 Q136 170 142 168 L144 160 L147 168 L150 161 L152 169 L156 163 L156 173 Q160 180 158 188 Z', G, { light: 0.8 });
}
export const undeadBuildings: Record<string, (p: Pen, lv: number) => void> = { palace, guild1, guild2, guild3, guild4, market, forge, inn, tower, sanctum, post, unique, house, graveyard };
