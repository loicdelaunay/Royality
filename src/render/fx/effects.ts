/** Effets ponctuels : petites scènes minutées, coups, or, niveaux. */
import type { DamageType, EntityId } from '../../sim/types.ts';
import { colorOf, type Ctx } from '../ctx.ts';
import { RIGHT } from '../camera.ts';
import { PLAYER_COLORS } from '../../sim/content/index.ts';
import { clamp01, easeOutBack, hexRgb, TAU, type RGB } from '../util.ts';
import type { FxName } from './art.ts';
import { DECAL } from './decals.ts';
import { GOLD_COLOR, Numbers } from './numbers.ts';
import { WORD, type WordName } from './words.ts';

/** Une scène : appelée à chaque image avec son âge, jusqu'à `life`. */
export interface Scene { t: number; life: number; /** Geste unique, à l'heure dite. */ once: boolean; draw: (c: Ctx, t: number, dt: number) => void }
const CONFETTI: readonly RGB[] = PLAYER_COLORS.map((c) => hexRgb(c.hex));
const HIT_WORD: Record<DamageType, WordName> = { blade: 'slash', pierce: 'ouch', blunt: 'bonk', magic: 'zap', siege: 'boom' };

export class Effects {
  readonly numbers = new Numbers();
  private readonly scenes: Scene[] = [];
  private wordAt = -9;
  private hitBudget = 0;

  play(life: number, draw: Scene['draw'], delay = 0): void {
    if (this.scenes.length < 90) this.scenes.push({ t: -delay, life, once: false, draw });
  }
  /** Un seul geste, après `delay` secondes : il a lieu même si l'image saute (une scène trop courte peut passer entre deux images). */
  after(delay: number, act: (c: Ctx) => void): void {
    if (this.scenes.length < 110) this.scenes.push({ t: -delay, life: 0, once: true, draw: act });
  }
  draw(c: Ctx): void {
    this.hitBudget = Math.min(14, this.hitBudget + c.dt * 26);
    for (let i = 0; i < this.scenes.length; i++) {
      const s = this.scenes[i]!;
      s.t += c.dt;
      if (s.t < 0) continue;
      if (s.once) { this.scenes.splice(i--, 1); s.draw(c, s.t, c.dt); continue; }
      if (s.t >= s.life) { this.scenes.splice(i--, 1); continue; }
      s.draw(c, s.t, c.dt);
    }
    this.numbers.draw(c);
  }
  clear(): void { this.scenes.length = 0; }

  /** Émission courante, déjà placée. */
  at(c: Ctx, x: number, y: number, h: number): Ctx['parts']['e'] {
    const e = c.parts.e.reset();
    e.x = x; e.y = y; e.h = h;
    return e;
  }

  word(c: Ctx, name: WordName, x: number, y: number, h: number, size: number, force = false): void {
    if (!force && c.time - this.wordAt < 0.55) return;
    this.wordAt = c.time;
    const tilt = (Math.random() - 0.5) * 0.3, dx = (Math.random() - 0.5) * 0.5, ref = c.atlas.word(WORD[name]);
    this.play(0.75, (k, t) => {
      const s = size * Math.max(1, k.cam.worldPerPx / 0.022) * easeOutBack(clamp01(t / 0.14), 2.6) * (t > 0.6 ? (0.75 - t) / 0.15 : 1);
      k.over.put(ref, x + RIGHT.x * dx + k.cam.upX * t * 0.4, y + RIGHT.y * dx + k.cam.upZ * t * 0.4, h + k.cam.upY * t * 0.4, s * 2, s, tilt, 0, 1, 1, 1, 1);
    });
  }

  hit(c: Ctx, x: number, y: number, h: number, dmg: number, type: DamageType, big: boolean): void {
    if (this.hitBudget < 1) return;
    this.hitBudget--;
    const e = this.at(c, x, y, h);
    e.size = 0.34 + Math.min(0.4, dmg / 110); e.sizeVar = 0.15; e.life = 0.24; e.grow = 1.35; e.lifeVar = 0.1; e.rotVar = 1.4; e.bias = 0.5; e.floor = false;
    c.parts.emit(type === 'magic' ? 'magic' : type === 'siege' ? 'boom' : dmg > 24 ? 'star' : 'spark', 1);
    if (type === 'blade') { e.rotVar = 3; e.size = 0.6; e.life = 0.17; c.parts.emit('slash', 1); }
    if (dmg > 14 || big) {
      e.size = 0.15; e.speed = 2; e.up = 2.2; e.upVar = 1; e.gravity = 9; e.life = 0.55; e.grow = 0.7; e.spin = 10; e.floor = true;
      c.parts.emit(big ? 'splinter' : 'sparkle', big ? 3 : 2);
    }
    if (dmg >= 22 && Math.random() < 0.34) this.word(c, big ? 'crack' : HIT_WORD[type], x, y, h + 0.5, 0.62);
  }

  boom(c: Ctx, x: number, y: number, radius: number, fire: boolean): void {
    const e = this.at(c, x, y, 0.35);
    e.size = radius * 1.5; e.life = 0.3; e.grow = 1.25; e.sizeVar = 0.05; e.bias = 0.6; e.floor = false;
    c.parts.emit('boom', 1);
    e.size = radius * 0.42; e.spread = radius * 0.5; e.speed = radius * 1.5; e.up = 1; e.upVar = 0.8; e.drag = 2.4; e.life = 0.9; e.grow = 1.7; e.delayVar = 0.08; e.spin = 1;
    c.parts.emit(fire ? 'puffDark' : 'puff', 5 + radius * 3);
    e.drag = 0; e.size = 0.2; e.speed = radius * 1.8; e.up = 4.4; e.upVar = 1.8; e.gravity = 11; e.grow = 0.8; e.spin = 10; e.floor = true; e.life = 1;
    c.parts.emit(fire ? 'spark' : 'rock2', 5 + radius * 2);
    this.shock(c, x, y, radius * 1.25, [0.96, 0.62, 0.25], 0.42);
    this.scorch(x, y, radius * 0.85, 5);
    const d = Math.hypot(c.cam.x - x, c.cam.y - y);
    if (d < c.cam.dist * 0.6) c.cam.shake(0.05 * radius);
  }
  shock(_c: Ctx, x: number, y: number, r: number, col: RGB, life: number): void {
    this.play(life, (k, t) => k.decals.put(DECAL.shock, x, y, r, r, 0, Math.sqrt(t / life), 0, col[0], col[1], col[2], 1));
  }
  scorch(x: number, y: number, r: number, life: number): void {
    const rot = Math.random() * TAU;
    this.play(life, (k, t) => k.decals.put(DECAL.image, x, y, r, r, rot, 0, 0, 0.22, 0.17, 0.13, 0.5 * clamp01((life - t) / 1.5), k.atlas.get('scorch')));
  }

  confetti(c: Ctx, x: number, y: number, h: number, count: number, power = 1): void {
    const e = this.at(c, x, y, h);
    e.speed = 1.5 * power; e.up = 3.6 * power; e.upVar = 1.4 * power; e.gravity = 6; e.drag = 1.1; e.size = 0.15; e.life = 1.9; e.flutter = 1.2; e.spin = 6;
    for (let i = 0; i < 6; i++) { const k = CONFETTI[i]!; e.r = k[0]; e.g = k[1]; e.b = k[2]; c.parts.emit(i % 3 === 2 ? 'curl' : 'confetti', count / 6); }
  }

  levelUp(c: Ctx, id: EntityId, x: number, y: number): void {
    this.confetti(c, x, y, 0.9, 18);
    this.shock(c, x, y, 1.3, GOLD_COLOR, 0.5);
    this.play(1.1, (k, t) => {
      const u = k.sim.unit(id), px = u ? u.x : x, py = u ? u.y : y;
      const s = 0.62 * easeOutBack(clamp01(t / 0.25)) * clamp01((1.1 - t) * 5);
      k.world.put(k.atlas.get('star'), px, py, 1.75 + t * 0.35, s * Math.cos(t * 5), s, 0, 0.4, 1, 1, 1, 1);
    });
  }

  /** Pièces qui jaillissent, puis le montant. */
  gold(c: Ctx, x: number, y: number, amount: number, mine: boolean): void {
    const e = this.at(c, x, y, 0.7);
    e.speed = 1.1; e.up = 3.4; e.upVar = 0.9; e.gravity = 9; e.size = 0.24; e.sizeVar = 0.15; e.life = 0.85; e.spin = 7; e.flutter = 0; e.rotVar = 0.6;
    c.parts.emit('coin', Math.min(9, 2 + amount / 30));
    if (mine) this.numbers.add(x, y, 1.2, amount, true, true, GOLD_COLOR, amount >= 100 ? 25 : 20);
  }
  heal(c: Ctx, x: number, y: number, n = 3): void {
    const e = this.at(c, x, y, 0.35);
    e.spread = 0.35; e.up = 1.1; e.upVar = 0.3; e.size = 0.24; e.life = 0.85; e.rotVar = 0.5; e.floor = false; e.delayVar = 0.2; e.bias = 0.4;
    c.parts.emit('plus', n);
  }

  /** Mort selon la nature de l'unité. */
  death(c: Ctx, type: string, owner: number, x: number, y: number, large: boolean): void {
    const e = this.at(c, x, y, 0.4), col = colorOf(c, owner);
    e.speed = 1.3; e.up = 2.8; e.upVar = 0.8; e.gravity = 9; e.life = 0.95; e.spin = 8;
    if (type === 'ink_boss') { this.inkEnd(x, y); return; }
    if (type.startsWith('ink_')) { e.size = 0.24; c.parts.emit('inkDrop', type === 'ink_scribe' ? 14 : 8); if (type !== 'ink_blot') c.parts.emit('curl', 4); return; }
    if (type.startsWith('leg_')) { this.confetti(c, x, y, 1.4, 40, 1.7); this.shock(c, x, y, 4.5, GOLD_COLOR, 0.9); this.word(c, 'poof', x, y, 3, 1.7, true); c.cam.shake(0.3); e.speed = 2.2; e.up = 5; e.size = 0.46; e.life = 1.3; c.parts.emit('star', 12); return; }
    if (type === 'sum_skeleton' || type === 'mon_mummy' || type === 'undead_necromancer') { e.size = 0.26; c.parts.emit('bone', 5); return; }
    if (type === 'mon_slime') { e.size = 0.24; c.parts.emit('drop', 7); this.play(5, (k, t) => k.decals.put(DECAL.image, x, y, 0.7, 0.7, x, 0, 0, 0.56, 0.72, 0.3, 0.75 * clamp01(5 - t), k.atlas.get('splat'))); return; }
    if (type === 'mon_golem' || type === 'sum_golem') { e.size = 0.42; c.parts.emit('rock', 9); return; }
    if (type === 'sum_treant') { e.size = 0.3; e.flutter = 1; e.gravity = 4; c.parts.emit('leaf', 14); c.parts.emit('splinter', 5); return; }
    if (type === 'undead_banshee') { e.speed = 0; e.up = 1.2; e.gravity = 0; e.size = 0.7; e.grow = 0.5; e.life = 1.3; e.rotVar = 0.2; e.floor = false; c.parts.emit('ghost', 1); return; }
    e.size = 0.15; e.flutter = 1; e.gravity = 5; e.r = col[0]; e.g = col[1]; e.b = col[2];
    c.parts.emit('confetti', large ? 14 : 6);
    if (large) { e.r = e.g = e.b = 1; e.size = 0.4; c.parts.emit('star', 5); }
  }

  /** Le Pâté sèche : hoquets d'encre, puis une pluie de feuilles blanches et de couleurs. */
  private inkEnd(x: number, y: number): void {
    for (let i = 0; i < 6; i++) this.after(i * 0.24, (k) => {
      const e = this.at(k, x, y, 1.6);
      e.spread = 1.6; e.speed = 3; e.up = 5 + i * 0.4; e.upVar = 2; e.gravity = 11; e.size = 0.5; e.life = 1.3; e.spin = 6;
      k.parts.emit('inkDrop', 14); k.cam.shake(0.25); this.shock(k, x, y, 3 + i * 0.7, i % 2 ? GOLD_COLOR : [0.25, 0.29, 0.38], 0.6);
    });
    this.after(1.5, (k) => { this.word(k, 'splat', x, y, 4.5, 2.4, true); this.confetti(k, x, y, 2, 90, 2.4); k.cam.shake(0.5); });
  }
  /** Bouts qui tournent autour d'un point en montant ; brique de beaucoup de sorts. */
  spiral(name: FxName, x: number, y: number, r: number, count: number, life: number, size: number, up: number, turns: number, col: RGB = [1, 1, 1], delay = 0): void {
    this.play(life, (k, t) => {
      const p = t / life;
      for (let i = 0; i < count; i++) {
        const q = p * 1.25 - (i / count) * 0.25;
        if (q <= 0 || q >= 1) continue;
        const a = (i / count) * TAU + q * turns * TAU, rad = r * (1 - 0.35 * q), s = size * k.parts.scale * Math.min(1, q * 6) * Math.min(1, (1 - q) * 5);
        k.world.put(k.atlas.get(name), x + Math.cos(a) * rad, y + Math.sin(a) * rad, 0.2 + q * up, s, s, a, 0.1, col[0], col[1], col[2], 1);
      }
    }, delay);
  }
  /** Couronne de rayons au sol. */
  rays(x: number, y: number, r: number, n: number, life: number, col: RGB): void {
    this.play(life, (k, t) => {
      const p = clamp01(t / (life * 0.35)), a = clamp01((life - t) / (life * 0.5));
      k.decals.put(DECAL.area, x, y, r * easeOutBack(p, 1), r, 0, 0.34, 0, col[0], col[1], col[2], a * 0.9);
      for (let i = 0; i < n; i++) {
        const b = (i / n) * TAU + t * 0.4;
        k.world.put(k.atlas.get('sparkle'), x + Math.cos(b) * r * p, y + Math.sin(b) * r * p, 0.25, 0.34 * a, 0.34 * a, b, 0.1, col[0], col[1], col[2], 1);
      }
    });
  }
}
