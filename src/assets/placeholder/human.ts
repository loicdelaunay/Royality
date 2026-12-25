/** Bâtiments humains : pierre claire, colombages, toits d'ardoise bleue, dorures. Repère 200 × 200, sol à y = 186. */
import { CREAM, DARKWOOD, FIRE, GOLD, HUMAN, IRON, MOSS, WOOD, tone, type Tone } from './color.ts';
import type { Pen } from './pen.ts';
import {
  anvil, arrow, awning, banner, barrel, bell, bow, coin, coins, crate, crossed, crown, flag, ground, hammer, lantern, mug, ore, sack, scales, shield,
  smoke, star, stones, sun, sword, target, tombstone, tuft,
} from './props.ts';

const W = HUMAN.wall, R = HUMAN.roof, PL = HUMAN.plaster;
const PAVE = tone('#cdbb93'), DARK = '#3a2d22';
const FLAT = { ink: 0, shade: 0, drop: 0 } as const;

export function wall(p: Pen, x: number, y: number, w: number, h: number, t: Tone = W): void {
  p.rect(x, y, w, h, t, { light: 0.5 });
  stones(p, x, y, w, h, t.d, Math.max(2, Math.round((w * h) / 420)));
}
export function crenel(p: Pen, x: number, y: number, w: number, n: number, t: Tone = W, h = 9): void {
  const s = w / (n * 2 - 1), v: number[] = [x, y + h];
  for (let i = 0; i < n; i++) { const a = x + i * 2 * s; v.push(a, y, a + s, y); if (i < n - 1) v.push(a + s, y + h * 0.6, a + 2 * s, y + h * 0.6); }
  v.push(x + w, y + h);
  p.poly(v, t, { shade: 0.7 });
}
/** Tuiles en écailles sur un toit. */
function scalesOn(p: Pen, rows: readonly (readonly [number, number, number])[], color: string): void {
  for (const [y, x0, x1] of rows) {
    const n = Math.max(2, Math.round((x1 - x0) / 10)), s = (x1 - x0) / n;
    for (let i = 0; i < n; i++) if (p.r.next() < 0.62) p.curve([x0 + i * s + 1, y, x0 + (i + 0.5) * s, y + 3.6, x0 + (i + 1) * s - 1, y], 0.5, color);
  }
}
/** Toit pentu vu de face : pignon triangulaire légèrement galbé. */
export function gable(p: Pen, cx: number, y: number, w: number, h: number, t: Tone = R): void {
  const a = w / 2;
  p.s(`M${cx - a} ${y} Q${cx - a * 0.42} ${y - h * 0.42} ${cx} ${y - h} Q${cx + a * 0.42} ${y - h * 0.42} ${cx + a} ${y} L${cx + a - 5} ${y + 6} L${cx} ${y - h + 13} L${cx - a + 5} ${y + 6} Z`, t, { light: 0.6 });
}
/** Toit long vu de côté. */
export function roof(p: Pen, x: number, y: number, w: number, h: number, inset = 12, t: Tone = R): void {
  p.s(`M${x} ${y} Q${x + inset * 0.7} ${y - h * 0.45} ${x + inset} ${y - h} L${x + w - inset} ${y - h} Q${x + w - inset * 0.7} ${y - h * 0.45} ${x + w} ${y} Q${x + w / 2} ${y + 4} ${x} ${y} Z`, t, { light: 0.6 });
  const rows = Math.max(1, Math.floor(h / 10));
  scalesOn(p, Array.from({ length: rows }, (_, i) => { const f = (i + 0.6) / rows; return [y - h + h * f, x + inset * (1 - f) + 5, x + w - inset * (1 - f) - 8] as const; }), t.d);
}
export function cone(p: Pen, cx: number, y: number, w: number, h: number, t: Tone = R, ball = true): void {
  const a = w / 2;
  p.s(`M${cx - a} ${y} Q${cx - a * 0.35} ${y - h * 0.4} ${cx} ${y - h} Q${cx + a * 0.35} ${y - h * 0.4} ${cx + a} ${y} Q${cx} ${y + 7} ${cx - a} ${y} Z`, t, { light: 0.7 });
  scalesOn(p, [[y - h * 0.18, cx - a * 0.6, cx + a * 0.5], [y - h * 0.42, cx - a * 0.32, cx + a * 0.3]], t.d);
  if (ball) p.ell(cx, y - h - 2, 3.2, 3.2, GOLD, { drop: 0 });
}
export function win(p: Pen, x: number, y: number, w: number, h: number, lit = false): void {
  const c = lit ? { b: '#ffdf85', d: '#e5a83c', l: '#fff6cc' } : { b: '#4f6378', d: '#36475a', l: '#8fa6b8' };
  p.s(`M${x - w / 2} ${y + h / 2} L${x - w / 2} ${y - h * 0.18} Q${x} ${y - h * 0.82} ${x + w / 2} ${y - h * 0.18} L${x + w / 2} ${y + h / 2} Z`, c, { shade: 0.6, drop: 0, ink: 0.9 });
  if (w > 7) { p.line(`M${x} ${y - h * 0.45} L${x} ${y + h / 2}`, 0.6); p.line(`M${x - w / 2} ${y + h * 0.08} L${x + w / 2} ${y + h * 0.08}`, 0.6); }
}
export function door(p: Pen, x: number, y: number, w: number, h: number, t: Tone = WOOD, frame: Tone = W): void {
  const d = (a: number, b: number): string => `M${x - a} ${y} L${x - a} ${y - b * 0.55} Q${x - a} ${y - b} ${x} ${y - b} Q${x + a} ${y - b} ${x + a} ${y - b * 0.55} L${x + a} ${y} Z`;
  p.s(d(w / 2 + 4, h + 4), frame, { drop: 0.7 });
  p.s(d(w / 2, h), t, { drop: 0, ink: 0.8 });
  for (let i = 1; i < Math.round(w / 7); i++) { const X = x - w / 2 + (i * w) / Math.round(w / 7); p.line(`M${X} ${y - h * 0.8} L${X} ${y - 1}`, 0.5); }
  p.dot(x + w * 0.28, y - h * 0.4, 1.7, GOLD.l);
}
/** Mur à colombages : torchis crème et poutres sombres. */
export function timber(p: Pen, x: number, y: number, w: number, h: number, bays = 3, t: Tone = PL): void {
  p.rect(x, y, w, h, t, { light: 0.4 });
  const o = { drop: 0, ink: 0.6, shade: 0.5 }, b = w / bays;
  for (let i = 0; i <= bays; i++) p.tube([x + i * b + (i === 0 ? 2 : i === bays ? -2 : 0), y, x + i * b + (i === 0 ? 2 : i === bays ? -2 : 0), y + h], [4.2, 4.2], DARKWOOD, o);
  for (let i = 0; i < bays; i += 2) p.tube([x + i * b + 3, y + h - 2, x + (i + 1) * b - 3, y + 3], [3.4, 3.4], DARKWOOD, o);
  p.tube([x, y + 1, x + w, y + 1], [4.4, 4.4], DARKWOOD, o); p.tube([x, y + h - 1, x + w, y + h - 1], [4.4, 4.4], DARKWOOD, o);
}
/** Tour ronde coiffée. `top` = haut du mur. */
export function turret(p: Pen, cx: number, base: number, w: number, top: number, roofH: number, o: { win?: boolean; t?: Tone; roof?: Tone; gold?: boolean } = {}): void {
  const t = o.t ?? W;
  wall(p, cx - w / 2, top, w, base - top, t);
  p.s(`M${cx - w / 2 - 4} ${top - 3} L${cx + w / 2 + 4} ${top - 3} L${cx + w / 2} ${top + 9} L${cx - w / 2} ${top + 9} Z`, o.gold ? GOLD : t, { shade: 0.8 });
  if (roofH > 0) cone(p, cx, top - 1, w + 14, roofH, o.roof ?? R); else crenel(p, cx - w / 2 - 4, top - 10, w + 8, 4, t);
  if (o.win !== false) win(p, cx, top + 26, Math.min(9, w * 0.3), 15, true);
}
const base = (p: Pen): void => { ground(p, PAVE); tuft(p, 16, 187, 7, MOSS); tuft(p, 186, 188, 6, MOSS); };

function palace(p: Pen, lv: number): void {
  base(p);
  if (lv >= 3) { turret(p, 62, 150, 24, 62, 34); turret(p, 138, 150, 24, 62, 34); flag(p, 62, 30, 14, 18); flag(p, 138, 30, 14, 18, 1); }
  // Donjon
  const top = lv >= 3 ? 74 : lv === 2 ? 84 : 92;
  if (lv >= 2) {
    wall(p, 84, top - 32, 32, 40); cone(p, 100, top - 30, 48, lv >= 3 ? 34 : 32, R, false);
    win(p, 100, top - 14, 9, 15, true); flag(p, 100, top - 58, lv >= 3 ? 6 : 14, 24, 1);
    if (lv >= 3) p.at(100, top - 63, 0.13, 0, () => crown(p, 0, 0, 100));
  }
  wall(p, 66, top, 68, 186 - top);
  if (lv === 1) { roof(p, 58, top + 3, 84, 32, 24); flag(p, 100, top - 26, 28, 30, 1); }
  else { crenel(p, 62, top - 9, 76, 6, W, 12); }
  win(p, 82, top + 20, 9, 16, true); win(p, 118, top + 20, 9, 16, true);
  shield()(p, 100, top + 22, 25);
  // Tours d'angle et courtines
  wall(p, 40, 136, 120, 50); crenel(p, 38, 127, 124, 9);
  const th = lv >= 3 ? 96 : lv === 2 ? 102 : 110;
  turret(p, 28, 186, 32, th, 36, { gold: lv >= 3 }); turret(p, 172, 186, 32, th, 36, { gold: lv >= 3 });
  flag(p, 28, th - 38, 13, 18); flag(p, 172, th - 38, 13, 18, 1);
  banner(p, 60, 140, 15, 38); banner(p, 140, 140, 15, 38);
  if (lv >= 2) { banner(p, 28, 142, 13, 32); banner(p, 172, 142, 13, 32); }
  door(p, 100, 186, 34, 44, DARKWOOD);
  p.line('M88 146 L88 184', 0.8, IRON.d, 0); p.line('M112 146 L112 184', 0.8, IRON.d, 0);
  crown(p, 100, 132, lv >= 2 ? 24 : 18);
  if (lv >= 3) { lantern(FIRE)(p, 76, 166, 15); lantern(FIRE)(p, 124, 166, 15); }
}
/** Caserne des chevaliers. */
function guild1(p: Pen, lv: number): void {
  base(p);
  if (lv >= 2) { turret(p, 100, 120, 30, 50, 34); flag(p, 100, 15, 4, 18, 1); }
  wall(p, 44, 98, 112, 88); roof(p, 34, 104, 132, 38, 22);
  turret(p, 34, 186, 34, 92, lv >= 2 ? 42 : 0); turret(p, 166, 186, 34, 92, lv >= 2 ? 42 : 0);
  if (lv === 1) { flag(p, 34, 84, 40, 28, 1); flag(p, 166, 84, 40, 28); } else { flag(p, 34, 50, 22, 24, 1); flag(p, 166, 50, 22, 24); }
  door(p, 100, 186, 30, 40, DARKWOOD);
  crossed(sword, sword)(p, 100, 112, lv >= 2 ? 66 : 58); shield()(p, 100, 113, lv >= 2 ? 44 : 38);
  banner(p, 64, 118, 14, 44); banner(p, 136, 118, 14, 44);
  if (lv >= 2) { win(p, 34, 150, 9, 16, true); win(p, 166, 150, 9, 16, true); }
}
/** Pavillon de chasse des rôdeurs. */
function guild2(p: Pen, lv: number): void {
  base(p);
  const LOG: Tone = { b: '#b27f4c', d: '#835831', l: '#d5a873' };
  if (lv >= 2) { p.tube([152, 186, 154, 60], [7, 6], WOOD); p.tube([178, 186, 174, 60], [7, 6], WOOD); p.line('M153 150 L176 110', 1.4, DARKWOOD.b); p.line('M176 150 L153 110', 1.4, DARKWOOD.b); p.rect(142, 60, 44, 24, LOG); p.line('M144 71 L184 71', 0.7); roof(p, 134, 60, 60, 26, 20, HUMAN.roof); flag(p, 164, 34, 16, 24); }
  p.rect(30, 116, 108, 70, LOG, { light: 0.5 });
  for (const y of [129, 142, 155, 168]) p.line(`M32 ${y} L136 ${y}`, 0.8, LOG.d, 0.2);
  for (const y of [122, 135, 148, 161, 174]) { p.ell(30, y, 5.5, 6, WOOD.l, { drop: 0, ink: 0.8 }); p.ell(138, y, 5.5, 6, WOOD.l, { drop: 0, ink: 0.8 }); }
  gable(p, 84, 120, 136, 66); p.s('M32 118 L84 72 L136 118 Z', PL, { drop: 1 }); p.tube([84, 74, 84, 118], [4, 4], DARKWOOD, { drop: 0, ink: 0.6 });
  // Bois de cerf au pignon
  p.tube([84, 56, 70, 46, 62, 30], [5, 4, 2], CREAM, { drop: 0 }); p.tube([84, 56, 98, 46, 106, 30], [5, 4, 2], CREAM, { drop: 0 }); p.tube([68, 44, 58, 42], [3, 2], CREAM, { drop: 0, ink: 0.8 }); p.tube([100, 44, 110, 42], [3, 2], CREAM, { drop: 0, ink: 0.8 });
  bow(p, 84, 104, 42, Math.PI / 2 + Math.PI); arrow(p, 84, 101, 42);
  door(p, 84, 186, 26, 38, DARKWOOD, WOOD); win(p, 52, 150, 14, 15, true); win(p, 116, 150, 14, 15, true);
  p.line('M160 186 L172 150', 1.8, WOOD.d); p.line('M190 186 L178 150', 1.8, WOOD.d); target(p, 175, 158, 34); arrow(p, 168, 152, 24, 2.2);
  banner(p, 18, 130, 14, 44); p.tube([18, 186, 18, 124], [4, 4], WOOD, { drop: 0 }); banner(p, 18, 128, 16, 42);
}
/** Chapelle des clercs. */
function guild3(p: Pen, lv: number): void {
  base(p);
  wall(p, 62, 112, 112, 74, PL); roof(p, 56, 116, 126, 40, 16);
  for (const x of [98, 126, 154]) win(p, x, 146, 13, 28, true);
  if (lv >= 2) { turret(p, 162, 120, 22, 76, 34, { t: PL }); }
  wall(p, 22, 70, 50, 116, PL);
  p.s('M34 100 L34 84 Q47 68 60 84 L60 100 Z', { b: '#5a4a3a', d: '#40342a', l: '#7a6a58' }, { drop: 0 }); bell(p, 47, 90, 22);
  cone(p, 47, 72, 66, lv >= 2 ? 50 : 42, R, false); sun()(p, 47, lv >= 2 ? 20 : 27, lv >= 2 ? 26 : 22);
  door(p, 47, 186, 26, 40, WOOD);
  sun()(p, 47, 124, 30);
  banner(p, 84, 118, 12, 40); banner(p, 112, 118, 12, 40); banner(p, 140, 118, 12, 40);
  if (lv >= 2) { flag(p, 162, 42, 12, 20, 1); p.line('M74 183 L174 183', 2, GOLD.b, 0); lantern(FIRE)(p, 74, 168, 15); }
}
/** Tour des mages : penchée, chapeau étoilé, orbe. */
function guild4(p: Pen, lv: number): void {
  base(p);
  wall(p, 104, 138, 70, 48); roof(p, 98, 141, 84, 28, 14); win(p, 152, 162, 14, 16, true);
  if (lv >= 2) { p.tube([134, 112, 150, 92, 152, 74], [9, 8, 7], W); wall(p, 138, 58, 30, 26); cone(p, 153, 60, 46, 36); win(p, 153, 72, 9, 13, true); }
  p.s('M40 186 L50 84 L96 84 L112 186 Z', W, { light: 0.6 }); stones(p, 52, 96, 44, 84, W.d, 10);
  p.s('M38 86 L46 72 L102 72 L110 86 L98 94 L48 94 Z', GOLD, { shade: 0.8 });
  // Chapeau
  p.s(`M28 76 Q60 66 64 42 Q68 22 ${lv >= 2 ? 96 : 92} 12 Q84 30 90 46 Q98 68 120 74 Q74 90 28 76 Z`, R, { light: 0.8 });
  star()(p, 72, 58, 17); star()(p, 90, 70, 9); star()(p, 56, 72, 8); star()(p, 78, 34, 9);
  const orb: Tone = { b: '#7fd0e8', d: '#3f94bb', l: '#e6fbff' };
  p.glow(78, 122, 28, '#bff2ff', 0.7); p.ell(78, 122, 14, 14, orb, { light: 1.4 }); star({ b: '#ffffff', d: '#d5f3fa', l: '#ffffff' })(p, 78, 122, 13);
  door(p, 76, 186, 24, 36, DARKWOOD); banner(p, 124, 146, 13, 34); banner(p, 47, 128, 13, 40);
  flag(p, 153, lv >= 2 ? 24 : 114, lv >= 2 ? 10 : 26, 24, 1);
}
function market(p: Pen, lv: number): void {
  base(p);
  timber(p, 40, 84, 120, 60, 4); roof(p, 30, 88, 140, lv >= 2 ? 34 : 40, 20);
  if (lv >= 2) { timber(p, 74, 42, 52, 26, 2); gable(p, 100, 46, 74, 32); coin(p, 100, 55, 17); flag(p, 100, 18, 6, 20, 1); } else flag(p, 100, 50, 26, 28, 1);
  win(p, 62, 104, 13, 14, true); win(p, 138, 104, 13, 14, true); scales(p, 100, 104, 32);
  p.rect(22, 140, 156, 46, { b: '#7b5a3c', d: '#54391f', l: '#9d7750' }, { drop: 0 });
  p.tube([18, 186, 18, 128], [5, 5], WOOD); p.tube([182, 186, 182, 128], [5, 5], WOOD); p.tube([100, 186, 100, 130], [5, 5], WOOD);
  p.rect(24, 160, 70, 24, WOOD); p.rect(106, 160, 70, 24, WOOD);
  const fruit = (x: number, c: string): void => { for (const [dx, dy] of [[0, 0], [8, 0], [16, 0], [4, -6], [12, -6]] as const) p.ell(x + dx, 158 + dy, 4.4, 4.4, c, { drop: 0, ink: 0.7 }); };
  fruit(32, '#c9473a'); fruit(64, '#e0a526'); fruit(114, '#7da544'); sack(p, 156, 153, 20); coins(p, 142, 156, 13);
  awning(p, 8, 118, 88, 18, 6); awning(p, 104, 118, 88, 18, 6);
  barrel(p, 186, 176, 22); crate(p, 14, 177, 20);
  if (lv >= 2) { lantern(FIRE)(p, 100, 142, 17); crate(p, 30, 178, 16); }
}
function forge(p: Pen, lv: number): void {
  base(p);
  p.rect(138, 52, 28, 88, tone('#a65a42'), { light: 0.6 }); for (const y of [68, 80, 92]) p.line(`M140 ${y} L164 ${y}`, 0.5, '#6f3a2b'); p.rect(133, 46, 38, 10, W);
  smoke(p, 150, 46, 11);
  if (lv >= 2) { p.rect(104, 56, 20, 60, tone('#a65a42')); p.rect(100, 50, 28, 9, W); }
  wall(p, 28, 104, 144, 82); roof(p, 18, 109, 164, 42, 22);
  // Foyer ouvert
  p.s('M104 186 L104 142 Q132 112 160 142 L160 186 Z', { b: '#33261d', d: '#211710', l: '#5a4636' }, { shade: 0 });
  p.glow(132, 172, 40, '#ff9a2e', 0.95); p.ell(132, 180, 22, 9, FIRE, { drop: 0 }); p.at(132, 166, 0.36, 0, () => { p.s('M0 -50 Q8 -28 26 -14 Q46 12 30 40 L-30 40 Q-44 12 -24 -10 Q-18 6 -10 4 Q-16 -26 0 -50 Z', FIRE); });
  hammer(p, 60, 134, 44, -0.5); hammer(p, 60, 134, 44, 0.5, -1);
  anvil(p, 60, 172, 42); p.rect(46, 184, 28, 6, DARKWOOD, { drop: 0 });
  banner(p, 90, 116, 14, 44); banner(p, 30, 118, 13, 42);
  flag(p, 40, 70, 26, 26, 1); barrel(p, 182, 174, 26);
  if (lv >= 2) { shield()(p, 176, 134, 26); sword(p, 88, 172, 34, 0.12); p.line('M20 110 L180 110', 2, GOLD.b, 0); }
}
function inn(p: Pen): void {
  base(p);
  p.rect(134, 46, 20, 40, tone('#a65a42')); smoke(p, 143, 46, 11);
  timber(p, 34, 76, 124, 50, 4); roof(p, 24, 81, 146, 44, 26);
  gable(p, 74, 80, 56, 40); p.s('M54 78 L74 52 L94 78 Z', PL, { drop: 1 }); win(p, 74, 70, 10, 12, true);
  for (const x of [50, 80, 112, 142]) win(p, x, 101, 13, 17, true);
  wall(p, 40, 124, 112, 62); p.tube([34, 125, 158, 125], [5, 5], DARKWOOD);
  door(p, 82, 186, 28, 42, WOOD); win(p, 130, 154, 24, 22, true); win(p, 54, 152, 11, 20, true);
  awning(p, 60, 128, 46, 9, 4, 4); p.tube([150, 128, 188, 128], [4, 3], IRON, { drop: 0 }); p.line('M168 128 L168 138', 0.9);
  p.rect(150, 134, 38, 38, WOOD, { light: 0.6 }); mug(p, 170, 154, 30); flag(p, 38, 60, 40, 26, 1);
  barrel(p, 24, 173, 30); lantern(FIRE)(p, 106, 152, 16); p.rect(146, 178, 40, 7, WOOD); banner(p, 32, 130, 13, 36);
}
/** Tour de guet, repère 124 × 200. */
function tower(p: Pen, lv: number): void {
  ground(p, PAVE, 10, 114, 187, 7);
  const top = lv >= 2 ? 78 : 62;
  p.s(`M28 186 L34 ${top} L90 ${top} L96 186 Z`, W, { light: 0.6 }); stones(p, 38, top + 10, 48, 170 - top, W.d, 12);
  p.s(`M20 ${top - 12} L104 ${top - 12} L92 ${top + 8} L32 ${top + 8} Z`, W, { shade: 0.8 }); crenel(p, 18, top - 26, 88, 5, W, 16);
  if (lv >= 2) {
    wall(p, 40, top - 46, 44, 34); cone(p, 62, top - 44, 62, 28); win(p, 62, top - 30, 10, 14, true); p.line(`M22 ${top + 6} L102 ${top + 6}`, 1.6, GOLD.b, 0);
    flag(p, 24, top - 22, 38, 22, 1);
  } else flag(p, 62, top - 20, 34, 32, 1);
  for (const y of [top + 28, top + 62]) p.s(`M59 ${y - 10} L65 ${y - 10} L65 ${y + 10} L59 ${y + 10} Z`, DARK, FLAT);
  door(p, 62, 186, 20, 28, DARKWOOD); banner(p, 62, lv >= 2 ? 108 : 100, 26, 44, (q, x, y, s) => shield(GOLD)(q, x, y, s));
}
function sanctum(p: Pen, lv: number): void {
  base(p);
  const orb: Tone = { b: '#ffe28a', d: '#e4ac3b', l: '#fffbe0' };
  if (lv >= 2) { turret(p, 26, 186, 22, 96, 34, { gold: true }); turret(p, 174, 186, 22, 96, 34, { gold: true }); }
  for (const [y, w] of [[186, 156], [178, 140], [170, 126]] as const) p.rect(100 - w / 2, y - 8, w, 9, W);
  p.rect(48, 100, 104, 62, tone('#5b6f8c'), { drop: 0 }); p.glow(100, 132, 46, '#ffe9a8', 0.95);
  p.ell(100, 134, 17, 17, orb, { light: 1.5 }); star({ b: '#ffffff', d: '#ffe9a8', l: '#ffffff' })(p, 100, 134, 20); p.s('M88 162 L93 150 L107 150 L112 162 Z', GOLD);
  for (const x of [48, 74, 126, 152]) { p.rect(x - 6, 104, 12, 58, W, { light: 0.6 }); p.rect(x - 9, 100, 18, 7, GOLD); p.rect(x - 9, 157, 18, 6, W); }
  p.rect(36, 88, 128, 14, W, { light: 0.6 }); p.s('M50 90 Q50 46 100 40 Q150 46 150 90 Z', R, { light: 0.8 });
  p.line('M74 88 Q74 58 98 42', 0.8, R.d); p.line('M126 88 Q126 58 102 42', 0.8, R.d); p.line('M100 42 L100 88', 0.8, R.d);
  p.rect(90, 34, 20, 8, GOLD); sun()(p, 100, lv >= 2 ? 20 : 24, lv >= 2 ? 32 : 24); p.line('M38 95 L162 95', 1.8, GOLD.b, 0);
  banner(p, 61, 106, 12, 42); banner(p, 139, 106, 12, 42);
  if (lv >= 2) { flag(p, 26, 60, 14, 20, 1); flag(p, 174, 60, 14, 20); star()(p, 70, 74, 12); star()(p, 130, 74, 12); }
}
function post(p: Pen, lv: number): void {
  base(p);
  ore(p, 158, 156, 66); ore(p, 28, 170, 40, 0, -1);
  timber(p, 50, 104, 78, 82, 3); roof(p, 40, 109, 98, 36, 16); door(p, 74, 186, 24, 38, DARKWOOD, WOOD); win(p, 108, 138, 14, 15, true);
  if (lv >= 2) { timber(p, 58, 54, 56, 28, 2); gable(p, 86, 58, 78, 34); win(p, 86, 68, 12, 13, true); flag(p, 86, 28, 14, 26, 1); } else flag(p, 90, 76, 42, 32, 1);
  // Grue et benne d'or
  p.tube([138, 186, 138, 92], [6, 6], WOOD); p.tube([134, 94, 184, 84], [5, 5], WOOD); p.line('M176 86 L176 108', 0.9); p.s('M162 106 L190 106 L186 124 L166 124 Z', IRON); coins(p, 176, 102, 24);
  awning(p, 94, 150, 44, 12, 4, 4); p.rect(98, 172, 36, 14, WOOD); coins(p, 116, 168, 18); coin(p, 74, 128, 20); if (lv >= 2) { barrel(p, 20, 172, 24); }
}
/** Caravansérail : cour à arcades, coupole et tentes. */
function unique(p: Pen, lv: number): void {
  base(p);
  p.s('M66 92 Q62 48 100 40 Q138 48 134 92 Z', R, { light: 0.9 }); p.line('M84 90 Q80 60 98 42', 0.8, R.d); p.line('M116 90 Q120 60 102 42', 0.8, R.d);
  p.rect(93, 34, 14, 7, GOLD); if (lv >= 2) flag(p, 100, 34, 22, 26, 1); else p.ell(100, 30, 5, 5, GOLD);
  wall(p, 22, 88, 156, 98, { b: '#ecd3a0', d: '#c7a56c', l: '#fae9c6' }); crenel(p, 18, 78, 164, 12, { b: '#ecd3a0', d: '#c7a56c', l: '#fae9c6' }, 12);
  for (const x of [36, 164]) { turret(p, x, 186, 26, 76, 0, { t: { b: '#ecd3a0', d: '#c7a56c', l: '#fae9c6' } }); if (lv >= 2) { p.s(`M${x - 15} 68 Q${x - 16} 46 ${x} 42 Q${x + 16} 46 ${x + 15} 68 Z`, R); p.ell(x, 40, 3.4, 3.4, GOLD); } else flag(p, x, 68, 30, 24, x < 100 ? 1 : -1); }
  p.s('M70 186 L70 126 Q100 88 130 126 L130 186 Z', GOLD); p.s('M76 186 L76 130 Q100 98 124 130 L124 186 Z', { b: '#5e4631', d: '#40301f', l: '#7d6044' }, { drop: 0, shade: 0.8 });
  p.glow(100, 160, 30, '#ffcf73', 0.5);
  // Roulotte dans la cour
  p.s('M80 160 Q80 132 104 132 Q124 132 124 160 Z', CREAM, { light: 0.6 }); p.rect(78, 158, 48, 12, WOOD); for (const x of [88, 116]) { p.ell(x, 175, 10, 10, WOOD, { drop: 0 }); p.ell(x, 175, 3, 3, GOLD, { drop: 0 }); }
  p.s('M92 158 L92 142 Q102 134 112 142 L112 158 Z', p.cloth, { drop: 0, ink: 0.8 });
  awning(p, 26, 130, 40, 12, 4, 4); awning(p, 134, 130, 40, 12, 4, 4); crate(p, 40, 174, 22); sack(p, 58, 176, 20); barrel(p, 146, 172, 26); sack(p, 166, 176, 22);
  if (lv >= 2) { lantern(FIRE)(p, 70, 118, 14); lantern(FIRE)(p, 130, 118, 14); p.line('M22 90 L178 90', 1.8, GOLD.b, 0); }
}
function house(p: Pen): void {
  base(p);
  p.rect(126, 52, 20, 44, tone('#a65a42')); smoke(p, 136, 52, 12);
  timber(p, 38, 112, 124, 74, 3); roof(p, 24, 118, 152, 62, 30, tone('#b4583e'));
  door(p, 100, 186, 28, 46, DARKWOOD, WOOD); win(p, 62, 148, 20, 22, true); win(p, 138, 148, 20, 22, true);
  for (const x of [62, 138]) { p.rect(x - 14, 160, 28, 7, WOOD, { drop: 0 }); for (const d of [-8, 0, 8]) p.ell(x + d, 158, 3.6, 3.6, d ? '#e0a526' : '#c9473a', { ink: 0.6, drop: 0 }); }
  flag(p, 56, 72, 34, 30, 1); awning(p, 82, 126, 36, 7, 4, 3);
}
function graveyard(p: Pen): void {
  base(p);
  p.tube([160, 186, 160, 130, 170, 96, 166, 60], [13, 11, 8, 4], DARKWOOD); p.tube([164, 116, 144, 92, 138, 74], [7, 5, 2], DARKWOOD); p.tube([169, 100, 184, 84, 188, 66], [6, 4, 2], DARKWOOD);
  wall(p, 58, 96, 64, 88); gable(p, 90, 100, 86, 40); p.s('M58 98 L90 72 L122 98 Z', W, { drop: 1 }); sun()(p, 90, 88, 18); door(p, 90, 184, 28, 50, IRON);
  banner(p, 66, 108, 10, 36); banner(p, 114, 108, 10, 36); p.ell(90, 58, 4, 4, GOLD);
  const T = tone('#b9b6a6'); tombstone(T)(p, 30, 160, 46, -0.08); tombstone(T)(p, 146, 164, 40, 0.09); tombstone(T)(p, 180, 168, 34, -0.05);
  for (const x of [10, 24, 38, 52]) p.tube([x, 190, x, 166], [3.5, 3], IRON, { drop: 0 }); p.tube([6, 173, 56, 173], [3, 3], IRON, { drop: 0 });
  tuft(p, 128, 188, 9, MOSS); tuft(p, 60, 189, 8, MOSS);
}
export const humanBuildings: Record<string, (p: Pen, lv: number) => void> = { palace, guild1, guild2, guild3, guild4, market, forge, inn, tower, sanctum, post, unique, house, graveyard };
