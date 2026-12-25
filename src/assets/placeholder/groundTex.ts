/**
 * Textures de sol répétables. Elles couvrent tout l'écran : contraste faible, motifs petits et espacés.
 * Raccord parfait : bruit périodique, et chaque motif qui touche un bord est redessiné de l'autre côté.
 */
import { INK, alpha, mix, rgb } from './color.ts';
import { applyGrain } from './finish.ts';
import { Rand } from './path.ts';
import type { Ctx } from './pen.ts';

type Layer = 'grass' | 'dirt' | 'road' | 'water' | 'rock' | 'forest' | 'paper' | 'parchment';
const COLORS: Record<string, Record<string, string>> = {
  meadow: { grass: '#a7bd72', dirt: '#c8a676', road: '#dac69d', water: '#7db0c0', rock: '#a59e90', forest: '#83a05a' },
  snow: { grass: '#edf1ef', dirt: '#cdc3b2', road: '#ded6c6', water: '#a6cbd8', rock: '#aab3b8', forest: '#cfdcd6' },
  desert: { grass: '#e7cf9b', dirt: '#d2ac73', road: '#eedcb0', water: '#78b5b2', rock: '#c99e6d', forest: '#cbb87c' },
  swamp: { grass: '#949a68', dirt: '#8f7b5a', road: '#ab9a74', water: '#728d74', rock: '#81826f', forest: '#6c774f' },
};

/** Bruit de valeur périodique à deux octaves, dans [-1, 1]. */
function noise(seed: string, cells: number): (u: number, v: number) => number {
  const r = new Rand(seed), a = Array.from({ length: cells * cells }, () => r.range(-1, 1)), m = cells * 2, b = Array.from({ length: m * m }, () => r.range(-1, 1));
  const at = (g: number[], n: number, u: number, v: number): number => {
    const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const q = (p: number, o: number): number => g[((o + n) % n) * n + ((p + n) % n)]!;
    return (q(i, j) * (1 - sx) + q(i + 1, j) * sx) * (1 - sy) + (q(i, j + 1) * (1 - sx) + q(i + 1, j + 1) * sx) * sy;
  };
  return (u, v) => at(a, cells, u, v) * 0.68 + at(b, m, u, v) * 0.32;
}
/** Fond : aplat à deux tons très proches, bords nets comme deux feuilles superposées. */
function base(g: Ctx, S: number, seed: string, color: string, amp: number, cells: number): void {
  const n = noise(seed, cells), wx = noise(`${seed}x`, 3), wy = noise(`${seed}y`, 3), img = g.createImageData(S, S), d = img.data, c = rgb(color), l = rgb(mix(color, '#fff7e0', amp)), k = rgb(mix(color, '#3a3424', amp * 0.72));
  const edge = 90 / S; // largeur de transition : environ un pixel et demi
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i += 4) {
    // Coordonnées tordues : les taches perdent l'alignement en damier du bruit.
    const u0 = x / S, v0 = y / S, v = n(u0 + wx(u0, v0) * 0.09, v0 + wy(u0, v0) * 0.09), a = Math.max(0, Math.min(1, (v - 0.2) / (edge * 0.12) + 0.5)), b = Math.max(0, Math.min(1, (-0.26 - v) / (edge * 0.12) + 0.5)), s = v * 3;
    d[i] = c[0] + (l[0] - c[0]) * a + (k[0] - c[0]) * b + s; d[i + 1] = c[1] + (l[1] - c[1]) * a + (k[1] - c[1]) * b + s; d[i + 2] = c[2] + (l[2] - c[2]) * a + (k[2] - c[2]) * b + s; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}
/** Répète `fn` de l'autre côté des bords touchés. Unités : 0..100 sur toute la tuile. */
function stamp(g: Ctx, k: number, x: number, y: number, r: number, fn: () => void): void {
  for (const ox of [-100, 0, 100]) for (const oy of [-100, 0, 100]) {
    const X = x + ox, Y = y + oy;
    if (X < -r || X > 100 + r || Y < -r || Y > 100 + r) continue;
    g.save(); g.setTransform(k, 0, 0, k, X * k, Y * k); fn(); g.restore();
  }
}
/** Points répartis sans amas, distance mesurée sur le tore. */
function scatter(r: Rand, n: number, min: number): [number, number][] {
  const out: [number, number][] = [];
  for (let t = 0; t < n * 14 && out.length < n; t++) {
    const x = r.range(0, 100), y = r.range(0, 100);
    if (out.every(([a, b]) => { const dx = Math.abs(a - x), dy = Math.abs(b - y); return Math.hypot(Math.min(dx, 100 - dx), Math.min(dy, 100 - dy)) > min; })) out.push([x, y]);
  }
  return out;
}
function pebble(g: Ctx, r: Rand, s: number, fill: string, line: string): void {
  const n = 7, v = Array.from({ length: n }, () => r.range(0.8, 1.12)), pt = (i: number, o = 1): [number, number] => { const a = (i / n) * 6.283; return [Math.cos(a) * s * v[i % n]! * o, Math.sin(a) * s * 0.78 * v[i % n]! * o]; };
  g.beginPath(); const [x0, y0] = pt(0); g.moveTo(x0, y0);
  for (let i = 1; i <= n; i++) { const [a, b] = pt(i - 1), [c, d] = pt(i % n); g.quadraticCurveTo((a + c) / 2 * 1.12, (b + d) / 2 * 1.12, c, d); }
  g.closePath(); g.fillStyle = fill; g.fill(); g.strokeStyle = line; g.lineWidth = 0.28; g.stroke();
}
function strokeLine(g: Ctx, color: string, w: number, pts: readonly number[]): void {
  g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(pts[0]!, pts[1]!);
  if (pts.length === 6) g.quadraticCurveTo(pts[2]!, pts[3]!, pts[4]!, pts[5]!); else for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i]!, pts[i + 1]!);
  g.stroke();
}

const MOTIF: Record<Layer, (g: Ctx, k: number, r: Rand, c: string, biome: string) => void> = {
  grass(g, k, r, c, biome) {
    const dark = mix(c, '#3c4a24', biome === 'snow' ? 0.12 : 0.2), light = mix(c, '#fffbe6', 0.3);
    if (biome === 'desert') { for (const [x, y] of scatter(r, 26, 13)) { const w = r.range(5, 10), h = r.range(0.8, 1.7), col = r.next() < 0.6 ? dark : light; stamp(g, k, x, y, 14, () => { strokeLine(g, alpha(col, 0.5), 0.34, [-w, 0, 0, -h * 2, w, 0]); strokeLine(g, alpha(col, 0.35), 0.26, [-w * 0.6, 1.8, 0, 1.8 - h * 1.6, w * 0.7, 1.9]); }); } return; }
    if (biome === 'snow') { for (const [x, y] of scatter(r, 22, 13)) { const w = r.range(4, 8), s = r.next(); stamp(g, k, x, y, 12, () => { strokeLine(g, alpha('#9db4c0', 0.42), 0.32, [-w, 0, 0, -2.4, w, 0.3]); if (s < 0.4) { g.fillStyle = alpha('#ffffff', 0.8); for (const d of [-1.6, 0.4, 2.4]) { g.beginPath(); g.arc(d, 2.4 + d * 0.3, 0.32, 0, 6.3); g.fill(); } } }); } return; }
    for (const [x, y] of scatter(r, 54, 8.5)) {
      const s = r.range(1.3, 2.4), col = r.next() < 0.62 ? dark : light, lean = r.range(-0.5, 0.5);
      stamp(g, k, x, y, 5, () => { for (const [a, h] of [[-0.55, 0.75], [0, 1.1], [0.55, 0.8]] as const) strokeLine(g, alpha(col, 0.62), 0.34, [a * s * 0.4, 0, a * s * 0.5 + lean * 0.3, -h * s * 0.5, a * s + lean, -h * s]); });
    }
    if (biome === 'meadow') for (const [x, y] of scatter(r, 9, 22)) { const col = r.pick(['#f7efcf', '#eccb62', '#e9dfc0']); stamp(g, k, x, y, 3, () => { g.fillStyle = alpha(col, 0.85); for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(Math.cos(i * 1.257) * 0.62, Math.sin(i * 1.257) * 0.62, 0.42, 0, 6.3); g.fill(); } g.fillStyle = alpha('#b9852a', 0.8); g.beginPath(); g.arc(0, 0, 0.34, 0, 6.3); g.fill(); }); }
    if (biome === 'swamp') for (const [x, y] of scatter(r, 10, 20)) { const w = r.range(2.4, 4.6); stamp(g, k, x, y, 7, () => { g.fillStyle = alpha('#6f7a58', 0.5); g.beginPath(); g.ellipse(0, 0, w, w * 0.42, 0, 0, 6.3); g.fill(); strokeLine(g, alpha('#c5cba0', 0.45), 0.26, [-w * 0.6, -0.1, 0, -w * 0.3, w * 0.5, -0.2]); }); }
  },
  dirt(g, k, r, c) {
    const d = mix(c, '#4a3420', 0.22), l = mix(c, '#fff3d6', 0.32);
    for (const [x, y] of scatter(r, 30, 11)) { const s = r.range(0.6, 1.5); stamp(g, k, x, y, 4, () => pebble(g, new Rand(s * 1e6), s, alpha(l, 0.7), alpha(d, 0.6))); }
    for (const [x, y] of scatter(r, 26, 12)) { const w = r.range(1.6, 4), h = r.range(-0.7, 0.7); stamp(g, k, x, y, 7, () => strokeLine(g, alpha(d, 0.42), 0.3, [-w, 0, 0, h, w, h * 0.4])); }
  },
  road(g, k, r, c) {
    const d = mix(c, '#5a4326', 0.26), l = mix(c, '#fffaf0', 0.42), m = mix(c, '#8a6f48', 0.12);
    for (const [x, y] of scatter(r, 92, 6.6)) { const s = r.range(1.7, 2.9), col = r.next() < 0.5 ? l : m, sd = Math.floor(r.next() * 1e9); stamp(g, k, x, y, 5, () => pebble(g, new Rand(sd), s, alpha(col, 0.62), alpha(d, 0.42))); }
  },
  water(g, k, r, c, biome) {
    const d = mix(c, '#1f4356', 0.2), l = mix(c, '#ffffff', 0.42);
    if (biome === 'snow') { for (const [x, y] of scatter(r, 12, 20)) { const a = r.range(0, 6.28), n = r.range(6, 11), b = r.range(-0.6, 0.6); stamp(g, k, x, y, 16, () => { const X = Math.cos(a) * n, Y = Math.sin(a) * n; strokeLine(g, alpha(l, 0.75), 0.34, [-X, -Y, -X * 0.2 + b, -Y * 0.3 + b * 2, X * 0.4 - b, Y * 0.3, X, Y]); strokeLine(g, alpha(l, 0.6), 0.26, [X * 0.4 - b, Y * 0.3, X * 0.4 - Y * 0.4, Y * 0.3 + X * 0.35]); }); } return; }
    for (const [x, y] of scatter(r, 34, 11)) {
      const w = r.range(2.6, 5), col = r.next() < 0.6 ? l : d;
      stamp(g, k, x, y, 12, () => { g.strokeStyle = alpha(col, 0.55); g.lineWidth = 0.42; g.lineCap = 'round'; g.beginPath(); g.moveTo(-w, 0); g.quadraticCurveTo(-w * 0.5, -w * 0.42, 0, 0); g.quadraticCurveTo(w * 0.5, w * 0.36, w, -0.1); g.stroke(); });
    }
    if (biome === 'swamp') for (const [x, y] of scatter(r, 7, 26)) { const s = r.range(1.8, 3); stamp(g, k, x, y, 5, () => { g.fillStyle = alpha('#90a563', 0.85); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, s, 0.5, 5.9); g.closePath(); g.save(); g.scale(1, 0.62); g.fill(); g.strokeStyle = alpha(INK, 0.28); g.lineWidth = 0.28; g.stroke(); g.restore(); }); }
  },
  rock(g, k, r, c) {
    const d = mix(c, '#2e2a26', 0.24), l = mix(c, '#fffaf0', 0.24);
    for (const [x, y] of scatter(r, 20, 17)) {
      const a = r.range(0, 6.28), s = r.range(4, 8), t = r.next() < 0.5, q = Array.from({ length: 5 }, (_, i) => { const b = a + i * 1.257, m = s * r.range(0.6, 1.1); return [Math.cos(b) * m, Math.sin(b) * m] as const; });
      stamp(g, k, x, y, 10, () => { g.fillStyle = alpha(t ? l : d, 0.2); g.beginPath(); q.forEach(([X, Y], i) => { if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.closePath(); g.fill(); strokeLine(g, alpha(d, 0.42), 0.32, [q[0]![0], q[0]![1], q[1]![0], q[1]![1], q[2]![0], q[2]![1], q[2]![0] * 0.5, q[2]![1] * 0.5]); });
    }
  },
  forest(g, k, r, c, biome) {
    const d = mix(c, '#2c3a1c', 0.24), l = mix(c, '#fbf6d0', 0.26);
    for (const [x, y] of scatter(r, 62, 8)) {
      const a = r.range(0, 6.28), s = r.range(1.3, 2.3), col = r.next() < 0.55 ? d : l, needle = biome === 'snow' || biome === 'desert';
      stamp(g, k, x, y, 5, () => { g.rotate(a); if (needle) { strokeLine(g, alpha(col, 0.45), 0.3, [-s, 0, s, 0]); strokeLine(g, alpha(col, 0.35), 0.24, [0, 0, s * 0.7, s * 0.5]); return; } g.fillStyle = alpha(col, 0.42); g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * 0.75, s, 0); g.quadraticCurveTo(0, s * 0.75, -s, 0); g.fill(); strokeLine(g, alpha(d, 0.3), 0.22, [-s * 0.8, 0, s * 0.8, 0]); });
    }
  },
  paper(g, k, r) {
    for (const [x, y] of scatter(r, 46, 9)) { const a = r.range(0, 6.28), s = r.range(1.4, 3.4), b = r.range(-1, 1), col = r.next() < 0.5 ? '#c9b994' : '#ffffff'; stamp(g, k, x, y, 6, () => { g.rotate(a); strokeLine(g, alpha(col, 0.4), 0.22, [-s, 0, 0, b, s, 0]); }); }
  },
  parchment(g, k, r) {
    for (const [x, y] of scatter(r, 6, 30)) { const s = r.range(5, 10); stamp(g, k, x, y, 14, () => { const gr = g.createRadialGradient(0, 0, s * 0.55, 0, 0, s); gr.addColorStop(0, alpha('#b98f4e', 0.05)); gr.addColorStop(0.86, alpha('#a87f42', 0.13)); gr.addColorStop(1, alpha('#a87f42', 0)); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, s, 0, 6.3); g.fill(); }); }
    for (const [x, y] of scatter(r, 34, 11)) { const a = r.range(0, 6.28), s = r.range(1, 3); stamp(g, k, x, y, 5, () => { g.rotate(a); strokeLine(g, alpha('#8d6b3a', 0.2), 0.22, [-s, 0, 0, s * 0.2, s, 0]); }); }
  },
};

/** Remplit la toile (S × S) avec la texture `t/<biome>_<calque>`, `t/paper` ou `t/parchment`. */
export function drawTexture(g: Ctx, id: string, S: number): void {
  const name = id.slice(2), [biome = '', lay] = name.includes('_') ? name.split('_') : ['', name], layer = lay as Layer;
  const color = COLORS[biome]?.[layer] ?? (layer === 'parchment' ? '#e8d6ae' : '#f3ead6'), r = new Rand(id);
  const amp = layer === 'paper' ? 0.035 : layer === 'parchment' ? 0.06 : layer === 'water' ? 0.07 : 0.05;
  base(g, S, id, color, amp, layer === 'water' ? 5 : 4);
  MOTIF[layer](g, S / 100, r, color, biome);
  g.setTransform(1, 0, 0, 1, 0, 0);
  applyGrain(g, S, S, 0.7);
}
