/** Objets légendaires dans le monde : à terre sous leur soleil de papier, en vol vers un porteur ou un trésor, au côté d'un héros. */
import type { EntityId, ItemId, Slot, Unit } from '../../sim/types.ts';
import { RULES } from '../../sim/content/index.ts';
import { AWAY, RIGHT } from '../camera.ts';
import { isMine, type Ctx } from '../ctx.ts';
import { clamp01, easeOutBack, easeOutBounce, lerp, TAU, type RGB } from '../util.ts';
import { DECAL } from './decals.ts';
import type { Effects } from './effects.ts';
import { LETTERS, putItem } from './itemCard.ts';
import { burst, shaft } from './kit.ts';
import { GOLD_COLOR } from './numbers.ts';

interface DropView { item: ItemId; x: number; y: number; t: number; mark: number }
interface Spot { x: number; y: number; h: number }
const GLOW: RGB = [0.99, 0.82, 0.36], RIM: RGB = [0.88, 0.65, 0.15];
/** Le pigeon arrive avant la fin du délai, l'air de rien. */
const PIGEON_S = 3.2;

/** Soleil de papier derrière une icône ; il grossit de loin pour rester un signal. */
function sunburst(c: Ctx, x: number, y: number, h: number, size: number, spin: number): void {
  c.world.put(c.atlas.get('sunburst'), x, y, h, size, size, spin, -0.35, 1, 1, 1, 1);
}
/** Taille d'une icône : jamais moins de `px` pixels à l'écran. */
export const iconSize = (c: Ctx, x: number, y: number, world: number, px: number): number => Math.max(world, c.cam.worldPerPxAt(x, y) * px);

export class Relics {
  private readonly drops = new Map<EntityId, DropView>();
  /** Porteurs vers qui l'objet vole encore : l'icône à leur côté attend l'arrivée. */
  private readonly flying = new Map<EntityId, number>();
  private stamp = 0;

  draw(c: Ctx, fx: Effects): void {
    this.stamp++;
    for (const d of c.sim.state.drops) {
      // En mission, l'objet convoité reste montré là où on l'a vu : une flèche le désigne de toute façon.
      if (!(c.reveal || isMine(c, d.last) || c.fog.visible(d.x, d.y) || (c.sim.state.scenario && c.fog.explored(Math.floor(d.x), Math.floor(d.y))))) continue;
      let v = this.drops.get(d.id);
      if (!v) { v = { item: d.item, x: d.x, y: d.y, t: c.sim.state.tick - d.at > 15 ? 9 : 0, mark: 0 }; this.drops.set(d.id, v); }
      v.mark = this.stamp; v.t += c.dt;
      if (c.cam.sees(d.x, d.y, 1.4, 6)) this.lying(c, fx, d.id, v, (c.now - d.at) / 10);
    }
    for (const [id, v] of this.drops) if (v.mark !== this.stamp) this.drops.delete(id);
    for (const [id, t] of this.flying) { if (t <= c.dt) this.flying.delete(id); else this.flying.set(id, t - c.dt); }
  }

  private lying(c: Ctx, fx: Effects, id: EntityId, v: DropView, age: number): void {
    const { x, y } = v, k = easeOutBack(clamp01(v.t / 0.45)), beat = 0.5 + 0.5 * Math.sin(c.time * 2.6 + id), size = iconSize(c, x, y, 1.05, 46) * k;
    const left = RULES.dropReturnTicks / 10 - age, h = 0.72 + size * 0.28 + Math.sin(c.time * 1.9 + id) * 0.1 + (1 - easeOutBounce(clamp01(v.t / 0.7))) * 2.2;
    c.decals.put(DECAL.area, x, y, (1.35 + beat * 0.14) * k, 1.3, 0, 0.34, 0, GLOW[0], GLOW[1], GLOW[2], 0.85);
    c.decals.put(DECAL.ring, x, y, RULES.dropRadius * k, RULES.dropRadius * k, 0, 0.07, 1, RIM[0], RIM[1], RIM[2], 1);
    shaft(c, x, y, h + size * 0.4, 5.6, size * 1.15, 0.42 + 0.12 * beat);
    sunburst(c, x, y, h, size * 1.72, c.time * 0.5);
    // Il tourne doucement sur lui-même, sans jamais disparaître de profil.
    putItem(c, c.stand, v.item, x, y, h, { size: size * 1.25, turn: Math.sin(c.time * 1.1 + id) * 0.9, roll: Math.sin(c.time * 1.6 + id) * 0.07, bias: 0.1 });
    if (Math.random() < c.dt * 2.4) { const e = fx.at(c, x, y, h); e.spread = 0.7; e.up = 0.8; e.size = 0.24; e.life = 0.9; e.floor = false; e.bias = 0.6; c.parts.emit('sparkle', 1); }
    if (left > 0 && left < PIGEON_S) {
      const p = 1 - left / PIGEON_S, a = p * TAU * 1.4, r = 2.6 * (1 - p) + 0.55;
      flap(c, x + Math.cos(a) * r, y + Math.sin(a) * r, h + 0.5 + (1 - p) * 2.6, 0.95, Math.cos(a + Math.PI / 4) < 0 ? 1 : -1);
    }
  }

  // ───────────── Événements ─────────────
  dropped(c: Ctx, fx: Effects, x: number, y: number): void {
    fx.shock(c, x, y, 1.8, GOLD_COLOR, 0.5); burst(c, fx, 'star', x, y, 0.5, 7, 0.32, 3.4, 9, 1);
  }
  /** Confié ou ramassé : l'objet file du palais (ou du sol, s'il y était) jusqu'au héros. */
  given(c: Ctx, fx: Effects, slot: Slot, item: ItemId, hero: EntityId, seen: boolean): void {
    const u = c.sim.unit(hero);
    if (!u || !(isMine(c, slot) || c.reveal || seen)) return;
    const near = [...this.drops.values()].find((d) => d.item === item && Math.hypot(d.x - u.x, d.y - u.y) < 4), home = c.sim.building(c.sim.state.players[slot]?.palace ?? 0);
    const from: Spot = near ? { x: near.x, y: near.y, h: 0.9 } : home ? { x: home.x + 2.6, y: home.y + 2.6, h: 2.8 } : { x: u.x, y: u.y, h: 4 };
    const far = Math.hypot(from.x - u.x, from.y - u.y), life = near ? 0.4 : Math.min(1.5, 0.6 + far * 0.035);
    this.flying.set(hero, life);
    fly(fx, item, from, (k) => { const v = k.sim.unit(hero); return v ? { x: v.x, y: v.y, h: 1.4 } : null; }, life, (k, x, y) => {
      if (!k.cam.sees(x, y, 1, 3)) return;
      fx.shock(k, x, y, 1.7, GOLD_COLOR, 0.5); fx.rays(x, y, 1.5, 10, 1, GOLD_COLOR); burst(k, fx, 'sparkle', x, y, 0.6, 9, 0.32, 1.8, 0, 1);
      fx.play(1.2, (q, t) => { const w = q.sim.unit(hero), s = 1.2 * easeOutBack(clamp01(t / 0.2)) * clamp01((1.2 - t) * 5); if (w && s > 0.02) { const h = 2.15 + t * 0.2; sunburst(q, w.x, w.y, h, s * 1.7, t * 1.5); putItem(q, q.people, item, w.x, w.y, h, { size: s, bias: 1 }); } });
    });
  }
  /** Gagné : il monte dans la lumière, puis part pour le trésor. */
  gained(c: Ctx, fx: Effects, slot: Slot, item: ItemId, x: number, y: number, seen: boolean): void {
    if (!(isMine(c, slot) || c.reveal || seen)) return;
    const home = c.sim.building(c.sim.state.players[slot]?.palace ?? 0);
    if (seen || isMine(c, slot)) fx.confetti(c, x, y, 1.2, 24, 1.3);
    fx.play(1.05, (k, t) => {
      const o = easeOutBack(clamp01(t / 0.3)), h = 1 + o * 1.4, s = iconSize(k, x, y, 1.25, 50) * o;
      shaft(k, x, y, 0, 7, s, 0.34 * clamp01((1.05 - t) * 6)); sunburst(k, x, y, h, s * 1.8, t * 1.2); putItem(k, k.people, item, x, y, h, { size: s, turn: (1 - o) * 6, bias: 1 });
    });
    if (home) fly(fx, item, { x, y, h: 2.4 }, () => ({ x: home.x + 2, y: home.y + 2, h: 3 }), Math.min(2.2, 0.8 + Math.hypot(home.x - x, home.y - y) * 0.05), (k, hx, hy) => { if (k.cam.sees(hx, hy, 3, 5)) { fx.rays(hx, hy, 3, 12, 1.1, GOLD_COLOR); fx.confetti(k, hx, hy, 3, 18); } }, 1.05);
  }
  /** Personne n'en a voulu : un pigeon le rapporte à son dernier propriétaire, ou l'emporte on ne sait où. */
  returned(c: Ctx, fx: Effects, slot: Slot, item: ItemId, x: number, y: number, seen: boolean): void {
    if (!(isMine(c, slot) || c.reveal || seen)) return;
    const home = slot >= 0 ? c.sim.building(c.sim.state.players[slot]?.palace ?? 0) : undefined, tx = home ? home.x + 2 : x + AWAY.x * 40, ty = home ? home.y + 2 : y + AWAY.y * 40;
    const far = Math.max(0.1, Math.hypot(tx - x, ty - y)), life = Math.min(5, 1 + far * 0.13), dir = (tx - x) * RIGHT.x + (ty - y) * RIGHT.y < 0 ? -1 : 1;
    burst(c, fx, 'puffWhite', x, y, 0.5, 5, 0.34, 0.8, 0, 0.7);
    fx.play(life, (k, t) => {
      const p = t / life, q = p * p * (3 - 2 * p), px = x + (tx - x) * q, py = y + (ty - y) * q, h = 1 + Math.min(1, t * 1.2) * 2.6 - (home ? clamp01((p - 0.8) * 5) * 1 : -p * 3);
      if (!k.cam.sees(px, py, 1, 6)) return;
      const bob = Math.sin(t * 11) * 0.09;
      flap(k, px, py, h + bob, 1.15, dir); putItem(k, k.people, item, px, py, h - 0.72 + bob * 0.6, { size: 0.72, roll: Math.sin(t * 5) * 0.18 });
    });
  }

  // ───────────── Porteur ─────────────
  /** Liseré doré sous le héros, petite icône à hauteur d'épaule. Vaut aussi pour l'ennemi : on sait qui viser. */
  carried(c: Ctx, id: EntityId, u: Unit, x: number, y: number, h: number, w: number, tall: number, flip: number): void {
    const item = heldBy(c, u);
    if (!item || this.flying.has(id)) return;
    const r = 0.14 + w * 0.26, side = flip < 0 ? 1 : -1, size = Math.min(0.85, iconSize(c, x, y, 0.5, 21));
    c.decals.put(DECAL.ring, x + AWAY.x * 0.12, y + AWAY.y * 0.12, r, r, 0, 0.06, 1, RIM[0], RIM[1], RIM[2], 1);
    putItem(c, c.people, item, x + RIGHT.x * side * w * 0.42, y + RIGHT.y * side * w * 0.42, h + tall * 0.62 + Math.sin(c.time * 2.4 + id) * 0.035, { size, roll: side * -0.12, bias: 0.25, fog: isMine(c, u.owner) ? 2 : 0 });
    if (Math.random() < c.dt * 0.5) { const e = c.parts.e.reset(); e.x = x; e.y = y; e.h = h + tall * 0.6; e.spread = 0.4; e.up = 0.5; e.size = 0.2; e.life = 0.8; e.floor = false; c.parts.emit('sparkle', 1); }
  }
  clear(): void { this.drops.clear(); this.flying.clear(); }
}

/** Ce qu'une unité porte à la vue de tous : l'objet de mission qu'elle rapporte (la Plume, une lettre volée), sinon le sien. */
export function heldBy(c: Ctx, u: Unit): ItemId | null {
  const actors = c.sim.state.scenario?.actors;
  if (actors) {
    if (actors['thief'] === u.id) return 'quill';
    for (const l of LETTERS) if (actors[`bearer.${l}`] === u.id) return l;
  }
  return u.hero?.item ?? null;
}
/** Pigeon en vol ; `dir` = sens du regard. */
export function flap(c: Ctx, x: number, y: number, h: number, size: number, dir: number): void {
  c.over.put(c.atlas.get(Math.floor(c.time * 9) % 2 ? 'pigeon' : 'pigeon2'), x, y, h, size * dir, size, 0, 0, 1, 1, 1, 1);
}
/** Vol en cloche avec une traîne d'or. `to` rend null si la destination a disparu. */
function fly(fx: Effects, item: ItemId, from: Spot, to: (c: Ctx) => Spot | null, life: number, land: (c: Ctx, x: number, y: number) => void, delay = 0): void {
  let last: Spot = from;
  fx.play(life, (c, t) => {
    const p = clamp01(t / life), q = p * p * (3 - 2 * p), goal = to(c) ?? last, arc = 1 + Math.hypot(goal.x - from.x, goal.y - from.y) * 0.16;
    last = goal;
    const x = lerp(from.x, goal.x, q), y = lerp(from.y, goal.y, q), h = lerp(from.h, goal.h, q) + Math.sin(q * Math.PI) * Math.min(3.4, arc);
    if (!c.cam.sees(x, y, 1, 6)) return;
    putItem(c, c.people, item, x, y, h, { size: iconSize(c, x, y, 0.8, 30), turn: t * 7, bias: 1 });
    if (Math.random() < c.dt * 40) { const e = fx.at(c, x, y, h); e.size = 0.3; e.life = 0.55; e.grow = 0.5; e.floor = false; e.up = -0.3; c.parts.emit('sparkle', 1); }
  }, delay);
  fx.after(delay + life, (c) => { const goal = to(c) ?? last; land(c, goal.x, goal.y); });
}
