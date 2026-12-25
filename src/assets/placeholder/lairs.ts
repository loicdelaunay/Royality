/** Tanières neutres : aucune zone magenta. Repère 200 × 200, sol à y = 186. */
import { BONE, DARKWOOD, FIRE, GOLD, IRON, MOSS, SEAL, WOOD, tone, type Tone } from './color.ts';
import type { Pen } from './pen.ts';
import { axe, barrel, bone, coins, crown, flame, ground, skull, smoke, stones, tuft } from './props.ts';

const DIRT = tone('#a08258'), ROCK: Tone = { b: '#8f8a80', d: '#66625a', l: '#b9b3a6' }, HOLE: Tone = { b: '#2c221b', d: '#1c1511', l: '#4b3d32' };
const FLAT = { ink: 0, shade: 0, drop: 0 } as const;
const eyes = (p: Pen, x: number, y: number, s: number, c = '#ffd94a'): void => { p.s(`M${x - s * 1.7} ${y - s * 0.7} Q${x - s * 0.7} ${y - s * 0.4} ${x - s * 0.4} ${y + s * 0.4} Q${x - s * 1.4} ${y + s * 0.8} ${x - s * 1.7} ${y - s * 0.7} Z`, c, { ink: 0.4, shade: 0, drop: 0 }); p.s(`M${x + s * 1.7} ${y - s * 0.7} Q${x + s * 0.7} ${y - s * 0.4} ${x + s * 0.4} ${y + s * 0.4} Q${x + s * 1.4} ${y + s * 0.8} ${x + s * 1.7} ${y - s * 0.7} Z`, c, { ink: 0.4, shade: 0, drop: 0 }); p.dot(x - s, y, s * 0.26); p.dot(x + s, y, s * 0.26); };

function burrow(p: Pen): void {
  ground(p, DIRT);
  p.s('M10 188 Q18 118 58 92 Q104 66 148 94 Q186 122 190 188 Z', DIRT, { light: 1 });
  p.s('M22 150 Q30 108 62 88 Q104 62 146 90 Q176 112 182 150 Q164 132 150 140 Q134 120 112 128 Q90 114 72 130 Q52 122 22 150 Z', MOSS, { light: 0.8 });
  p.s('M54 188 Q54 136 98 130 Q142 136 144 188 Z', HOLE, { shade: 0 }); eyes(p, 84, 162, 8); eyes(p, 118, 170, 5.5);
  p.tube([60, 132, 74, 142, 70, 156], [6, 4, 1.5], DARKWOOD); p.tube([136, 134, 124, 142, 128, 152], [6, 4, 1.5], DARKWOOD); p.tube([102, 128, 100, 138, 106, 144], [5, 3, 1], DARKWOOD);
  bone(p, 40, 180, 28, 1.1); bone(p, 160, 180, 24, -0.9); skull(p, 172, 172, 18); for (const [x, y] of [[34, 146], [160, 142], [100, 84]] as const) tuft(p, x, y, 11, MOSS); p.ell(30, 172, 8, 6, ROCK); p.ell(66, 112, 7, 5, ROCK);
}
function goblin(p: Pen): void {
  ground(p, DIRT);
  p.tube([160, 188, 164, 60], [9, 7], WOOD); skull(p, 164, 52, 34); p.tube([140, 82, 186, 76], [6, 5], WOOD); bone(p, 144, 100, 24, 0.2); bone(p, 182, 96, 22, -0.1); p.s('M150 62 Q142 44 148 30 L158 46 Z', '#6f9d4b', { shade: 0.6 }); p.s('M176 62 Q188 44 182 30 L170 46 Z', '#c9743a', { shade: 0.6 });
  for (const [a, b] of [[46, 34], [70, 24], [100, 26], [116, 40]] as const) p.tube([a < 80 ? 20 + (a - 46) * 2 : 126 - (116 - a), 188, a, b], [7, 4], WOOD);
  p.s('M10 188 Q40 120 78 46 Q112 108 146 188 Z', { b: '#b08a56', d: '#815f35', l: '#d3b184' }, { light: 1 });
  p.s('M36 146 L58 98 L76 110 L64 150 Z', '#9a7a4c', { shade: 0.7, drop: 0.6 }); p.s('M98 104 L118 142 L100 152 L88 120 Z', '#c49f68', { shade: 0.7, drop: 0.6 });
  for (const [x, y] of [[40, 146], [62, 100], [76, 116], [66, 146], [100, 108], [114, 142], [90, 122]] as const) p.line(`M${x - 3} ${y - 3} L${x + 3} ${y + 3}`, 0.9);
  p.s('M54 188 L78 128 L102 188 Z', HOLE, { shade: 0 }); eyes(p, 78, 166, 6.5, '#e9f07a'); p.s('M50 188 L78 122 L68 120 L36 188 Z', '#8d6d42', { shade: 0.6 });
  p.ell(128, 180, 13, 7, HOLE, { drop: 0 }); flame()(p, 128, 164, 34); axe(p, 28, 172, 34, -0.4); barrel(p, 182, 176, 24);
}
function nest(p: Pen): void {
  ground(p, tone('#8c8a6c'));
  const T: Tone = { b: '#6d5c49', d: '#483b2f', l: '#94806a' }, WEB = '#f4f1e6';
  p.tube([34, 188, 28, 130, 48, 80, 38, 22], [22, 15, 11, 3], T, { light: 0.7 }); p.tube([168, 188, 174, 124, 152, 78, 166, 20], [22, 15, 11, 3], T, { light: 0.7 }); p.tube([46, 88, 22, 66, 14, 46], [9, 6, 2], T); p.tube([154, 84, 180, 64, 188, 44], [9, 6, 2], T); p.tube([46, 74, 76, 48, 106, 50], [8, 6, 2], T);
  p.s('M44 74 Q100 96 156 74 L160 150 Q100 176 38 150 Z', { b: '#d8d6cc', d: '#b3b1a4', l: '#f5f3ea' }, { ink: 0.5, shade: 0.5 });
  for (const d of ['M100 118 L48 80', 'M100 118 L152 80', 'M100 118 L44 146', 'M100 118 L155 146', 'M100 118 L100 86', 'M100 118 L100 166', 'M100 118 L44 112', 'M100 118 L156 112']) p.line(d, 1, WEB, 0);
  for (const k of [0.35, 0.62, 0.9]) p.curve([100 - 62 * k, 118 - 4 * k, 100 - 52 * k, 118 - 38 * k, 100, 118 - 30 * k, 100 + 52 * k, 118 - 38 * k, 100 + 62 * k, 118 - 4 * k, 100 + 58 * k, 118 + 28 * k, 100, 118 + 46 * k, 100 - 58 * k, 118 + 28 * k, 100 - 62 * k, 118 - 4 * k], 0.9, '#8d8b80', 0);
  for (const [x, y, s] of [[58, 168, 17], [82, 176, 13], [140, 170, 18], [118, 178, 11]] as const) { p.ell(x, y, s * 0.78, s, { b: '#ece8d6', d: '#c0baa0', l: '#ffffff' }, { light: 1 }); p.curve([x - s * 0.5, y - s * 0.3, x, y, x + s * 0.5, y - s * 0.2], 0.6, '#a7a189'); }
  // Araignée au centre
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) p.curve([100 + s * 8, 116 + i * 2, 100 + s * (22 + i * 2), 100 + i * 9, 100 + s * (32 + i * 1.5), 116 + i * 9], 1.5);
  p.ell(100, 124, 14, 16, tone('#3f3a3c'), { light: 1 }); p.ell(100, 107, 9, 8, tone('#3f3a3c')); for (const [x, y] of [[96, 105], [104, 105], [98.5, 109], [101.5, 109]] as const) p.dot(x, y, 1.6, '#f25c3b'); p.s('M96 120 L104 120 L100 126 L104 132 L96 132 L100 126 Z', SEAL, FLAT); skull(p, 168, 180, 15);
}
function camp(p: Pen): void {
  ground(p, DIRT);
  for (let i = 0; i < 12; i++) { const x = 9 + i * 15.1, h = p.r.range(52, 66); p.poly([x, 172, x + 1, 172 - h, x + 7, 172 - h - 13, x + 13, 172 - h, x + 14, 172], WOOD, { shade: 0.8, light: 0.5 }); } p.rect(9, 132, 182, 7, DARKWOOD);
  const tent = (cx: number, w: number, top: number, c: Tone): void => { p.tube([cx - 4, top - 12, cx + 6, top + 8], [4, 4], WOOD, { drop: 0 }); p.tube([cx + 6, top - 12, cx - 5, top + 8], [4, 4], WOOD, { drop: 0 }); p.s(`M${cx - w / 2} 186 Q${cx - w * 0.2} ${top + 60} ${cx} ${top} Q${cx + w * 0.2} ${top + 60} ${cx + w / 2} 186 Z`, c, { light: 1 }); p.s(`M${cx - w * 0.14} 186 L${cx} ${top + 44} L${cx + w * 0.17} 186 Z`, HOLE, { shade: 0 }); p.line(`M${cx - w * 0.3} 172 L${cx - w * 0.12} ${top + 50}`, 0.8, c.d); };
  tent(58, 92, 62, tone('#b2583b')); tent(144, 82, 80, tone('#a48a55'));
  p.s('M44 116 L58 104 L72 116 L66 130 L50 130 Z', BONE, { drop: 0 }); p.dot(54, 118, 3); p.dot(62, 118, 3); p.tube([100, 188, 102, 34], [7, 5], WOOD); p.s('M102 38 Q126 28 146 42 L134 54 L148 70 Q124 76 102 66 Z', tone('#5a4a3c'), { light: 0.8 }); skull(p, 119, 53, 22); skull(p, 102, 28, 22);
  p.ell(102, 182, 20, 7, ROCK); p.tube([88, 182, 116, 174], [5, 5], DARKWOOD, { drop: 0 }); p.tube([88, 174, 116, 182], [5, 5], DARKWOOD, { drop: 0 }); flame()(p, 102, 162, 36); axe(p, 20, 168, 40, -0.3); axe(p, 178, 166, 40, -0.1); barrel(p, 172, 178, 22);
}
function crypt(p: Pen): void {
  const S: Tone = { b: '#d0b487', d: '#a0835a', l: '#ecd9b4' };
  ground(p, tone('#c2a878'));
  p.poly([14, 188, 20, 172, 180, 172, 186, 188], S); p.poly([26, 174, 38, 84, 162, 84, 174, 174], S, { light: 0.9 }); stones(p, 42, 92, 116, 76, S.d, 14); p.poly([28, 86, 34, 70, 166, 70, 172, 86], S, { light: 0.8 }); p.poly([54, 71, 62, 46, 138, 46, 146, 71], S, { light: 0.8 }); p.poly([80, 47, 88, 28, 112, 28, 120, 47], S);
  p.s('M88 58 Q100 48 112 58 Q100 68 88 58 Z', GOLD, { drop: 0 }); p.dot(100, 58, 3.6);
  p.poly([72, 174, 78, 106, 122, 106, 128, 174], HOLE, { shade: 0 }); p.glow(100, 160, 30, '#b7e37a', 0.5);
  // Sarcophage entrouvert
  p.s('M84 174 L84 128 Q100 110 116 128 L116 174 Z', { b: '#c79a3c', d: '#8f6a22', l: '#ecca7c' }, { light: 0.8 }); p.ell(100, 134, 9, 11, { b: '#d8c9a2', d: '#ab9a70', l: '#f3ead0' }, { drop: 0 }); p.line('M92 131 L108 135', 0.9, '#8b7a50'); p.dot(96, 134, 1.8, '#d63a24'); p.dot(104, 134, 1.8, '#d63a24'); p.line('M86 152 L114 152', 1.6, '#2f7f86', 0); p.line('M86 160 L114 160', 1.6, SEAL.b, 0);
  for (const x of [50, 150]) { p.rect(x - 9, 100, 18, 72, S, { light: 0.7 }); p.rect(x - 12, 94, 24, 9, tone('#3c8b8f')); p.line(`M${x} 112 L${x} 160`, 0.7, S.d); }
  for (const x of [18, 182]) { p.s(`M${x - 7} 172 L${x - 5} 152 L${x + 5} 152 L${x + 7} 172 Z`, IRON); flame({ b: '#a7d858', d: '#6e9c34', l: '#eaf9b4' })(p, x, 138, 28); } p.line('M38 90 L46 104 L40 114', 0.8, S.d); bone(p, 60, 184, 20, 1.3); skull(p, 146, 182, 15); p.s('M110 172 Q126 168 128 180 Q138 184 134 190 Q118 190 110 172 Z', { b: '#e2d6b2', d: '#b3a67e', l: '#f8f0d6' }, { drop: 0 });
}
function cave(p: Pen): void {
  ground(p, tone('#96907f'));
  p.poly([6, 188, 16, 132, 36, 104, 44, 62, 70, 40, 92, 16, 112, 34, 136, 44, 158, 86, 180, 120, 194, 188], ROCK, { light: 1.2 });
  p.poly([92, 16, 100, 46, 86, 70, 104, 94, 92, 104, 70, 84, 74, 52], ROCK.d, { ink: 0, shade: 0, drop: 0 }); p.poly([158, 86, 146, 116, 160, 142, 176, 150, 180, 120], ROCK.d, { ink: 0, shade: 0, drop: 0 }); p.line('M44 62 L56 90 L46 112', 0.9, ROCK.d); p.line('M136 44 L132 74', 0.9, ROCK.d);
  p.s('M44 188 Q40 128 78 112 Q102 100 126 112 Q160 128 156 188 Z', HOLE, { shade: 0 }); 
  for (const [x, w, h] of [[56, 15, 24], [74, 14, 30], [92, 13, 24], [108, 14, 32], [126, 14, 26], [142, 12, 20]] as const) p.poly([x - w / 2, 128 - Math.abs(x - 100) * -0.18 - 12, x + w / 2, 128 - Math.abs(x - 100) * -0.18 - 12, x + 1, 128 + h - 12], ROCK, { shade: 0.8 });
  for (const [x, w, h] of [[62, 14, 20], [84, 12, 15], [118, 13, 17], [138, 14, 22]] as const) p.poly([x - w / 2, 189, x, 189 - h, x + w / 2, 189], ROCK, { shade: 0.8 });
  eyes(p, 100, 156, 11, '#ffb52e'); bone(p, 30, 180, 32, 1.1); skull(p, 172, 178, 22); bone(p, 100, 184, 26, 1.7); tuft(p, 26, 134, 10, MOSS); tuft(p, 150, 78, 9, MOSS); p.ell(182, 186, 8, 5, ROCK); p.s('M60 40 L76 34 L84 24 L78 44 Z', '#f2f0ea', { drop: 0, ink: 0.6, shade: 0.5 });
}
function dragon(p: Pen): void {
  const R: Tone = { b: '#7a5d50', d: '#523b33', l: '#a78677' };
  ground(p, tone('#6f5a4c'));
  smoke(p, 90, 40, 11, tone('#9c958c'), -1); 
  p.poly([8, 188, 22, 130, 42, 116, 48, 72, 66, 58, 76, 28, 90, 36, 104, 26, 120, 58, 140, 66, 150, 104, 172, 118, 182, 146, 194, 188], R, { light: 1.2 });
  p.poly([76, 29, 90, 36, 104, 27, 98, 44, 84, 46], FIRE, { ink: 0.7 }); p.curve([92, 44, 98, 62, 90, 80], 3.2, FIRE.b, 0.7); p.curve([92, 46, 97, 62, 91, 76], 1.4, FIRE.l, 0.7); p.curve([140, 78, 134, 100, 146, 116], 2.6, FIRE.b, 0.7); p.curve([52, 84, 60, 104, 52, 118], 2.6, FIRE.b, 0.7);
  p.s('M40 188 Q36 120 100 102 Q164 120 160 188 Z', HOLE, { shade: 0 }); p.glow(100, 176, 54, '#ff9a34', 0.75); eyes(p, 100, 136, 10, '#ff7a2a');
  p.s('M48 188 Q62 166 82 164 Q100 150 122 162 Q142 164 154 188 Z', GOLD, { light: 1 }); for (const [x, y] of [[66, 178], [84, 170], [102, 162], [120, 170], [136, 178], [94, 180], [112, 182]] as const) { p.ell(x, y, 8, 4.4, GOLD, { ink: 0.7, drop: 0 }); p.ell(x, y - 1, 4.4, 2, GOLD.l, FLAT); }
  crown(p, 118, 156, 24, 0.3); coins(p, 34, 178, 26);
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) p.tube([100 + s * (62 + i * 18), 189, 100 + s * (72 + i * 17), 150 + i * 8, 100 + s * (56 + i * 18), 118 + i * 20], [11, 9, 2], BONE, { light: 0.8 });
  skull(p, 176, 178, 24); bone(p, 20, 184, 22, 1.3); for (const [x, y, r] of [[30, 126, -0.4], [164, 116, 0.4], [58, 62, -0.3], [132, 62, 0.4]] as const) p.at(x, y, 0.3, r, () => p.poly([-16, 24, 0, -36, 16, 24], R, { light: 1 }));
}
export const lairs: Record<string, (p: Pen) => void> = { burrow, goblin, nest, camp, crypt, cave, dragon };
