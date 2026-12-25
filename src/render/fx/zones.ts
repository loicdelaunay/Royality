/** Zones durables posées par les sorts : feuilles découpées au sol et découpes qui en sortent. */
import type { Zone, ZoneKind } from '../../sim/types.ts';
import type { Ctx } from '../ctx.ts';
import { clamp01, easeOutBack, hash2, TAU, type RGB } from '../util.ts';
import type { FxName } from './art.ts';
import { DECAL } from './decals.ts';
import type { Effects } from './effects.ts';

const SHEET: Record<ZoneKind, { col: RGB; alpha: number; dots: number } | null> = {
  plague: { col: [0.62, 0.72, 0.30], alpha: 0.82, dots: 0.8 },
  heal: null,
  thorns: { col: [0.42, 0.47, 0.24], alpha: 0.85, dots: 0.5 },
  fog: { col: [0.86, 0.88, 0.84], alpha: 0.6, dots: 0 },
  sanctify: null,
  quake: { col: [0.62, 0.50, 0.36], alpha: 0.8, dots: 0.4 },
};

const FLOWERS: readonly FxName[] = ['flower', 'flower2', 'flower'], THORNS: readonly FxName[] = ['bramble', 'bramble2'];

/** Découpes plantées en désordre dans la zone, qui poussent l'une après l'autre. */
function sprout(c: Ctx, z: Zone, names: readonly FxName[], perTile: number, size: number, grow: number, fade: number, sway: number): void {
  const n = Math.min(26, Math.round(z.radius * z.radius * perTile)), d = c.stand.d;
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996, r = z.radius * 0.92 * Math.sqrt((i + 0.6) / n), k = clamp01(grow * 1.6 - (i / n) * 0.6);
    if (k <= 0) continue;
    const ref = c.atlas.get(names[Math.floor(hash2(z.id, i, 1) * names.length)]!), s = size * (0.75 + hash2(z.id, i, 2) * 0.5);
    d.reset();
    d.x = z.x + Math.cos(a) * r; d.y = z.y + Math.sin(a) * r; d.w = s * ref.aspect; d.tall = s; d.h = s * 0.42;
    d.sy = easeOutBack(k) * fade; d.sx = 0.6 + 0.4 * k; d.mirror = hash2(z.id, i, 3) < 0.5; d.sway = sway; d.bias = i * 0.002;
    d.h *= d.sy;
    c.stand.put(ref);
  }
}

export function drawZones(c: Ctx, fx: Effects): void {
  for (const z of c.sim.state.zones) {
    if (!(c.reveal || c.fog.visible(z.x, z.y)) || !c.cam.sees(z.x, z.y, z.radius + 1, 2)) continue;
    const grow = clamp01((c.now - z.bornAt) / 7), fade = clamp01((z.until - c.now) / 9), r = z.radius * easeOutBack(grow, 1.2) * (0.6 + 0.4 * fade);
    const s = SHEET[z.kind];
    if (s) c.decals.put(DECAL.sheet, z.x, z.y, r + 0.25, r + 0.25, 0, s.dots, c.time, s.col[0], s.col[1], s.col[2], s.alpha * fade);
    const roll = c.dt * z.radius * z.radius;
    switch (z.kind) {
      case 'plague':
        if (Math.random() < roll * 1.1) { const e = fx.at(c, z.x, z.y, 0.15); e.spread = z.radius * 0.85; e.up = 0.7; e.size = 0.42; e.grow = 1.8; e.life = 1.3; e.spin = 0.8; e.floor = false; c.parts.emit('puffGreen', 1); }
        if (Math.random() < roll * 0.1) { const e = fx.at(c, z.x, z.y, 0.3); e.spread = z.radius * 0.6; e.up = 0.9; e.size = 0.34; e.life = 1.2; e.rotVar = 0.4; e.floor = false; c.parts.emit('skull', 1); }
        break;
      case 'heal':
        c.decals.put(DECAL.area, z.x, z.y, r * 1.12, r * 1.12, 0, 0.36, 0, 0.52, 0.75, 0.36, 0.72 * fade);
        c.decals.put(DECAL.ring, z.x, z.y, r, r, 0, 0.055, 1, 0.36, 0.55, 0.24, fade);
        sprout(c, z, FLOWERS, 1.7, 0.85, grow, fade, 0.03);
        if (Math.random() < roll * 0.3) { const e = fx.at(c, z.x, z.y, 0.2); e.spread = z.radius * 0.8; e.up = 0.9; e.size = 0.24; e.life = 1; e.rotVar = 0.4; e.floor = false; c.parts.emit('plus', 1); }
        break;
      case 'thorns': sprout(c, z, THORNS, 2.4, 0.95, grow, fade, 0.02); break;
      case 'fog': {
        const n = Math.min(14, Math.round(z.radius * 3.2)), d = c.stand.d, ref = c.atlas.get('mist');
        for (let i = 0; i < n; i++) {
          const a = i * 2.39996 + c.time * 0.06 * (i % 2 ? 1 : -1), q = z.radius * 0.9 * Math.sqrt((i + 0.5) / n);
          d.reset();
          d.x = z.x + Math.cos(a) * q; d.y = z.y + Math.sin(a) * q; d.w = 2.1 * (0.8 + hash2(z.id, i, 1) * 0.5) * grow; d.tall = d.w / ref.aspect;
          d.h = 0.55 + 0.12 * Math.sin(c.time * 0.9 + i); d.opacity = 0.72 * fade; d.mirror = i % 2 === 0;
          c.stand.put(ref);
        }
        break;
      }
      case 'sanctify':
        // Sans force, ce n'est pas un sort : une mission éclaire un lieu, une simple flaque de lumière suffit.
        if (z.mag === 0) { c.decals.put(DECAL.area, z.x, z.y, r, r, 0, 0.34, 0, 0.99, 0.9, 0.62, 0.4 * fade); break; }
        c.decals.put(DECAL.area, z.x, z.y, r * 1.1, r * 1.1, 0, 0.34, 0, 0.99, 0.84, 0.36, 0.8 * fade);
        c.decals.put(DECAL.image, z.x, z.y, r, r, c.time * 0.15, 0, 0, 0.72, 0.5, 0.12, 0.85 * fade, c.atlas.get('runeCircle'));
        if (Math.random() < roll * 0.3) { const e = fx.at(c, z.x, z.y, 0.2); e.spread = z.radius * 0.8; e.up = 1.1; e.size = 0.26; e.life = 1.1; e.floor = false; c.parts.emit('sparkle', 1); }
        break;
      case 'quake': {
        for (let i = 0; i < 4; i++) {
          const a = i * TAU * 0.25 + z.id, q = i === 0 ? 0 : z.radius * 0.5, k = clamp01(grow * 2 - i * 0.3) * z.radius * (i === 0 ? 0.8 : 0.5);
          c.decals.put(DECAL.image, z.x + Math.cos(a) * q, z.y + Math.sin(a) * q, k, k, a * 1.7, 0, 0, 0.34, 0.25, 0.18, 0.92 * fade, c.atlas.get('crack'));
        }
        if (fade >= 1 && Math.hypot(c.cam.x - z.x, c.cam.y - z.y) < c.cam.dist * 0.7) c.cam.shake(0.075);
        if (Math.random() < roll * 0.5) { const e = fx.at(c, z.x, z.y, 0.05); e.spread = z.radius * 0.9; e.speed = 0.5; e.up = 4; e.upVar = 1.4; e.gravity = 11; e.size = 0.3; e.life = 0.9; e.spin = 8; c.parts.emit(Math.random() < 0.5 ? 'rock' : 'rock2', 1); }
        if (Math.random() < roll * 0.35) { const e = fx.at(c, z.x, z.y, 0.1); e.spread = z.radius * 0.9; e.up = 0.8; e.size = 0.4; e.grow = 1.8; e.life = 0.9; c.parts.emit('puffWhite', 1); }
        break;
      }
    }
  }
}
