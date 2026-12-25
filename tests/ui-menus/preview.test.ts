import { describe, expect, it } from 'vitest';
import { buildMap, FIXED_MAPS } from '../../src/sim/map/index.ts';
import { Terrain, type MapData } from '../../src/sim/types.ts';
import { placeNear } from '../../src/ui/kit/place.ts';
import { contours, fitMap, landmarks, type Loop } from '../../src/ui/menus/lobby/preview-shapes.ts';

const blank = (w: number, paint: (x: number, y: number) => number): MapData => ({
  id: 't', w, h: w, biome: 'meadow', seed: 1, starts: [], deposits: [], lairs: [], terrain: Uint8Array.from({ length: w * w }, (_, i) => paint(i % w, Math.floor(i / w))),
});
const area = (l: Loop): number => l.reduce((a, [x, y], i) => { const [u, v] = l[(i + 1) % l.length]!; return a + (x * v - u * y) / 2; }, 0);

describe('contours', () => {
  it('entoure une tache, avec un trou pour l\'île', () => {
    const m = blank(20, (x, y) => (x > 3 && x < 16 && y > 3 && y < 16 && !(x > 7 && x < 12 && y > 7 && y < 12) ? Terrain.Water : Terrain.Grass));
    const loops = contours(m, [Terrain.Water]);
    expect(loops).toHaveLength(2);
    const [a, b] = loops.map(area).sort((p, q) => Math.abs(q) - Math.abs(p)) as [number, number];
    expect(Math.abs(a)).toBeGreaterThan(120);
    expect(Math.sign(a)).toBe(-Math.sign(b));
  });
  it('referme les zones qui touchent le bord et ignore une zone absente', () => {
    const m = blank(12, (x) => (x < 4 ? Terrain.Rock : Terrain.Grass));
    expect(contours(m, [Terrain.Rock])).toHaveLength(1);
    expect(contours(m, [Terrain.Water])).toHaveLength(0);
  });
  it('dessine un chemin d\'une seule tuile de large', () => {
    expect(contours(blank(12, (x) => (x === 6 ? Terrain.Road : Terrain.Grass)), [Terrain.Road])).toHaveLength(1);
  });
});

describe('gradins', () => {
  it('chaque feuille empilée tient dans celle du dessous, et disparaît quand la zone est trop mince', () => {
    const m = blank(24, (x, y) => (x > 3 && x < 20 && y > 3 && y < 20 ? Terrain.Rock : Terrain.Grass));
    const size = (inset: number): number => contours(m, [Terrain.Rock], { inset, soft: 1 }).reduce((n, l) => n + Math.abs(area(l)), 0);
    expect(size(0)).toBeGreaterThan(size(2));
    expect(size(2)).toBeGreaterThan(size(4));
    expect(size(4)).toBeGreaterThan(0);
    expect(size(12)).toBe(0);
  });
});

describe('aperçu des vraies cartes', () => {
  it.each(FIXED_MAPS.map((m) => m.id))('%s : tout tient dans le cadre, départs cliquables séparément', (id) => {
    const map = buildMap({ kind: 'fixed', id });
    for (const [w, h] of [[400, 300], [300, 200], [440, 420]] as const) {
      const pr = fitMap(map.w, map.h, w, h);
      expect(pr.width).toBeLessThanOrEqual(w + 0.01);
      expect(pr.height).toBeLessThanOrEqual(h + 0.01);
      const pts = map.starts.map((s) => pr.at(s.x, s.y));
      for (const [i, a] of pts.entries()) for (const b of pts.slice(i + 1)) expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(30);
      const items = landmarks(map);
      expect(items).toHaveLength(map.deposits.length + map.lairs.length);
      for (let i = 1; i < items.length; i++) expect(items[i]!.x + items[i]!.y).toBeGreaterThanOrEqual(items[i - 1]!.x + items[i - 1]!.y);
    }
  });
});

describe('placement des bulles', () => {
  const at = (left: number, top: number, w = 40, h = 40) => ({ left, top, right: left + w, bottom: top + h, width: w, height: h });
  it.each([[10, 10], [600, 10], [10, 320], [620, 330], [300, 160]])('reste dans un téléphone couché, repère en %d,%d', (x, y) => {
    for (const [w, h] of [[200, 120], [300, 260], [380, 340]] as const) {
      const p = placeNear(at(x, y), w, h, 667, 375);
      expect(p.left).toBeGreaterThanOrEqual(10);
      expect(p.top).toBeGreaterThanOrEqual(10);
      expect(p.left + w).toBeLessThanOrEqual(667 - 9);
      expect(p.top + h).toBeLessThanOrEqual(375 - 9);
    }
  });
});
