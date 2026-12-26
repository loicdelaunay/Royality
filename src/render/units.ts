/** Marionnettes : chaque unité est une carte qui sautille, bascule, frappe et tombe. */
import { SPRITES } from '../assets/catalog.ts';
import type { SpriteRef } from '../assets/library.ts';
import { UNITS } from '../sim/content/index.ts';
import { Terrain, type EffectKind, type EntityId, type RaceId, type Slot, type Unit, type UnitDef, type UnitTypeId } from '../sim/types.ts';
import { AWAY, RIGHT } from './camera.ts';
import { cardPoint, colorOf, isMine, type Ctx } from './ctx.ts';
import { FOCUS_MAX } from './cutouts.ts';
import { BAR, WAX } from './fx/bars.ts';
import { blankShell, BlankTrail, shavings } from './fx/blank.ts';
import { DECAL } from './fx/decals.ts';
import { InkField, shell } from './fx/ink.ts';
import { shares } from './fx/quests.ts';
import { TOP } from './labels.ts';
import type { Relics } from './fx/relics.ts';
import { LEAP, stomp, TOPPLE } from './fx/titanFx.ts';
import { lang, t } from '../i18n/index.ts';
import { clamp01, damp, easeOutBack, easeOutBounce, hash2, lerp, TAU, wobble, type RGB } from './util.ts';

/** Le jeton est un peu vers le fond : les pieds se posent en son milieu. */
export const FOOT = 0.12;

export interface UnitView {
  id: EntityId; type: UnitTypeId; owner: Slot; def: UnitDef;
  /** Racine de la clé de traduction. */
  label: string;
  ref: SpriteRef; atk: SpriteRef; w: number; tall: number;
  /** Hauteur du sommet du dessin au-dessus de l'ancrage, en tuiles. */
  top: number;
  /** Milieu du dessin, à droite de l'ancrage quand il regarde à droite, en tuiles. */
  mid: number;
  hover: number;                  // hauteur de vol
  weight: number;                 // 1 = léger, 0.4 = géant
  x: number; y: number; h: number; // position affichée
  phase: number; speed: number; flip: number;
  attack: number; dirX: number; dirY: number; ranged: boolean;
  cast: number; hit: number; born: number;
  vis: number;                    // fondu d'apparition dans le brouillard
  mark: number; onScreen: boolean;
  ink: boolean;
  blank: boolean;
  /** Race d'un colosse, null pour tous les autres. */
  titan: RaceId | null;
  /** Bête ou colosse : nom et grande barre de vie, entrée en scène. */
  grand: boolean;
  /** s depuis l'entrée en scène ; 9 = rien à montrer. */
  enter: number;
  /** Chemin fait depuis la dernière flaque, en tuiles. */
  drip: number;
  /** Carapace d'encre ou de gomme, 0..1. */
  shell: number;
  /** Colosse au réveil : le monument d'où il saute. */
  fromX: number; fromY: number;
}
interface Fallen { v: UnitView; t: number; face: number; puffed: boolean }

const FLYING: Record<UnitTypeId, number> = { mon_dragon: 1.1, undead_banshee: 0.28, leg_owl: 0.3, ink_quill: 0.2, sum_whelp: 0.3 };
/** Durée d'une entrée en scène : la bête tombe du ciel, le Pâté sort de sa flaque, le colosse saute de son monument. */
const ENTER = 1.5, LAND = 0.42, WAKE = LEAP + 0.75;
export const isGrand = (type: UnitTypeId): boolean => type.startsWith('leg_') || type === 'ink_boss' || type === 'blank_boss' || UNITS[type]?.titan === true;
const entering = (v: UnitView): boolean => v.enter < (v.titan ? WAKE : ENTER);
/** Au plus deux états affichés au-dessus d'une tête, les plus importants d'abord. */
const STATUS_ORDER: readonly EffectKind[] = ['stun', 'fear', 'rage', 'bless', 'curse', 'shield', 'haste', 'slow', 'dot', 'regen'];

/** Chute d'un colosse : il vacille d'un côté, de l'autre, puis s'abat et rebondit à peine. */
export function topple(t: number): number {
  const p = clamp01(t / (TOPPLE * 0.8));
  if (p < 1) return p < 0.45 ? Math.sin((p / 0.45) * TAU) * -0.06 : ((p - 0.45) / 0.55) ** 3;
  return 1 - Math.abs(Math.sin((t - TOPPLE * 0.8) * 13)) * 0.05 * Math.exp(-(t - TOPPLE * 0.8) * 6);
}

export class Units {
  readonly views = new Map<EntityId, UnitView>();
  private readonly fallen: Fallen[] = [];
  private readonly bones: SpriteRef;
  readonly ink = new InkField();
  readonly blank = new BlankTrail();
  /** Bêtes annoncées par la sim, dont la carte n'existe pas encore. */
  private readonly arriving = new Map<EntityId, { x: number; y: number } | null>();
  private readonly relics: Relics;
  private stamp = 0;
  private started = false;
  private readonly p = { x: 0, y: 0, h: 0 };
  private readonly s = { x: 0, y: 0 };
  /** Points à dégager derrière les arbres, lus par le shader du décor. */
  readonly focus = new Float32Array(FOCUS_MAX * 4);
  private focusN = 0;

  constructor(c: Ctx, relics: Relics) { this.bones = c.lib.get('d/bones'); this.relics = relics; }

  /** Une bête légendaire vient d'apparaître : sa première image sera une entrée en scène. `from` : le monument d'un colosse. */
  arrive(id: EntityId, from: { x: number; y: number } | null = null): void { this.arriving.set(id, from); }

  attacked(c: Ctx, src: EntityId, dst: EntityId, ranged: boolean): void {
    const v = this.views.get(src);
    if (!v) return;
    const t = c.sim.unit(dst), b = t ? undefined : c.sim.building(dst);
    const size = b ? c.sim.buildingDef(b).size / 2 : 0;
    const dx = (t ? t.x : b ? b.x + size : v.x) - v.x, dy = (t ? t.y : b ? b.y + size : v.y) - v.y, l = Math.hypot(dx, dy) || 1;
    v.attack = 0; v.dirX = dx / l; v.dirY = dy / l; v.ranged = ranged;
  }
  casting(id: EntityId): void { const v = this.views.get(id); if (v) v.cast = 0; }
  hit(id: EntityId): void { const v = this.views.get(id); if (v) v.hit = 0; }

  died(c: Ctx, id: EntityId, face: number): UnitView | null {
    const v = this.views.get(id);
    if (!v) return null;
    this.views.delete(id);
    if (v.vis < 0.2 || !(c.reveal || isMine(c, v.owner) || c.fog.visible(v.x, v.y))) return null;
    if (this.fallen.length >= 40) this.fallen.shift();
    this.fallen.push({ v, t: 0, face, puffed: false });
    return v;
  }

  draw(c: Ctx): void {
    const s = c.sim.state, a = c.alpha, dt = c.dt, L = c.people, d = L.d;
    this.stamp++;
    this.focusN = 0;
    for (let i = 0; i < s.units.length; i++) {
      const u = s.units[i]!;
      let v = this.views.get(u.id);
      if (u.inside > 0) { if (v) { v.mark = this.stamp; v.born = 0; v.vis = 0; v.x = u.x; v.y = u.y; } continue; }
      const mine = isMine(c, u.owner);
      const seen = c.reveal || mine || c.fog.visible(u.x, u.y);
      if (!v) {
        if (!seen) continue;
        v = this.create(c, u);
        if (!this.started) v.born = 9;
        this.views.set(u.id, v);
      }
      v.mark = this.stamp;
      v.vis = clamp01(v.vis + (seen ? dt : -dt) * 5);
      if (v.vis <= 0) { v.onScreen = false; v.x = u.x; v.y = u.y; continue; }
      // Interpolation entre deux ticks ; un grand saut est une téléportation, pas une course.
      const dx = u.x - u.px, dy = u.y - u.py, jump = dx * dx + dy * dy > 4;
      v.x = jump ? u.x : u.px + dx * a; v.y = jump ? u.y : u.py + dy * a;
      const speed = jump ? 0 : Math.sqrt(dx * dx + dy * dy) * 10;
      v.speed = lerp(v.speed, speed, damp(12, dt));
      const beat = Math.floor(v.phase / Math.PI);
      v.phase += dt * v.speed * 5.4 * (0.55 + 0.45 * v.weight) * (v.titan ? 0.62 : 1);
      v.flip = lerp(v.flip, u.face < 0 ? -1 : 1, damp(18, dt));
      v.attack += dt; v.cast += dt; v.hit += dt; v.born += dt; v.enter += dt;
      const k = c.unitScale, w = v.w * k, tall = v.tall * k;
      v.onScreen = c.cam.sees(v.x, v.y, w, tall + v.hover + 0.5);
      if (v.ink && (v.drip += v.speed * dt) > (v.grand ? 1.1 : 0.8)) { v.drip = 0; this.ink.leave(v.x, v.y, v.w * (v.grand ? 0.3 : 0.27), v.grand ? 12 : 5); }
      if (v.blank && (v.drip += v.speed * dt) > (v.grand ? 0.7 : 0.45)) {
        v.drip = 0;
        // La Grande Gomme laisse une route blanche derrière elle, une Gomme un sentier ; les pelures volent.
        if (v.grand) this.blank.leave(v.x, v.y, v.w * 0.3, 26); else if (v.type === 'blank_eraser') this.blank.leave(v.x, v.y, 0.36, 6);
        if (v.onScreen && v.vis > 0.5) shavings(c, v.x, v.y, 0.3, v.grand ? 4 : 1);
      }
      if (!v.onScreen) continue;
      if (v.titan && v.speed > 0.35 && !entering(v) && Math.floor(v.phase / Math.PI) !== beat && v.vis > 0.5) stomp(c, v.x, v.y, beat % 2 ? 1 : -1, v.titan);
      this.pose(c, v, u, w, tall);
      L.put(v.attack > 0.05 && v.attack < 0.42 ? v.atk : v.ref);
      this.extras(c, v, u, w, tall, mine);
    }
    this.started = true;
    this.arriving.clear();
    for (const v of this.views.values()) if (v.mark !== this.stamp) this.views.delete(v.id);
    this.drawFallen(c);
    for (const b of s.corpses) {
      // Le Blanc ne laisse pas d'os.
      if (s.tick - b.at < 16 || b.type.startsWith('blank_') || !(c.reveal || c.fog.visible(b.x, b.y)) || !c.cam.sees(b.x, b.y, 0.6, 0.6)) continue;
      const age = (s.tick - b.at) / 10;
      d.reset();
      d.x = b.x; d.y = b.y; d.w = 0.62; d.tall = 0.62 / this.bones.aspect; d.sy = clamp01((age - 1.6) * 3) * clamp01((30 - age) / 2); d.mirror = hash2(b.at, Math.floor(b.x * 8), 2) < 0.5;
      if (d.sy > 0.02) L.put(this.bones);
    }
    const f = this.focus;
    for (let i = this.focusN; i < FOCUS_MAX; i++) f[i * 4 + 3] = 0;
  }

  /** Remplit la découpe courante : position, saut, bascule, élan. */
  private pose(c: Ctx, v: UnitView, u: Unit, w: number, tall: number): void {
    const d = c.people.d.reset(), col = colorOf(c, v.owner);
    const run = clamp01(v.speed / 1.6), size = Math.min(1.6, w / 1.25);
    const side = v.flip < 0 ? -1 : 1;
    let hop = Math.abs(Math.sin(v.phase)) * 0.15 * run * size * (0.4 + 0.6 * v.weight);
    let roll = Math.sin(v.phase) * 0.12 * run * (0.45 + 0.55 * v.weight) + side * 0.05 * run;
    let sy = 1 + 0.018 * Math.sin(c.time * 2.3 + v.id), ox = 0, oy = 0;
    if (v.type === 'mon_slime') { sy = 1 + 0.17 * Math.sin(v.phase * 1.2 + c.time * 2.5); hop *= 1.7; roll *= 0.3; }
    if (v.type === 'ink_blot') { sy = 1 + 0.12 * Math.sin(v.phase * 1.3 + c.time * 3 + v.id); hop *= 1.3; roll *= 0.4; }
    // Le Pâté ondule de tout son poids, même à l'arrêt.
    if (v.type === 'ink_boss') { sy = 1 + 0.045 * Math.sin(c.time * 1.9) + 0.03 * Math.sin(v.phase * 2 + c.time * 3.7); roll = 0.03 * Math.sin(c.time * 1.3); hop = 0; }
    if (v.blank) {
      const rub = Math.sin(c.time * (v.grand ? 2.4 : 9) + v.id) * run;
      if (v.type === 'blank_crumb') { hop *= 1.5; roll = side * (0.12 * run + 0.42 * run * Math.sin(v.phase * 1.4)); sy = 1 + 0.06 * Math.sin(c.time * 3 + v.id); }
      else if (v.type === 'blank_brush') { hop *= 2.3; roll += 0.09 * Math.sin(c.time * 2.6 + v.id); }
      // Une gomme n'avance pas, elle frotte.
      else { hop = 0; ox = RIGHT.x * rub * (v.grand ? 0.2 : 0.09); oy = RIGHT.y * rub * (v.grand ? 0.2 : 0.09); roll = rub * (v.grand ? 0.045 : 0.09); if (v.grand) sy = 1 + 0.02 * Math.sin(c.time * 1.4); }
    }
    if (v.hover > 0) { hop = Math.sin(c.time * 2.1 + v.id) * 0.09; roll = Math.sin(c.time * 1.7 + v.id) * 0.05 + side * run * 0.09; }
    if (v.attack < 0.46) {
      const t = v.attack;
      // Élan en arrière, coup, puis retour ; pour un tir, le recul suit le départ.
      const p = v.ranged
        ? (t < 0.08 ? (t / 0.08) * 0.25 : -0.5 * Math.exp(-(t - 0.08) * 11))
        : t < 0.09 ? -0.45 * (t / 0.09) : t < 0.17 ? lerp(-0.45, 1, (t - 0.09) / 0.08) : 1 - clamp01((t - 0.17) / 0.29);
      const reach = (v.ranged ? 0.2 : 0.36) * size;
      ox += v.dirX * p * reach; oy += v.dirY * p * reach;
      const screen = v.dirX * RIGHT.x + v.dirY * RIGHT.y;
      roll += p * 0.3 * (Math.abs(screen) > 0.2 ? Math.sign(screen) : side);
      hop += Math.max(0, p) * 0.05;
    }
    if (v.cast < 0.5) { const s = Math.sin(clamp01(v.cast / 0.5) * Math.PI); sy *= 1 + (v.grand ? 0.1 : 0.24) * s; hop += 0.12 * s; }
    if (v.hit < 0.35) roll += wobble(v.hit, 40, 10) * 0.16 * -side;
    const born = entering(v) ? 1 : clamp01(v.born / 0.42);
    let fall = 0, wide = 1;
    if (v.titan && entering(v)) {
      // Plié dans son monument, il se redresse, saute, et s'écrase de tout son poids.
      const p = clamp01(v.enter / LEAP), q = p * p * (3 - 2 * p);
      ox = (v.fromX - v.x) * (1 - q); oy = (v.fromY - v.y) * (1 - q);
      if (p < 1) { fall = Math.sin(clamp01((p - 0.12) / 0.88) * Math.PI) * 4.2; sy = 0.25 + 0.85 * easeOutBack(clamp01(p / 0.45), 1.6); roll = Math.sin(p * 7) * 0.12 * (1 - p); hop = 0; } else { const w = wobble(v.enter - LEAP, 17, 5); sy *= 1 - w * 0.34; wide = 1 + w * 0.28; }
    } else if (v.enter < ENTER) {
      if (v.ink || v.blank) { const p = clamp01(v.enter / ENTER); sy *= 0.05 + 0.95 * easeOutBack(p, 2.2); wide = 1 + (1 - p) * 0.5; } else {
        const p = clamp01(v.enter / LAND);
        fall = (1 - p * p) * 9;
        if (p >= 1) { const q = wobble(v.enter - LAND, 19, 5.5); sy *= 1 - q * 0.3; wide = 1 + q * 0.25; }
      }
    }
    d.x = v.x + ox; d.y = v.y + oy; d.h = v.hover + hop + fall;
    v.h = d.h;
    d.w = w; d.tall = tall;
    d.bias = (v.id % 29) * 0.0035;
    d.mirror = v.flip < 0;
    // Demi-tour : la carte pivote sur son axe.
    d.sx = Math.max(0.12, Math.abs(v.flip)) * (2 - sy > 0.6 ? Math.min(1.4, 2 - sy) : 0.6) * wide;
    d.sy = sy * (born < 1 ? 0.12 + 0.88 * easeOutBack(born) : 1);
    d.roll = roll; d.lean = born < 1 ? (1 - easeOutBack(born)) * 0.8 : 0;
    d.r = col[0]; d.g = col[1]; d.b = col[2];
    d.flash = v.hit < 0.15 ? 1 - v.hit / 0.15 : v.cast < 0.3 ? 0.3 * (1 - v.cast / 0.3) : c.selection === v.id || c.hover === v.id ? 0.06 : 0;
    d.opacity = v.vis;
    d.fog = isMine(c, v.owner) ? 2 : 0;
    // Un géant dépasse toujours de ce qui le cache : inutile de le deviner au travers.
    d.sway = v.w > 2 ? -1 : 0;
    for (const e of u.effects) if (e.kind === 'cloak') d.opacity = Math.min(d.opacity, 0.5);
  }

  /** Jeton de couleur, barre de vie, états, sacoche. */
  private extras(c: Ctx, v: UnitView, u: Unit, w: number, tall: number, mine: boolean): void {
    const col = colorOf(c, v.owner), sel = c.selection === v.id, hov = c.hover === v.id, focus = sel || hov, hero = u.hero;
    const r = Math.min(1.15, 0.12 + w * 0.22) * v.vis;
    if (v.owner >= 0 && !(v.titan && v.enter < LEAP)) c.decals.put(DECAL.pawn, v.x + AWAY.x * FOOT, v.y + AWAY.y * FOOT, r, r, 0, 0, 0, col[0], col[1], col[2], 1);
    if (hero && v.vis > 0.5) this.relics.carried(c, v.id, u, v.x, v.y, v.h, w, tall, v.flip);
    if (v.type === 'ink_boss' || v.type === 'blank_boss') {
      const safe = (c.sim.state.scenario?.vars[`immune.${v.id}`] ?? 0) > 0 && v.enter > ENTER;
      v.shell = clamp01(v.shell + (safe ? c.dt : -c.dt) * 1.8);
      (v.blank ? blankShell : shell)(c, v.x, v.y, w, tall, v.shell);
    }
    if (v.vis < 0.6) return;
    const px = 1 / c.cam.worldPerPxAt(v.x, v.y);
    const topH = v.top * c.unitScale;
    cardPoint(c, v.x, v.y, v.grand ? (v.flip < 0 ? -v.mid : v.mid) * c.unitScale : 0, topH, this.p);
    this.p.h += v.hover + (v.h - v.hover) * 0.4;
    const hurt = u.hp < u.maxHp - 0.5;
    if (v.grand) {
      // Une bête ou un colosse se présente : son nom, sa grande barre, et la part de chacun.
      const landed = v.titan ? LEAP : LAND, tint = v.titan ? col : WAX;
      if (v.enter < landed) return;
      const bw = Math.max(118, Math.min(250, w * px * 0.95)), key = `${v.label}${v.id}${lang.peek()}`;
      // Du bas vers le haut : barre, parts, nom. Tête coupée par le bord de l'écran, tout redescend ensemble sous l'interface.
      const y = c.cam.groundToScreen(this.p.x, this.p.y, this.p.h, this.s).y, bar = Math.max(y - 11, TOP + 44), up = y - bar;
      c.bars.put(this.p.x, this.p.y, this.p.h, up, bw, 11, clamp01(u.hp / u.maxHp), BAR.boss, tint[0], tint[1], tint[2], hero?.level ?? 0);
      shares(c, v.id, this.p.x, this.p.y, this.p.h, up + 11, bw * 0.9);
      c.labels.put('name', key, v.titan && hero ? hero.name : this.nameOf(v), '', c.cam, this.p.x, this.p.y, this.p.h, -up - 18, entering(v) ? 1 + 0.35 * wobble(v.enter - landed, 16, 5) : 1);
    } else if (hurt || focus) {
      const bw = Math.max(20, Math.min(74, w * px * 0.52)), bh = Math.max(3.6, Math.min(6.5, bw * 0.13));
      c.bars.put(this.p.x, this.p.y, this.p.h, -5, bw, bh, clamp01(u.hp / u.maxHp), BAR.life, col[0], col[1], col[2], hero && (focus || px > 26) ? hero.level : 0);
    } else if (hero && hero.level > 1 && px > 34) {
      c.bars.put(this.p.x, this.p.y, this.p.h, -10, 0, 5, 0, BAR.none, col[0], col[1], col[2], hero.level);
    }
    if (v.def.role === 'collector' && u.gold > 0) {
      const s = 0.3 + Math.min(0.2, u.gold / 900);
      c.world.put(c.atlas.get('coin'), this.p.x, this.p.y, this.p.h + 0.22 + Math.sin(c.time * 4 + v.id) * 0.04, s * Math.cos(c.time * 2.2 + v.id), s, 0, 0.1, 1, 1, 1, 1);
    }
    if (u.effects.length) this.status(c, v, u, w, tall);
    if ((sel || hov || (mine && hero)) && this.focusN < FOCUS_MAX && (focus || this.hidden(c, v))) {
      const o = this.focusN++ * 4, f = this.focus;
      f[o] = v.x; f[o + 1] = v.y; f[o + 2] = w * 0.3; f[o + 3] = 1;
    }
  }
  private readonly names = new Map<string, string>();
  private nameOf(v: UnitView): string {
    const k = `${lang.peek()}${v.label}`;
    let n = this.names.get(k);
    if (n === undefined) { n = t(`${v.label}.name`); this.names.set(k, n); }
    return n;
  }
  private hidden(c: Ctx, v: UnitView): boolean {
    const m = c.map, x = Math.floor(v.x), y = Math.floor(v.y);
    for (let k = 1; k <= 2; k++) if (x + k < m.w && y + k < m.h && m.terrain[(y + k) * m.w + x + k] === Terrain.Forest) return true;
    return false;
  }

  private status(c: Ctx, v: UnitView, u: Unit, w: number, tall: number): void {
    const A = c.atlas, W = c.world, t = c.time, { x, y, h } = this.p;
    let shown = 0;
    for (const e of u.effects) if (e.kind === 'root' && e.until > c.now) {
      W.put(A.get('bramble'), v.x + RIGHT.x * -w * 0.2 + 0.06, v.y - RIGHT.y * w * 0.2 + 0.06, 0.24, 0.55, 0.62, 0, 0.35, 1, 1, 1, 1);
      W.put(A.get('bramble2'), v.x + RIGHT.x * w * 0.2 + 0.06, v.y + RIGHT.y * w * 0.2 + 0.06, 0.24, 0.55, 0.62, 0, 0.35, 1, 1, 1, 1);
      break;
    }
    for (const kind of STATUS_ORDER) {
      let on = false;
      for (const e of u.effects) if (e.kind === kind && e.until > c.now) { on = true; break; }
      if (!on) continue;
      const side = shown === 0 ? 0 : 0.3;
      switch (kind) {
        case 'stun': for (let i = 0; i < 3; i++) { const a = t * 4 + (i * TAU) / 3; W.put(A.get('star'), x + RIGHT.x * Math.cos(a) * 0.3, y + RIGHT.y * Math.cos(a) * 0.3, h + 0.06 + Math.sin(a) * 0.09, 0.22, 0.22, a, Math.sin(a) < 0 ? 0.4 : -0.2, 1, 1, 1, 1); } break;
        case 'fear': W.put(A.get('bang'), x, y, h + 0.2, 0.32, 0.36, Math.sin(t * 30) * 0.2, 0.2, 1, 1, 1, 1); break;
        case 'rage': W.put(A.get('anger'), x + RIGHT.x * w * 0.2, y + RIGHT.y * w * 0.2, h - 0.04, 0.3 + 0.05 * Math.sin(t * 9), 0.3 + 0.05 * Math.sin(t * 9), 0, 0.3, 1, 1, 1, 1); break;
        case 'bless': W.put(A.get('halo'), x, y, h + 0.03 + Math.sin(t * 3) * 0.03, 0.5, 0.42, 0, 0.2, 1, 1, 1, 1); break;
        case 'curse': W.put(A.get('rune1'), x + RIGHT.x * side, y + RIGHT.y * side, h + 0.2, 0.32, 0.32, Math.sin(t * 2) * 0.3, 0.2, 0.75, 0.9, 0.78, 1); break;
        case 'shield': { const a = t * 2.4; W.put(A.get('shield'), v.x + RIGHT.x * Math.cos(a) * w * 0.42, v.y + RIGHT.y * Math.cos(a) * w * 0.42, v.h + tall * 0.42, 0.3, 0.34, 0, Math.sin(a) > 0 ? 0.6 : -0.6, 1, 1, 1, 1); break; }
        case 'haste': if (v.speed > 0.6 && Math.random() < c.dt * 9) { const q = c.parts.e.reset(); q.x = v.x; q.y = v.y; q.h = 0.25; q.size = 0.24; q.life = 0.45; q.up = 0.2; q.spin = 4; c.parts.emit('curl', 1); } break;
        case 'slow': W.put(A.get('flake'), x + RIGHT.x * side, y + RIGHT.y * side, h + 0.16, 0.26, 0.26, t, 0.2, 1, 1, 1, 1); break;
        case 'dot': W.put(A.get('drop'), x + RIGHT.x * side, y + RIGHT.y * side, h + 0.14 - (t * 0.6 % 0.2), 0.22, 0.24, 0, 0.2, 1, 1, 1, 1); break;
        case 'regen': if (Math.random() < c.dt * 2.2) { const q = c.parts.e.reset(); q.x = v.x; q.y = v.y; q.h = 0.5; q.spread = 0.2; q.up = 0.7; q.size = 0.2; q.life = 0.9; q.rotVar = 0.5; q.floor = false; c.parts.emit('plus', 1); } break;
        default: break;
      }
      if (++shown >= 2) break;
    }
  }

  private drawFallen(c: Ctx): void {
    const d = c.people.d;
    for (let i = 0; i < this.fallen.length; i++) {
      const f = this.fallen[i]!, v = f.v;
      f.t += c.dt;
      // Un colosse reste longtemps couché ; la Grande Gomme s'use jusqu'au bout.
      const slow = v.titan !== null, end = slow ? 5.6 : v.blank && v.grand ? 2.7 : 2.3;
      if (f.t > end) { this.fallen.splice(i--, 1); continue; }
      if (f.t > 0.3 && !f.puffed && !slow) {
        f.puffed = true;
        const e = c.parts.e.reset();
        e.x = v.x; e.y = v.y; e.h = 0.08; e.spread = 0.3; e.speed = 0.8; e.up = 0.4; e.drag = 2; e.size = 0.24; e.grow = 1.6; e.life = 0.6;
        if (v.ink) this.ink.leave(v.x, v.y, v.w * 0.42, v.grand ? 25 : 8); else if (v.blank) this.blank.leave(v.x, v.y, v.w * 0.36, v.grand ? 14 : 6); else c.parts.emit('puffWhite', v.w > 2 ? 9 : 4);
      }
      if (!c.cam.sees(v.x, v.y, v.w, v.tall)) continue;
      const col: RGB = colorOf(c, v.owner), drop = slow ? topple(f.t) : easeOutBounce(clamp01(f.t / 0.42)), side = f.face < 0 ? 1 : -1;
      d.reset();
      d.x = v.x; d.y = v.y; d.h = v.hover * (1 - clamp01(f.t / 0.35)); d.w = v.w * c.unitScale; d.tall = v.tall * c.unitScale;
      d.mirror = f.face < 0;
      // Raide comme une carte : bascule de côté puis repose à plat.
      // L'encre ne tombe pas : elle fond sur place, puis il n'en reste que la flaque.
      if (v.ink) { const m = clamp01(f.t / (v.grand ? 1.5 : 0.5)), q = m * m; d.sy = Math.max(0.04, 1 - q); d.sx = 1 + 0.65 * q; d.roll = v.grand ? Math.sin(f.t * 22) * 0.04 * (1 - m) : 0; if (m >= 1) continue; }
      // Une gomme se frotte jusqu'à n'être plus que copeaux.
      else if (v.blank) { const m = clamp01(f.t / (v.grand ? 2.6 : 0.55)), k = Math.sin(f.t * (v.grand ? 24 : 34)) * (v.grand ? 0.28 : 0.1) * (1 - m); d.sy = Math.max(0.03, 1 - m); d.x += RIGHT.x * k; d.y += RIGHT.y * k; d.roll = k * 0.25; if (m >= 1) continue; } else { d.roll = side * drop * 1.38; d.lean = drop * 0.92; }
      d.flash = f.t < 0.12 ? 1 - f.t / 0.12 : 0;
      d.r = col[0]; d.g = col[1]; d.b = col[2];
      d.dissolve = slow ? clamp01((f.t - 3.9) / 1.6) : clamp01((f.t - 1.15) / 1.1);
      d.bias = -0.05; d.sway = -1;
      c.people.put(v.ref);
    }
  }

  /** Après une resynchronisation, on garde les poses mais plus rien d'autre n'est supposé vrai. */
  resync(): void { for (const v of this.views.values()) { v.attack = v.cast = v.hit = v.enter = 9; } this.ink.clear(); this.blank.clear(); this.arriving.clear(); }

  private create(c: Ctx, u: Unit): UnitView {
    const from = this.arriving.get(u.id), id = `u/${u.type}`, def = UNITS[u.type]!, ref = c.lib.get(id), w = SPRITES[id]?.width ?? 1, b = c.shapes.bounds(ref);
    return {
      id: u.id, type: u.type, owner: u.owner, def, label: `unit.${u.type}`, ref, atk: def.attack ? c.lib.get(`${id}_atk`) : ref, w, tall: w / ref.aspect, top: (w / ref.aspect) * (ref.ay - b.top), mid: w * ((b.left + b.right) / 2 - ref.ax),
      hover: FLYING[u.type] ?? 0, weight: def.radius >= 0.6 ? 0.25 : def.radius >= 0.4 ? 0.7 : 1,
      x: u.x, y: u.y, h: 0, phase: hash2(u.id, 1, 4) * TAU, speed: 0, flip: u.face < 0 ? -1 : 1,
      attack: 9, dirX: 0, dirY: 0, ranged: false, cast: 9, hit: 9, born: 0, vis: 0.01, mark: 0, onScreen: false,
      ink: u.type.startsWith('ink_'), blank: u.type.startsWith('blank_'), titan: def.titan ? def.race : null, grand: isGrand(u.type), enter: this.arriving.has(u.id) ? 0 : 9, drip: 0, shell: 0, fromX: from?.x ?? u.x, fromY: from?.y ?? u.y,
    };
  }
}
