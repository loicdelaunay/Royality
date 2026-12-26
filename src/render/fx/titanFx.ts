/** Colosses : leurs quatre pouvoirs, leur réveil au pied du monument, leurs pas et leur chute. */
import type { AbilityId, RaceId } from '../../sim/types.ts';
import { AWAY, RIGHT } from '../camera.ts';
import type { Ctx } from '../ctx.ts';
import { clamp01, easeOutBack, easeOutBounce, hash2, lerp, TAU, type RGB } from '../util.ts';
import type { FxName } from './art.ts';
import { DECAL } from './decals.ts';
import type { Effects } from './effects.ts';
import { burst, hold, over, scatter, shaft, stand, type Power } from './kit.ts';
import { GOLD_COLOR } from './numbers.ts';

const EARTH: RGB = [0.66, 0.53, 0.37], GREEN: RGB = [0.52, 0.75, 0.36], SPECTRAL: RGB = [0.45, 0.86, 0.6], STEAM: RGB = [0.95, 0.93, 0.87], CRACK: RGB = [0.34, 0.25, 0.18];
/** Durée du saut hors du monument, et de la bascule avant l'écrasement : units.ts anime la carte sur les mêmes temps. */
export const LEAP = 1.15, TOPPLE = 1;
/** Ce qui vole d'un colosse quand il bouge, frappe ou s'écroule. */
export const CHIPS: Record<RaceId, FxName> = { human: 'rock', elf: 'leaf', dwarf: 'gear', undead: 'bone' };
const HUE: Record<RaceId, RGB> = { human: GOLD_COLOR, elf: GREEN, dwarf: [0.95, 0.62, 0.28], undead: SPECTRAL };

const crackAt = (fx: Effects, x: number, y: number, r: number, life: number, delay = 0): void => {
  fx.play(life, (c, t) => c.decals.put(DECAL.image, x, y, r, r, x, 0, 0, CRACK[0], CRACK[1], CRACK[2], 0.9 * clamp01(life - t), c.atlas.get('crack')), delay);
};

export const TITAN_POWERS: Record<AbilityId, Power> = {
  // La couronne du fondateur tombe sur l'attroupement : verdict rendu.
  crown_verdict: (_c, fx, _s, x, y, r) => {
    let down = false;
    fx.play(1.9, (c, t) => {
      const p = clamp01(t / 0.34), q = p * p, back = t > 0.34 ? Math.abs(Math.sin((t - 0.34) * 9)) * Math.exp(-(t - 0.34) * 4.5) * 0.9 : 0, s = r * 1.25 * clamp01((1.9 - t) * 5);
      c.decals.put(DECAL.blot, x, y, r * (0.3 + 0.5 * q), r * (0.3 + 0.5 * q), 0, 0, 0, 0.17, 0.13, 0.09, 0.32 * clamp01((1.9 - t) * 4));
      over(c, 'verdict', x, y, s * 0.42 + (1 - q) * 6.5 + back, s, Math.sin(t * 17) * 0.1 * Math.exp(-t * 2.2));
      if (p < 1 || down) return;
      down = true;
      c.cam.shake(0.28); fx.word(c, 'bonk', x, y, r + 1.2, 1.6, true); fx.shock(c, x, y, r * 1.15, GOLD_COLOR, 0.6); fx.shock(c, x, y, r * 0.7, EARTH, 0.4);
      burst(c, fx, 'rock', x, y, r * 0.8, 9, 0.34, 4.4, 11, 1.1); burst(c, fx, 'puffWhite', x, y, r, 11, 0.55, 1, 0, 1); burst(c, fx, 'coin', x, y, r * 0.6, 6, 0.24, 4.2, 10, 1.1);
    });
    // Étourdis : des étoiles tournent au ras des têtes.
    fx.play(1.5, (c, t) => { if (t < 0.34) return; for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + t * 4, k = clamp01((1.5 - t) * 3); c.world.put(c.atlas.get('star'), x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8, 1.15 + 0.12 * Math.sin(t * 8 + i), 0.42 * k, 0.42 * k, a, 0.3, 1, 1, 1, 1); } });
    crackAt(fx, x, y, r * 0.95, 4.5, 0.34);
  },
  // Un taillis pousse d'un coup, du centre vers le bord ; les ennemis s'y prennent les pieds, les amis respirent.
  antler_grove: (c, fx, _s, x, y, r) => {
    c.cam.shake(0.14); fx.shock(c, x, y, r * 1.1, GREEN, 0.7); burst(c, fx, 'leaf', x, y, r, 18, 0.36, 3.4, 4, 1.7); burst(c, fx, 'plus', x, y, r, 9, 0.34, 1.5, 0, 1.6);
    fx.play(3, (k, t) => {
      const out = clamp01((3 - t) * 2.4), o = easeOutBack(clamp01(t / 0.45), 0.8);
      k.decals.put(DECAL.sheet, x, y, r * o, r, 0, 0.5, t, 0.47, 0.58, 0.31, 0.8 * out);
      const up = easeOutBack(clamp01(t / 0.4), 2);
      stand(k, 'antlers', x, y, r * 0.95, 0, up * out, Math.sin(t * 9) * 0.05 * Math.exp(-t * 2));
      for (let i = 0; i < 17; i++) {
        const [a, b] = scatter(i + 2, 19, r * 0.95, 0.9), s = easeOutBack(clamp01(t * 3.4 - 0.25 - (i / 17) * 1.5), 2.2) * out;
        if (s > 0) stand(k, i % 4 === 3 ? 'bramble' : 'sapling', x + a, y + b, 0.95 + hash2(i, 4, 9) * 0.7, 0, s, Math.sin(k.time * 2 + i) * 0.05);
      }
    });
  },
  // Le poing part comme un piston, traverse la distance dans un panache et enfonce le mur.
  full_steam: (_c, fx, src, x, y, r) => {
    const u = _c.sim.unit(src), x0 = u ? u.x : x, y0 = u ? u.y : y, dir = (x - x0) * RIGHT.x + (y - y0) * RIGHT.y < 0 ? -1 : 1, size = 2.5;
    let hit = false;
    burst(_c, fx, 'puffWhite', x0, y0, 1.4, 12, 0.6, 1.8, 0, 1.2);
    fx.play(1.15, (c, t) => {
      const p = clamp01(t / 0.26), q = p * p, px = lerp(x0, x, q), py = lerp(y0, y, q), back = t > 0.26 ? Math.exp(-(t - 0.26) * 7) * Math.sin((t - 0.26) * 40) * 0.12 : 0, s = size * clamp01(t * 14) * clamp01((1.15 - t) * 5);
      if (p < 1) for (let i = 0; i < 5; i++) { const k = clamp01(q - i * 0.13); over(c, 'puffWhite', lerp(x0, x, k), lerp(y0, y, k), 1.5 + i * 0.05, 1.15 - i * 0.14, i * 2 + t * 5); }
      c.over.put(c.atlas.get('steamFist'), px - RIGHT.x * dir * (0.8 + back), py - RIGHT.y * dir * (0.8 + back), 1.55, s * dir, s, 0, 0, 1, 1, 1, 1);
      if (p < 1 || hit) return;
      hit = true;
      c.cam.shake(0.34); fx.word(c, 'boom', x, y, 3.4, 1.9, true); fx.shock(c, x, y, r * 1.5, [0.95, 0.62, 0.28], 0.6); fx.shock(c, x, y, r, STEAM, 0.45);
      burst(c, fx, 'gear', x, y, r, 9, 0.36, 5.4, 11, 1.4); burst(c, fx, 'rock', x, y, r, 12, 0.38, 4.6, 11, 1.2); burst(c, fx, 'puffWhite', x, y, r, 18, 0.75, 1.6, 0, 1.4); burst(c, fx, 'spark', x, y, r, 8, 0.24, 4, 9, 0.9);
    });
    crackAt(fx, x, y, r, 4.5, 0.26);
    // Il repart à toute vapeur : la soupape siffle encore un moment.
    for (let i = 0; i < 7; i++) fx.after(0.4 + i * 0.32, (c) => { const v = c.sim.unit(src); if (!v) return; const e = fx.at(c, v.x + AWAY.x * 0.6, v.y + AWAY.y * 0.6, 3.1); e.speed = 0.4; e.up = 1.7; e.size = 0.6; e.grow = 1.8; e.life = 1; e.floor = false; c.parts.emit('puffWhite', 3); });
  },
  // Photo de famille : le cadre s'accroche dans le vide, et tout le monde sort de terre pour la pose.
  family_reunion: (c, fx, src, x, y) => {
    const u = c.sim.unit(src), px = u ? u.x : x, py = u ? u.y : y;
    fx.shock(c, x, y, 3.2, SPECTRAL, 0.7); burst(c, fx, 'bone', x, y, 2, 12, 0.36, 4.4, 10, 1.3); burst(c, fx, 'puffDark', x, y, 2, 9, 0.5, 0.9, 0, 1.1); burst(c, fx, 'bang', px, py, 2.6, 6, 0.42, 1.5, 0, 1.2);
    fx.play(2.4, (k, t) => {
      k.decals.put(DECAL.image, x, y, 2.9, 2.9, -t * 0.7, 0, 0, 0.24, 0.55, 0.38, hold(t, 2.4), k.atlas.get('runeCircle'));
      const o = hold(t, 2.4, 0.3, 0.3), s = 2.5 * o;
      over(k, 'sunburst', x, y, 3.7, s * 1.5, t * 0.6, 0.9, SPECTRAL); over(k, 'family', x, y, 3.7 + (1 - easeOutBounce(clamp01(t / 0.45))) * 3, s, Math.sin(t * 5.5) * 0.14 * Math.exp(-t * 0.9));
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + 0.6, qx = x + Math.cos(a) * 1.9, qy = y + Math.sin(a) * 1.9, g = easeOutBack(clamp01(t * 3.6 - i * 0.55)) * clamp01((2.4 - t) * 4);
        if (g > 0) { stand(k, 'tomb', qx, qy, 1.3, 0, g, (hash2(i, 2, 5) - 0.5) * 0.3); stand(k, 'hand', qx + 0.42, qy + 0.42, 0.9, 0, g, Math.sin(t * 10 + i) * 0.2); }
      }
    });
  },
};

/** Le réveil : lumière dans le monument, un bond par-dessus la cour, et la carte entière qui tremble à l'arrivée. */
export function titanRises(c: Ctx, fx: Effects, race: RaceId, from: { x: number; y: number }, x: number, y: number, col: RGB): void {
  const hue = HUE[race], bit = CHIPS[race];
  c.cam.shake(0.2); fx.shock(c, from.x, from.y, 4, hue, 0.8); burst(c, fx, 'puffWhite', from.x, from.y, 2.6, 16, 0.75, 1.6, 0, 1.3); burst(c, fx, bit, from.x, from.y, 2, 14, 0.4, 6, 10, 1.5);
  fx.play(3.2, (k, t) => {
    const a = clamp01(t * 5) * clamp01((3.2 - t) * 1.2);
    for (let i = 0; i < 5; i++) { const q = (i - 2) * 0.62; shaft(k, from.x + RIGHT.x * q, from.y + RIGHT.y * q, 0, 9 - Math.abs(i - 2), 1.1 + 0.2 * Math.sin(t * 4 + i), 0.3 * a, [lerp(1, hue[0], 0.5), lerp(0.9, hue[1], 0.5), lerp(0.55, hue[2], 0.5)]); }
  });
  // L'ombre court au sol avant lui.
  fx.play(LEAP, (k, t) => { const p = t / LEAP; k.decals.put(DECAL.blot, lerp(from.x, x, p), lerp(from.y, y, p), 0.9 + p * 0.9, 0.9 + p * 0.9, 0, 0, 0, 0.17, 0.13, 0.09, 0.2 + 0.25 * p); });
  fx.after(LEAP, (k) => {
    k.cam.shake(0.55); fx.word(k, 'boom', x, y, 5, 2.4, true); fx.confetti(k, x, y, 2.4, 46, 1.9);
    for (let i = 0; i < 3; i++) fx.after(i * 0.13, (q) => { fx.shock(q, x, y, 3 + i * 1.7, i === 1 ? col : i ? hue : EARTH, 0.7); });
    burst(k, fx, 'puffWhite', x, y, 3, 22, 0.8, 1.2, 0, 1.4); burst(k, fx, 'rock', x, y, 2, 14, 0.42, 5.4, 11, 1.4); burst(k, fx, bit, x, y, 2, 12, 0.4, 5.6, 9, 1.6);
    fx.rays(x, y, 4.2, 18, 2, hue);
  });
  crackAt(fx, x, y, 3, 8, LEAP);
}
/** La chute : il vacille, puis s'abat de tout son long. `side` : vers quel côté de l'écran il tombe. */
export function titanFalls(c: Ctx, fx: Effects, race: RaceId, x: number, y: number, side: number, col: RGB): void {
  const bit = CHIPS[race], tx = x + RIGHT.x * side * 1.5, ty = y + RIGHT.y * side * 1.5;
  fx.shock(c, x, y, 2.6, HUE[race], 0.5); burst(c, fx, bit, x, y, 1.2, 8, 0.36, 4, 9, 1.2);
  fx.after(TOPPLE * 0.8, (k) => {
    k.cam.shake(0.6); fx.word(k, 'crack', tx, ty, 3.2, 2.4, true);
    fx.shock(k, tx, ty, 5, EARTH, 0.8); fx.shock(k, tx, ty, 3.2, col, 0.6);
    burst(k, fx, 'puffWhite', tx, ty, 3.2, 26, 0.9, 1.3, 0, 1.6); burst(k, fx, bit, tx, ty, 2.4, 22, 0.46, 6, 10, 1.7); burst(k, fx, 'rock', tx, ty, 2, 10, 0.4, 5, 11, 1.4);
  });
  fx.after(TOPPLE * 0.8 + 0.35, (k) => { k.cam.shake(0.2); burst(k, fx, 'star', tx, ty, 2, 10, 0.4, 4.6, 9, 1.4); burst(k, fx, 'coin', tx, ty, 2, 16, 0.28, 5, 10, 1.5); });
  crackAt(fx, tx, ty, 2.8, 9, TOPPLE * 0.8);
}
/** Un pas de colosse : la poussière saute, la table frémit. `foot` : côté du pied, -1 ou 1. */
export function stomp(c: Ctx, x: number, y: number, foot: number, race: RaceId): void {
  const px = x + RIGHT.x * foot * 0.55, py = y + RIGHT.y * foot * 0.55, near = 1 - Math.hypot(c.cam.x - x, c.cam.y - y) / (c.cam.dist * 0.6);
  if (near > 0) c.cam.shake(0.045 * near);
  const e = c.parts.e.reset();
  e.x = px; e.y = py; e.h = 0.06; e.spread = 0.35; e.speed = 1; e.up = 0.45; e.drag = 2.2; e.size = 0.34; e.grow = 1.7; e.life = 0.65;
  c.parts.emit('puffWhite', 4);
  e.up = 1.7; e.gravity = 9; e.drag = 0; e.size = 0.2; e.grow = 0.9; e.spin = 7; e.life = 0.7;
  c.parts.emit(race === 'elf' ? 'leaf' : 'rock2', 2);
}
