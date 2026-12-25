/** Bâtiments elfes : arbres vivants, bois clair, toits en feuilles, lanternes. Repère 200 × 200, sol à y = 186. */
import { CREAM, DARKWOOD, ELF, GOLD, WOOD, tone, type Tone } from './color.ts';
import type { Pen } from './pen.ts';
import { arrow, banner, barrel, bow, coin, coins, crossed, crystal, flag, flame, gem, ground, hammer, lantern, leaf, lute, moon, mug, ore, sack, scales, star, sword, target, tombstone, tuft } from './props.ts';

const W = ELF.wall, L = ELF.roof, D = ELF.deep, G = ELF.glow;
const BARK: Tone = { b: '#a57c51', d: '#785635', l: '#cba678' };
const PALE: Tone = { b: '#eadcbc', d: '#c6b189', l: '#faf3df' };
const AQUA: Tone = { b: '#86cdb6', d: '#4f9c86', l: '#d3f3e6' };
const HOLE: Tone = { b: '#4b3826', d: '#33261a', l: '#6e563c' };
const base = (p: Pen): void => { ground(p, tone('#9aa968')); tuft(p, 14, 188, 9, D); tuft(p, 187, 188, 8, L); };

/** Tronc vivant, évasé aux racines. */
export function trunk(p: Pen, cx: number, baseY: number, w: number, top: number, wt = w * 0.72, t: Tone = BARK): void {
  const a = w / 2, b = wt / 2, h = baseY - top;
  p.s(`M${cx - a * 1.7} ${baseY + 2} Q${cx - a * 0.95} ${baseY - h * 0.12} ${cx - a * 0.9} ${baseY - h * 0.4} Q${cx - b * 0.9} ${top + h * 0.3} ${cx - b} ${top} L${cx + b} ${top} Q${cx + b * 0.9} ${top + h * 0.3} ${cx + a * 0.9} ${baseY - h * 0.4} Q${cx + a} ${baseY - h * 0.12} ${cx + a * 1.7} ${baseY + 2} Q${cx + a * 0.8} ${baseY - 5} ${cx + a * 0.5} ${baseY + 3} Q${cx} ${baseY - 6} ${cx - a * 0.5} ${baseY + 3} Q${cx - a * 0.9} ${baseY - 5} ${cx - a * 1.7} ${baseY + 2} Z`, t, { light: 0.7 });
  for (let i = 0; i < Math.round(w / 9); i++) { const x = cx + p.r.range(-0.6, 0.5) * a, y = p.r.range(top + h * 0.15, baseY - h * 0.3); p.curve([x, y, x + 2, y + h * 0.1, x - 1, y + h * 0.22], 0.6, t.d); }
}
/** Houppier : masses de feuilles rondes superposées. */
export function crown(p: Pen, cx: number, cy: number, rx: number, ry: number, t: Tone = L, n = 9): void {
  const at = (i: number, k: number): string => { const a = (i / n) * 6.283 + 0.25; return `${(cx + Math.cos(a) * rx * k).toFixed(1)} ${(cy + Math.sin(a) * ry * k).toFixed(1)}`; };
  let d = `M${at(0, 0.88)}`;
  for (let i = 0; i < n; i++) d += ` Q${at(i + 0.5, p.r.range(1.2, 1.36))} ${at(i + 1, 0.88)}`;
  p.s(d, t, { light: 0.9 });
  const m = Math.round((rx * ry) / 120);
  for (let i = 0; i < m; i++) { const a = p.r.next() * 6.283, k = Math.sqrt(p.r.next()) * 0.72, x = cx + Math.cos(a) * rx * k, y = cy + Math.sin(a) * ry * k; p.curve([x - 4, y, x - 1, y + 3.4, x + 4, y + 0.5], 0.7, p.r.next() < 0.5 ? t.d : t.l); }
}
/** Toit-feuille : grande feuille retombante avec nervures. */
export function leafRoof(p: Pen, cx: number, y: number, w: number, h: number, t: Tone = L): void {
  const a = w / 2;
  p.s(`M${cx - a - 5} ${y + 9} Q${cx - a * 0.72} ${y - h * 0.42} ${cx - a * 0.12} ${y - h * 0.8} Q${cx} ${y - h * 0.9} ${cx + 3} ${y - h * 1.1} Q${cx + 6} ${y - h * 0.86} ${cx + a * 0.16} ${y - h * 0.78} Q${cx + a * 0.76} ${y - h * 0.4} ${cx + a + 5} ${y + 9} Q${cx + a * 0.66} ${y - 1} ${cx + a * 0.5} ${y + 6} Q${cx + a * 0.26} ${y - 2} ${cx} ${y + 7} Q${cx - a * 0.26} ${y - 2} ${cx - a * 0.5} ${y + 6} Q${cx - a * 0.66} ${y - 1} ${cx - a - 5} ${y + 9} Z`, t, { light: 0.8 });
  p.curve([cx, y - h * 0.84, cx - 1, y - h * 0.4, cx, y + 4], 0.7, t.d); p.curve([cx, y - h * 0.7, cx - a * 0.4, y - h * 0.32, cx - a * 0.52, y + 3], 0.6, t.d); p.curve([cx, y - h * 0.7, cx + a * 0.4, y - h * 0.32, cx + a * 0.52, y + 3], 0.6, t.d);
}
/** Fenêtre en goutte, toujours éclairée. */
export function win(p: Pen, x: number, y: number, w: number, h: number): void {
  p.s(`M${x} ${y - h * 0.6} Q${x + w * 0.62} ${y - h * 0.1} ${x + w * 0.44} ${y + h * 0.32} Q${x} ${y + h * 0.58} ${x - w * 0.44} ${y + h * 0.32} Q${x - w * 0.62} ${y - h * 0.1} ${x} ${y - h * 0.6} Z`, G, { shade: 0.6, drop: 0, ink: 0.9 });
  if (w > 9) { p.line(`M${x} ${y - h * 0.5} L${x} ${y + h * 0.42}`, 0.6); p.curve([x - w * 0.4, y + h * 0.1, x, y - h * 0.02, x + w * 0.4, y + h * 0.1], 0.5); }
}
export function door(p: Pen, x: number, y: number, w: number, h: number, t: Tone = WOOD): void {
  const d = (a: number, b: number): string => `M${x - a} ${y} Q${x - a * 1.2} ${y - b * 0.6} ${x} ${y - b} Q${x + a * 1.2} ${y - b * 0.6} ${x + a} ${y} Z`;
  p.s(d(w / 2 + 4, h + 6), PALE); p.s(d(w / 2, h), t, { drop: 0, ink: 0.8 }); p.curve([x, y - h * 0.86, x + 1, y - h * 0.4, x, y - 1], 0.6); p.dot(x + w * 0.2, y - h * 0.38, 1.7, G.b);
}
/** Plateforme de planches tenue par des branches. */
function deck(p: Pen, x: number, y: number, w: number): void {
  p.s(`M${x} ${y} L${x + w} ${y} L${x + w - 7} ${y + 9} L${x + 7} ${y + 9} Z`, W); for (let i = 1; i < 5; i++) p.line(`M${x + (i * w) / 5} ${y + 1} L${x + (i * w) / 5} ${y + 8}`, 0.5, W.d);
}
const lamp = lantern(G);
const vine = (p: Pen, v: readonly number[]): void => { p.curve(v, 1.1, D.d, 0.4); for (let i = 2; i < v.length - 1; i += 2) p.ell(v[i]!, v[i + 1]!, 3.2, 2, L, { ink: 0.5, drop: 0 }, p.r.range(-1, 1)); };

function palace(p: Pen, lv: number): void {
  base(p);
  // Grand arbre-palais
  if (lv >= 3) { crown(p, 46, 74, 34, 26, D); crown(p, 154, 74, 34, 26, D); }
  crown(p, 100, lv >= 2 ? 50 : 60, lv >= 2 ? 62 : 54, lv >= 2 ? 38 : 34, D, 11);
  trunk(p, 100, 186, 62, 58, 50, W);
  crown(p, 70, 54, 34, 24, L, 8); crown(p, 132, 56, 32, 22, L, 8); crown(p, 100, lv >= 2 ? 32 : 42, 34, 20, L, 8);
  if (lv >= 2) flag(p, 100, 24, 12, 26, 1); else flag(p, 100, 28, 18, 26, 1);
  // Tours-troncs
  for (const s of [-1, 1]) {
    const x = 100 + s * 65, top = lv >= 3 ? 104 : 116;
    trunk(p, x, 187, 28, top, 26, W); leafRoof(p, x, top + 2, 50, 36, lv >= 3 ? GOLD : L); win(p, x, top + 22, 11, 18);
    if (lv >= 2) banner(p, x, 148, 15, 28); if (lv >= 3) flag(p, x, top - 34, 12, 18, s);
  }
  p.curve([42, 134, 66, 142, 86, 134], 2.6, WOOD.d, 0.2); p.curve([158, 134, 134, 142, 114, 134], 2.6, WOOD.d, 0.2);
  // Façade
  leafRoof(p, 100, 104, 70, 34, L); win(p, 84, 122, 13, 21); win(p, 116, 122, 13, 21); star(G)(p, 100, 96, 16);
  door(p, 100, 186, 32, 46, WOOD); banner(p, 72, 138, 14, 36); banner(p, 128, 138, 14, 36); leaf(GOLD)(p, 100, 133, 18);
  if (lv >= 2) { lamp(p, 56, 88, 18); lamp(p, 144, 88, 18); }
  if (lv >= 3) { vine(p, [70, 74, 84, 82, 100, 84, 116, 82, 130, 74]); star(GOLD)(p, 66, 50, 13); star(GOLD)(p, 134, 52, 13); star(GOLD)(p, 100, 38, 13); }
}
/** Salle des lames : dojo suspendu entre deux troncs. */
function guild1(p: Pen, lv: number): void {
  base(p);
  trunk(p, 33, 187, 22, 56, 18); trunk(p, 167, 187, 22, 56, 18); crown(p, 34, 54, 26, 21, D); crown(p, 166, 54, 26, 21, D);
  if (lv >= 2) { p.s('M70 76 L130 76 L126 100 L74 100 Z', PALE); leafRoof(p, 100, 78, 92, 34, L); win(p, 100, 88, 12, 16); flag(p, 101, 44, 24, 26, 1); } else flag(p, 101, 62, 34, 30, 1);
  p.rect(48, 116, 104, 62, PALE, { light: 0.5 }); for (const x of [48, 82, 118, 152]) p.tube([x, 180, x, 114], [6, 6], WOOD, { drop: 0 });
  leafRoof(p, 100, 116, 148, 46, L); deck(p, 34, 176, 132);
  crossed(sword, sword)(p, 100, 106, 58); door(p, 100, 178, 26, 40, WOOD);
  banner(p, 65, 124, 15, 42); banner(p, 135, 124, 15, 42); lamp(p, 40, 128, 17); lamp(p, 160, 128, 17);
  if (lv >= 2) { star(GOLD)(p, 30, 52, 15); star(GOLD)(p, 170, 52, 15); vine(p, [40, 72, 66, 84, 70, 86]); vine(p, [160, 72, 134, 84, 130, 86]); }
}
/** Perchoir des archers : haut arbre, plateforme, arc géant. */
function guild2(p: Pen, lv: number): void {
  base(p);
  crown(p, 92, 46, 62, 34, D, 11); trunk(p, 92, 187, 40, 52, 30);
  crown(p, 58, 40, 34, 22, L, 8); crown(p, 126, 42, 30, 20, L, 8); crown(p, 92, 28, 30, 17, L, 8);
  deck(p, 40, 116, 104); p.rect(62, 86, 60, 32, PALE); leafRoof(p, 92, 88, 88, 32, L); win(p, 78, 102, 11, 16); win(p, 106, 102, 11, 16);
  if (lv >= 2) { deck(p, 118, 92, 62); p.tube([150, 98, 136, 120, 106, 134], [6, 7, 8], BARK, { drop: 0 }); p.rect(134, 68, 34, 26, PALE); leafRoof(p, 151, 70, 52, 26, GOLD); win(p, 151, 80, 10, 14); flag(p, 152, 44, 14, 24, 1); }
  bow(p, 92, 140, 62, -Math.PI / 2 - Math.PI); arrow(p, 92, 134, 50);
  door(p, 92, 187, 22, 32, WOOD);
  p.line('M150 186 L160 156', 1.8, WOOD.d); p.line('M182 186 L170 156', 1.8, WOOD.d); target(p, 166, 162, 34); arrow(p, 158, 156, 24, 2.2);
  banner(p, 36, 128, 15, 40); p.tube([36, 187, 36, 122], [4, 4], WOOD, { drop: 0 }); banner(p, 36, 126, 17, 40); flag(p, 92, 22, 10, 26, 1); lamp(p, 54, 134, 16); lamp(p, 130, 134, 16);
}
/** Cercle des druides : hutte-souche moussue et menhirs. */
function guild3(p: Pen, lv: number): void {
  base(p);
  const S = tone('#a9ab95');
  if (lv >= 2) { p.s('M18 120 L20 78 L32 74 L36 120 Z', S); p.s('M164 120 L168 74 L180 78 L182 120 Z', S); p.s('M14 80 L16 70 L40 66 L40 77 Z', S); }
  p.s('M10 187 L14 124 L30 118 L38 187 Z', S, { light: 0.7 }); p.s('M162 187 L170 118 L186 124 L190 187 Z', S, { light: 0.7 }); p.curve([20, 140, 27, 136, 29, 144, 22, 148, 19, 142], 0.9, L.d); p.curve([172, 142, 180, 138, 182, 146, 175, 150], 0.9, L.d);
  trunk(p, 100, 187, 84, 104, 78);
  // Toit-champignon moussu
  p.s('M36 116 Q34 62 100 52 Q166 62 164 116 Q132 126 100 122 Q68 126 36 116 Z', D, { light: 0.9 });
  for (const [x, y, r] of [[66, 86, 9], [104, 72, 11], [138, 92, 8], [90, 102, 6], [120, 106, 5]] as const) p.ell(x, y, r, r * 0.8, L, { ink: 0.7, drop: 0 });
  // Bois de cerf
  p.tube([88, 56, 74, 38, 68, 16], [6, 5, 2], CREAM, { drop: 0 }); p.tube([112, 56, 126, 38, 132, 16], [6, 5, 2], CREAM, { drop: 0 }); p.tube([76, 40, 60, 34, 54, 24], [4, 3, 2], CREAM, { drop: 0 }); p.tube([124, 40, 140, 34, 146, 24], [4, 3, 2], CREAM, { drop: 0 });
  leaf(L)(p, 100, 50, lv >= 2 ? 34 : 26);
  door(p, 100, 187, 30, 44, WOOD); win(p, 72, 148, 13, 20); win(p, 128, 148, 13, 20);
  banner(p, 54, 124, 14, 40); banner(p, 146, 124, 14, 40);
  flag(p, 24, lv >= 2 ? 68 : 120, 28, 24, 1); flag(p, 178, lv >= 2 ? 72 : 120, 28, 24);
  if (lv >= 2) { p.glow(100, 118, 40, '#fff0a0', 0.45); lamp(p, 84, 130, 15); lamp(p, 116, 130, 15); }
}
/** Conservatoire des bardes : harpe géante et kiosque. */
function guild4(p: Pen, lv: number): void {
  base(p);
  trunk(p, 156, 187, 26, 78, 22); crown(p, 156, 66, 38, 30, D, 9); crown(p, 150, 54, 26, 18, L, 8);
  // Harpe
  const H = lv >= 2 ? GOLD : W;
  p.tube([36, 184, 28, 130, 34, 74, 58, 34], [13, 11, 11, 9], H); p.tube([54, 34, 82, 44, 98, 62, 126, 52], [9, 11, 12, 8], H); p.tube([40, 184, 88, 150, 126, 56], [12, 11, 8], H);
  for (let i = 0; i < 6; i++) { const x = 52 + i * 12, y0 = 42 + i * 3.4, y1 = 170 - i * 15; p.line(`M${x} ${y0} L${x} ${y1}`, 0.7, '#f7e7b0', 0); }
  leaf(L)(p, 58, 26, 26, 0.5); star(G)(p, 128, 48, lv >= 2 ? 22 : 15);
  p.rect(86, 134, 92, 48, PALE); for (const x of [88, 118, 146, 176]) p.tube([x, 184, x, 132], [5, 5], WOOD, { drop: 0 });
  leafRoof(p, 132, 136, 116, 40, L); door(p, 132, 187, 26, 36, WOOD); win(p, 103, 156, 13, 20); win(p, 161, 156, 13, 20); lute(p, 132, 114, 34, 0.5);
  banner(p, 28, 132, 15, 38); flag(p, 156, 42, 20, 26, 1);
  if (lv >= 2) { lamp(p, 180, 104, 18); flag(p, 133, 92, 14, 22, 1); }
}
function market(p: Pen, lv: number): void {
  base(p);
  trunk(p, 100, 187, 30, 50, 26); crown(p, 100, 50, 58, 34, D, 10); crown(p, 74, 42, 32, 21, L, 8); crown(p, 128, 44, 30, 20, L, 8); if (lv >= 2) { crown(p, 100, 28, 32, 18, L, 8); }
  flag(p, 100, 30, 18, 28, 1);
  // Étals sous de grandes feuilles
  for (const s of [-1, 1]) {
    const x = 100 + s * 48;
    p.tube([x - 32, 187, x - 32, 116], [4, 4], WOOD); p.tube([x + 32, 187, x + 32, 116], [4, 4], WOOD); p.rect(x - 36, 154, 72, 32, W, { light: 0.5 }); p.line(`M${x - 34} 170 L${x + 34} 170`, 0.6, W.d);
    p.s(`M${x - 44} 122 Q${x - 24} 88 ${x} 86 Q${x + 24} 88 ${x + 44} 122 Q${x + 30} 114 ${x + 22} 124 Q${x + 10} 114 ${x} 125 Q${x - 10} 114 ${x - 22} 124 Q${x - 30} 114 ${x - 44} 122 Z`, p.cloth, { light: 0.8 }); p.curve([x, 90, x, 106, x, 120], 0.8, p.cloth.d);
  }
  for (const [x, c] of [[26, '#c9473a'], [46, '#e0a526'], [118, '#7da544'], [138, '#d98032']] as const) for (const [dx, dy] of [[0, 0], [8, 0], [4, -6]] as const) p.ell(x + dx, 151 + dy, 4.8, 4.8, c, { drop: 0, ink: 0.7 });
  sack(p, 74, 146, 20); scales(p, 170, 140, 26); coin(p, 100, 110, 24); lamp(p, 100, 142, 20); coins(p, 100, 182, 22);
  if (lv >= 2) { lamp(p, 52, 78, 18); lamp(p, 148, 78, 18); star(GOLD)(p, 74, 42, 13); star(GOLD)(p, 128, 44, 13); crystal(AQUA)(p, 22, 180, 20); }
}
function forge(p: Pen, lv: number): void {
  base(p);
  // Souche creuse au feu doré
  trunk(p, 96, 187, 104, 84, 92, BARK);
  p.s('M48 90 Q60 74 96 72 Q134 74 142 90 Q120 100 96 98 Q68 100 48 90 Z', W); p.ell(95, 86, 26, 6, W.l, { ink: 0.6, drop: 0 });
  p.tube([124, 84, 136, 62, 130, 44], [16, 13, 11], BARK); p.ell(130, 42, 8, 4, HOLE, { drop: 0 });
  for (const [x, y, s] of [[134, 32, 9], [144, 20, 7]] as const) p.ell(x, y, s, s * 0.8, tone('#d7dcc2'), { drop: 0, ink: 0.75, light: 0.5 });
  leafRoof(p, 72, 84, 90, 38, L); if (lv >= 2) leafRoof(p, 148, 118, 72, 30, GOLD);
  p.s('M78 186 Q72 134 104 130 Q136 134 130 186 Z', HOLE, { shade: 0 }); p.glow(104, 170, 36, '#ffd34d', 0.95); flame({ b: '#ffc43c', d: '#e58f24', l: '#fff3b0' })(p, 104, 164, 40); p.ell(104, 183, 18, 5, DARKWOOD, { drop: 0 });
  hammer(p, 56, 128, 40, -0.6); sword(p, 56, 128, 44, 0.6);
  p.s('M140 187 L144 168 Q134 166 130 156 L176 156 Q172 168 162 168 L166 187 Z', W); p.s('M136 157 L176 157 L172 148 L140 148 Z', tone('#9fb2ab')); gem(AQUA)(p, 156, 142, 16);
  banner(p, 34, 138, 14, 38); flag(p, 73, 46, 26, 26, 1); lamp(p, 154, 122, 17); if (lv >= 2) { star(GOLD)(p, 72, 70, 16); crystal(AQUA)(p, 184, 176, 24); }
}
/** Auberge : champignon-chaumière. */
function inn(p: Pen): void {
  base(p);
  const CAP = tone('#cf6d4a');
  p.s('M54 187 Q46 140 60 104 L140 104 Q154 140 146 187 Z', PALE, { light: 0.7 });
  p.s('M12 112 Q14 46 100 34 Q186 46 188 112 Q146 124 100 120 Q54 124 12 112 Z', CAP, { light: 1 });
  for (const [x, y, r] of [[52, 78, 13], [98, 58, 15], [146, 82, 12], [76, 102, 7], [122, 104, 8], [172, 104, 6]] as const) p.ell(x, y, r, r * 0.78, CREAM, { ink: 0.8, drop: 0 });
  p.tube([144, 52, 150, 38, 146, 30], [9, 8, 8], BARK); for (const [x, y, s] of [[150, 20, 7], [159, 12, 5]] as const) p.ell(x, y, s, s * 0.8, tone('#d9d3c6'), { drop: 0, ink: 0.75 });
  door(p, 92, 187, 30, 48, WOOD); win(p, 66, 146, 13, 20); win(p, 126, 144, 18, 24);
  p.tube([146, 130, 184, 128], [4, 3], WOOD, { drop: 0 }); p.line('M166 130 L166 138', 0.9); p.ell(167, 154, 17, 17, W, { light: 0.6 }); mug(p, 168, 154, 24);
  barrel(p, 30, 174, 28); flag(p, 100, 36, 20, 28, 1); lamp(p, 44, 126, 19); banner(p, 109, 126, 13, 34);
}
function tower(p: Pen, lv: number): void {
  ground(p, tone('#9aa968'), 10, 114, 187, 7); tuft(p, 16, 188, 8, D); tuft(p, 110, 188, 7, L);
  crown(p, 62, lv >= 2 ? 40 : 58, lv >= 2 ? 44 : 36, lv >= 2 ? 27 : 24, D, 9); trunk(p, 62, 187, 32, 60, 24, W);
  if (lv >= 2) { crown(p, 40, 42, 22, 16, L, 7); crown(p, 84, 40, 22, 16, L, 7); crown(p, 62, 27, 20, 12, L, 7); }
  deck(p, 22, 98, 80); p.rect(40, 74, 44, 26, PALE); leafRoof(p, 62, 76, 74, lv >= 2 ? 34 : 38, lv >= 2 ? GOLD : L); win(p, 62, 88, 12, 18);
  if (lv >= 2) { deck(p, 28, 142, 68); lamp(p, 28, 118, 18); lamp(p, 96, 118, 18); }
  banner(p, 62, 112, 24, 42, (q, x, y, s) => leaf(GOLD)(q, x, y, s)); door(p, 62, 187, 18, 26, WOOD); bow(p, 104, 82, 30); flag(p, 62, lv >= 2 ? 20 : 40, lv >= 2 ? 8 : 24, 28, 1);
}
/** Sanctuaire : lune et cercle de cristaux dans un arc de branches. */
function sanctum(p: Pen, lv: number): void {
  base(p);
  for (const [y, w] of [[187, 150], [179, 128]] as const) p.ell(100, y - 3, w / 2, 7, PALE, { drop: 0.5 });
  p.tube([28, 186, 22, 120, 46, 66, 98, 42], [18, 14, 12, 7], W); p.tube([172, 186, 178, 120, 154, 66, 102, 42], [18, 14, 12, 7], W);
  crown(p, 40, 70, 24, 17, L, 7); crown(p, 160, 70, 24, 17, L, 7); crown(p, 74, 44, 24, 14, D, 7); crown(p, 126, 44, 24, 14, D, 7);
  if (lv >= 2) { crown(p, 100, 34, 24, 14, L, 7); p.ell(100, 112, 46, 46, tone('#3e6b6a'), { light: 0.7 }); } else p.ell(100, 114, 38, 38, tone('#3e6b6a'), { light: 0.7 });
  p.glow(100, 112, 50, '#fff3b0', 0.7); moon(G)(p, 98, 112, lv >= 2 ? 62 : 50); star(G)(p, 114, 108, 20); star(G)(p, 122, 130, 10); star(G)(p, 116, 90, 10);
  crystal(AQUA)(p, 100, 162, 40); crystal(AQUA)(p, 62, 172, 26, -0.1); crystal(AQUA)(p, 138, 172, 26, 0.1, -1);
  banner(p, 34, 128, 14, 38); banner(p, 166, 128, 14, 38); lamp(p, 56, 92, 18); lamp(p, 144, 92, 18); flag(p, 100, lv >= 2 ? 26 : 38, lv >= 2 ? 10 : 20, 26, 1);
  if (lv >= 2) { crystal(AQUA)(p, 16, 172, 26); crystal(AQUA)(p, 184, 172, 26, 0, -1); star(GOLD)(p, 40, 68, 13); star(GOLD)(p, 160, 68, 13); }
}
function post(p: Pen, lv: number): void {
  base(p);
  ore(p, 162, 158, 60); trunk(p, 78, 187, 60, 100, 58, W); leafRoof(p, 78, 104, 108, 48, L); door(p, 78, 187, 26, 42, WOOD); win(p, 54, 142, 11, 17); win(p, 102, 142, 11, 17); coin(p, 78, 126, 20);
  if (lv >= 2) { trunk(p, 78, 74, 26, 50, 26, W); leafRoof(p, 78, 52, 62, 30, GOLD); win(p, 78, 62, 9, 13); lamp(p, 30, 118, 19); lamp(p, 126, 118, 19); flag(p, 79, 24, 10, 26, 1); } else flag(p, 79, 52, 32, 32, 1);
  // Racine-palan et panier d'or
  p.tube([140, 187, 134, 130, 146, 94, 176, 88], [11, 9, 7, 4], BARK); p.line('M172 90 L172 108', 0.9); p.s('M156 106 L188 106 Q188 126 172 128 Q156 126 156 106 Z', W); p.line('M158 114 L186 114', 0.6, W.d); coins(p, 172, 101, 25); leaf(L)(p, 146, 88, 16, -0.7);
  ore(p, 24, 174, 32, 0, -1); banner(p, 38, 148, 13, 32);
}
/** Arbre-Mère : visage paisible, ramure dorée. */
function unique(p: Pen, lv: number): void {
  base(p);
  const big = lv >= 2;
  crown(p, 100, big ? 58 : 66, big ? 88 : 76, big ? 46 : 40, D, 13); trunk(p, 100, 188, 74, 72, 62);
  p.tube([84, 100, 60, 84, 36, 80], [16, 11, 6], BARK); p.tube([116, 100, 140, 84, 164, 80], [16, 11, 6], BARK);
  crown(p, 42, 66, 34, 24, L, 8); crown(p, 158, 66, 34, 24, L, 8); crown(p, 74, 42, 34, 23, L, 8); crown(p, 128, 42, 34, 23, L, 8); crown(p, 100, big ? 28 : 38, 32, 18, big ? { b: '#e7cf62', d: '#b89a35', l: '#fbf0b0' } : L, 8);
  // Visage
  p.s('M76 118 Q84 110 94 118 Q86 126 76 118 Z', HOLE, { drop: 0, shade: 0 }); p.s('M106 118 Q116 110 124 118 Q114 126 106 118 Z', HOLE, { drop: 0, shade: 0 }); p.dot(86, 118, 2.6, G.b); p.dot(115, 118, 2.6, G.b);
  p.curve([72, 110, 84, 104, 96, 111], 1.3, BARK.d); p.curve([104, 111, 116, 104, 128, 110], 1.3, BARK.d); p.s('M98 116 L103 116 L106 132 L95 132 Z', BARK, { drop: 0, ink: 0.7 }); p.curve([86, 142, 100, 149, 114, 142], 1.4);
  p.s('M84 188 Q82 164 100 160 Q118 164 116 188 Z', HOLE, { shade: 0 }); p.glow(100, 180, 26, '#ffe98a', 0.95); p.ell(100, 182, 8, 5, G, { ink: 0.6, drop: 0 });
  for (const [x, y] of [[36, 98], [164, 98], [62, 72], [140, 72]] as const) lamp(p, x, y, 19);
  banner(p, 66, 142, 14, 34); banner(p, 134, 142, 14, 34); flag(p, 100, big ? 20 : 26, big ? 6 : 14, 26, 1);
  if (big) { for (const [x, y] of [[44, 60], [156, 62], [76, 40], [126, 40], [100, 58]] as const) star(GOLD)(p, x, y, 13); vine(p, [44, 90, 70, 104, 100, 98, 130, 104, 156, 90]); }
  p.ell(30, 184, 9, 5, L, { drop: 0 }); tuft(p, 168, 188, 12, D);
}
function house(p: Pen): void {
  base(p);
  trunk(p, 100, 187, 88, 110, 80, W); leafRoof(p, 100, 116, 144, 66, L); door(p, 100, 187, 28, 48, WOOD); win(p, 68, 148, 16, 22); win(p, 132, 148, 16, 22);
  p.tube([136, 88, 146, 66, 142, 54], [11, 9, 9], BARK); for (const [x, y, s] of [[146, 42, 8], [156, 30, 6]] as const) p.ell(x, y, s, s * 0.8, tone('#d9d3c6'), { drop: 0, ink: 0.75 });
  flag(p, 102, 52, 28, 32, 1); lamp(p, 32, 138, 21); banner(p, 100, 116, 14, 26); vine(p, [58, 168, 66, 176, 80, 180]); p.ell(168, 178, 12, 9, D, { light: 0.8 }); p.dot(164, 175, 2, '#f3d25c'); p.dot(172, 179, 2, '#f3d25c');
}
function graveyard(p: Pen): void {
  base(p);
  // Saule pleureur
  trunk(p, 92, 187, 30, 66, 20); crown(p, 92, 60, 58, 34, D, 11); for (let i = 0; i < 9; i++) { const x = 38 + i * 13.5, y = 74 - Math.abs(i - 4) * 2.5; p.tube([x, y, x - 2, y + 24, x + 2, y + 44 + (i % 3) * 9], [9, 7, 2], i % 2 ? L : D, { drop: 0, ink: 0.8 }); }
  crown(p, 92, 48, 40, 20, L, 9);
  const T = tone('#c3c6b2'); tombstone(T)(p, 34, 164, 44, -0.05); tombstone(T)(p, 142, 162, 46, 0.05); tombstone(T)(p, 178, 170, 32, 0.08);
  leaf(L)(p, 34, 156, 15); leaf(L)(p, 142, 154, 16); lamp(p, 62, 170, 24); lamp(p, 116, 172, 22); banner(p, 92, 122, 18, 40, (q, x, y, s) => moon(GOLD)(q, x, y, s)); tuft(p, 160, 188, 9, D);
  for (const [x, y] of [[24, 186], [50, 187], [152, 186]] as const) p.ell(x, y, 3.2, 3.2, '#f4e08a', { ink: 0.6, drop: 0 });
}
export const elfBuildings: Record<string, (p: Pen, lv: number) => void> = { palace, guild1, guild2, guild3, guild4, market, forge, inn, tower, sanctum, post, unique, house, graveyard };
