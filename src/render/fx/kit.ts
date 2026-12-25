/** Briques communes aux sorts et aux pouvoirs : découpe debout, éclair, semis, gerbe. */
import type { Ctx } from '../ctx.ts';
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
