/** Vie de fond propre à chaque ambiance : flocons, pétales, poussière, lucioles. Discret, et coupé sur les petites machines. */
import type { BiomeId } from '../sim/types.ts';
import { AWAY, RIGHT } from './camera.ts';
import type { Ctx } from './ctx.ts';
import type { FxName } from './fx/art.ts';

interface Drift { art: readonly FxName[]; rate: number; from: number; up: number; wind: number; size: number; life: number; flutter: number; gravity: number }
const DRIFT: Record<BiomeId, Drift> = {
  meadow: { art: ['petal', 'leaf'], rate: 0.9, from: 3.4, up: -0.5, wind: 0.7, size: 0.15, life: 6, flutter: 0.5, gravity: 0 },
  snow: { art: ['flake', 'flake', 'puffWhite'], rate: 9, from: 5, up: -0.95, wind: 0.35, size: 0.13, life: 5.2, flutter: 0, gravity: 0 },
  desert: { art: ['puffWhite', 'splinter'], rate: 0.8, from: 0.25, up: 0.06, wind: 1.6, size: 0.18, life: 3.2, flutter: 0, gravity: 0 },
  swamp: { art: ['spark'], rate: 2.4, from: 0.5, up: 0.12, wind: 0.12, size: 0.1, life: 4, flutter: 0, gravity: 0 },
};

export class Ambience {
  private acc = 0;
  update(c: Ctx): void {
    if (c.parts.density < 0.5) return;
    const d = DRIFT[c.map.biome], cam = c.cam;
    this.acc += c.dt * d.rate * Math.min(2, cam.dist / 34);
    while (this.acc > 1) {
      this.acc--;
      const u = cam.uMin + Math.random() * (cam.uMax - cam.uMin), v = cam.vMin + Math.random() * (cam.vMax - cam.vMin), x = (u + v) / 2, y = (v - u) / 2;
      if (x < 0 || y < 0 || x > c.map.w || y > c.map.h || !c.fog.visible(x, y)) continue;
      const e = c.parts.e.reset();
      e.x = x; e.y = y; e.h = d.from * (0.6 + Math.random() * 0.6);
      e.dirX = RIGHT.x * d.wind - AWAY.x * d.wind * 0.3; e.dirY = RIGHT.y * d.wind - AWAY.y * d.wind * 0.3; e.speed = 0.15;
      e.up = d.up; e.upVar = Math.abs(d.up) * 0.3; e.size = d.size; e.sizeVar = 0.35; e.life = d.life; e.spin = 1.2; e.flutter = d.flutter; e.gravity = d.gravity; e.bias = 0;
      if (c.map.biome === 'swamp') { e.r = 0.8; e.g = 1; e.b = 0.55; }
      c.parts.emit(d.art[Math.floor(Math.random() * d.art.length)]!, 1);
    }
  }
}
