/** Objets du monde relus dans la sim à chaque image : gisements, primes, projectiles. */
import { SPRITES } from '../../assets/catalog.ts';
import type { SpriteRef } from '../../assets/library.ts';
import { RULES } from '../../sim/content/index.ts';
import type { EntityId, Flag, FlagKind, ProjectileKind } from '../../sim/types.ts';
import { AWAY, RIGHT } from '../camera.ts';
import { cardPoint, colorOf, isMine, type Ctx } from '../ctx.ts';
import { clamp01, easeOutBounce } from '../util.ts';
import type { FxName } from './art.ts';
import { DECAL } from './decals.ts';
import type { Effects } from './effects.ts';
import { drawNumber, GOLD_COLOR } from './numbers.ts';

const SHOT: Record<ProjectileKind, { art: FxName; size: number; arc: number; spin: number }> = {
  arrow: { art: 'arrow', size: 0.52, arc: 0.13, spin: 0 }, bolt: { art: 'bolt', size: 0.5, arc: 0.05, spin: 0 },
  fireball: { art: 'fireball', size: 0.72, arc: 0.1, spin: 0 }, cannonball: { art: 'cannonball', size: 0.44, arc: 0.3, spin: 9 },
  magic: { art: 'magic', size: 0.44, arc: 0.06, spin: 8 }, leaf: { art: 'leafDart', size: 0.46, arc: 0.1, spin: 0 },
  bone: { art: 'bone', size: 0.42, arc: 0.12, spin: 14 }, rune: { art: 'runeShot', size: 0.46, arc: 0.1, spin: 3 },
};
interface Shot { id: EntityId; kind: ProjectileKind; x: number; y: number; splash: number; mark: number; trail: number }
export interface FlagView { id: EntityId; x: number; y: number; w: number; tall: number; ref: SpriteRef; t: number; gold: number; bump: number; mark: number; onScreen: boolean }

export class Objects {
  readonly flags = new Map<EntityId, FlagView>();
  private readonly shots = new Map<EntityId, Shot>();
  private readonly deposit: SpriteRef;
  private readonly flagRef: Record<FlagKind, SpriteRef>;
  private stamp = 0;
  private started = false;
  private readonly p = { x: 0, y: 0, h: 0 };
  /** Gisements mis en avant pendant le placement d'un comptoir. */
  showDeposits = false;

  constructor(c: Ctx) {
    this.deposit = c.lib.get('d/deposit');
    this.flagRef = { attack: c.lib.get('d/flag_attack'), explore: c.lib.get('d/flag_explore'), defend: c.lib.get('d/flag_defend') };
  }

  draw(c: Ctx, fx: Effects): void {
    this.stamp++;
    this.drawDeposits(c);
    for (const f of c.sim.state.flags) if (c.reveal || isMine(c, f.owner)) this.drawFlag(c, f);
    for (const v of this.flags.values()) if (v.mark !== this.stamp) this.flags.delete(v.id);
    this.drawShots(c, fx);
    this.started = true;
  }

  private drawDeposits(c: Ctx): void {
    const L = c.stand, w = SPRITES['d/deposit']!.width * 0.98;
    for (let i = 0; i < c.map.deposits.length; i++) {
      const q = c.map.deposits[i]!, x = q.x + 1, y = q.y + 1;
      if (!c.cam.sees(x, y, w, w) || !c.fog.anyExplored(q.x, q.y, 2) || c.decor.blocked[q.y * c.map.w + q.x]) continue;
      if (this.showDeposits) {
        const k = 0.5 + 0.5 * Math.sin(c.time * 4 + i);
        c.decals.put(DECAL.area, x, y, 1.9, 1.9, 0, 0.3, 0, 0.98, 0.78, 0.2, 0.75);
        c.decals.put(DECAL.ring, x, y, 1.5 + k * 0.12, 1.5 + k * 0.12, 0, 0.08, 1, 0.88, 0.65, 0.15, 1);
      }
      const d = L.d.reset();
      d.x = x + 0.3; d.y = y + 0.3; d.w = w; d.tall = w / this.deposit.aspect; d.fog = 1; d.bias = -0.3;
      L.put(this.deposit);
      // Un éclat de temps en temps attire l'œil.
      const t = (c.time * 0.45 + i * 0.37) % 1;
      if (t < 0.22 && c.fog.visible(x, y)) { const s = Math.sin((t / 0.22) * Math.PI) * 0.42; c.world.put(c.atlas.get('sparkle'), x + 0.5 + RIGHT.x * 0.3, y + 0.5 + RIGHT.y * 0.3, 0.75, s, s, t * 3, 0.5, 1, 1, 1, 1); }
    }
  }

  private drawFlag(c: Ctx, f: Flag): void {
    const ref = this.flagRef[f.kind];
    let v = this.flags.get(f.id);
    if (!v) { const spec = SPRITES[`d/flag_${f.kind}`]!; v = { id: f.id, x: f.x, y: f.y, w: spec.width * 1.25, tall: 0, ref, t: this.started ? 0 : 9, gold: f.gold, bump: 9, mark: 0, onScreen: false }; v.tall = v.w / ref.aspect; this.flags.set(f.id, v); }
    v.mark = this.stamp;
    v.t += c.dt; v.bump += c.dt;
    if (f.gold > v.gold) v.bump = 0;
    v.gold = f.gold;
    let x = f.x, y = f.y;
    const u = f.target ? c.sim.unit(f.target) : undefined, b = f.target && !u ? c.sim.building(f.target) : undefined;
    if (u) {
      // Aux pieds d'un petit monstre ; à côté et devant un géant, dont l'image cacherait la prime.
      const wide = SPRITES[`u/${u.type}`]?.width ?? 1, side = wide > 1.6 ? wide * 0.46 * c.unitScale : 0.45, front = wide > 1.6 ? 0.7 : 0;
      x = u.px + (u.x - u.px) * c.alpha - RIGHT.x * side - AWAY.x * front; y = u.py + (u.y - u.py) * c.alpha - RIGHT.y * side - AWAY.y * front;
    }
    // Sur un bâtiment, le drapeau se plante devant, sinon la façade le cacherait.
    else if (b) { const s = c.sim.buildingDef(b).size; x = b.x + s / 2 + s * 0.36; y = b.y + s * 0.92; }
    v.x = x; v.y = y;
    const k = c.unitScale, w = v.w * k, tall = v.tall * k;
    v.onScreen = c.cam.sees(x, y, w, tall);
    if (!v.onScreen) return;
    const col = colorOf(c, f.owner), focus = c.selection === f.id || c.hover === f.id;
    if (focus && f.kind !== 'attack') { const r = f.kind === 'explore' ? RULES.exploreRadius : RULES.defendRadius; c.decals.put(DECAL.dashes, x, y, r, r, 0, 0.06, c.time * 0.15, col[0], col[1], col[2], 1); }
    const fall = easeOutBounce(clamp01(v.t / 0.5));
    const d = c.stand.d.reset();
    d.x = x; d.y = y; d.h = (1 - fall) * 2.4; d.w = w; d.tall = tall; d.bias = 0.25;
    d.roll = Math.sin(c.time * 1.9 + f.id) * 0.035 + (v.bump < 0.6 ? Math.sin(v.bump * 24) * 0.14 * (0.6 - v.bump) : 0); d.sway = 0.03;
    d.r = col[0]; d.g = col[1]; d.b = col[2]; d.fog = 2; d.flash = focus ? 0.1 : v.bump < 0.2 ? 0.4 : 0;
    c.stand.put(ref);
    cardPoint(c, x, y, 0, tall * (ref.ay - c.shapes.bounds(ref).top), this.p);
    drawNumber(c, this.p.x, this.p.y, this.p.h + d.h, 0.62, (focus ? 19 : 16) * (v.bump < 0.3 ? 1.25 : 1), f.gold, false, true, GOLD_COLOR, 1);
  }

  private drawShots(c: Ctx, fx: Effects): void {
    const s = c.sim.state;
    for (const p of s.projectiles) {
      const def = SHOT[p.kind];
      let v = this.shots.get(p.id);
      if (!v) { v = { id: p.id, kind: p.kind, x: p.tx, y: p.ty, splash: p.splash, mark: 0, trail: 0 }; this.shots.set(p.id, v); }
      v.mark = this.stamp; v.x = p.tx; v.y = p.ty;
      const t = clamp01((c.now - p.firedAt) / Math.max(1, p.hitsAt - p.firedAt));
      const x = p.x + (p.tx - p.x) * t, y = p.y + (p.ty - p.y) * t;
      if (!(c.reveal || c.fog.visible(x, y)) || !c.cam.sees(x, y, 0.5, 3)) continue;
      const dist = Math.hypot(p.tx - p.x, p.ty - p.y), arc = dist * def.arc;
      const h = 0.75 - 0.2 * t + 4 * arc * t * (1 - t), vh = -0.2 + 4 * arc * (1 - 2 * t);
      // Angle à l'écran : projection de la vitesse sur la droite et le haut de la caméra.
      const vx = p.tx - p.x, vy = p.ty - p.y, sx = vx * RIGHT.x + vy * RIGHT.y, sy = vx * c.cam.upX + vy * c.cam.upZ + vh * c.cam.upY;
      const rot = def.spin ? c.time * def.spin : Math.atan2(-sy, sx);
      c.world.put(c.atlas.get(def.art), x, y, h, def.size, def.size, rot, 0.25, 1, 1, 1, 1);
      c.decals.put(DECAL.blot, x + 0.1, y - 0.1, 0.13, 0.13, 0, 0, 0, 0.17, 0.13, 0.09, 0.3);
      v.trail += c.dt;
      if (v.trail > 0.045 && (p.kind === 'fireball' || p.kind === 'cannonball' || p.kind === 'magic' || p.kind === 'rune')) {
        v.trail = 0;
        const e = fx.at(c, x, y, h);
        e.size = p.kind === 'magic' || p.kind === 'rune' ? 0.17 : 0.26; e.life = 0.4; e.grow = p.kind === 'cannonball' ? 1.6 : 0.6; e.up = 0.3; e.floor = false; e.bias = 0;
        c.parts.emit(p.kind === 'fireball' ? 'flame' : p.kind === 'cannonball' ? 'puff' : 'sparkle', 1);
      }
    }
    for (const v of this.shots.values()) {
      if (v.mark === this.stamp) continue;
      this.shots.delete(v.id);
      if (!(c.reveal || c.fog.visible(v.x, v.y)) || !c.cam.sees(v.x, v.y, 1, 1)) continue;
      if (v.kind === 'cannonball' || v.kind === 'fireball') { fx.boom(c, v.x, v.y, Math.max(0.7, v.splash), v.kind === 'fireball'); if (v.splash > 1.2) fx.word(c, 'boom', v.x + AWAY.x * 0.5, v.y + AWAY.y * 0.5, 1.1, 0.8); }
    }
  }
}
