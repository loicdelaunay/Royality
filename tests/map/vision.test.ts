import { describe, expect, it } from 'vitest';
import { rand, seedRng } from '../../src/sim/rng.ts';
import { Vision } from '../../src/sim/vision.ts';

const at = (v: Vision, team: number, x: number, y: number): number => v.grid(team)[y * v.w + x]!;

describe('Vision', () => {
  it('disque visible, puis exploré quand on s’en va, équipes séparées', () => {
    const v = new Vision(32, 24, [0, 3]);
    v.update(0, [{ x: 10.5, y: 10.5, r: 4 }]);
    expect(at(v, 0, 10, 10)).toBe(2);
    expect(at(v, 0, 14, 10)).toBe(2);
    expect(at(v, 0, 15, 10)).toBe(0);
    expect(at(v, 0, 14, 14)).toBe(0);
    expect(at(v, 3, 10, 10)).toBe(0);
    const ver = v.version;
    v.update(0, [{ x: 10.5, y: 10.5, r: 4 }]);
    expect(v.version).toBe(ver);
    v.update(0, [{ x: 20.5, y: 10.5, r: 4 }]);
    expect(v.version).toBe(ver + 1);
    expect(at(v, 0, 10, 10)).toBe(1);
    expect(at(v, 0, 20, 10)).toBe(2);
  });

  it('égale la définition naïve, bords de carte et demi-tuiles compris', () => {
    const rng = seedRng(4), v = new Vision(40, 30, [1]), seen = new Uint8Array(1200);
    for (let k = 0; k < 40; k++) {
      const src = Array.from({ length: 6 }, () => ({ x: Math.floor(rand(rng) * 80) / 2, y: Math.floor(rand(rng) * 60) / 2, r: 2 + Math.floor(rand(rng) * 16) / 2 }));
      v.update(1, src);
      for (let i = 0; i < 1200; i++) {
        const cx = (i % 40) + 0.5, cy = Math.floor(i / 40) + 0.5;
        const vis = src.some((s) => (cx - s.x) * (cx - s.x) + (cy - s.y) * (cy - s.y) <= s.r * s.r);
        if (vis) seen[i] = 1;
        expect(v.grid(1)[i]).toBe(vis ? 2 : seen[i]);
      }
    }
  });

  it('RLE aller-retour et carte révélée', () => {
    const v = new Vision(20, 20, [0]);
    v.update(0, [{ x: 0, y: 0, r: 5 }, { x: 15.5, y: 12.5, r: 3 }]);
    const rle = v.exploredRle(0);
    const u = new Vision(20, 20, [0]);
    u.loadExplored(0, rle);
    expect(u.exploredRle(0)).toEqual(rle);
    expect([...u.grid(0)]).toEqual([...v.grid(0)].map((c) => (c ? 1 : 0)));
    v.update(0, [{ x: 9, y: 9, r: 2 }]); u.update(0, [{ x: 9, y: 9, r: 2 }]);
    expect(u.grid(0)).toEqual(v.grid(0));
    u.revealAll(0);
    u.update(0, []);
    expect(u.grid(0).every((c) => c === 2)).toBe(true);
    expect(u.exploredRle(0)).toEqual([1, 400]);
    expect(() => u.grid(5)).toThrow();
  });
});
