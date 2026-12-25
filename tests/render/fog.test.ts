import { describe, expect, it } from 'vitest';
import { Buildings } from '../../src/render/buildings.ts';
import type { Ctx } from '../../src/render/ctx.ts';
import { FogField } from '../../src/render/fog.ts';
import { Governor, LEVELS } from '../../src/render/quality.ts';
import { Shapes } from '../../src/render/shapes.ts';
import type { ISim } from '../../src/sim/api.ts';
import type { Building } from '../../src/sim/types.ts';

/** Simulation réduite à ce que lisent le brouillard et la mémoire des bâtiments. */
class TinySim {
  vis = new Uint8Array(32 * 32);
  visibilityVersion = 1;
  state = { tick: 100, buildings: [] as Building[], players: [{ team: 0 }, { team: 1 }] };
  visibility(): Uint8Array { return this.vis; }
  see(x: number, y: number, n: number, v: number): void { for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) this.vis[(y + j) * 32 + x + i] = v; this.visibilityVersion++; }
  put(id: number, owner: number, type: string, x: number, y: number): Building {
    const b: Building = { id, type, owner, x, y, hp: 500, level: 1, progress: 1, gold: 0, queue: [], cooldown: 0, hurtAt: -9999, timer: 0, timer2: 0, bornAt: 0, ref: -1 };
    this.state.buildings.push(b);
    return b;
  }
}
const REF = { page: 0, u0: 0, v0: 0, u1: 1, v1: 1, aspect: 1, ax: 0.5, ay: 0.95 };
function setup(): { sim: TinySim; c: Ctx; b: Buildings; tick: () => void } {
  const sim = new TinySim(), fog = new FogField(32, 32);
  const c = {
    sim: sim as unknown as ISim, map: { w: 32, h: 32 }, team: 0, reveal: false, fog, lib: { get: () => REF },
    shapes: new Shapes([]), decor: { blocked: new Uint8Array(32 * 32), invalidate: () => undefined },
  } as unknown as Ctx;
  const b = new Buildings(c);
  return { sim, c, b, tick: () => { sim.state.tick++; fog.update(c.sim, 0, c.reveal, 0.05); b.sync(c); } };
}

describe('mémoire des bâtiments ennemis', () => {
  it('jamais vu = inconnu, vu puis quitté = dernier état connu', () => {
    const { sim, b, tick } = setup();
    const enemy = sim.put(1, 1, 'elf_market', 10, 10);
    tick();
    expect(b.views.has(1)).toBe(false);
    sim.see(10, 10, 3, 2); tick();
    expect(b.views.get(1)?.hp).toBe(500);
    sim.see(10, 10, 3, 1); enemy.hp = 90; enemy.level = 2; tick();
    expect(b.views.get(1)).toMatchObject({ hp: 500, level: 1, seen: false });
    sim.see(12, 12, 1, 2); tick();
    expect(b.views.get(1)).toMatchObject({ hp: 90, level: 2, seen: true });
  });
  it('détruit hors de vue : reste en mémoire jusqu’à ce qu’on revoie l’endroit', () => {
    const { sim, c, b, tick } = setup();
    sim.put(1, 1, 'elf_market', 10, 10);
    sim.see(10, 10, 3, 2); tick();
    sim.see(10, 10, 3, 1); tick();
    sim.state.buildings.length = 0;
    b.destroyed(c, 1, 10, 10, 'elf_market'); tick();
    expect(b.views.has(1)).toBe(true);
    expect(c.decor.blocked[11 * 32 + 11]).toBe(1);
    sim.see(10, 10, 1, 2); tick();
    expect(b.views.has(1)).toBe(false);
    expect(c.decor.blocked[11 * 32 + 11]).toBe(0);
  });
  it('un spectateur voit tout', () => {
    const { sim, c, b, tick } = setup();
    sim.put(1, 1, 'elf_market', 10, 10);
    c.reveal = true; tick();
    expect(b.views.has(1)).toBe(true);
    expect(c.fog.visible(3, 3)).toBe(true);
  });
});

describe('texture de brouillard', () => {
  it('fond dans le temps vers la visibilité, sans dépasser', () => {
    const { sim, c } = setup();
    c.fog.update(c.sim, 0, false, 0.05);
    const px = c.fog.texture.image.data as Uint8Array, at = (15 * 32 + 15) * 2;
    expect(px[at]).toBe(0);
    sim.see(8, 8, 16, 2);
    c.fog.update(c.sim, 0, false, 0.05);
    const first = px[at]!;
    expect(first).toBeGreaterThan(0); expect(first).toBeLessThan(255);
    for (let i = 0; i < 80; i++) c.fog.update(c.sim, 0, false, 0.05);
    expect(px[at]).toBe(255); expect(px[at + 1]).toBe(255);
    expect(px[0]).toBe(0);
  });
});

describe('qualité automatique', () => {
  const feed = (g: Governor, ms: number, seconds: number): void => { for (let t = 0; t < seconds * 1000; t += ms) g.tick(ms); };
  it('baisse quand les images traînent, ignore une pause d’onglet', () => {
    const g = new Governor();
    feed(g, 16.6, 10); expect(g.step).toBe(0);
    g.tick(5000); expect(g.step).toBe(0);
    feed(g, 40, 3); expect(g.step).toBe(1);
    expect(g.settings(LEVELS.high).dpr).toBeLessThan(2);
    feed(g, 60, 60); expect(g.step).toBe(4);
  });
  it('remonte après une longue accalmie, mais pas vers un palier deux fois raté', () => {
    const g = new Governor();
    feed(g, 40, 3); feed(g, 16.6, 20); expect(g.step).toBe(0);
    feed(g, 40, 3); expect(g.step).toBe(1);
    feed(g, 16.6, 60); expect(g.step).toBe(1);
  });
});

describe('silhouettes', () => {
  it('cadre serré et opacité au point', () => {
    const a = new Uint8Array(100);
    for (let y = 4; y < 9; y++) for (let x = 2; x < 7; x++) a[y * 10 + x] = 255;
    const s = new Shapes([{ w: 10, h: 10, a }]);
    expect(s.bounds(REF)).toEqual({ left: 0.2, top: 0.4, right: 0.7, bottom: 0.9 });
    expect(s.solid(REF, 0.45, 0.6)).toBe(true);
    expect(s.solid(REF, 0.1, 0.6)).toBe(false);
    expect(s.solid(REF, 1.4, 0.6)).toBe(false);
  });
});
