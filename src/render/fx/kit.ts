/** Briques communes aux sorts et aux pouvoirs : découpe debout, éclair, semis, gerbe. */
import type { EntityId } from '../../sim/types.ts';
import type { Ctx } from '../ctx.ts';
import { clamp01, easeOutBack, type RGB } from '../util.ts';
import type { FxName } from './art.ts';
import { DECAL } from './decals.ts';
import type { Effects } from './effects.ts';

/** Grande découpe debout (éclair, épée, crâne) avec son ombre. `ay` = ancrage bas. */
export function stand(c: Ctx, name: FxName, x: number, y: number, tall: number, h: number, sy: number, roll: number, opacity = 1): void {
  const ref = c.atlas.get(name), d = c.stand.d.reset();
  d.x = x; d.y = y; d.tall = tall; d.w = tall * ref.aspect; d.h = h + tall * 0.44 * sy; d.sy = sy; d.roll = roll; d.opacity = opacity; d.fog = 2; d.bias = 0.3;
  c.stand.put(ref);
}
/** Éclair qui claque : la découpe descend d'un coup, clignote et disparaît. */
export function strike(fx: Effects, x: number, y: number, tall: number, delay: number, r: number): void {
  let landed = false;
  fx.play(0.42, (k, t) => {
    if (!landed) { landed = true; fx.boom(k, x, y, r * 0.75, false); k.cam.shake(0.09); }
    const on = t < 0.1 || (t > 0.15 && t < 0.42);
    if (on) stand(k, 'lightning', x, y, tall, 0, 1, 0.04 * Math.sin(t * 70));
    k.decals.put(DECAL.area, x, y, r * 1.8, r, 0, 0.36, 0, 1, 0.92, 0.55, 0.9 * (1 - t / 0.42));
  }, delay);
}
export const scatter = (i: number, n: number, r: number, salt: number): [number, number] => {
  const a = i * 2.39996 + salt, q = r * Math.sqrt((i + 0.35) / n);
  return [Math.cos(a) * q, Math.sin(a) * q];
};
export function burst(c: Ctx, fx: Effects, name: FxName, x: number, y: number, r: number, n: number, size: number, up: number, gravity: number, life = 1): void {
  const e = fx.at(c, x, y, 0.25);
  e.spread = r * 0.7; e.speed = r * 0.5; e.up = up; e.upVar = up * 0.4; e.gravity = gravity; e.size = size * 1.35; e.life = life; e.spin = 4; e.floor = gravity > 0;
  c.parts.emit(name, n);
}
/** Mise en scène d'un pouvoir : lanceur, lieu, rayon. */
export type Power = (c: Ctx, fx: Effects, src: EntityId, x: number, y: number, r: number) => void;

/** Entrée franche, tenue, sortie : 0..1. */
export const hold = (t: number, life: number, inn = 0.22, out = 0.25): number => easeOutBack(clamp01(t / inn)) * clamp01((life - t) / out);
export const over = (c: Ctx, name: Parameters<Ctx['atlas']['get']>[0], x: number, y: number, h: number, size: number, rot = 0, a = 1, col: RGB = [1, 1, 1]): void => {
  const ref = c.atlas.get(name);
  c.over.put(ref, x, y, h, size * ref.aspect, size, rot, 0, col[0], col[1], col[2], a);
};
/** Rayons de lumière qui tombent du ciel sur un point. */
export function shaft(c: Ctx, x: number, y: number, foot: number, tall: number, w: number, a: number, col: RGB = [1, 0.86, 0.42]): void {
  c.over.put(c.atlas.get('beam'), x + c.cam.upX * tall * 0.5, y + c.cam.upZ * tall * 0.5, foot + c.cam.upY * tall * 0.5, w, tall, 0, 0, col[0], col[1], col[2], a);
}
