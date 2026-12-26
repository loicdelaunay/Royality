/** Monument dont le colosse se prépare : il respire, s'éclaire et tremble de plus en plus fort jusqu'au réveil. */
import type { BuildingView } from '../buildings.ts';
import { RIGHT } from '../camera.ts';
import { cardPoint, type Ctx } from '../ctx.ts';
import { clamp01, TAU, type RGB } from '../util.ts';
import { DECAL } from './decals.ts';
import { shaft } from './kit.ts';

const HUE: Record<string, RGB> = { human: [0.98, 0.8, 0.36], elf: [0.62, 0.82, 0.42], dwarf: [0.98, 0.62, 0.24], undead: [0.45, 0.88, 0.62] };
const at = { x: 0, y: 0, h: 0 };

/** Respiration de la façade, 0 au repos. `stir` : avancée de la préparation, 0..1. */
export const breath = (c: Ctx, v: BuildingView, stir: number): number => (c.cam.steady ? 0 : Math.sin(c.time * (2.2 + stir * 3) + v.id) * (0.012 + 0.016 * stir));
/** Secousses brèves, de plus en plus rapprochées. */
export function rumble(c: Ctx, v: BuildingView, stir: number): number {
  if (c.cam.steady) return 0;
  const every = 3.2 - 2.3 * stir, t = (c.time + v.id) % every;
  return t < 0.45 ? Math.sin(t * 62) * Math.exp(-t * 6) * (0.4 + 0.9 * stir) : 0;
}
export function stirring(c: Ctx, v: BuildingView, stir: number): void {
  const race = v.def.race ?? 'human', hue = HUE[race]!, x = v.x + v.size / 2, y = v.y + v.size / 2, beat = 0.5 + 0.5 * Math.sin(c.time * (2.2 + stir * 3) + v.id), r = v.size * (0.72 + 0.1 * beat);
  c.decals.put(DECAL.area, x, y, r, r, 0, 0.3, 0, hue[0], hue[1], hue[2], 0.35 + 0.4 * stir);
  c.decals.put(DECAL.dashes, x, y, r * 1.04, r * 1.04, 0, 0.08, c.time * 0.12, hue[0], hue[1], hue[2], 0.9);
  // Des rais de lumière percent, un de plus à chaque quart du travail.
  const n = 1 + Math.floor(stir * 3.99);
  for (let i = 0; i < n; i++) { const q = (i - (n - 1) / 2) * 0.8 + Math.sin(c.time * 0.7 + i) * 0.12; shaft(c, x + RIGHT.x * q, y + RIGHT.y * q, v.top * 0.45, 3.2 + stir * 3, 0.7 + 0.25 * beat, 0.16 + 0.2 * stir, hue); }
  const rate = c.dt * (2.5 + stir * 6);
  if (Math.random() > rate) return;
  const e = c.parts.e.reset(), side = (Math.random() - 0.5) * v.w * 0.7;
  cardPoint(c, v.ax, v.ay, v.mid + side, v.top * (0.25 + Math.random() * 0.5), at);
  e.x = at.x; e.y = at.y; e.h = at.h; e.bias = 0.3; e.floor = false; e.up = 1.1; e.upVar = 0.5; e.life = 1.3;
  if (race === 'dwarf') { cardPoint(c, v.ax, v.ay, v.mid + (Math.random() < 0.5 ? -0.17 : 0.17) * v.w, v.top * 0.92, at); e.x = at.x; e.y = at.y; e.h = at.h; e.up = 1.5; e.size = 0.5; e.grow = 2; e.spin = 0.6; c.parts.emit('puffWhite', 2); }
  else if (race === 'elf') { e.size = 0.3; e.flutter = 1.2; e.spin = 3; c.parts.emit('leaf', 1); }
  else if (race === 'undead') { e.size = 0.34; e.rotVar = 0.3; e.r = 0.75; e.g = 1; e.b = 0.85; c.parts.emit(Math.random() < 0.3 ? 'ghost' : 'sparkle', 1); }
  else { e.size = 0.22; e.floor = true; e.up = 2; e.gravity = 7; e.spin = 6; c.parts.emit(Math.random() < 0.5 ? 'rock2' : 'splinter', 2); }
  if (Math.random() < clamp01(stir) * 0.5) { const a = Math.random() * TAU; e.x = x + Math.cos(a) * r; e.y = y + Math.sin(a) * r; e.h = 0.2; e.gravity = 0; e.up = 1.2; e.size = 0.26; e.floor = false; e.r = hue[0]; e.g = hue[1]; e.b = hue[2]; c.parts.emit('sparkle', 1); }
}
