import { describe, expect, it } from 'vitest';
import { CameraRig } from '../../src/render/camera.ts';

const rig = (w = 1600, h = 900): CameraRig => { const c = new CameraRig(96, 96, 40, 52, 0.5); c.resize(w, h); return c; };

describe('caméra', () => {
  it('écran → sol → écran revient au même pixel', () => {
    for (const [w, h] of [[1600, 900], [844, 390], [1024, 1366]] as const) {
      const c = rig(w, h);
      for (const z of [0, 0.4, 1]) {
        c.zoom = z;
        for (let i = 0; i < 60; i++) c.update(0.05);
        expect(c.zoom).toBeCloseTo(z, 2);
        for (const [sx, sy] of [[0, 0], [w, 0], [w / 2, h / 2], [w * 0.2, h * 0.9], [w, h]] as const) {
          const g = c.screenToGround(sx, sy), p = c.groundToScreen(g.x, g.y);
          expect(p.x).toBeCloseTo(sx, 3); expect(p.y).toBeCloseTo(sy, 3);
        }
        const mid = c.screenToGround(w / 2, h / 2);
        expect(mid.x).toBeCloseTo(c.x, 6); expect(mid.y).toBeCloseTo(c.y, 6);
      }
    }
  });
  it('le haut de l’écran est du côté des petites coordonnées, la droite du côté de x - y', () => {
    const c = rig(), a = c.groundToScreen(40, 52), up = c.groundToScreen(38, 50), right = c.groundToScreen(42, 50);
    expect(up.y).toBeLessThan(a.y); expect(up.x).toBeCloseTo(a.x, 3);
    expect(right.x).toBeGreaterThan(a.x);
    expect(c.groundToScreen(40, 52, 2).y).toBeLessThan(a.y);
  });
  it('le zoom garde le point visé sous le curseur', () => {
    const c = rig(), before = c.screenToGround(1200, 300);
    c.zoomAt(1.8, 1200, 300);
    for (let i = 0; i < 80; i++) c.update(0.016);
    const after = c.screenToGround(1200, 300);
    expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThan(0.05);
  });
  it('glisser fait suivre le sol sous le doigt, puis s’arrête', () => {
    const c = rig(), g = c.screenToGround(800, 450);
    c.panPixels(120, -60);
    const p = c.groundToScreen(g.x, g.y);
    expect(p.x).toBeCloseTo(920, 0); expect(Math.abs(p.y - 390)).toBeLessThan(4);
    for (let i = 0; i < 10; i++) { c.panPixels(10, 0); c.update(0.016); }
    const x0 = c.x;
    c.update(0.016);
    expect(c.x).toBeLessThan(x0);                    // élan
    for (let i = 0; i < 200; i++) c.update(0.016);
    const still = c.x; c.update(0.016);
    expect(c.x).toBe(still);
  });
  it('reste dans la carte et centre en douceur', () => {
    const c = rig();
    c.panPixels(1e6, 1e6);
    expect(c.x).toBeGreaterThanOrEqual(1); expect(c.y).toBeGreaterThanOrEqual(1);
    c.centerOn(70, 20);
    c.update(0.016);
    expect(c.x).toBeLessThan(70);
    for (let i = 0; i < 120; i++) c.update(0.016);
    expect(c.x).toBeCloseTo(70, 1); expect(c.y).toBeCloseTo(20, 1);
    c.centerOn(500, -40, false);
    expect(c.x).toBe(95); expect(c.y).toBe(1);
  });
  it('sees() ne rejette jamais un point affiché', () => {
    const c = rig();
    for (let i = 0; i < 400; i++) {
      const x = (i * 37) % 96, y = (i * 53) % 96, p = c.groundToScreen(x, y);
      if (p.x > 0 && p.x < 1600 && p.y > 0 && p.y < 900) expect(c.sees(x, y, 0, 0)).toBe(true);
    }
    expect(c.sees(0, 95, 1, 1)).toBe(false);
  });
});
