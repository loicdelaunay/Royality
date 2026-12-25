import { describe, expect, it } from 'vitest';
import { PathGrid, type TileRect } from '../../src/sim/path.ts';
import { nextU32, rand, randInt, seedRng, type RngState } from '../../src/sim/rng.ts';
import { Terrain } from '../../src/sim/types.ts';

const W = 40, H = 30;

function randomTerrain(rng: RngState, w: number, h: number, density: number): Uint8Array {
  const t = new Uint8Array(w * h);
  for (let i = 0; i < t.length; i++) {
    const r = rand(rng);
    t[i] = r < density ? [Terrain.Water, Terrain.Rock, Terrain.Forest][nextU32(rng) % 3]! : r < density + 0.15 ? Terrain.Road : Terrain.Grass;
  }
  return t;
}
const rectDist = (x: number, y: number, g: TileRect): number => {
  const dx = Math.max(g.x - x - 0.5, 0, x + 0.5 - g.x - g.w), dy = Math.max(g.y - y - 0.5, 0, y + 0.5 - g.y - g.h);
  return Math.sqrt(dx * dx + dy * dy);
};
const stepCost = (t: Uint8Array, w: number, a: number, b: number): number => {
  const diag = a % w !== b % w && Math.floor(a / w) !== Math.floor(b / w), road = t[b] === Terrain.Road;
  return diag ? (road ? 11 : 14) : road ? 8 : 10;
};
/** Coût optimal de référence, par relaxation naïve jusqu'à stabilité. */
function reference(grid: PathGrid, t: Uint8Array, sx: number, sy: number): Float64Array {
  const d = new Float64Array(W * H).fill(Infinity);
  d[sy * W + sx] = 0;
  for (let changed = true; changed;) {
    changed = false;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (grid.isBlocked(x, y)) continue;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dy) || grid.isBlocked(x + dx, y + dy)) continue;
        if (dx && dy && (grid.isBlocked(x + dx, y) || grid.isBlocked(x, y + dy))) continue;
        const from = (y + dy) * W + x + dx, c = d[from]! + stepCost(t, W, from, y * W + x);
        if (c < d[y * W + x]!) { d[y * W + x] = c; changed = true; }
      }
    }
  }
  return d;
}
function checkPath(grid: PathGrid, w: number, sx: number, sy: number, path: readonly number[]): void {
  let x = sx, y = sy;
  for (let i = path.length - 1; i >= 0; i--) {
    const nx = path[i]! % w, ny = Math.floor(path[i]! / w);
    expect(Math.max(Math.abs(nx - x), Math.abs(ny - y))).toBe(1);
    expect(grid.isBlocked(nx, ny)).toBe(false);
    if (nx !== x && ny !== y) expect(grid.isBlocked(nx, y) || grid.isBlocked(x, ny)).toBe(false);
    x = nx; y = ny;
  }
}

describe('PathGrid', () => {
  it('trouve toujours un chemin optimal et légal, ou null à raison', () => {
    const rng = seedRng(11);
    for (let k = 0; k < 60; k++) {
      const t = randomTerrain(rng, W, H, 0.1 + 0.3 * rand(rng));
      const grid = new PathGrid(W, H, t);
      const start = grid.nearestFree(randInt(rng, 0, W - 1), randInt(rng, 0, H - 1))!;
      const ref = reference(grid, t, start.x, start.y);
      for (let j = 0; j < 12; j++) {
        const size = randInt(rng, 1, 4), reach = [0, 1.2, 2.5, 6][j % 4]!;
        const goal = { x: randInt(rng, 0, W - size), y: randInt(rng, 0, H - size), w: size, h: size };
        let full = true, best = Infinity;
        for (let y = goal.y; y < goal.y + size; y++) for (let x = goal.x; x < goal.x + size; x++) if (!grid.isBlocked(x, y)) full = false;
        const r = full ? Math.max(reach, 0.75) : reach;
        for (let i = 0; i < W * H; i++) if (rectDist(i % W, Math.floor(i / W), goal) <= r) best = Math.min(best, ref[i]!);
        const path = grid.findPath(start.x, start.y, goal, reach);
        if (best === Infinity) { expect(path).toBeNull(); continue; }
        expect(path).not.toBeNull();
        checkPath(grid, W, start.x, start.y, path!);
        let cost = 0, at = start.y * W + start.x;
        for (let i = path!.length - 1; i >= 0; i--) { cost += stepCost(t, W, at, path![i]!); at = path![i]!; }
        expect(cost).toBe(best);
        expect(rectDist(at % W, Math.floor(at / W), goal)).toBeLessThanOrEqual(r);
      }
    }
  });

  it('ne dépend pas des recherches précédentes', () => {
    const t = randomTerrain(seedRng(5), W, H, 0.25);
    const used = new PathGrid(W, H, t), rng = seedRng(6);
    for (let k = 0; k < 200; k++) {
      const s = used.nearestFree(randInt(rng, 0, W - 1), randInt(rng, 0, H - 1))!;
      const goal = { x: randInt(rng, 0, W - 3), y: randInt(rng, 0, H - 3), w: 2, h: 2 };
      expect(used.findPath(s.x, s.y, goal, 1, undefined, true)).toEqual(new PathGrid(W, H, t).findPath(s.x, s.y, goal, 1, undefined, true));
    }
  });

  it('contourne un bâtiment, l’atteint au contact, et sait l’oublier', () => {
    const grid = new PathGrid(20, 20, new Uint8Array(400));
    const v = grid.version;
    grid.setBlocked(8, 8, 4, true);
    expect(grid.version).toBe(v + 1);
    grid.setBlocked(8, 8, 4, true);
    expect(grid.version).toBe(v + 1);
    const path = grid.findPath(2, 10, { x: 8, y: 8, w: 4, h: 4 }, 0)!;
    expect(path[0]! % 20).toBe(7);
    const through = grid.findPath(2, 10, { x: 17, y: 10, w: 1, h: 1 }, 0)!;
    checkPath(grid, 20, 2, 10, through);
    expect(through[0]).toBe(10 * 20 + 17);
    grid.setBlocked(8, 8, 4, false);
    expect(grid.findPath(2, 10, { x: 17, y: 10, w: 1, h: 1 }, 0)!.length).toBe(15);
  });

  it('gère cible inaccessible, chemin partiel, budget et départ bloqué', () => {
    const t = new Uint8Array(400);
    for (let y = 0; y < 20; y++) t[y * 20 + 10] = Terrain.Water;
    const grid = new PathGrid(20, 20, t), goal = { x: 15, y: 5, w: 1, h: 1 };
    expect(grid.findPath(2, 5, goal, 0)).toBeNull();
    expect(grid.findPath(2, 5, goal, 0, undefined, true)![0]).toBe(5 * 20 + 9);
    expect(grid.findPath(9, 5, goal, 0, undefined, true)).toEqual([]);
    expect(grid.findPath(2, 5, { x: 9, y: 5, w: 1, h: 1 }, 0, 3)).toBeNull();
    expect(grid.findPath(2, 5, { x: 9, y: 5, w: 1, h: 1 }, 0, 3, true)!.length).toBeGreaterThan(0);
    expect(grid.connected(2, 5, 15, 5)).toBe(false);
    grid.setBlocked(3, 3, 3, true);
    const out = grid.findPath(4, 4, { x: 9, y: 4, w: 1, h: 1 }, 0)!;
    expect(out.at(-1)).toBe(4 * 20 + 6);
    expect(out[0]).toBe(4 * 20 + 9);
    expect(grid.findPath(2, 5, { x: -3, y: -3, w: 2, h: 2 }, 0, undefined, true)![0]).toBe(0);
  });

  it('nearestFree et lineClear', () => {
    const t = new Uint8Array(400);
    for (const [x, y] of [[5, 5], [6, 5], [5, 6]] as const) t[y * 20 + x] = Terrain.Rock;
    const grid = new PathGrid(20, 20, t);
    expect(grid.nearestFree(5, 5)).toEqual({ x: 5, y: 4 });
    expect(grid.nearestFree(1, 1)).toEqual({ x: 1, y: 1 });
    expect(grid.lineClear(1.5, 1.5, 12.5, 3.5)).toBe(true);
    expect(grid.lineClear(5.5, 1.5, 5.5, 9.5)).toBe(false);
    // Diagonale exacte entre (6,5) et (5,6) pleines : interdite, comme dans le A*.
    expect(grid.lineClear(6.5, 6.5, 4.5, 4.5)).toBe(false);
    expect(grid.lineClear(7.5, 5.5, 5.5, 7.5)).toBe(false);
    expect(grid.lineClear(8.5, 5.5, 5.5, 8.5)).toBe(true);
    // Identique dans les deux sens, et jamais à travers un obstacle échantillonné finement.
    const rng = seedRng(3), g2 = new PathGrid(W, H, randomTerrain(rng, W, H, 0.12));
    for (let k = 0; k < 3000; k++) {
      const a = [rand(rng) * W, rand(rng) * H, rand(rng) * W, rand(rng) * H] as const;
      const ok = g2.lineClear(...a);
      expect(g2.lineClear(a[2], a[3], a[0], a[1])).toBe(ok);
      let hit = false;
      for (let i = 0; i <= 400; i++) if (g2.isBlocked(Math.floor(a[0] + (a[2] - a[0]) * i / 400), Math.floor(a[1] + (a[3] - a[1]) * i / 400))) hit = true;
      if (hit) expect(ok).toBe(false);
    }
  });

  it('le lissage garde l’arrivée et ne traverse rien', () => {
    const rng = seedRng(8);
    for (let k = 0; k < 60; k++) {
      const grid = new PathGrid(W, H, randomTerrain(rng, W, H, 0.2));
      const s = grid.nearestFree(randInt(rng, 0, W - 1), randInt(rng, 0, H - 1))!;
      const path = grid.findPath(s.x, s.y, { x: randInt(rng, 0, W - 1), y: randInt(rng, 0, H - 1), w: 1, h: 1 }, 0, undefined, true)!;
      const short = grid.smooth(path, s.x, s.y);
      expect(short.length).toBeLessThanOrEqual(path.length);
      expect(short[0]).toBe(path[0]);
      let x = s.x, y = s.y;
      for (const p of [...short].reverse()) {
        const nx = p % W, ny = Math.floor(p / W);
        expect(grid.lineClear(x + 0.5, y + 0.5, nx + 0.5, ny + 0.5)).toBe(true);
        x = nx; y = ny;
      }
    }
  });
});
