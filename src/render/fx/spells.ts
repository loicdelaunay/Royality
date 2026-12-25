/** Mise en scène des sorts de souverain et des capacités de héros. */
import { ABILITIES, SPELLS } from '../../sim/content/index.ts';
import type { AbilityId, EffectKind, EntityId, Slot, SpellId } from '../../sim/types.ts';
import { RIGHT } from '../camera.ts';
import { colorOf, type Ctx } from '../ctx.ts';
import { clamp01, easeOutBack, easeOutBounce, hash2, TAU, type RGB } from '../util.ts';
import type { FxName } from './art.ts';
import { DECAL } from './decals.ts';
import type { Effects } from './effects.ts';
import { GOLD_COLOR } from './numbers.ts';

const GREEN: RGB = [0.52, 0.75, 0.36], SPECTRAL: RGB = [0.45, 0.86, 0.6], SKY: RGB = [0.55, 0.82, 0.93], EARTH: RGB = [0.66, 0.53, 0.37], BLOOD: RGB = [0.78, 0.27, 0.2];
type Cast = (c: Ctx, fx: Effects, x: number, y: number, r: number, col: RGB) => void;

/** Grande découpe debout (éclair, épée, crâne) avec son ombre. `ay` = ancrage bas. */
function stand(c: Ctx, name: FxName, x: number, y: number, tall: number, h: number, sy: number, roll: number, opacity = 1): void {
  const ref = c.atlas.get(name), d = c.stand.d.reset();
  d.x = x; d.y = y; d.tall = tall; d.w = tall * ref.aspect; d.h = h + tall * 0.44 * sy; d.sy = sy; d.roll = roll; d.opacity = opacity; d.fog = 2; d.bias = 0.3;
  c.stand.put(ref);
}
/** Éclair qui claque : la découpe descend d'un coup, clignote et disparaît. */
function strike(fx: Effects, x: number, y: number, tall: number, delay: number, r: number): void {
  let landed = false;
  fx.play(0.42, (k, t) => {
    if (!landed) { landed = true; fx.boom(k, x, y, r * 0.75, false); k.cam.shake(0.09); }
    const on = t < 0.1 || (t > 0.15 && t < 0.42);
    if (on) stand(k, 'lightning', x, y, tall, 0, 1, 0.04 * Math.sin(t * 70));
    k.decals.put(DECAL.halftone, x, y, r * 1.8, r, 0, 0.36, 0, 1, 0.92, 0.55, 0.9 * (1 - t / 0.42));
  }, delay);
}
/** Objet qui tombe du ciel en biais avec une traîne, puis éclate. */
function meteor(fx: Effects, name: FxName, x: number, y: number, size: number, delay: number, r: number, spin: number, trail: FxName, fire: boolean): void {
  const fall = 0.5;
  let done = false;
  fx.play(fall + 0.02, (c, t) => {
    const p = clamp01(t / fall), q = 1 - p, h = q * 8, sx = -q * 3.2;
    const px = x + RIGHT.x * sx, py = y + RIGHT.y * sx;
    c.over.put(c.atlas.get(name), px, py, h + 0.3, size, size, spin ? t * spin : 0.9, 0, 1, 1, 1, 1);
    c.decals.put(DECAL.blot, x, y, r * (0.3 + 0.5 * p), r * (0.3 + 0.5 * p), 0, 0, 0, 0.17, 0.13, 0.09, 0.28 * p);
    if (Math.random() < c.dt * 45) { const e = fx.at(c, px, py, h + 0.3); e.size = size * 0.42; e.life = 0.4; e.grow = 0.5; e.floor = false; e.over = true; c.parts.emit(trail, 1); }
    if (p >= 1 && !done) { done = true; fx.boom(c, x, y, r, fire); }
  }, delay);
}
const scatter = (i: number, n: number, r: number, salt: number): [number, number] => {
  const a = i * 2.39996 + salt, q = r * Math.sqrt((i + 0.35) / n);
  return [Math.cos(a) * q, Math.sin(a) * q];
};
function burst(c: Ctx, fx: Effects, name: FxName, x: number, y: number, r: number, n: number, size: number, up: number, gravity: number, life = 1): void {
  const e = fx.at(c, x, y, 0.25);
  e.spread = r * 0.7; e.speed = r * 0.5; e.up = up; e.upVar = up * 0.4; e.gravity = gravity; e.size = size * 1.35; e.life = life; e.spin = 4; e.floor = gravity > 0;
  c.parts.emit(name, n);
}

const CASTS: Record<SpellId, Cast> = {
  human_heal: (c, fx, x, y, r) => { fx.rays(x, y, r, 10, 1.1, GREEN); burst(c, fx, 'plus', x, y, r, 14, 0.3, 1.5, 0, 1.2); burst(c, fx, 'heart', x, y, r, 5, 0.34, 1.7, 0, 1.3); },
  human_eye: (_c, fx, x, y, r) => {
    fx.play(2.2, (c, t) => {
      const o = easeOutBack(clamp01(t / 0.4)) * clamp01((2.2 - t) * 5), blink = t > 1 && t < 1.16 ? 0.12 : 1, ref = c.atlas.get('eye');
      c.over.put(ref, x + RIGHT.x * Math.sin(t * 2.2) * 0.2, y + RIGHT.y * Math.sin(t * 2.2) * 0.2, 2.4 + Math.sin(t * 2) * 0.1, 3.4 * o, 1.7 * o * blink, 0, 0, 1, 1, 1, 1);
      c.decals.put(DECAL.ring, x, y, r * easeOutBack(clamp01(t / 0.6), 0.6), r, 0, 0.09, 1, 0.29, 0.45, 0.62, clamp01((2.2 - t) * 3));
    });
    fx.shock(_c, x, y, r, SKY, 0.8);
  },
  human_bless: (_c, fx, x, y, r) => {
    fx.rays(x, y, r, 12, 1.6, GOLD_COLOR); fx.spiral('sparkle', x, y, r * 0.8, 18, 1.7, 0.58, 2.4, 0.8);
    fx.play(1.6, (c, t) => { const s = easeOutBack(clamp01(t / 0.3)) * clamp01((1.6 - t) * 4); c.over.put(c.atlas.get('halo'), x, y, 2.3 - t * 0.5, 2 * s, 1.5 * s, 0, 0, 1, 1, 1, 1); });
  },
  human_lightning: (c, fx, x, y, r) => { strike(fx, x, y, 7.5, 0, r); strike(fx, x + 0.5, y - 0.4, 6.5, 0.16, r * 0.6); fx.word(c, 'zap', x, y, 2.2, 1.1, true); },
  human_recall: (c, fx, x, y, r) => { fx.spiral('curl', x, y, r * 0.9, 24, 1.2, 0.58, 3.2, 1.6, SKY); fx.rays(x, y, r, 8, 1.1, SKY); fx.shock(c, x, y, r, SKY, 0.6); burst(c, fx, 'puffWhite', x, y, r, 14, 0.55, 1, 0, 0.9); },
  human_judgement: (_c, fx, x, y, r) => {
    let hit = false;
    fx.play(2.6, (k, t) => {
      const p = clamp01(t / 0.38), sy = 1, h = (1 - p) * 9;
      stand(k, 'bigSword', x, y, 5.4, h - 0.5 * p, sy, hit && t < 0.7 ? Math.sin(t * 60) * 0.03 : 0, clamp01((2.6 - t) * 2));
      k.decals.put(DECAL.image, x, y, r * (0.4 + 0.6 * p), r, t * 0.3, 0, 0, 0.75, 0.5, 0.1, clamp01((2.6 - t) * 1.5), k.atlas.get('runeCircle'));
      if (p >= 1 && !hit) { hit = true; fx.boom(k, x, y, r * 0.9, true); k.cam.shake(0.32); fx.word(k, 'boom', x, y, 3, 1.5, true); fx.rays(x, y, r * 1.2, 14, 1.4, GOLD_COLOR); }
    });
    for (let i = 0; i < 6; i++) { const [a, b] = scatter(i, 6, r, 1); strike(fx, x + a, y + b, 6, 0.5 + i * 0.12, 0.9); }
  },
  elf_bloom: (c, fx, x, y, r) => { fx.shock(c, x, y, r * 1.1, GREEN, 0.6); burst(c, fx, 'petal', x, y, r, 20, 0.3, 2.8, 3, 1.6); },
  elf_wind: (c, fx, x, y, r) => { fx.spiral('swirl', x, y, r, 14, 1.4, 1.05, 1.6, 1.6); fx.spiral('leaf', x, y, r * 0.8, 22, 1.6, 0.44, 2.8, 2.2); fx.shock(c, x, y, r, [0.93, 0.96, 0.88], 0.5); },
  elf_thorns: (c, fx, x, y, r) => { fx.shock(c, x, y, r, [0.42, 0.52, 0.24], 0.5); burst(c, fx, 'splinter', x, y, r, 10, 0.22, 3.4, 9); burst(c, fx, 'leaf', x, y, r, 8, 0.24, 2.6, 5); },
  elf_mist: (c, fx, x, y, r) => { burst(c, fx, 'puffWhite', x, y, r, 18, 0.7, 0.6, 0, 1.4); },
  elf_treants: (c, fx, x, y, r) => {
    fx.boom(c, x, y, r * 0.6, false); burst(c, fx, 'leaf', x, y, r, 26, 0.28, 4, 5, 1.8);
    fx.play(1.4, (k, t) => { for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, s = easeOutBack(clamp01(t * 4 - i * 0.1)) * clamp01((1.4 - t) * 3); if (s > 0) stand(k, 'root', x + Math.cos(a) * r, y + Math.sin(a) * r, 1.1, 0, s, 0); } });
  },
  elf_starfall: (_c, fx, x, y, r) => {
    const n = 15;
    for (let i = 0; i < n; i++) { const [a, b] = scatter((i * 7) % n, n, r, 0.7); meteor(fx, 'star', x + a, y + b, 0.95, i * 0.1, 0.8, 7, 'sparkle', false); }
    fx.play(1.9, (c, t) => c.decals.put(DECAL.ring, x, y, r, r, 0, 0.07, clamp01(t * 3), 0.85, 0.62, 0.16, clamp01((1.9 - t) * 3)));
  },
  dwarf_ale: (c, fx, x, y, r) => {
    burst(c, fx, 'mug', x, y, r, 9, 0.5, 4.2, 9, 1.3); burst(c, fx, 'puffWhite', x, y, r, 10, 0.3, 1.4, 0, 0.9); fx.shock(c, x, y, r, [0.93, 0.68, 0.24], 0.5);
    fx.play(1.2, (k, t) => { const s = easeOutBack(clamp01(t / 0.25)) * clamp01((1.2 - t) * 5) * 1.5; k.over.put(k.atlas.get('mug'), x, y, 1.9, s, s, Math.sin(t * 13) * 0.25, 0, 1, 1, 1, 1); });
  },
  dwarf_repair: (c, fx, x, y) => {
    const s = 1.6;
    for (let i = 0; i < 5; i++) fx.play(0.34, (k, t) => {
      const [a, b] = scatter(i, 5, s, 2), p = t / 0.34;
      k.world.put(k.atlas.get('hammer'), x + a + 0.8, y + b + 0.8, 1.1, 0.75, 0.75, -0.9 + easeOutBounce(clamp01(p * 1.6)) * 1.5, 2, 1, 1, 1, 1);
      if (t < 0.02) { const e = fx.at(k, x + a + 0.8, y + b + 0.8, 0.9); e.speed = 1.6; e.up = 2.4; e.gravity = 8; e.size = 0.2; e.life = 0.6; e.bias = 2; k.parts.emit('spark', 4); }
    }, i * 0.16);
    fx.rays(x, y, 2.4, 8, 1.1, GOLD_COLOR); fx.word(c, 'clang', x, y, 2.6, 0.9, true);
  },
  dwarf_stoneskin: (c, fx, x, y, r) => { fx.spiral('rock', x, y, r * 0.8, 14, 1.2, 0.4, 1.2, 0.9); fx.shock(c, x, y, r, EARTH, 0.55); fx.play(1, (k, t) => { const s = 1.7 * easeOutBack(clamp01(t / 0.25)) * clamp01((1 - t) * 5); k.over.put(k.atlas.get('shield'), x, y, 1.6, s, s, 0, 0, 1, 1, 1, 1); }); },
  dwarf_barrage: (_c, fx, x, y, r) => { for (let i = 0; i < 9; i++) { const [a, b] = scatter((i * 4) % 9, 9, r, 0.3); meteor(fx, 'bomb', x + a, y + b, 0.7, i * 0.11, 0.95, 9, 'puffDark', true); } },
  dwarf_golem: (c, fx, x, y) => {
    fx.play(0.8, (k, t) => { for (let i = 0; i < 9; i++) { const p = clamp01(t / 0.7 - i * 0.02), a = (i / 9) * TAU, q = (1 - p) * 2.2; k.world.put(k.atlas.get(i % 2 ? 'rock' : 'rock2'), x + Math.cos(a) * q, y + Math.sin(a) * q, 0.2 + (i % 4) * 0.45 * p, 0.6, 0.6, a + t * 5, 0.3, 1, 1, 1, 1); } });
    fx.boom(c, x, y, 1.1, false); c.cam.shake(0.15);
  },
  dwarf_quake: (c, fx, x, y, r) => { c.cam.shake(0.5); fx.shock(c, x, y, r * 1.2, EARTH, 0.7); fx.shock(c, x, y, r * 0.8, EARTH, 0.5); burst(c, fx, 'rock', x, y, r, 20, 0.42, 5, 11, 1.4); burst(c, fx, 'puffWhite', x, y, r, 16, 0.6, 1, 0, 1.3); fx.word(c, 'crack', x, y, 2, 1.5, true); },
  undead_raise: (c, fx, x, y, r) => {
    fx.play(1.5, (k, t) => {
      k.decals.put(DECAL.image, x, y, r, r, -t * 0.5, 0, 0, 0.3, 0.62, 0.42, clamp01(t * 4) * clamp01((1.5 - t) * 2.5), k.atlas.get('runeCircle'));
      for (let i = 0; i < 8; i++) { const [a, b] = scatter(i, 8, r * 0.9, 1), s = easeOutBack(clamp01(t * 3 - i * 0.12)) * clamp01((1.5 - t) * 4); if (s > 0) stand(k, 'hand', x + a, y + b, 0.8, 0, s, Math.sin(t * 9 + i) * 0.12); }
    });
    burst(c, fx, 'rune0', x, y, r, 8, 0.34, 1.4, 0, 1.3);
  },
  undead_drain: (c, fx, x, y) => {
    fx.play(0.9, (k, t) => { const s = 1.5 * easeOutBack(clamp01(t / 0.2)) * clamp01((0.9 - t) * 5); k.over.put(k.atlas.get('skull'), x, y, 1.7 + t * 0.5, s, s, Math.sin(t * 16) * 0.12, 0, 0.8, 1, 0.85, 1); });
    fx.spiral('rune1', x, y, 1.3, 10, 1, 0.32, 2.2, 1.4, SPECTRAL); fx.shock(c, x, y, 1.5, SPECTRAL, 0.5);
  },
  undead_plague: (c, fx, x, y, r) => { fx.shock(c, x, y, r, [0.62, 0.74, 0.28], 0.6); burst(c, fx, 'puffGreen', x, y, r, 18, 0.6, 1.3, 0, 1.3); burst(c, fx, 'drop', x, y, r, 8, 0.26, 3.4, 9); },
  undead_terror: (c, fx, x, y, r) => {
    fx.play(1.5, (k, t) => { const s = (1.4 + t * 1.7) * easeOutBack(clamp01(t / 0.25)) * clamp01((1.5 - t) * 4); k.over.put(k.atlas.get('ghost'), x, y, 1.7 + t * 0.7, s, s, Math.sin(t * 7) * 0.09, 0, 1, 1, 1, 0.94); });
    fx.shock(c, x, y, r, SPECTRAL, 0.7); burst(c, fx, 'bang', x, y, r, 6, 0.36, 1.5, 0, 1);
  },
  undead_curse: (c, fx, x, y, r) => {
    fx.play(1.7, (k, t) => { k.decals.put(DECAL.image, x, y, r, r, t * 0.4, 0, 0, 0.2, 0.36, 0.3, clamp01(t * 4) * clamp01((1.7 - t) * 2), k.atlas.get('runeCircle')); });
    for (let i = 0; i < 12; i++) { const [a, b] = scatter(i, 12, r, 0.4); fx.play(0.8, (k, t) => { const h = 3.2 * (1 - easeOutBounce(clamp01(t / 0.6))); k.world.put(k.atlas.get(i % 3 === 0 ? 'rune0' : i % 3 === 1 ? 'rune1' : 'rune2'), x + a, y + b, h + 0.3, 0.5, 0.5 * clamp01((0.8 - t) * 6), 0, 0.2, 0.7, 0.95, 0.75, 1); }, i * 0.05); }
    burst(c, fx, 'puffDark', x, y, r, 8, 0.4, 0.8, 0, 1);
  },
  undead_horde: (c, fx, x, y, r) => {
    for (let i = 0; i < 8; i++) { const [a, b] = scatter(i, 8, r, 0.2); fx.play(1.7, (k, t) => { const s = easeOutBack(clamp01(t / 0.3)) * clamp01((1.7 - t) * 4); stand(k, 'tomb', x + a, y + b, 1, 0, s, (hash2(i, 1, 1) - 0.5) * 0.3); }, i * 0.06); }
    fx.shock(c, x, y, r * 1.3, SPECTRAL, 0.7); burst(c, fx, 'bone', x, y, r, 14, 0.34, 4.4, 10, 1.3); burst(c, fx, 'puffDark', x, y, r, 10, 0.5, 0.9, 0, 1.1); c.cam.shake(0.16);
  },
};

export function castSpell(c: Ctx, fx: Effects, spell: SpellId, slot: Slot, x: number, y: number, radius: number): void {
  const def = SPELLS[spell], f = CASTS[spell], r = Math.max(1, radius || def?.radius || 1.5), col = colorOf(c, slot);
  if (f) f(c, fx, x, y, r, col); else fx.shock(c, x, y, r, col, 0.6);
}

const STATUS_FX: Record<EffectKind, { art: FxName; col: RGB; size: number }> = {
  stun: { art: 'star', col: GOLD_COLOR, size: 0.32 }, root: { art: 'leaf', col: GREEN, size: 0.3 }, slow: { art: 'flake', col: SKY, size: 0.36 }, haste: { art: 'swirl', col: [0.95, 0.95, 0.9], size: 0.42 },
  shield: { art: 'shield', col: [0.76, 0.8, 0.82], size: 0.38 }, regen: { art: 'leaf', col: GREEN, size: 0.28 }, dot: { art: 'drop', col: GREEN, size: 0.28 }, bless: { art: 'sparkle', col: GOLD_COLOR, size: 0.34 },
  curse: { art: 'rune1', col: SPECTRAL, size: 0.36 }, rage: { art: 'anger', col: BLOOD, size: 0.36 }, fear: { art: 'bang', col: SPECTRAL, size: 0.34 }, cloak: { art: 'puff', col: [0.8, 0.8, 0.78], size: 0.4 },
};
/** Images propres à certaines capacités ; les autres suivent la famille de leur effet. */
const SPECIAL: Partial<Record<AbilityId, FxName>> = {
  war_song: 'note', lullaby: 'note', web: 'web', entangle: 'bramble', snare: 'web', wail: 'ghost', dread: 'skull', frost_nova: 'flake', rune_shield: 'runeGold', hex: 'rune2', shield_wall: 'shield', heavy_bolt: 'bolt', double_shot: 'arrow', volley: 'leafDart', bone_spear: 'bone',
};

export function useAbility(c: Ctx, fx: Effects, id: AbilityId, src: EntityId, x: number, y: number, radius: number): void {
  const def = ABILITIES[id];
  if (!def) return;
  const u = c.sim.unit(src), e = def.effect, art = SPECIAL[id], r = Math.max(0.9, radius);
  switch (e.k) {
    case 'damage':
      if (id === 'fireball' || id === 'bomb' || id === 'fire_breath') { fx.boom(c, x, y, r, true); if (id === 'fire_breath' && u) stream(fx, u.x, u.y, x, y); }
      else if (id === 'ground_slam' || id === 'sunder') { fx.shock(c, x, y, r * 1.2, EARTH, 0.45); burst(c, fx, 'rock', x, y, r, 8, 0.3, 3.6, 10); c.cam.shake(0.05); fx.play(3, (k, t) => k.decals.put(DECAL.image, x, y, r, r, x, 0, 0, 0.2, 0.15, 0.11, 0.8 * clamp01(3 - t), k.atlas.get('crack'))); }
      else if (id === 'whirl') { fx.play(0.4, (k, t) => { for (let i = 0; i < 3; i++) { const a = t * 18 + (i * TAU) / 3; k.world.put(k.atlas.get('slash'), x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, 0.5, 0.9, 0.9, a, 0.3, 1, 1, 1, 1); } }); }
      else if (id === 'wail') { fx.shock(c, x, y, r, SPECTRAL, 0.5); fx.shock(c, x, y, r * 0.6, SPECTRAL, 0.35); burst(c, fx, 'ghost', x, y, r, 3, 0.5, 1.4, 0); }
      else if (id === 'volley') { for (let i = 0; i < 9; i++) { const a = i * 2.4, q = r * Math.sqrt(i / 9); fx.play(0.3, (k, t) => { const h = 4 * (1 - t / 0.26); k.world.put(k.atlas.get('leafDart'), x + Math.cos(a) * q, y + Math.sin(a) * q, Math.max(0.15, h), 0.5, 0.5, 1.35, 0.1, 1, 1, 1, 1); }, i * 0.03); } }
      else burst(c, fx, art ?? 'star', x, y, 0.5, 4, 0.36, 2, 5, 0.6);
      break;
    case 'heal': fx.heal(c, x, y, 5); if (r > 1.2) fx.rays(x, y, r, 8, 0.9, GREEN); break;
    case 'status': {
      const s = STATUS_FX[e.status];
      if (e.radius > 0) { fx.shock(c, x, y, r, s.col, 0.5); fx.spiral(art ?? s.art, x, y, r * 0.8, Math.min(14, 5 + Math.round(r * 2)), 0.9, s.size, 1.2, 0.5, undefined); }
      else burst(c, fx, art ?? s.art, x, y, 0.4, 4, s.size, 1.6, 0, 0.8);
      break;
    }
    case 'summon': fx.shock(c, x, y, 1, SPECTRAL, 0.45); burst(c, fx, 'bone', x, y, 0.6, 5, 0.28, 3, 9); burst(c, fx, 'rune0', x, y, 0.5, 3, 0.3, 1.4, 0); break;
    case 'charge': fx.shock(c, x, y, 1.1, EARTH, 0.35); burst(c, fx, 'puffWhite', x, y, 0.6, 6, 0.34, 0.8, 0, 0.7); fx.word(c, 'pow', x, y, 1.6, 0.75); break;
    case 'drain': if (u) stream(fx, x, y, u.x, u.y, 'heart'); break;
  }
}
/** File de petites images d'un point à un autre. */
function stream(fx: Effects, x0: number, y0: number, x1: number, y1: number, art: FxName = 'flame'): void {
  fx.play(0.55, (c, t) => {
    for (let i = 0; i < 6; i++) {
      const p = clamp01(t / 0.4 - i * 0.07);
      if (p <= 0 || p >= 1) continue;
      const s = art === 'flame' ? 0.3 + p * 0.6 : 0.28;
      c.world.put(c.atlas.get(art), x0 + (x1 - x0) * p, y0 + (y1 - y0) * p, 0.7 + Math.sin(p * Math.PI) * 0.3, s, s, art === 'flame' ? p * 6 + i : 0, 0.4, 1, 1, 1, 1);
    }
  });
}
