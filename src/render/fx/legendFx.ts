/** Pouvoirs des objets légendaires, des édits et des monstres de légende : un effet propre à chacun, lisible dans une mêlée. */
import { ITEMS } from '../../sim/content/index.ts';
import type { AbilityId, EntityId, ItemId } from '../../sim/types.ts';
import { RIGHT } from '../camera.ts';
import type { Ctx } from '../ctx.ts';
import { clamp01, easeOutBack, easeOutBounce, hash2, lerp, TAU, type RGB } from '../util.ts';
import { DECAL } from './decals.ts';
import type { Effects } from './effects.ts';
import { putItem } from './itemCard.ts';
import { GOLD_COLOR } from './numbers.ts';
import { burst, scatter, stand, strike } from './kit.ts';

export const INK_RGB: RGB = [0.16, 0.18, 0.24];
const SKY: RGB = [0.55, 0.82, 0.93], SNOW: RGB = [0.93, 0.97, 0.99], GREEN: RGB = [0.52, 0.75, 0.36], SPECTRAL: RGB = [0.45, 0.86, 0.6], EARTH: RGB = [0.66, 0.53, 0.37], FLAME: RGB = [0.95, 0.58, 0.22], BLOOD: RGB = [0.78, 0.27, 0.2];
type Power = (c: Ctx, fx: Effects, src: EntityId, x: number, y: number, r: number) => void;

/** Entrée franche, tenue, sortie : 0..1. */
const hold = (t: number, life: number, inn = 0.22, out = 0.25): number => easeOutBack(clamp01(t / inn)) * clamp01((life - t) / out);
const over = (c: Ctx, name: Parameters<Ctx['atlas']['get']>[0], x: number, y: number, h: number, size: number, rot = 0, a = 1, col: RGB = [1, 1, 1]): void => {
  const ref = c.atlas.get(name);
  c.over.put(ref, x, y, h, size * ref.aspect, size, rot, 0, col[0], col[1], col[2], a);
};
/** Rayons de lumière qui tombent du ciel sur un point. */
export function shaft(c: Ctx, x: number, y: number, foot: number, tall: number, w: number, a: number, col: RGB = [1, 0.86, 0.42]): void {
  c.over.put(c.atlas.get('beam'), x + c.cam.upX * tall * 0.5, y + c.cam.upZ * tall * 0.5, foot + c.cam.upY * tall * 0.5, w, tall, 0, 0, col[0], col[1], col[2], a);
}

/** Capacité → objet qui la donne : l'icône jaillit au-dessus du porteur, on sait tout de suite d'où vient le coup. */
const OWNER: Readonly<Record<AbilityId, ItemId>> = Object.fromEntries(Object.values(ITEMS).flatMap((i) => (i.ability ? [[i.ability, i.id]] : [])));
/** Effets qui montrent déjà l'objet en grand. */
const SHOWN: ReadonlySet<AbilityId> = new Set(['time_stop', 'hatch', 'kings_call', 'titan_blow']);
function flaunt(fx: Effects, item: ItemId, hero: EntityId, x: number, y: number): void {
  fx.play(1.05, (c, t) => {
    const u = c.sim.unit(hero), s = 1.15 * hold(t, 1.05, 0.2, 0.2), px = u ? u.x : x, py = u ? u.y : y;
    if (s > 0.02) putItem(c, c.people, item, px, py, 2.1 + t * 0.35, { size: s, roll: Math.sin(t * 14) * 0.12 * (1 - t), bias: 2, flash: t < 0.12 ? 0.6 : 0 });
  });
}

const POWERS: Record<AbilityId, Power> = {
  // ── Objets ──
  storm_call: (c, fx, _s, x, y, r) => {
    fx.play(1.5, (k, t) => { const o = hold(t, 1.5); over(k, 'stormCloud', x + RIGHT.x * Math.sin(t * 3) * 0.2, y + RIGHT.y * Math.sin(t * 3) * 0.2, 4.6, 2.3 * o); k.decals.put(DECAL.blot, x, y, r * o, r * o, 0, 0, 0, 0.17, 0.2, 0.26, 0.3 * o); });
    for (let i = 0; i < 5; i++) { const [a, b] = scatter((i * 3) % 5, 5, r * 0.85, 0.6); strike(fx, x + a, y + b, 5.4, 0.3 + i * 0.13, 1); }
    fx.word(c, 'zap', x, y, 2.4, 1.2, true);
  },
  titan_blow: (_c, fx, _s, x, y, r) => {
    let hit = false;
    fx.play(1.25, (c, t) => {
      // La tête s'abat sur le mur, le manche reste en l'air.
      const p = clamp01(t / 0.3), q = p * p, h = 1.75 + (1 - q) * 3.6, side = 0.55 + (1 - q) * 1.6;
      over(c, 'bigHammer', x + RIGHT.x * side, y + RIGHT.y * side, h, 4.4 * clamp01((1.25 - t) * 5), lerp(4.6, 2.95, q) + (hit ? Math.sin(t * 40) * 0.03 * (1.25 - t) : 0));
      if (p < 1 || hit) return;
      hit = true;
      c.cam.shake(0.3); fx.shock(c, x, y, r * 2.4, EARTH, 0.6); fx.shock(c, x, y, r * 1.5, GOLD_COLOR, 0.4); fx.word(c, 'boom', x, y, 3, 1.7, true);
      burst(c, fx, 'rock', x, y, r, 14, 0.4, 5, 11, 1.3); burst(c, fx, 'puffWhite', x, y, r, 12, 0.6, 1, 0, 1.1);
    });
    fx.play(5, (c, t) => { if (t > 0.3) c.decals.put(DECAL.image, x, y, r * 1.9, r * 1.9, x, 0, 0, 0.34, 0.25, 0.18, 0.9 * clamp01(5 - t), c.atlas.get('crack')); });
  },
  league_leap: (c, fx, src, x, y) => {
    const u = c.sim.unit(src), x0 = u ? u.px : x, y0 = u ? u.py : y, x1 = u ? u.x : x, y1 = u ? u.y : y, far = Math.hypot(x1 - x0, y1 - y0);
    // Traînée de vent en arc, semée de pas : on lit le bond d'un coup d'œil.
    fx.play(1, (k, t) => {
      for (let i = 0; i < 13; i++) {
        const p = i / 12, on = clamp01(t * 16 - i) * clamp01((1 - t) * 3 - (1 - p) * 0.9);
        if (on <= 0) continue;
        const px = x0 + (x1 - x0) * p, py = y0 + (y1 - y0) * p, h = 0.35 + Math.sin(p * Math.PI) * (0.8 + far * 0.26), s = (0.65 + p * 0.6) * on;
        over(k, i % 3 === 1 ? 'swirl' : 'puffWhite', px, py, h, s, p * 4);
        if (i % 2 === 0) k.decals.put(DECAL.ring, px, py, 0.34 * on, 0.34 * on, 0, 0.07, 1, SKY[0], SKY[1], SKY[2], on);
      }
      const q = clamp01(t / 0.3);
      if (q < 1) putItem(k, k.people, 'league_boots', x0 + (x1 - x0) * q, y0 + (y1 - y0) * q, 0.7 + Math.sin(q * Math.PI) * (0.8 + far * 0.26), { size: 1.1, roll: q * 6, bias: 1 });
    });
    fx.shock(c, x1, y1, 1.9, SKY, 0.4); fx.shock(c, x1, y1, 1.2, EARTH, 0.55); burst(c, fx, 'puffWhite', x1, y1, 1, 9, 0.42, 1, 0, 0.8); burst(c, fx, 'star', x1, y1, 0.8, 5, 0.34, 3, 8, 0.8); fx.word(c, 'pow', x1, y1, 1.9, 1, true);
  },
  mirror_wall: (c, fx, _s, x, y, r) => {
    fx.shock(c, x, y, r, SKY, 0.55);
    fx.play(1.7, (k, t) => {
      const o = clamp01((1.7 - t) * 3);
      k.decals.put(DECAL.area, x, y, r * easeOutBack(clamp01(t / 0.35), 0.8), r, 0, 0.3, 0, 0.78, 0.9, 0.96, 0.75 * o);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU + 0.35, s = easeOutBack(clamp01(t * 4.5 - i * 0.16)) * o;
        if (s <= 0) continue;
        const px = x + Math.cos(a) * r * 0.8, py = y + Math.sin(a) * r * 0.8;
        stand(k, 'mirror', px, py, 1.55, 0, s, 0);
        // Un éclat fait le tour du mur.
        const g = (t * 1.6 - i / 9 + 1) % 1;
        if (g < 0.16) k.world.put(k.atlas.get('sparkle'), px, py, 1.25, 0.6 * Math.sin((g / 0.16) * Math.PI), 0.6 * Math.sin((g / 0.16) * Math.PI), t * 4, 1, 1, 1, 1, 1);
      }
    });
  },
  spiral_call: (c, fx, _s, x, y) => {
    fx.play(1.6, (k, t) => {
      const o = hold(t, 1.6, 0.3), r = 2.3 * o;
      k.decals.put(DECAL.image, x, y, r, r, -t * 5.5, 0, 0, 0.18, 0.44, 0.36, o, k.atlas.get('spiral'));
      for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5, s = easeOutBack(clamp01(t * 3 - 0.5 - i * 0.3)) * clamp01((1.6 - t) * 4); if (s > 0) stand(k, 'hand', x + Math.cos(a) * 1.2, y + Math.sin(a) * 1.2, 1, 0, s, Math.sin(t * 10 + i) * 0.14); }
    });
    // Feuillets arrachés au grimoire
    const e = fx.at(c, x, y, 0.9);
    e.spread = 0.5; e.speed = 1.1; e.up = 2.4; e.upVar = 0.7; e.gravity = 2.4; e.size = 0.3; e.life = 1.6; e.flutter = 1.2; e.spin = 4; e.r = 0.98; e.g = 0.94; e.b = 0.84;
    c.parts.emit('confetti', 12); fx.spiral('rune1', x, y, 1.5, 7, 1.4, 0.4, 2.4, 1.6);
  },
  time_stop: (_c, fx, _s, x, y, r) => {
    fx.play(2.5, (c, t) => {
      // Les aiguilles s'emballent, puis tout s'arrête net.
      const o = hold(t, 2.5, 0.25, 0.3), run = t < 0.45 ? t * 22 : 9.9, stop = t > 0.45 && t < 0.6 ? 1 + Math.sin((t - 0.45) * 70) * 0.03 : 1;
      c.decals.put(DECAL.area, x, y, r * o, r * o, 0, 0.3, 0, 0.62, 0.8, 0.92, 0.8 * clamp01((2.5 - t) * 3));
      c.decals.put(DECAL.image, x, y, r * o * stop, r * o * stop, run, 0, 0, 0.2, 0.33, 0.48, 0.92 * clamp01((2.5 - t) * 3), c.atlas.get('dial'));
      over(c, 'hourglass', x, y, 2.6, 1.7 * o * stop, t < 0.45 ? easeOutBack(clamp01(t / 0.45)) * Math.PI : 0.12);
      for (let i = 0; i < 10; i++) { const [a, b] = scatter(i, 10, r * 0.9, 2); c.world.put(c.atlas.get('sparkle'), x + a, y + b, 0.5 + hash2(i, 3, 8) * 1.1, 0.3 * o, 0.3 * o, 0.4, 0.4, 0.8, 0.92, 1, 1); }
    });
    fx.after(0.42, (c) => { fx.shock(c, x, y, r, SKY, 0.5); });
  },
  hatch: (_c, fx, _s, x, y) => {
    let open = false;
    fx.play(1.5, (c, t) => {
      const shake = t < 0.55 ? Math.sin(t * 46) * 0.16 * (t / 0.55) : 0, s = hold(t, 1.5, 0.18, 0.2) * 1.35, up = clamp01((t - 0.55) / 0.5);
      over(c, 'eggLow', x, y, 0.62, s, shake); over(c, 'eggTop', x + RIGHT.x * up * 1.4, y + RIGHT.y * up * 1.4, 0.98 + Math.sin(up * Math.PI) * 1.8 - up * 0.7, s, shake + up * 5);
      if (t < 0.55 || open) return;
      open = true;
      fx.word(c, 'crack', x, y, 2, 1, true); fx.shock(c, x, y, 1.7, FLAME, 0.45); burst(c, fx, 'flame', x, y, 0.7, 7, 0.34, 2.2, 0, 0.8); burst(c, fx, 'puffWhite', x, y, 0.8, 7, 0.42, 0.9, 0, 0.8); burst(c, fx, 'splinter', x, y, 0.6, 6, 0.2, 3.4, 10, 0.9);
    });
  },
  kings_call: (c, fx, _s, x, y, r) => {
    fx.shock(c, x, y, r, GOLD_COLOR, 0.8); fx.shock(c, x, y, r * 0.6, BLOOD, 0.5);
    fx.play(2.6, (k, t) => {
      const drop = easeOutBounce(clamp01(t / 0.38)), q = r * easeOutBack(clamp01(t / 0.5), 0.6);
      k.decals.put(DECAL.area, x, y, q, q, 0, 0.3, 0, GOLD_COLOR[0], GOLD_COLOR[1], GOLD_COLOR[2], 0.45 * clamp01((1.9 - t) * 1.6));
      stand(k, 'kingBanner', x, y, 3.3, (1 - drop) * 5, 1, Math.sin(t * 5.5) * 0.05, clamp01((2.6 - t) * 3));
      if (t < 0.9) for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, q = clamp01(t / 0.9) * r; k.world.put(k.atlas.get('star'), x + Math.cos(a) * q, y + Math.sin(a) * q, 0.45, 0.4 * (1 - t), 0.4 * (1 - t), a + t * 5, 0.3, 1, 1, 1, 1); }
    });
  },
  fang_drain: (c, fx, src, x, y) => {
    fx.play(0.5, (k, t) => { const bite = clamp01(t / 0.16), s = 0.95 * clamp01((0.5 - t) * 6); for (const f of [-1, 1]) over(k, 'fang', x + RIGHT.x * f * 0.32, y + RIGHT.y * f * 0.32, 1.7 - bite * 0.75, s, f * 0.12); });
    fx.shock(c, x, y, 1.3, BLOOD, 0.4); burst(c, fx, 'heart', x, y, 0.4, 5, 0.3, 2.4, 8, 0.7);
    fx.play(1.05, (k, t) => {
      const u = k.sim.unit(src), tx = u ? u.x : x, ty = u ? u.y : y;
      for (let i = 0; i < 7; i++) {
        const p = clamp01((t - 0.12 - i * 0.06) / 0.5);
        if (p <= 0 || p >= 1) continue;
        const side = Math.sin(p * Math.PI) * (i % 2 ? 0.7 : -0.7);
        over(k, 'bat', x + (tx - x) * p + RIGHT.x * side, y + (ty - y) * p + RIGHT.y * side, 0.8 + Math.sin(p * Math.PI) * (0.8 + (i % 3) * 0.3), 0.85 + 0.16 * Math.sin(t * 40 + i), Math.sin(t * 20 + i) * 0.2);
      }
    });
  },
  avalanche: (c, fx, _s, x, y, r) => {
    c.cam.shake(0.32); fx.shock(c, x, y, r, SNOW, 0.7); burst(c, fx, 'flake', x, y, r * 0.6, 12, 0.34, 2.6, 4, 1.3);
    fx.play(2.6, (k, t) => k.decals.put(DECAL.sheet, x, y, r * easeOutBack(clamp01(t / 0.5), 0.6), r, 0, 0.2, 0, 0.92, 0.96, 0.98, 0.85 * clamp01((2.6 - t) * 1.6)));
    fx.play(1.15, (k, t) => {
      const p = t / 1.15, q = 1 - (1 - p) * (1 - p);
      for (let i = 0; i < 13; i++) {
        const a = (i / 13) * TAU + (i % 2) * 0.16, s = (0.45 + p * 0.85) * (i % 3 ? 0.85 : 1.15) * clamp01((1.15 - t) * 5), px = x + Math.cos(a) * r * q, py = y + Math.sin(a) * r * q;
        k.world.put(k.atlas.get('snowball'), px, py, s * 0.42 + Math.abs(Math.sin(p * 9 + i)) * 0.22, s, s, t * 9, 0.4, 1, 1, 1, 1);
        if (Math.random() < k.dt * 9) { const e = fx.at(k, px, py, 0.15); e.size = 0.4; e.grow = 1.8; e.life = 0.6; e.up = 0.4; k.parts.emit('puffWhite', 1); }
      }
    });
  },
  // ── Édits ──
  miracle: (c, fx, _s, x, y, r) => {
    fx.rays(x, y, r, 14, 1.7, GOLD_COLOR); burst(c, fx, 'plus', x, y, r, 12, 0.34, 1.6, 0, 1.4); burst(c, fx, 'heart', x, y, r * 0.8, 6, 0.36, 1.6, 0, 1.4);
    fx.play(1.8, (k, t) => {
      const o = hold(t, 1.8, 0.3, 0.35);
      for (let i = 0; i < 5; i++) { const [a, b] = scatter(i, 5, r * 0.8, 1.1); shaft(k, x + a, y + b, 0, 6.5, 0.95 * o, 0.3 * clamp01((1.8 - t) * 3)); }
      over(k, 'halo', x, y, 3.75, 1.5 * o); over(k, 'bell', x, y, 2.9, 1.5 * o, Math.sin(t * 9) * 0.35 * (1 - t / 2.2));
    });
  },
  leaf_storm: (c, fx, _s, x, y, r) => {
    fx.shock(c, x, y, r * 1.15, GREEN, 0.45); fx.spiral('leaf', x, y, r * 1.05, 16, 1.25, 0.85, 2.8, 1.7); fx.spiral('leafDart', x, y, r * 0.7, 9, 1, 0.7, 1.7, -2); burst(c, fx, 'leaf', x, y, r, 12, 0.36, 3, 4, 1.4);
    fx.play(0.95, (k, t) => { for (let i = 0; i < 6; i++) { const a = t * 15 + (i * TAU) / 6, q = r * (0.55 + 0.35 * (i % 2)), s = 1.05 * clamp01((0.95 - t) * 5); k.world.put(k.atlas.get('slash'), x + Math.cos(a) * q, y + Math.sin(a) * q, 0.45 + (i % 3) * 0.35, s, s, a, 0.3, 0.9, 1, 0.78, 1); } });
  },
  stone_heart: (c, fx, _s, x, y, r) => {
    fx.shock(c, x, y, r, EARTH, 0.6);
    fx.play(1.7, (k, t) => {
      const beat = 1 + 0.2 * Math.max(0, Math.sin(t * 9.4)) * clamp01(1.4 - t), o = clamp01((1.7 - t) * 3);
      over(k, 'stoneHeart', x, y, 2.6, 1.55 * hold(t, 1.7) * beat);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, s = easeOutBack(clamp01(t * 4 - (i % 4) * 0.2)) * o, h = 0.25 + Math.sin(clamp01(t * 1.6) * Math.PI) * 0.7; k.world.put(k.atlas.get(i % 2 ? 'rock' : 'rock2'), x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85, h, 0.62 * s, 0.62 * s, a + t, 0.2, 1, 1, 1, 1); }
      k.decals.put(DECAL.ring, x, y, r * 0.95, r * 0.95, 0, 0.12, clamp01(t * 3), 0.55, 0.52, 0.47, o);
    });
  },
  raise_many: (c, fx, _s, x, y) => {
    fx.shock(c, x, y, 2.4, SPECTRAL, 0.6); burst(c, fx, 'bone', x, y, 1.6, 10, 0.34, 4, 10, 1.2); burst(c, fx, 'puffDark', x, y, 1.6, 8, 0.45, 0.9, 0, 1);
    fx.play(1.6, (k, t) => {
      k.decals.put(DECAL.image, x, y, 2.4, 2.4, t * 0.8, 0, 0, 0.24, 0.55, 0.38, hold(t, 1.6), k.atlas.get('runeCircle'));
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU + 0.9, px = x + Math.cos(a) * 1.5, py = y + Math.sin(a) * 1.5, s = easeOutBack(clamp01(t * 4 - i * 0.5)) * clamp01((1.6 - t) * 4);
        if (s <= 0) continue;
        stand(k, 'tomb', px, py, 1.25, 0, s, (i - 1) * 0.12); stand(k, 'hand', px + 0.45, py + 0.45, 0.85, 0, s, Math.sin(t * 9 + i) * 0.16);
      }
    });
  },
  // ── Encre et bêtes ──
  ink_spit: (_c, fx, src, x, y, r) => {
    const from = _c.sim.unit(src), x0 = from ? from.x : x, y0 = from ? from.y : y;
    fx.play(0.34, (c, t) => {
      const p = clamp01(t / 0.34);
      for (let i = 0; i < 4; i++) { const q = clamp01(p - i * 0.07), s = 0.62 - i * 0.12; c.world.put(c.atlas.get(i ? 'inkDrop' : 'inkBlob'), x0 + (x - x0) * q, y0 + (y - y0) * q, 1 + Math.sin(q * Math.PI) * 1.5 - q * 0.7, s, s, t * 9 + i, 0.4, 1, 1, 1, 1); }
    });
    fx.after(0.34, (c) => { splat(c, fx, x, y, r, 5); fx.word(c, 'splat', x, y, 1.5, 0.85); });
  },
  ink_wave: (c, fx, _s, x, y, r) => {
    c.cam.shake(0.2); fx.word(c, 'splat', x, y, 3, 1.4, true); splat(c, fx, x, y, r * 1.05, 6);
    fx.play(0.8, (k, t) => {
      const p = t / 0.8, q = r * (0.25 + 0.85 * p);
      for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, s = (0.9 + 0.35 * (i % 2)) * Math.sin(clamp01(p * 1.05) * Math.PI); if (s > 0.05) stand(k, 'inkBlob', x + Math.cos(a) * q, y + Math.sin(a) * q, s * 1.35, 0, 1, Math.cos(a - Math.PI / 4) * 0.3); }
    });
  },
  beast_roar: (c, fx, src, x, y, r) => {
    c.cam.shake(0.16); fx.word(c, 'roar', x, y, 3.3, 1.7, true); burst(c, fx, 'bang', x, y, r, 6, 0.4, 1.6, 0, 1);
    for (let i = 0; i < 3; i++) fx.play(0.62, (k, t) => { const u = k.sim.unit(src), p = Math.sqrt(t / 0.62); k.decals.put(DECAL.shock, u ? u.x : x, u ? u.y : y, r * 1.15, r * 1.15, 0, p, 0, 0.97, 0.85, 0.5, 1); }, i * 0.16);
  },
};
/** Joue l'effet propre à `id` ; faux s'il n'en a pas (les pouvoirs ordinaires suivent la famille de leur effet). */
export function useLegend(c: Ctx, fx: Effects, id: AbilityId, src: EntityId, x: number, y: number, radius: number): boolean {
  const f = POWERS[id];
  if (!f) return false;
  f(c, fx, src, x, y, Math.max(1.2, radius));
  const item = OWNER[id];
  if (item && !SHOWN.has(id)) flaunt(fx, item, src, x, y);
  return true;
}
/** Les pouvoirs mis en scène ici : sert aux tests et au banc d'essai. */
export const LEGEND_POWERS: readonly AbilityId[] = Object.keys(POWERS);

/** Flaque qui éclate, puis sèche lentement. */
export function splat(c: Ctx, fx: Effects, x: number, y: number, r: number, life: number): void {
  const rot = Math.random() * TAU;
  fx.play(life, (k, t) => { const s = r * easeOutBack(clamp01(t / 0.2)); k.decals.put(DECAL.image, x, y, s, s, rot, 0, 0, INK_RGB[0], INK_RGB[1], INK_RGB[2], 0.9 * clamp01((life - t) / 1.4), k.atlas.get('inkSplat')); });
  burst(c, fx, 'inkDrop', x, y, r * 0.8, 5 + r * 3, 0.26, 3.6, 10, 0.9);
}
/** Plume du phénix : l'oiseau de feu emporte la mort, le porteur se relève. */
export function rebirth(c: Ctx, fx: Effects, x: number, y: number): void {
  c.cam.shake(0.1); fx.shock(c, x, y, 2.6, FLAME, 0.6); fx.shock(c, x, y, 1.6, GOLD_COLOR, 0.8); fx.spiral('flame', x, y, 1.4, 12, 1.2, 0.5, 2.2, 1.4);
  fx.play(1.7, (k, t) => {
    const o = hold(t, 1.7, 0.28, 0.35), up = 1.4 + t * 1.5, flap = 1 + 0.12 * Math.sin(t * 17), ref = k.atlas.get('phoenix');
    k.decals.put(DECAL.area, x, y, 2.2 * o, 2.2, 0, 0.35, 0, FLAME[0], FLAME[1], FLAME[2], 0.8 * clamp01((1.7 - t) * 3));
    shaft(k, x, y, 0, 6, 1.6 * o, 0.3 * clamp01((1.7 - t) * 3), [1, 0.72, 0.35]);
    k.over.put(ref, x, y, up, 3.4 * o * flap, 3.4 * o, 0, 0, 1, 1, 1, 1);
  });
  const e = fx.at(c, x, y, 2);
  e.spread = 1.1; e.speed = 0.8; e.up = 1.4; e.upVar = 0.8; e.gravity = 2.2; e.size = 0.36; e.life = 2.2; e.flutter = 1; e.spin = 2; e.delayVar = 0.5;
  c.parts.emit('feather', 12);
}
/** Proclamation : la feuille se déroule d'un coup au-dessus du palais, claque deux fois et se tamponne. */
export function proclaim(fx: Effects, x: number, y: number, tall: number, col: RGB): void {
  let stamped = false;
  fx.rays(x, y, 4.2, 14, 1.6, GOLD_COLOR);
  fx.play(3, (k, t) => {
    const p = clamp01(t / 0.32), open = easeOutBack(p, 2.4), out = clamp01((3 - t) / 0.3), snap = Math.exp(-t * 2.6) * Math.sin(t * 24), per = k.cam.worldPerPxAt(x, y), s = Math.max(2.9, per * 120);
    // Au-dessus du toit, ou plus bas s'il sort de l'écran : la feuille se laisse toujours lire.
    const rise = Math.min(tall + s * 0.5 + 0.1 * Math.sin(t * 2.4), (k.cam.groundToScreen(x, y).y - 70) * per - s * 0.5), px = x + k.cam.upX * rise, py = y + k.cam.upZ * rise, h = k.cam.upY * rise;
    k.over.put(k.atlas.get('edict'), px, py, h, s * (0.3 + 0.7 * open) * (1 + snap * 0.12) * out, s * Math.max(0.05, open) * (1 - snap * 0.1) * out, snap * 0.16 + Math.sin(t * 2.1) * 0.025, 0, 1, 1, 1, 1);
    if (t > 0.42 && !stamped) {
      stamped = true;
      fx.confetti(k, px, py, h, 34, 1.4); fx.shock(k, x, y, 4.4, col, 0.7);
      const e = fx.at(k, px, py, h); e.speed = 2.4; e.up = 1; e.upVar = 1.4; e.size = 0.3; e.life = 0.7; e.over = true; e.floor = false; k.parts.emit('sparkle', 12);
    }
  });
}
