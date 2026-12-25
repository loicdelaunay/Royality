/** Dessine l'aperçu : des feuilles unies empilées en gradins, comme une carte en relief découpée. Ni trait, ni texture. */
import { Terrain, type BiomeId, type MapData, type TerrainCode } from '../../../sim/types.ts';
import { contours, landmarks, type ContourOptions, type Landmark, type Loop, type Projection } from './preview-shapes.ts';

/** `edge` = tranche de la feuille ; forêt et roche montent par gradins, du plus bas au plus haut. */
interface Palette { ground: string; edge: string; dirt: string; road: string; water: string; deep: string; ford: string; forest: readonly string[]; rock: readonly string[] }
export const PALETTES: Readonly<Record<BiomeId, Palette>> = {
  meadow: { ground: '#a9bd72', edge: '#7f9150', dirt: '#cfb078', road: '#e6d3a2', water: '#7fb3bd', deep: '#5a919e', ford: '#d9bd85', forest: ['#6f9049', '#557638'], rock: ['#a09784', '#bdb5a2', '#e6dfcd'] },
  snow: { ground: '#e9ece6', edge: '#b9c1bf', dirt: '#cbbda4', road: '#ddd1b8', water: '#93bccf', deep: '#6b9bb3', ford: '#d9c7a4', forest: ['#7f9d90', '#5a7a6d'], rock: ['#98a3ad', '#b9c2ca', '#fbfbf8'] },
  desert: { ground: '#e6c888', edge: '#bd9a59', dirt: '#d0a468', road: '#f1deb0', water: '#6fb0a6', deep: '#4c8b82', ford: '#ead09a', forest: ['#a9ad62', '#84914a'], rock: ['#bd8558', '#d3a075', '#ecc9a0'] },
  swamp: { ground: '#98a06f', edge: '#6f7750', dirt: '#8c7855', road: '#b3a074', water: '#5f8a80', deep: '#40665d', ford: '#b59f70', forest: ['#66794f', '#4b5e3f'], rock: ['#7b7873', '#989590', '#bdb9ae'] },
};
const SHADE = 'rgba(35,23,10,.24)', PAPER = '#fbf5e8';

export const trace = (loops: readonly Loop[], at: Projection['at']): Path2D => {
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
/** Bord de la feuille : quatre coups de ciseaux par côté, à peine de travers. */
function sheetPath(map: MapData, pr: Projection): Path2D {
  const r = noise(map.seed + 7), p = new Path2D(), n = 4, grow = 0.6;
  const corners: [number, number][] = [[-grow, -grow], [map.w + grow, -grow], [map.w + grow, map.h + grow], [-grow, map.h + grow]];
  corners.forEach((c, k) => {
    const d = corners[(k + 1) % 4]!;
    for (let i = 0; i < n; i++) {
      const [x, y] = pr.at(c[0] + ((d[0] - c[0]) * i) / n, c[1] + ((d[1] - c[1]) * i) / n), j = i ? 3 : 0;
      p.lineTo(x + (r() - 0.5) * j, y + (r() - 0.5) * j);
    }
  });
  p.closePath();
  return p;
}
export const shifted = (p: Path2D, x: number, y: number): Path2D => { const q = new Path2D(); q.addPath(p, new DOMMatrix([1, 0, 0, 1, x, y])); return q; };
const poly = (x: number, y: number, z: number, pts: readonly (readonly [number, number])[]): Path2D => {
  const p = new Path2D();
  for (const [a, b] of pts) p.lineTo(x + a * z, y + b * z);
  p.closePath();
  return p;
};
/** Une petite pièce posée : son ombre, son bord de papier, son aplat. */
function piece(g: CanvasRenderingContext2D, p: Path2D, fill: string, k: number): void {
  g.fillStyle = SHADE; g.fill(shifted(p, 1.6 * k, 3 * k));
  g.lineJoin = 'round'; g.strokeStyle = PAPER; g.lineWidth = 3 * k; g.stroke(p);
  g.fillStyle = fill; g.fill(p);
}
function drawLandmark(g: CanvasRenderingContext2D, s: Landmark, x: number, y: number, k: number): void {
  const z = s.size * k;
  if (s.kind === 'deposit') {
    piece(g, poly(x, y, z, [[-0.6, 0.2], [-0.44, -0.32], [0, -0.56], [0.42, -0.34], [0.62, 0.2]]), '#e4ab30', k);
    return;
  }
  // Tanière : un rocher et sa bouche d'ombre
  piece(g, poly(x, y, z, [[-0.72, 0.24], [-0.6, -0.4], [-0.14, -0.84], [0.36, -0.7], [0.74, 0.24]]), '#6d5a4b', k);
  g.fillStyle = '#2b2118'; g.beginPath(); g.moveTo(x - z * 0.36, y + z * 0.24); g.quadraticCurveTo(x + z * 0.02, y - z * 0.9, x + z * 0.4, y + z * 0.24); g.closePath(); g.fill();
}

/** Les feuilles de terrain, de bas en haut. Le dessin déborde des bords : à l'appelant de découper. Sert aussi à la mini-carte. */
export function drawTerrain(g: CanvasRenderingContext2D, map: MapData, at: Projection['at'], k: number): void {
  const c = PALETTES[map.biome];
  const layer = (codes: readonly TerrainCode[], fill: string, drop: number, o?: ContourOptions): Path2D => {
    const p = trace(contours(map, codes, o), at);
    if (drop) { g.fillStyle = SHADE; g.fill(shifted(p, 0.6 * drop * k, drop * k), 'evenodd'); }
    g.fillStyle = fill; g.fill(p, 'evenodd');
    return p;
  };
  layer([Terrain.Dirt, Terrain.Road], c.dirt, 0, { soft: 1 });
  layer([Terrain.Road], c.road, 0);
  // L'eau est un trou dans la feuille : l'ombre du bord haut tombe à l'intérieur.
  const water = layer([Terrain.Water, Terrain.Ford], c.deep, 0);
  g.save();
  g.clip(water, 'evenodd');
  g.fillStyle = c.water; g.fill(shifted(water, 1 * k, 3.4 * k), 'evenodd');
  g.restore();
  layer([Terrain.Ford], c.ford, 1.6);
  c.forest.forEach((fill, i) => layer([Terrain.Forest], fill, 2.2, { inset: i * 1.6, soft: 1 + i }));
  c.rock.forEach((fill, i) => layer([Terrain.Rock], fill, 2.6, { inset: i * 1.5, soft: 1 + i }));
}

export function drawMap(g: CanvasRenderingContext2D, map: MapData, pr: Projection): void {
  const c = PALETTES[map.biome];
  const k = Math.min(1.25, Math.max(0.34, pr.width / 420));
  const sheet = sheetPath(map, pr);
  g.clearRect(0, 0, pr.width, pr.height);
  // Ombre sur la table, tranche, feuille
  g.fillStyle = SHADE; g.fill(shifted(sheet, 3 * k, 12 * k));
  g.fillStyle = c.edge; for (const d of [6, 4, 2]) g.fill(shifted(sheet, 0, d * k));
  g.fillStyle = c.ground; g.fill(sheet);

  g.save();
  g.clip(sheet);
  drawTerrain(g, map, pr.at, k);
  g.restore();

  // En vignette, seules les formes du terrain comptent.
  if (pr.width > 220) for (const s of landmarks(map)) { const [x, y] = pr.at(s.x, s.y); drawLandmark(g, s, x, y, k); }
}
