/** Dessine l'aperçu : la carte est une feuille posée en biais, avec des découpes plantées dessus. */
import { Terrain, type BiomeId, type MapData, type TerrainCode } from '../../../sim/types.ts';
import { contours, standing, type Loop, type Projection, type Standing } from './preview-shapes.ts';

interface Palette { ground: string; blot: string; dirt: string; road: string; water: string; deep: string; rock: string; peak: string; cap: string; forest: string; tree: string; tree2: string; tall: number }
const PALETTES: Record<BiomeId, Palette> = {
  meadow: { ground: '#b3c67a', blot: '#a5ba6b', dirt: '#d3b482', road: '#ead9ae', water: '#77b0bd', deep: '#5b98a8', rock: '#a79e8c', peak: '#8f8778', cap: '#f3eee2', forest: '#84a25a', tree: '#5b7d42', tree2: '#6f8f4e', tall: 1.35 },
  snow: { ground: '#eef1ec', blot: '#dfe6e4', dirt: '#cfc2ac', road: '#dcd0b8', water: '#93bccf', deep: '#76a5bd', rock: '#a3abb3', peak: '#858e99', cap: '#ffffff', forest: '#b9ccc3', tree: '#47695f', tree2: '#5d7f73', tall: 1.7 },
  desert: { ground: '#ebcf94', blot: '#e1c182', dirt: '#d2a96f', road: '#f5e6be', water: '#6cb0a8', deep: '#519890', rock: '#cb9a70', peak: '#b57f55', cap: '#e9c9a0', forest: '#c3bd77', tree: '#7d9148', tree2: '#94a557', tall: 1.2 },
  swamp: { ground: '#98a275', blot: '#8a9468', dirt: '#8f7c59', road: '#b5a479', water: '#5f8a80', deep: '#4b746c', rock: '#85827d', peak: '#6c6964', cap: '#a9a69d', forest: '#6f8059', tree: '#44543f', tree2: '#56684b', tall: 1.5 },
};
const INK = '#2b2118', RIM = '#fffaf0';

const trace = (loops: readonly Loop[], at: Projection['at']): Path2D => {
  const p = new Path2D();
  for (const l of loops) {
    l.forEach(([x, y], i) => { const [sx, sy] = at(x, y); if (i) p.lineTo(sx, sy); else p.moveTo(sx, sy); });
    p.closePath();
  }
  return p;
};
const noise = (seed: number): (() => number) => {
  let s = seed | 0;
  return () => { s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0; const v = Math.imul(s ^ (s >>> 13), 0x297a2d39); return ((v ^ (v >>> 16)) >>> 0) / 4294967296; };
};
/** Bord de la feuille, déchiré à la main. */
function sheetPath(map: MapData, pr: Projection, grow: number): Path2D {
  const r = noise(map.seed + 7), p = new Path2D(), n = 26;
  const corners: [number, number][] = [[-grow, -grow], [map.w + grow, -grow], [map.w + grow, map.h + grow], [-grow, map.h + grow]];
  corners.forEach((c, k) => {
    const d = corners[(k + 1) % 4]!;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const [x, y] = pr.at(c[0] + (d[0] - c[0]) * t, c[1] + (d[1] - c[1]) * t);
      const j = i ? 2.2 : 0;
      const px = x + (r() - 0.5) * j, py = y + (r() - 0.5) * j;
      if (k || i) p.lineTo(px, py); else p.moveTo(px, py);
    }
  });
  p.closePath();
  return p;
}
const shifted = (p: Path2D, x: number, y: number): Path2D => { const q = new Path2D(); q.addPath(p, new DOMMatrix([1, 0, 0, 1, x, y])); return q; };

/** Une découpe debout : ombre couchée, bord blanc, trait d'encre, aplat. */
function piece(g: CanvasRenderingContext2D, path: Path2D, fill: string, k: number): void {
  g.lineJoin = 'round';
  g.strokeStyle = RIM; g.lineWidth = 3.4 * k; g.stroke(path);
  g.strokeStyle = INK; g.lineWidth = 1.5 * k; g.stroke(path);
  g.fillStyle = fill; g.fill(path);
}
function shadow(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  g.fillStyle = 'rgba(30,22,12,.26)';
  g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x + w / 2, y); g.lineTo(x + w * 0.5 + h * 0.55, y + h * 0.16); g.lineTo(x + h * 0.4, y + h * 0.2); g.closePath(); g.fill();
}
function drawStanding(g: CanvasRenderingContext2D, s: Standing, x: number, y: number, k: number, c: Palette, biome: BiomeId): void {
  const z = s.size * k;
  const p = new Path2D();
  if (s.kind === 'tree') {
    const h = z * c.tall, w = z * 0.8;
    shadow(g, x, y, w * 0.6, h);
    if (biome === 'desert') {
      g.strokeStyle = INK; g.lineWidth = 1.6 * k; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * 0.12, y - h * 0.6); g.stroke();
      for (const a of [-1, -0.45, 0.45, 1]) { p.moveTo(x + w * 0.1, y - h * 0.62); p.quadraticCurveTo(x + a * w * 0.5, y - h * 1.15, x + a * w * 0.72, y - h * (0.72 - Math.abs(a) * 0.22)); p.quadraticCurveTo(x + a * w * 0.4, y - h * 0.8, x + w * 0.1, y - h * 0.62); }
    } else if (biome === 'swamp' && s.v > 0.6) {
      g.strokeStyle = INK; g.lineWidth = 1.5 * k; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h); g.moveTo(x, y - h * 0.45); g.lineTo(x - w * 0.45, y - h * 0.85); g.moveTo(x, y - h * 0.6); g.lineTo(x + w * 0.4, y - h * 0.95); g.stroke();
      return;
    } else if (biome === 'meadow' && s.v > 0.45) {
      p.moveTo(x - w * 0.1, y); p.lineTo(x - w * 0.1, y - h * 0.25); p.bezierCurveTo(x - w * 0.85, y - h * 0.2, x - w * 0.55, y - h * 1.05, x, y - h); p.bezierCurveTo(x + w * 0.6, y - h * 1.02, x + w * 0.8, y - h * 0.2, x + w * 0.1, y - h * 0.25); p.lineTo(x + w * 0.1, y); p.closePath();
    } else {
      p.moveTo(x, y - h); p.lineTo(x + w * 0.34, y - h * 0.52); p.lineTo(x + w * 0.2, y - h * 0.52); p.lineTo(x + w * 0.5, y); p.lineTo(x - w * 0.5, y); p.lineTo(x - w * 0.2, y - h * 0.52); p.lineTo(x - w * 0.34, y - h * 0.52); p.closePath();
    }
    piece(g, p, s.v > 0.5 ? c.tree : c.tree2, k * 0.8);
    return;
  }
  if (s.kind === 'peak') {
    const h = z * 1.15, w = z * 1.25, l = (s.v - 0.5) * w * 0.25;
    shadow(g, x, y, w * 0.8, h);
    p.moveTo(x - w / 2, y + 1); p.lineTo(x - w * 0.22 + l, y - h * 0.62); p.lineTo(x - w * 0.12 + l, y - h * 0.55); p.lineTo(x + l, y - h); p.lineTo(x + w * 0.2 + l, y - h * 0.5); p.lineTo(x + w * 0.28 + l, y - h * 0.54); p.lineTo(x + w / 2, y + 1); p.closePath();
    piece(g, p, s.v > 0.5 ? c.peak : c.rock, k);
    const q = new Path2D();
    q.moveTo(x + l, y - h); q.lineTo(x + w * 0.115 + l, y - h * 0.72); q.lineTo(x + w * 0.03 + l, y - h * 0.66); q.lineTo(x - w * 0.03 + l, y - h * 0.74); q.lineTo(x - w * 0.08 + l, y - h * 0.7); q.closePath();
    g.fillStyle = c.cap; g.fill(q);
    return;
  }
  if (s.kind === 'deposit') {
    shadow(g, x, y, z, z * 0.6);
    p.moveTo(x - z * 0.62, y + z * 0.16); p.lineTo(x - z * 0.46, y - z * 0.34); p.lineTo(x - z * 0.1, y - z * 0.62); p.lineTo(x + z * 0.32, y - z * 0.42); p.lineTo(x + z * 0.62, y + z * 0.16); p.closePath();
    piece(g, p, '#e0a526', k);
    g.fillStyle = '#fbe08a'; g.beginPath(); g.moveTo(x - z * 0.3, y - z * 0.26); g.lineTo(x - z * 0.06, y - z * 0.44); g.lineTo(x + z * 0.04, y - z * 0.16); g.closePath(); g.fill();
    return;
  }
  // Tanière : une grotte noire sous des dents
  shadow(g, x, y, z, z * 0.8);
  p.moveTo(x - z * 0.7, y + z * 0.2); p.lineTo(x - z * 0.62, y - z * 0.45); p.lineTo(x - z * 0.2, y - z * 0.86); p.lineTo(x + z * 0.32, y - z * 0.78); p.lineTo(x + z * 0.7, y - z * 0.3); p.lineTo(x + z * 0.74, y + z * 0.2); p.closePath();
  piece(g, p, '#6b5a4c', k);
  g.fillStyle = INK; g.beginPath(); g.moveTo(x - z * 0.4, y + z * 0.2); g.quadraticCurveTo(x, y - z * 0.95, x + z * 0.42, y + z * 0.2); g.closePath(); g.fill();
  g.fillStyle = '#e8563f'; g.beginPath(); g.arc(x - z * 0.12, y - z * 0.1, 1.1 * k, 0, 7); g.arc(x + z * 0.16, y - z * 0.1, 1.1 * k, 0, 7); g.fill();
}

export function drawMap(g: CanvasRenderingContext2D, map: MapData, pr: Projection): void {
  const c = PALETTES[map.biome];
  const k = Math.min(1.25, Math.max(0.34, pr.width / 420));
  const sheet = sheetPath(map, pr, 0.6);
  g.clearRect(0, 0, pr.width, pr.height);
  g.lineJoin = 'round';
  // Ombre sur la table, tranche de carton, bord blanc
  g.fillStyle = 'rgba(18,13,8,.32)'; g.fill(shifted(sheet, 5 * k, 11 * k));
  g.fillStyle = '#b89f74'; g.fill(shifted(sheet, 0, 5 * k)); g.strokeStyle = '#b89f74'; g.lineWidth = 4 * k; g.stroke(shifted(sheet, 0, 5 * k));
  g.strokeStyle = RIM; g.lineWidth = 6 * k; g.stroke(sheet);
  g.fillStyle = c.ground; g.fill(sheet);

  g.save();
  g.clip(sheet);
  // Nuances du papier
  const r = noise(map.seed + 31);
  g.fillStyle = c.blot;
  for (let i = 0; i < 16; i++) {
    const [x, y] = pr.at(r() * map.w, r() * map.h), a = (0.06 + r() * 0.1) * pr.width;
    g.globalAlpha = 0.5; g.beginPath(); g.ellipse(x, y, a, a * 0.42, r() - 0.5, 0, 7); g.fill();
  }
  g.globalAlpha = 1;

  const layer = (codes: TerrainCode[], fill: string, rim: number, drop: boolean): Path2D => {
    const p = trace(contours(map, codes), pr.at);
    if (drop) { g.fillStyle = 'rgba(30,22,12,.24)'; g.fill(shifted(p, 1.5 * k, 2.6 * k), 'evenodd'); }
    if (rim) { g.strokeStyle = RIM; g.lineWidth = rim * k; g.stroke(p); }
    g.fillStyle = fill; g.fill(p, 'evenodd');
    return p;
  };
  layer([Terrain.Dirt, Terrain.Road], c.dirt, 0, false);
  layer([Terrain.Road], c.road, 1.6, false);
  // L'eau est un trou dans la feuille : l'ombre tombe à l'intérieur, sous le bord haut.
  const water = layer([Terrain.Water, Terrain.Ford], c.water, 3.2, false);
  g.save();
  g.clip(water, 'evenodd');
  g.strokeStyle = c.deep; g.lineWidth = 5 * k; g.stroke(shifted(water, 0, 2 * k));
  g.strokeStyle = 'rgba(255,250,240,.75)'; g.lineWidth = 1.1 * k;
  for (let i = 0; i < 70; i++) {
    const tx = r() * map.w, ty = r() * map.h;
    if (map.terrain[Math.floor(ty) * map.w + Math.floor(tx)] !== Terrain.Water) continue;
    const [x, y] = pr.at(tx, ty);
    g.beginPath(); g.moveTo(x - 4 * k, y); g.quadraticCurveTo(x - 2 * k, y - 2.4 * k, x, y); g.quadraticCurveTo(x + 2 * k, y - 2.4 * k, x + 4 * k, y); g.stroke();
  }
  g.restore();
  // Gués et ponts : planches claires
  const ford = trace(contours(map, [Terrain.Ford]), pr.at);
  g.strokeStyle = INK; g.lineWidth = 2.6 * k; g.stroke(ford);
  g.fillStyle = '#dcc08a'; g.fill(ford, 'evenodd');
  g.save(); g.clip(ford, 'evenodd'); g.strokeStyle = 'rgba(43,33,24,.45)'; g.lineWidth = 0.9 * k;
  g.beginPath(); for (let x = -pr.height; x < pr.width; x += 4.5 * k) { g.moveTo(x, 0); g.lineTo(x + pr.height * 0.8, pr.height); } g.stroke(); g.restore();
  layer([Terrain.Forest], c.forest, 2, true);
  layer([Terrain.Rock], c.rock, 2.2, true);
  g.restore();

  for (const s of standing(map, pr.unit, k)) {
    const [x, y] = pr.at(s.x, s.y);
    drawStanding(g, s, x, y, k, c, map.biome);
  }
}
