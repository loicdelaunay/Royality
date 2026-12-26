/** Le Blanc : pouvoirs de ses créatures, arrivée et fin de la Grande Gomme, bâtiments effacés. */
import type { AbilityId } from '../../sim/types.ts';
import { RIGHT } from '../camera.ts';
import type { Ctx } from '../ctx.ts';
import { clamp01, easeOutBack, hash2, lerp, TAU, type RGB } from '../util.ts';
import { DECAL } from './decals.ts';
import type { Effects } from './effects.ts';
import { burst, over, type Power } from './kit.ts';
import { GOLD_COLOR } from './numbers.ts';

/** Papier vierge, et l'ombre froide qui le détache de la neige. */
export const PAGE: RGB = [0.985, 0.985, 0.975], COOL: RGB = [0.66, 0.74, 0.8], BAND: RGB = [0.36, 0.55, 0.7];

/** Tache effacée : la feuille nue, cernée de gris-bleu, que le monde reprend peu à peu par le bord. */
export function wiped(fx: Effects, x: number, y: number, r: number, life: number, delay = 0): void {
  const lobes = Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * TAU + Math.random(); return [Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * (0.36 + Math.random() * 0.16)] as const; });
  fx.play(life, (c, t) => {
    const s = easeOutBack(clamp01(t / 0.25), 1.1) * clamp01((life - t) / Math.min(1.6, life * 0.4));
    if (s <= 0.02) return;
    for (const [rim, col] of [[0.09, COOL], [0, PAGE]] as const) {
      c.decals.put(DECAL.blot, x, y, r * 0.7 * s + rim, r * 0.7 * s + rim, 0, 0, 0, col[0], col[1], col[2], 1);
      for (const [a, b, q] of lobes) c.decals.put(DECAL.blot, x + a * s, y + b * s, q * s + rim, q * s + rim, 0, 0, 0, col[0], col[1], col[2], 1);
    }
  }, delay);
}
const crumbs = (c: Ctx, fx: Effects, x: number, y: number, r: number, n: number, up = 3.6): void => { burst(c, fx, 'crumb', x, y, r, n, 0.22, up, 10, 1.1); burst(c, fx, 'shaving', x, y, r, n * 0.6, 0.3, up * 0.8, 5, 1.5); };

export const BLANK_POWERS: Record<AbilityId, Power> = {
  // Une pastille de blanc correcteur s'écrase et coule : on marche dedans, on ralentit.
  white_out: (_c, fx, src, x, y, r) => {
    const u = _c.sim.unit(src), x0 = u ? u.x : x, y0 = u ? u.y : y;
    fx.play(0.36, (c, t) => { const p = t / 0.36; for (let i = 0; i < 4; i++) { const q = clamp01(p - i * 0.08), s = 0.72 - i * 0.14; over(c, 'puffWhite', lerp(x0, x, q), lerp(y0, y, q), 1.2 + Math.sin(q * Math.PI) * 1.6 - q * 0.8, s, t * 8 + i); } });
    fx.after(0.36, (c) => { fx.shock(c, x, y, r * 1.2, COOL, 0.45); crumbs(c, fx, x, y, r, 7); fx.word(c, 'splat', x, y, 1.6, 0.9); });
    wiped(fx, x, y, r, 4.6, 0.36);
  },
  // Une gomme géante frotte la façade, trois allers-retours : il en manque un bout.
  rub_out: (_c, fx, _s, x, y) => {
    let turn = 0;
    fx.play(1.5, (c, t) => {
      const go = clamp01(t / 0.2), out = clamp01((1.5 - t) * 5), swing = Math.sin((t - 0.2) * 13), k = t > 0.2 ? swing : -(1 - go), px = x + RIGHT.x * k * 0.95, py = y + RIGHT.y * k * 0.95, h = 1.35 + (1 - go) * 1.6 + Math.sin(t * 6) * 0.12;
      for (const [rim, col] of [[0.1, COOL], [0, PAGE]] as const) c.over.put(c.atlas.get('puffWhite'), x, y, 1.15, (2.3 * go + rim) * out, (1.5 * go + rim) * out, 0, 0, col[0], col[1], col[2], 0.95);
      over(c, 'rubber', px, py, h, 1.75 * out, 0.5 + k * 0.22);
      const n = Math.floor(((t - 0.2) * 13) / Math.PI);
      if (t < 0.2 || n === turn || out < 1) return;
      turn = n;
      const e = fx.at(c, px, py, 0.9); e.speed = 1.3; e.up = 1.2; e.upVar = 1; e.gravity = 7; e.size = 0.24; e.life = 1; e.spin = 6; c.parts.emit('crumb', 4); e.size = 0.34; e.flutter = 0.8; e.gravity = 4; c.parts.emit('shaving', 3);
      c.cam.shake(0.05);
    });
    wiped(fx, x + 0.6, y + 0.6, 1.1, 5, 0.3);
  },
  // Le grand coup de gant : tout ce qui traîne est poussé au bord, et le sol reste blanc.
  clean_sweep: (c, fx, _s, x, y, r) => {
    c.cam.shake(0.24); fx.word(c, 'poof', x, y, 3.4, 1.8, true); wiped(fx, x, y, r * 1.02, 5.5, 0.12);
    fx.play(0.95, (k, t) => {
      const p = clamp01(t / 0.7), q = 1 - (1 - p) * (1 - p), a = -2.4 + q * 4.6, s = r * 0.8 * clamp01(t * 9) * clamp01((0.95 - t) * 6), qx = Math.cos(a) * r * 0.72, qy = Math.sin(a) * r * 0.72;
      over(k, 'glove', x + RIGHT.x * qx, y + RIGHT.y * qx, 1.5 - qy * 0.45, s, a + Math.PI / 2 - 0.4);
      for (let i = 0; i < 16; i++) {
        const b = (i / 16) * TAU, on = clamp01(t * 3.2 - (i / 16) * 0.5) * clamp01((0.95 - t) * 4), g = r * (0.35 + 0.75 * q), z = (0.42 + 0.3 * hash2(i, 5, 2)) * on;
        if (z > 0.03) k.world.put(k.atlas.get(i % 3 ? 'crumb' : 'shaving'), x + Math.cos(b) * g, y + Math.sin(b) * g, 0.2 + Math.abs(Math.sin(q * 7 + i)) * 0.4, z, z, t * 9 + i, 0.3, 1, 1, 1, 1);
      }
    });
    fx.after(0.12, (k) => { fx.shock(k, x, y, r * 1.2, PAGE, 0.6); fx.shock(k, x, y, r * 0.8, BAND, 0.45); burst(k, fx, 'puffWhite', x, y, r, 12, 0.6, 1.1, 0, 1); });
  },
};

/** La Grande Gomme se dresse au milieu d'une page blanche. */
export function blankArrives(c: Ctx, fx: Effects, x: number, y: number): void {
  c.cam.shake(0.3); wiped(fx, x, y, 4.2, 12);
  for (let i = 0; i < 4; i++) fx.after(i * 0.28, (k) => { fx.shock(k, x, y, 3 + i * 1.1, i % 2 ? BAND : PAGE, 0.7); crumbs(k, fx, x, y, 2.6, 12, 5); });
  fx.after(1.05, (k) => { fx.word(k, 'poof', x, y, 5, 2.3, true); k.cam.shake(0.5); burst(k, fx, 'puffWhite', x, y, 3.2, 22, 0.85, 1.3, 0, 1.4); });
}
/** Usée jusqu'au bout : elle se frotte elle-même en copeaux, et les couleurs reviennent. */
export function blankEnds(fx: Effects, x: number, y: number): void {
  for (let i = 0; i < 9; i++) fx.after(i * 0.26, (k) => {
    k.cam.shake(0.2); crumbs(k, fx, x, y, 2.4, 14, 5 + i * 0.2); fx.shock(k, x, y, 2.6 + i * 0.45, i % 3 === 2 ? BAND : PAGE, 0.55);
  });
  wiped(fx, x, y, 3.2, 6);
  fx.after(2.5, (k) => { fx.word(k, 'poof', x, y, 3.6, 2.6, true); k.cam.shake(0.5); fx.confetti(k, x, y, 1.6, 110, 2.6); fx.rays(x, y, 5, 20, 2.4, GOLD_COLOR); });
}
/** Petite créature du Blanc : il n'en reste que des copeaux. */
export function blankDies(c: Ctx, fx: Effects, x: number, y: number, large: boolean): void { crumbs(c, fx, x, y, large ? 0.9 : 0.5, large ? 14 : 7); if (large) burst(c, fx, 'puffWhite', x, y, 0.9, 6, 0.42, 0.9, 0, 0.9); }
/** Bâtiment effacé par le Blanc : ni gravats ni fumée, une page vierge à sa place. */
export function blankTakes(c: Ctx, fx: Effects, x: number, y: number, size: number): void {
  wiped(fx, x, y, size * 0.72, 26, 0.35); crumbs(c, fx, x, y, size * 0.6, 8 + size * 5, 4.4); burst(c, fx, 'puffWhite', x, y, size * 0.7, 6 + size * 3, 0.6, 1, 0, 1.1);
}
