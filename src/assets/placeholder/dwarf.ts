/** Bâtiments nains : granit trapu, toits de cuivre rivetés, cheminées, runes ambrées. Repère 200 × 200, sol à y = 186. */
import { DARKWOOD, DWARF, GOLD, IRON, WOOD, tone, type Tone } from './color.ts';
import type { Pen } from './pen.ts';
import { anvil, awning, axe, banner, barrel, bomb, coin, coins, crate, crossbow, crossed, crown, flag, flame, gear, gem, ground, hammer, lantern, mug, pickaxe, rivets, rune, sack, scales, shield, smoke, stones, tombstone } from './props.ts';

const W = DWARF.wall, C = DWARF.roof, K = DWARF.dark, G = DWARF.glow;
const HOLE: Tone = { b: '#302b29', d: '#1f1b1a', l: '#54494a' };
const AMBER = gem(G);
const base = (p: Pen): void => { ground(p, tone('#8b8578')); p.poly([6, 188, 12, 178, 24, 180, 28, 189], K, { drop: 0, ink: 0.9 }); p.poly([174, 190, 178, 180, 190, 178, 195, 189], K, { drop: 0, ink: 0.9 }); };

/** Bloc de granit taillé, plus large en bas. `f` = fruit du mur. */
export function block(p: Pen, x: number, y: number, w: number, h: number, f = 5, t: Tone = W): void {
  p.poly([x, y, x + w, y, x + w + f, y + h, x - f, y + h], t, { light: 0.7 });
  stones(p, x, y, w, h, t.d, Math.max(2, Math.round((w * h) / 520)));
}
/** Corniche épaisse à rivets d'or. */
export function cornice(p: Pen, x: number, y: number, w: number, h = 9, t: Tone = K): void {
  p.poly([x, y, x + w, y, x + w - 4, y + h, x + 4, y + h], t, { light: 0.6 });
  const n = Math.max(2, Math.round(w / 16)), v: number[] = [];
  for (let i = 0; i < n; i++) v.push(x + ((i + 0.5) * w) / n, y + h * 0.45);
  rivets(p, v, 1.7);
}
/** Toit de plaques de cuivre à pans coupés. */
export function plates(p: Pen, cx: number, y: number, w: number, h: number, top = 0.5, t: Tone = C): void {
  const a = w / 2, b = a * top;
  p.poly([cx - a, y, cx - a * 0.9, y - h * 0.38, cx - b, y - h, cx + b, y - h, cx + a * 0.9, y - h * 0.38, cx + a, y], t, { light: 0.8 });
  p.line(`M${cx - a * 0.88} ${y - h * 0.38} L${cx + a * 0.88} ${y - h * 0.38}`, 0.8, t.d, 0.2);
  const n = Math.max(2, Math.round(w / 26));
  for (let i = 1; i < n; i++) { const f = i / n; p.line(`M${cx - a + w * f} ${y - 1} L${cx - a * 0.9 + w * 0.9 * f} ${y - h * 0.38} L${cx - b + b * 2 * f} ${y - h + 2}`, 0.7, t.d, 0.2); }
  const v: number[] = []; for (let i = 0; i < n; i++) v.push(cx - a + (w * (i + 0.5)) / n, y - 5); rivets(p, v, 1.5, t.l);
}
/** Coupole de cuivre nervurée. */
function dome(p: Pen, cx: number, y: number, w: number, h: number, t: Tone = C): void {
  const a = w / 2;
  p.s(`M${cx - a} ${y} Q${cx - a} ${y - h} ${cx} ${y - h} Q${cx + a} ${y - h} ${cx + a} ${y} Z`, t, { light: 0.9 });
  p.curve([cx - a * 0.4, y - 2, cx - a * 0.34, y - h * 0.6, cx - 2, y - h * 0.97], 0.7, t.d); p.curve([cx + a * 0.4, y - 2, cx + a * 0.34, y - h * 0.6, cx + 2, y - h * 0.97], 0.7, t.d);
}
/** Fenêtre carrée aux coins coupés, lueur de forge. */
export function win(p: Pen, x: number, y: number, s: number, h = s): void {
  const a = s / 2, b = h / 2, c = s * 0.28;
  p.poly([x - a + c, y - b, x + a - c, y - b, x + a, y - b + c, x + a, y + b, x - a, y + b, x - a, y - b + c], G, { shade: 0.7, drop: 0 });
  if (s > 8) { p.line(`M${x} ${y - b + 1} L${x} ${y + b - 1}`, 0.8); p.line(`M${x - a + 1} ${y} L${x + a - 1} ${y}`, 0.8); }
}
/** Portail de pierre : linteau massif, vantaux ferrés. */
export function door(p: Pen, x: number, y: number, w: number, h: number, t: Tone = DARKWOOD): void {
  const a = w / 2 + 6;
  p.poly([x - a, y, x - a + 2, y - h + 2, x - a * 0.55, y - h - 8, x + a * 0.55, y - h - 8, x + a - 2, y - h + 2, x + a, y], K, { light: 0.7 });
  p.poly([x - w / 2, y, x - w / 2 + 1, y - h + 6, x - w * 0.3, y - h, x + w * 0.3, y - h, x + w / 2 - 1, y - h + 6, x + w / 2, y], t, { drop: 0 });
  p.line(`M${x} ${y - h + 2} L${x} ${y - 1}`, 0.8); p.rect(x - w / 2, y - h * 0.7, w, 4, IRON, { drop: 0, ink: 0.6, shade: 0.4 }); p.rect(x - w / 2, y - h * 0.3, w, 4, IRON, { drop: 0, ink: 0.6, shade: 0.4 });
  p.ell(x - 4, y - h * 0.48, 2.4, 2.4, GOLD, { drop: 0, ink: 0.5 }); p.ell(x + 4, y - h * 0.48, 2.4, 2.4, GOLD, { drop: 0, ink: 0.5 });
}
function chimney(p: Pen, x: number, y: number, w: number, h: number, s = 11): void {
  smoke(p, x + w / 2, y + 2, s, tone('#c8c2b6')); p.poly([x + 2, y, x + w - 2, y, x + w, y + h, x, y + h], K, { light: 0.6 }); p.rect(x - 2, y - 3, w + 4, 8, C);
}
const lamp = lantern(G);

function palace(p: Pen, lv: number): void {
  base(p);
  if (lv >= 2) { chimney(p, 44, 52, 16, 60, 9); chimney(p, 140, 52, 16, 60, 9); }
  // Montagne-forteresse à gradins
  if (lv >= 3) { block(p, 78, 38, 44, 34, 4); dome(p, 100, 40, 48, 24, GOLD); flag(p, 100, 18, 6, 22, 1); win(p, 90, 54, 8, 12); win(p, 110, 54, 8, 12); }
  const t1 = lv >= 2 ? 68 : 78;
  block(p, 62, t1, 76, 60, 6); cornice(p, 56, t1 - 6, 88, 10);
  if (lv === 1) { plates(p, 100, t1 - 4, 84, 30, 0.45); flag(p, 100, t1 - 32, 22, 30, 1); }
  if (lv === 2) { plates(p, 100, t1 - 4, 80, 34, 0.4, C); flag(p, 100, t1 - 36, 14, 30, 1); }
  win(p, 80, t1 + 20, 11, 15); win(p, 120, t1 + 20, 11, 15); crossed(axe, axe)(p, 100, t1 + 24, 30);
  block(p, 38, 116, 124, 70, 8); cornice(p, 32, 109, 136, 11, lv >= 3 ? GOLD : K);
  for (const s of [-1, 1]) {
    const x = 100 + s * 72, top = lv >= 3 ? 92 : 102;
    block(p, x - 17, top, 34, 186 - top, 5); cornice(p, x - 22, top - 6, 44, 10, lv >= 3 ? GOLD : K); dome(p, x, top - 5, 38, 22); p.rect(x - 4, top - 34, 8, 8, GOLD);
    win(p, x, top + 20, 10, 15); if (lv >= 2) flag(p, x, top - 34, 18, 22, s); banner(p, x, top + 34, 15, 38);
  }
  door(p, 100, 186, 40, 46); rune(G, 0)(p, 76, 128, 15); rune(G, 1)(p, 124, 128, 15); hammer(p, 100, 122, 24);
  banner(p, 64, 134, 13, 36); banner(p, 136, 134, 13, 36);
  if (lv >= 2) { lamp(p, 80, 154, 16); lamp(p, 120, 154, 16); }
  if (lv >= 3) { crown(p, 100, 100, 22); }
}
/** Fort des briseurs : marteau géant dressé sur le toit. */
function guild1(p: Pen, lv: number): void {
  base(p);
  hammer(p, 100, lv >= 2 ? 48 : 56, lv >= 2 ? 88 : 74);
  block(p, 34, 104, 132, 82, 9); cornice(p, 26, 96, 148, 12, lv >= 2 ? GOLD : K); plates(p, 100, 98, 116, 20, 0.7);
  for (const s of [-1, 1]) { const x = 100 + s * 66; block(p, x - 15, 88, 30, 98, 5); cornice(p, x - 20, 80, 40, 11, lv >= 2 ? GOLD : K); if (lv >= 2) { p.poly([x - 16, 81, x - 9, 62, x - 4, 81], IRON); p.poly([x - 5, 81, x, 54, x + 5, 81], IRON); p.poly([x + 4, 81, x + 9, 62, x + 16, 81], IRON); } banner(p, x, 104, 16, 44); }
  if (lv === 1) { flag(p, 34, 80, 32, 24, 1); flag(p, 166, 80, 32, 24); }
  door(p, 100, 186, 34, 44); win(p, 64, 128, 12, 15); win(p, 136, 128, 12, 15); shield()(p, 100, 122, 26); if (lv >= 2) { lamp(p, 72, 158, 16); lamp(p, 128, 158, 16); }
}
/** Casemate des arbalétriers : arbalète géante en batterie. */
function guild2(p: Pen, lv: number): void {
  base(p);
  block(p, 34, 116, 132, 70, 10); cornice(p, 26, 107, 148, 12);
  p.poly([82, 108, 92, 78, 108, 78, 118, 108], K, { light: 0.6 });
  crossbow(p, 100, 62, lv >= 2 ? 104 : 88, 0.5);
  if (lv >= 2) { block(p, 30, 84, 26, 30, 3); cornice(p, 25, 77, 36, 9); block(p, 144, 84, 26, 30, 3); cornice(p, 139, 77, 36, 9); win(p, 43, 98, 14, 7); win(p, 157, 98, 14, 7); flag(p, 36, 77, 34, 24, 1); flag(p, 164, 77, 34, 24, 1); } else { flag(p, 42, 107, 42, 26, 1); flag(p, 160, 107, 42, 24, 1); }
  for (const x of [58, 142]) { p.rect(x - 14, 128, 28, 8, HOLE, { drop: 0 }); }
  door(p, 100, 186, 28, 40); banner(p, 74, 120, 14, 40); banner(p, 126, 120, 14, 40); crate(p, 44, 174, 26); crossbow(p, 156, 166, 36, -0.6); barrel(p, 180, 176, 24); rune(G, 3)(p, 100, 126, 14);
}
/** Temple des prêtres des runes : pierre dressée gravée. */
function guild3(p: Pen, lv: number): void {
  base(p);
  p.poly([64, 118, 70, lv >= 2 ? 30 : 44, 88, lv >= 2 ? 14 : 28, 114, lv >= 2 ? 16 : 30, 132, lv >= 2 ? 32 : 46, 138, 118], W, { light: 1 });
  p.glow(100, 66, 44, G.b, 0.6); rune(G, 0)(p, 84, lv >= 2 ? 48 : 60, 28); rune(G, 1)(p, 112, lv >= 2 ? 48 : 60, 28); rune(G, 2)(p, 99, lv >= 2 ? 82 : 88, 24);
  block(p, 46, 122, 108, 64, 8); cornice(p, 36, 112, 128, 13, GOLD);
  for (const x of [54, 146]) { p.rect(x - 9, 124, 18, 62, W, { light: 0.6 }); p.rect(x - 12, 122, 24, 9, C); p.rect(x - 12, 178, 24, 9, K); }
  door(p, 100, 186, 30, 42); banner(p, 76, 128, 14, 38); banner(p, 124, 128, 14, 38);
  for (const x of [20, 180]) { p.poly([x - 11, 187, x - 8, 140, x + 8, 140, x + 11, 187], K); p.s(`M${x - 13} 140 L${x + 13} 140 L${x + 9} 130 L${x - 9} 130 Z`, C); flame()(p, x, 118, 32); }
  if (lv >= 2) { flag(p, 42, 112, 34, 24, 1); flag(p, 158, 112, 34, 24); rune(G, 3)(p, 20, 162, 17); rune(G, 3)(p, 180, 162, 17); AMBER(p, 100, 119, 14); } else { flag(p, 150, 112, 34, 24, 1); }
}
/** Poudrière des bombardiers : tour blindée, mortier et barils. */
function guild4(p: Pen, lv: number): void {
  base(p);
  chimney(p, 32, 74, 16, 60, 10);
  // Mortier en toiture
  p.at(104, lv >= 2 ? 66 : 74, 1, 0.45, () => { p.s('M-19 26 L-17 -28 L17 -28 L19 26 Q0 38 -19 26 Z', IRON, { light: 1 }); p.rect(-22, -38, 44, 13, IRON, { light: 0.8 }); p.ell(0, -38, 18, 5, HOLE, { drop: 0 }); p.rect(-20, -4, 40, 8, GOLD, { drop: 0 }); });
  if (lv >= 2) bomb(p, 146, 26, 24);
  block(p, 46, 100, 108, 86, 8); cornice(p, 36, 92, 128, 13, lv >= 2 ? GOLD : K);
  crate(p, 30, 172, 30);
  door(p, 100, 186, 34, 44); win(p, 70, 118, 11, 12); win(p, 130, 118, 11, 12); bomb(p, 100, 118, 30); banner(p, 136, 134, 15, 38); banner(p, 68, 134, 15, 38);
  barrel(p, 172, 172, 32); barrel(p, 156, 178, 24); if (lv >= 2) { barrel(p, 170, 146, 26); flag(p, 160, 92, 30, 24, 1); bomb(p, 24, 178, 24); } else flag(p, 156, 92, 34, 26, 1);
}
function market(p: Pen, lv: number): void {
  base(p);
  block(p, 34, 92, 132, 94, 8); cornice(p, 26, 84, 148, 12); plates(p, 100, 86, 136, 34, 0.6);
  if (lv >= 2) { block(p, 78, 36, 44, 24, 3); plates(p, 100, 38, 60, 20, 0.4, GOLD); coin(p, 100, 50, 17); flag(p, 100, 20, 6, 20, 1); } else flag(p, 100, 52, 28, 30, 1);
  scales(p, 100, 106, 30); win(p, 56, 108, 12, 13); win(p, 144, 108, 12, 13);
  p.rect(20, 142, 160, 44, HOLE, { drop: 0 }); p.rect(16, 158, 76, 28, W, { light: 0.6 }); p.rect(108, 158, 76, 28, W, { light: 0.6 });
  AMBER(p, 34, 151, 15); gem(tone('#c9473a'))(p, 50, 151, 15); gem(tone('#4aa07a'))(p, 66, 151, 15); coins(p, 82, 152, 16); axe(p, 122, 148, 26, 0.5); mug(p, 142, 150, 18); sack(p, 162, 149, 20);
  p.tube([12, 187, 12, 128], [6, 6], IRON); p.tube([188, 187, 188, 128], [6, 6], IRON); awning(p, 4, 120, 92, 18, 5); awning(p, 104, 120, 92, 18, 5); barrel(p, 100, 172, 30);
  if (lv >= 2) { lamp(p, 100, 138, 18); chimney(p, 146, 48, 13, 26, 7); }
}
function forge(p: Pen, lv: number): void {
  base(p);
  chimney(p, 38, 52, 24, 80, 13); if (lv >= 2) chimney(p, 142, 60, 20, 60, 11);
  block(p, 34, 104, 132, 82, 10); cornice(p, 26, 96, 148, 12, lv >= 2 ? GOLD : K); plates(p, 100, 98, 96, 28, 0.55);
  if (lv >= 2) flag(p, 100, 70, 40, 28, 1); else flag(p, 100, 70, 34, 28, 1);
  // Gueule de fourneau
  p.poly([58, 186, 60, 142, 76, 120, 124, 120, 140, 142, 142, 186], K, { light: 0.7 }); p.poly([68, 186, 70, 146, 82, 130, 118, 130, 130, 146, 132, 186], HOLE, { shade: 0, drop: 0 });
  p.glow(100, 170, 42, '#ff8a24', 1); flame()(p, 88, 166, 34); flame()(p, 112, 164, 38); for (let i = 0; i < 5; i++) p.poly([74 + i * 13, 128, 80 + i * 13, 128, 77 + i * 13, 138], IRON, { drop: 0, ink: 0.6 });
  anvil(p, 32, 172, 42); hammer(p, 32, 148, 26, 0.9); gear(p, 168, 140, 34); gear(p, 182, 164, 24); banner(p, 20, 112, 13, 34);
  if (lv >= 2) { rune(G, 0)(p, 48, 122, 16); rune(G, 1)(p, 152, 122, 16); crossed(axe, hammer)(p, 100, 108, 26); }
}
/** Brasserie : façade en tonneau géant. */
function inn(p: Pen): void {
  base(p);
  chimney(p, 142, 48, 18, 60, 11);
  block(p, 28, 118, 144, 68, 8);
  p.ell(100, 112, 68, 66, WOOD, { light: 0.8 }); for (const x of [-48, -28, -9, 10, 29, 48]) { const h = Math.sqrt(1 - (x / 68) ** 2) * 62; p.line(`M${100 + x} ${112 - h} L${100 + x} ${112 + h}`, 0.7, WOOD.d, 0.1); }
  door(p, 100, 186, 32, 46); win(p, 68, 120, 15); win(p, 132, 120, 15); mug(p, 100, 84, 38); barrel(p, 24, 172, 32); barrel(p, 178, 172, 32); flag(p, 100, 46, 26, 30, 1); banner(p, 44, 104, 14, 40); banner(p, 156, 104, 14, 40);
}
function tower(p: Pen, lv: number): void {
  ground(p, tone('#8b8578'), 8, 116, 187, 7);
  const top = lv >= 2 ? 74 : 60;
  p.poly([32, top, 92, top, 100, 186, 24, 186], W, { light: 0.8 }); stones(p, 36, top + 8, 50, 170 - top, W.d, 10); p.poly([28, 150, 96, 150, 98, 164, 26, 164], K);
  cornice(p, 18, top - 14, 88, 16, lv >= 2 ? GOLD : K);
  if (lv >= 2) { block(p, 36, top - 44, 52, 32, 3); plates(p, 62, top - 42, 70, 24, 0.4); win(p, 62, top - 28, 24, 8); flag(p, 28, top - 14, 44, 20, 1); }
  else { for (const x of [18, 50, 82]) p.rect(x, top - 26, 24, 14, W); crossbow(p, 64, top - 30, 42, 0.9); flag(p, 28, top - 26, 18, 24, 1); }
  p.rect(48, top + 14, 28, 8, HOLE, { drop: 0 }); banner(p, 62, top + 28, 26, 44, (q, x, y, s) => hammer(q, x, y, s)); door(p, 62, 187, 18, 24); rune(G, 2)(p, 36, 134, 13); rune(G, 3)(p, 88, 134, 13); if (lv >= 2) crossbow(p, 100, top - 26, 34, 1);
}
/** Sanctuaire : enclume runique sous un arc de granit. */
function sanctum(p: Pen, lv: number): void {
  base(p);
  p.poly([18, 187, 24, 60, 52, 34, 148, 34, 176, 60, 182, 187], W, { light: 0.9 }); stones(p, 30, 60, 140, 110, W.d, 14);
  p.poly([50, 187, 52, 92, 74, 66, 126, 66, 148, 92, 150, 187], tone('#4a3c3a'), { shade: 0 }); p.glow(100, 130, 62, '#ffa62e', 0.95);
  anvil(p, 100, 158, 66); AMBER(p, 100, lv >= 2 ? 108 : 114, lv >= 2 ? 46 : 36); for (const [x, y, n] of [[34, 88, 0], [34, 122, 1], [36, 156, 2], [166, 88, 1], [166, 122, 3], [164, 156, 0]] as const) rune(G, n)(p, x, y, 21);
  cornice(p, 30, 26, 140, 13, lv >= 2 ? GOLD : K); banner(p, 62, 78, 14, 44); banner(p, 138, 78, 14, 44); hammer(p, 100, 48, 26);
  if (lv >= 2) { dome(p, 100, 27, 44, 16, GOLD); flag(p, 46, 26, 14, 20, 1); flag(p, 154, 26, 14, 20); for (const x of [16, 184]) { p.poly([x - 9, 188, x - 6, 156, x + 6, 156, x + 9, 188], K); flame()(p, x, 146, 26); } } else flag(p, 100, 26, 16, 26, 1);
}
/** Mine : bouche boisée, rails et wagonnet. */
function post(p: Pen, lv: number): void {
  base(p);
  p.poly([8, 187, 18, 128, 44, 88, 76, 66, 112, 70, 150, 96, 180, 134, 192, 187], tone('#8d8778'), { light: 1 }); p.line('M44 92 L56 116 L48 134', 0.8, '#5e5a50'); p.line('M150 100 L142 122', 0.8, '#5e5a50');
  for (const [x, y, s] of [[36, 146, 24], [160, 134, 26], [132, 96, 20], [64, 96, 18]] as const) p.at(x, y, s / 50, 0, () => p.poly([-16, 8, -10, -12, 6, -16, 16, 0, 4, 14], GOLD, { light: 1.4 }));
  p.poly([62, 187, 66, 124, 134, 124, 138, 187], HOLE, { shade: 0 }); p.glow(100, 166, 34, '#ffb24a', 0.6);
  p.tube([64, 188, 68, 120], [10, 9], WOOD); p.tube([136, 188, 132, 120], [10, 9], WOOD); p.tube([54, 118, 146, 118], [12, 12], WOOD); pickaxe(p, 100, 116, 34, 0.6);
  p.line('M78 187 L122 187', 2.4, IRON.d, 0); p.poly([72, 154, 128, 154, 120, 178, 80, 178], IRON, { light: 0.8 }); coins(p, 100, 146, 38); for (const x of [86, 114]) p.ell(x, 181, 7, 7, K, { drop: 0 });
  lamp(p, 74, 136, 15); flag(p, 82, 68, 42, 32, 1); banner(p, 100, 72, 18, 38);
  if (lv >= 2) { chimney(p, 132, 54, 18, 42, 8); block(p, 146, 126, 38, 60, 3); plates(p, 165, 128, 56, 22, 0.4); win(p, 165, 148, 12); banner(p, 165, 158, 13, 24); barrel(p, 24, 174, 26); }
}
/** Grand Canon sur affût tournant. */
function unique(p: Pen, lv: number): void {
  base(p);
  block(p, 30, 140, 140, 46, 10); cornice(p, 20, 131, 160, 13, lv >= 2 ? GOLD : K); p.ell(100, 132, 56, 9, IRON, { light: 0.6 });
  p.poly([62, 132, 78, 88, 122, 88, 138, 132], C, { light: 0.9 });
  const B: Tone = lv >= 2 ? { b: '#c98b3a', d: '#8f5d22', l: '#efc27c' } : IRON;
  p.at(96, 86, lv >= 2 ? 1.08 : 1, -0.52, () => {
    p.s('M-60 -20 Q-74 0 -60 20 L20 17 L20 -17 Z', B, { light: 1.2 }); p.poly([14, -16, 78, -13, 78, 13, 14, 16], B, { light: 1.2 }); p.rect(70, -20, 18, 40, B, { light: 0.8 }); p.ell(88, 0, 5, 14, HOLE, { drop: 0 });
    p.rect(-40, -22, 11, 44, GOLD); p.rect(10, -19, 9, 38, GOLD); p.ell(-70, 0, 7, 7, B); if (lv >= 2) p.rect(42, -17, 9, 34, GOLD);
  });
  gear(p, 100, 110, 44); for (const x of [46, 74, 126, 154]) p.rect(x - 7, 148, 14, 12, HOLE, { drop: 0, ink: 0.8 }); banner(p, 100, 142, 24, 40, (q, x, y, s) => bomb(q, x, y, s)); banner(p, 32, 146, 14, 36); banner(p, 168, 146, 14, 36);
  for (const [x, y] of [[182, 180], [170, 182], [176, 171]] as const) p.ell(x, y, 7, 7, tone('#4c5158'), { light: 1 }); flag(p, 30, 131, lv >= 2 ? 62 : 50, 28, 1); if (lv >= 2) { barrel(p, 20, 172, 26); flag(p, 174, 131, 46, 24); rune(G, 0)(p, 74, 172, 14); rune(G, 1)(p, 126, 172, 14); }
}
function house(p: Pen): void {
  base(p);
  chimney(p, 132, 60, 20, 50, 12); block(p, 40, 122, 120, 64, 8); cornice(p, 32, 114, 136, 11); plates(p, 100, 117, 150, 46, 0.5); door(p, 100, 186, 30, 42); win(p, 62, 150, 18); win(p, 138, 150, 18); flag(p, 64, 72, 32, 30, 1); banner(p, 40, 130, 13, 34); banner(p, 160, 130, 13, 34); lamp(p, 76, 140, 15);
}
function graveyard(p: Pen): void {
  base(p);
  p.poly([42, 187, 46, 104, 66, 82, 134, 82, 154, 104, 158, 187], W, { light: 0.9 }); stones(p, 50, 100, 98, 70, W.d, 8); cornice(p, 52, 72, 96, 13); p.poly([62, 73, 74, 54, 126, 54, 138, 73], C, { light: 0.7 });
  p.ell(100, 142, 36, 38, K, { light: 0.8 }); p.ell(100, 142, 28, 30, W, { light: 0.7, drop: 0 }); crossed(axe, hammer)(p, 100, 142, 40); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28; p.dot(100 + Math.cos(a) * 32, 142 + Math.sin(a) * 34, 1.8, G.b); }
  const T = tone('#a5a6a3'); tombstone(T)(p, 22, 160, 54, -0.06); tombstone(T)(p, 178, 160, 54, 0.06); tombstone(T)(p, 44, 176, 30, 0.08); tombstone(T)(p, 156, 176, 30, -0.08); rune(G, 2)(p, 22, 154, 20); rune(G, 3)(p, 178, 154, 20); banner(p, 60, 92, 13, 40); banner(p, 140, 92, 13, 40); flame()(p, 100, 42, 28); p.s('M86 56 L114 56 L108 48 L92 48 Z', IRON);
}
export const dwarfBuildings: Record<string, (p: Pen, lv: number) => void> = { palace, guild1, guild2, guild3, guild4, market, forge, inn, tower, sanctum, post, unique, house, graveyard };
