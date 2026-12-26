/** Bâtiments en livre pop-up : dépliage, chantier, dégâts, écroulement, et mémoire des bâtiments ennemis déjà vus. */
import { buildingArt, SPRITES } from '../assets/catalog.ts';
import type { SpriteRef } from '../assets/library.ts';
import { BUILDINGS } from '../sim/content/index.ts';
import type { BiomeId, Building, BuildingDef, BuildingTypeId, EntityId, Slot } from '../sim/types.ts';
import type { ISim } from '../sim/api.ts';
import { AWAY, RIGHT } from './camera.ts';
import { cardPoint, colorOf, isMine, type Ctx } from './ctx.ts';
import { BAR, WAX } from './fx/bars.ts';
import { blankSheet } from './fx/blank.ts';
import { Chest } from './fx/chest.ts';
import { DECAL } from './fx/decals.ts';
import { ooze } from './fx/ink.ts';
import { shares } from './fx/quests.ts';
import { breath, rumble, stirring } from './fx/wonder.ts';
import { clamp01, damp, easeOutBack, easeOutBounce, hash2, hexRgb, lerp, wobble, type RGB } from './util.ts';

/** Avancée de l'image vers l'avant de l'emprise, en fraction de la taille du bâtiment. */
export const FRONT = 0.34;
/** Terre battue sous les bâtiments : plus foncée que le sol, le bord crème des façades s'y lit bien. */
const EARTH: Record<BiomeId, RGB> = { meadow: hexRgb('#a5815a'), snow: hexRgb('#8b8580'), desert: hexRgb('#a3714a'), swamp: hexRgb('#6c5a46') };

/** Secondes entre deux coups de marteau pendant une amélioration. */
const KNOCK = 0.55;
/** Feuille glissée sous le socle d'un bâtiment choisi ou survolé. */
export const PICKED: RGB = [0.90, 0.67, 0.19], POINTED: RGB = [0.95, 0.90, 0.78];

export interface BuildingView {
  id: EntityId; type: BuildingTypeId; owner: Slot;
  /** Racine de la clé de traduction. */
  label: string;
  x: number; y: number; size: number;
  level: number; hp: number; maxHp: number; progress: number;
  /** Impôt en attente du collecteur. */
  gold: number;
  def: BuildingDef; ref: SpriteRef; w: number; tall: number;
  /** Hauteur du sommet du dessin au-dessus de l'ancrage, en tuiles. */
  top: number;
  /** Milieu du dessin, à droite de l'ancrage, en tuiles : barres et repères s'y centrent. */
  mid: number;
  /** Point d'ancrage de l'image au sol. */
  ax: number; ay: number;
  /** Présent dans la sim au dernier relevé, et vu en ce moment. */
  mark: number; seen: boolean;
  shown: number;                  // avancée affichée du chantier, lissée
  open: number;                   // s depuis l'apparition
  bounce: number; hit: number; done: number;
  /** Amélioration en cours : avancée 0..1, ou -1 ; s depuis son début, puis depuis sa fin. */
  works: number; worksIn: number; worksOut: number;
  /** Monument : avancée du colosse qui s'y prépare, 0..1, ou -1. */
  stir: number;
  /** Dernier coup de marteau entendu : chacun fait voler ses éclats une seule fois. */
  knock: number;
  hurtAt: number;
  smoke: number;
  onScreen: boolean;
}
interface Fallen {
  ref: SpriteRef; owner: Slot; x: number; y: number; w: number; tall: number; size: number; t: number; dust: boolean;
  /** Lieu d'objectif : replié proprement, comme une page qu'on tourne, et non détruit. */
  fold: boolean;
}
interface Rubble { x: number; y: number; size: number; t: number }

const isAcademy = (v: { level: number; def: { role: string } }): boolean => v.level >= 3 && v.def.role.startsWith('guild');

export class Buildings {
  readonly views = new Map<EntityId, BuildingView>();
  private readonly fallen: Fallen[] = [];
  private readonly rubble: Rubble[] = [];
  private readonly scaffold: SpriteRef;
  private readonly rubbleRef: SpriteRef;
  private readonly chest = new Chest();
  private lastTick = -1;
  private lastVis = -1;
  private lastReveal = false;
  private lastSim: ISim | null = null;
  private stamp = 0;
  private readonly p = { x: 0, y: 0, h: 0 };

  constructor(c: Ctx) {
    this.scaffold = c.lib.get('d/scaffold');
    this.rubbleRef = c.lib.get('d/rubble');
  }

  /** Recopie ce que l'équipe a le droit de voir. Un bâtiment hors de vue garde son dernier état connu. */
  sync(c: Ctx): void {
    const s = c.sim.state;
    if (s.tick === this.lastTick && c.sim.visibilityVersion === this.lastVis && c.reveal === this.lastReveal && c.sim === this.lastSim) return;
    const first = this.lastTick < 0;
    this.lastTick = s.tick; this.lastVis = c.sim.visibilityVersion; this.lastReveal = c.reveal; this.lastSim = c.sim;
    this.stamp++;
    let layout = false;
    for (const b of s.buildings) {
      let v = this.views.get(b.id);
      const def = BUILDINGS[b.type];
      if (!def) continue;
      // Un objectif disputé est annoncé à tous : son lieu se voit de partout.
      const seen = c.reveal || isMine(c, b.owner) || def.role === 'quest' || c.fog.anyVisible(b.x, b.y, def.size);
      if (!v) {
        if (!seen) continue;
        v = this.create(c, b, def);
        // Au premier relevé, les bâtiments sont déjà là : on ne déplie que ceux qu'on découvre ensuite.
        v.open = first && s.tick > 20 ? 9 : 0;
        this.views.set(b.id, v);
        layout = true;
      }
      v.mark = this.stamp;
      v.seen = seen;
      if (!seen) continue;
      if (b.level !== v.level || b.owner !== v.owner) { v.level = b.level; v.owner = b.owner; this.dress(c, v); }
      v.gold = b.gold; v.hp = b.hp; v.maxHp = def.hp[b.level - 1] ?? def.hp[0]!; v.progress = b.progress;
      const top = b.queue[0], works = b.progress >= 1 && top?.kind === 'upgrade' ? 1 - top.ticksLeft / Math.max(1, top.ticksTotal) : -1;
      if (works >= 0 && v.works < 0) v.worksIn = 0; else if (works < 0 && v.works >= 0) v.worksOut = 0;
      v.works = works;
      v.stir = def.role === 'wonder' && b.progress >= 1 && top?.kind === 'recruit' ? 1 - top.ticksLeft / Math.max(1, top.ticksTotal) : -1;
      if (b.hurtAt > v.hurtAt) { if (b.hurtAt >= s.tick - 2) v.hit = 0; v.hurtAt = b.hurtAt; }
    }
    for (const v of this.views.values()) {
      if (v.mark === this.stamp) continue;
      // Disparu : on ne l'apprend qu'en voyant l'endroit.
      if (c.reveal || isMine(c, v.owner) || v.def.role === 'quest' || c.fog.anyVisible(v.x, v.y, v.size)) {
        if (v.def.role === 'quest') this.leave(v, true);
        this.views.delete(v.id); layout = true;
      }
      else v.seen = false;
    }
    if (layout) this.block(c);
  }

  /** Événement de destruction : écroulement si la scène est vue. `erased` : par le Blanc, qui ne laisse pas de gravats. */
  destroyed(c: Ctx, id: EntityId, x: number, y: number, type: BuildingTypeId, erased = false): void {
    const def = BUILDINGS[type], size = def?.size ?? 2;
    const v = this.views.get(id);
    if (!v || !(c.reveal || isMine(c, v.owner) || v.def.role === 'quest' || c.fog.anyVisible(x, y, size))) return;
    this.views.delete(id);
    // Un autel ne se casse pas, un coffre éclate (voir events.ts) : ni l'un ni l'autre ne laisse de gravats.
    if (v.def.role === 'quest') { if (type === 'quest_altar') this.leave(v, true); this.block(c); return; }
    this.leave(v, false);
    if (erased) { this.block(c); return; }
    if (this.rubble.length >= 24) this.rubble.shift();
    this.rubble.push({ x: x + size / 2, y: y + size / 2, size, t: -0.45 });
    this.block(c);
  }
  private leave(v: BuildingView, fold: boolean): void {
    if (this.fallen.length < 12) this.fallen.push({ ref: v.ref, owner: v.owner, x: v.ax, y: v.ay, w: v.w, tall: v.tall, size: v.size, t: 0, dust: false, fold });
  }
  completed(id: EntityId): void { const v = this.views.get(id); if (v) { v.done = 0; v.bounce = 0; } }
  upgraded(id: EntityId): void { const v = this.views.get(id); if (v) v.bounce = 0; }

  draw(c: Ctx): void {
    const { stand: L, dt } = c, d = L.d;
    for (const v of this.views.values()) {
      v.open += dt; v.bounce += dt; v.hit += dt; v.done += dt; v.worksIn += dt; v.worksOut += dt;
      v.shown = v.progress >= 1 ? 1 : lerp(v.shown, v.progress, damp(3, dt));
      v.onScreen = c.cam.sees(v.ax, v.ay, v.w * 0.8, v.tall * 1.1);
      if (!v.onScreen) continue;
      const col = colorOf(c, v.owner), sel = c.selection === v.id, hov = c.hover === v.id;
      // Un encrier n'a pas de terre battue : il baigne dans sa propre nappe.
      if (v.type === 'lair_inkwell') { if (sel || hov) c.decals.pad(v.x + v.size / 2, v.y + v.size / 2, v.size * 0.8, sel ? PICKED : POINTED, null); ooze(c, v.id, v.x + v.size / 2 + 0.2, v.y + v.size / 2 + 0.2, v.size, v.open); }
      else if (v.type === 'lair_pencase') { if (sel || hov) c.decals.pad(v.x + v.size / 2, v.y + v.size / 2, v.size * 0.8, sel ? PICKED : POINTED, null); blankSheet(c, v.id, v.x + v.size / 2 + 0.2, v.y + v.size / 2 + 0.2, v.size, v.open); }
      else this.pad(c, v, sel ? PICKED : hov ? POINTED : null);
      const building = v.progress < 1;
      const born = clamp01(v.open / 0.7), pop = born < 1 ? easeOutBack(born, 2.2) : 1;
      // Chantier : la carte se relève à mesure que les bâtisseurs travaillent.
      const up = building ? clamp01(0.12 + v.shown * 0.9) : 1;
      const spring = v.bounce < 1.2 ? wobble(v.bounce, 17, 4.6) * 0.2 : 0;
      // Chaque coup de marteau tasse un peu la façade.
      const tap = v.works >= 0 && !c.cam.steady ? Math.max(0, 1 - ((v.worksIn / KNOCK) % 1) * 5) * 0.022 : 0;
      const shake = (v.hit < 0.4 ? wobble(v.hit, 58, 9) : 0) + (v.stir >= 0 ? rumble(c, v, v.stir) : 0), breathe = v.stir >= 0 ? breath(c, v, v.stir) : 0;
      if (v.stir >= 0 && v.seen) stirring(c, v, v.stir);
      d.reset();
      d.x = v.ax + RIGHT.x * shake * 0.07; d.y = v.ay + RIGHT.y * shake * 0.07;
      d.bias = -v.size * FRONT * Math.SQRT2 + (v.id % 11) * 0.002;
      d.w = v.w; d.tall = v.tall;
      d.lean = (1 - pop) * 1.1 + (1 - up) * 0.62;
      d.sy = (1 + spring - tap + breathe) * (0.86 + 0.14 * up) * (0.12 + 0.88 * pop); d.sx = 1 - spring * 0.45;
      if (building) d.dissolve = -Math.max(0.03, v.shown * v.ref.ay);
      d.roll = shake * 0.02;
      d.r = col[0]; d.g = col[1]; d.b = col[2];
      d.flash = v.hit < 0.12 ? (1 - v.hit / 0.12) * 0.45 : sel || hov ? 0.05 : 0;
      if (v.type === 'quest_chest') this.chest.draw(c, v, d); else L.put(v.ref);
      if (building || v.done < 0.5) this.scaffolding(c, v, v.open, building ? 0 : v.done);
      else if (v.works >= 0 || v.worksOut < 0.5) { this.scaffolding(c, v, v.worksIn, v.works >= 0 ? 0 : v.worksOut); if (v.works >= 0) this.builders(c, v); }
      if (isAcademy(v) && !building) this.crest(c, v);
      if (v.seen) this.damage(c, v);
      if (v.gold >= 40 && isMine(c, v.owner) && !building) this.taxes(c, v);
      this.bar(c, v, sel || hov, col);
    }
    this.drawFallen(c);
  }

  /** Gravats et écroulements déjà lancés. */
  private drawFallen(c: Ctx): void {
    const { stand: L, dt } = c, d = L.d;
    for (let i = 0; i < this.fallen.length; i++) {
      const f = this.fallen[i]!;
      f.t += dt;
      if (f.t > 2.6) { this.fallen.splice(i--, 1); continue; }
      if (f.t > (f.fold ? 0.5 : 0.38) && !f.dust) { f.dust = true; dust(c, f.x + AWAY.x * f.tall * 0.4, f.y + AWAY.y * f.tall * 0.4, f.size); }
      if (!c.cam.sees(f.x, f.y, f.w, f.tall)) continue;
      const col = colorOf(c, f.owner), drop = clamp01((f.t - 0.12) / 0.62);
      d.reset();
      if (f.fold) {
        const q = clamp01(f.t / 0.55), e = q * q;
        if (q < 1) { d.x = f.x; d.y = f.y; d.w = f.w; d.tall = f.tall; d.bias = -f.size * FRONT * Math.SQRT2; d.lean = e * 1.35; d.sy = 1 - 0.9 * e; L.put(f.ref); }
        continue;
      }
      d.x = f.x; d.y = f.y; d.w = f.w; d.tall = f.tall; d.bias = -f.size * FRONT * Math.SQRT2;
      const flat = easeOutBounce(drop);
      d.lean = flat * 1.14; d.sy = 1 - 0.5 * flat; d.sx = 1 + 0.08 * flat;
      d.roll = (f.t < 0.2 ? Math.sin(f.t * 90) * 0.03 : 0) + flat * 0.1;
      d.r = col[0]; d.g = col[1]; d.b = col[2];
      d.dissolve = clamp01((f.t - 1.3) / 1.2);
      L.put(f.ref);
    }
    for (let i = 0; i < this.rubble.length; i++) {
      const r = this.rubble[i]!;
      r.t += dt;
      if (r.t > 26) { this.rubble.splice(i--, 1); continue; }
      if (r.t < 0 || !c.cam.sees(r.x, r.y, r.size, 2)) continue;
      const a = SPRITES['d/rubble']!.width, k = (r.size * 0.95) / a, s = Math.min(1, easeOutBack(clamp01(r.t / 0.35))) * clamp01((26 - r.t) / 1.5);
      c.decals.put(DECAL.image, r.x, r.y, r.size * 0.8, r.size * 0.8, r.x, 0, 0, 0.25, 0.19, 0.14, 0.4 * s, c.atlas.get('scorch'));
      d.reset();
      d.x = r.x + r.size * 0.12; d.y = r.y + r.size * 0.12; d.w = a * k; d.tall = d.w / this.rubbleRef.aspect; d.sy = s; d.sx = 0.6 + 0.4 * s;
      L.put(this.rubbleRef);
    }
  }

  private pad(c: Ctx, v: BuildingView, halo: RGB | null): void {
    const r = (v.size / 2 + 0.24) * Math.min(1, v.open * 3);
    if (halo) c.decals.pad(v.x + v.size / 2, v.y + v.size / 2, r + (halo === PICKED ? 0.34 + 0.05 * Math.sin(c.time * 4) : 0.26), halo, null);
    c.decals.pad(v.x + v.size / 2, v.y + v.size / 2, r, EARTH[c.map.biome], v.owner >= 0 ? colorOf(c, v.owner) : null);
  }

  /** `age` : s depuis qu'il est dressé ; `over` : s depuis la fin des travaux, 0 tant qu'ils durent. */
  private scaffolding(c: Ctx, v: BuildingView, age: number, over: number): void {
    const d = c.stand.d, k = clamp01(age / 0.35), out = clamp01(over / 0.45);
    if (out >= 1) return;
    // Appuyé sur un côté : on voit le bâtiment monter à côté.
    const w = v.size * 0.72;
    d.reset();
    d.x = v.ax + RIGHT.x * v.w * 0.25 + 0.14; d.y = v.ay + RIGHT.y * v.w * 0.25 + 0.14; d.bias = -v.size * FRONT * Math.SQRT2 + 0.06;
    d.w = w; d.tall = w / this.scaffold.aspect;
    // Fini : l'échafaudage bascule vers l'avant.
    d.lean = -out * out * 1.7; d.sy = easeOutBack(k); d.dissolve = out > 0.6 ? (out - 0.6) * 2 : 0;
    c.stand.put(this.scaffold);
  }

  /** Amélioration : deux marteaux de papier tapent à tour de rôle sur la façade, et des copeaux s'envolent. */
  private builders(c: Ctx, v: BuildingView): void {
    const calm = c.cam.steady, beat = v.worksIn / KNOCK, size = (0.42 + v.size * 0.09) * easeOutBack(clamp01(v.worksIn / 0.4));
    // Endroit du k-ième coup du marteau i : à gauche ou à droite, jamais deux fois le même.
    const lx = (i: number, k: number): number => v.mid + (i ? 1 : -1) * v.w * (0.1 + 0.17 * hash2(v.id, k, 20 + i)), ly = (i: number, k: number): number => v.top * (0.2 + 0.42 * hash2(v.id, k, 40 + i));
    for (let i = 0; i < 2; i++) {
      // Il rebondit, se déplace en l'air, puis s'abat d'un coup ; les deux alternent.
      const k = Math.floor((beat + i) / 2), t = calm ? 0.6 : (beat + i) / 2 - k, go = clamp01((t - 0.15) / 0.45), e = go * go * (3 - 2 * go), side = i ? 1 : -1;
      const lift = t < 0.18 ? Math.sin((t / 0.18) * Math.PI * 0.5) : t < 0.84 ? 1 : 1 - ((t - 0.84) / 0.16) ** 2;
      cardPoint(c, v.ax, v.ay, lerp(lx(i, k - 1), lx(i, k), e), lerp(ly(i, k - 1), ly(i, k), e), this.p);
      c.world.put(c.atlas.get('hammer'), this.p.x + RIGHT.x * side * lift * 0.28, this.p.y + RIGHT.y * side * lift * 0.28, this.p.h + 0.12 + lift * 0.34, size, size, side * (0.35 - 1.15 * lift), 0.3, 1, 1, 1, 1);
    }
    const n = Math.floor(beat), i = n % 2;
    if (calm || n === v.knock) return;
    v.knock = n;
    if (n < 2) return;
    cardPoint(c, v.ax, v.ay, lx(i, (n + i) / 2 - 1), ly(i, (n + i) / 2 - 1), this.p);
    const e = c.parts.e.reset();
    e.x = this.p.x; e.y = this.p.y; e.h = this.p.h; e.bias = 0.25; e.speed = 1.1; e.up = 1.7; e.upVar = 0.9; e.gravity = 7; e.size = 0.15; e.grow = 0.9; e.life = 0.8; e.spin = 9;
    c.parts.emit('splinter', 3);
    e.speed = 0.35; e.up = 0.4; e.gravity = 0; e.drag = 1.5; e.size = 0.2; e.grow = 1.8; e.life = 0.6; e.spin = 1;
    c.parts.emit('puffWhite', 1);
  }

  /** Étoile dorée au faîte d'une guilde de niveau 3 : on y enseigne les maîtrises. */
  private crest(c: Ctx, v: BuildingView): void {
    cardPoint(c, v.ax, v.ay, v.mid, v.top * 0.8, this.p);
    const size = v.size * 0.24, sway = c.cam.steady ? 0 : Math.sin(c.time * 1.7 + v.id) * 0.07;
    c.world.put(c.atlas.get('star'), this.p.x, this.p.y, this.p.h, size, size, sway, 0.25, 1, 1, 1, 1);
  }
  private bar(c: Ctx, v: BuildingView, focus: boolean, col: RGB): void {
    const hurt = v.hp < v.maxHp * v.progress - 1;
    const job = Math.max(v.works, v.stir), works = job >= 0;
    if (v.progress >= 1 && !hurt && !focus && !works) return;
    if (v.def.role === 'lair' && !focus && !hurt) return;
    if (v.type === 'quest_altar') return;
    cardPoint(c, v.ax, v.ay, v.mid, v.top * (v.progress < 1 ? 0.8 : 1), this.p);
    const px = v.w / c.cam.worldPerPxAt(v.ax, v.ay), w = Math.min(120, Math.max(30, px * 0.62)), h = Math.max(4.5, Math.min(8, w * 0.085));
    if (v.progress < 1) {
      c.bars.put(this.p.x, this.p.y, this.p.h, -8, w, h, v.shown, BAR.build, col[0], col[1], col[2], 0);
      if (hurt) c.bars.put(this.p.x, this.p.y, this.p.h, -8 - h - 5, w, h, v.hp / v.maxHp / Math.max(0.02, v.progress), BAR.life, col[0], col[1], col[2], 0);
    } else if (works && !hurt && !focus) c.bars.put(this.p.x, this.p.y, this.p.h, -8, w, h, job, BAR.build, col[0], col[1], col[2], 0);
    else if (v.def.role === 'quest') c.bars.put(this.p.x, this.p.y, this.p.h, -8, w, h, clamp01(v.hp / v.maxHp), BAR.boss, WAX[0], WAX[1], WAX[2], 0);
    else c.bars.put(this.p.x, this.p.y, this.p.h, -8, w, h, clamp01(v.hp / v.maxHp), BAR.life, col[0], col[1], col[2], focus && v.def.hp.length > 1 ? v.level : 0);
    if (works && (hurt || focus)) c.bars.put(this.p.x, this.p.y, this.p.h, -8 - h - 5, w, h, job, BAR.build, col[0], col[1], col[2], 0);
    if (v.def.role === 'quest') shares(c, v.id, this.p.x, this.p.y, this.p.h, 3, w * 0.9);
  }

  /** Pile de pièces sur le perron : cet or attend un collecteur. */
  private taxes(c: Ctx, v: BuildingView): void {
    const n = Math.min(5, 1 + Math.floor(v.gold / 70)), ref = c.atlas.get('coin'), x = v.ax + 0.2 + RIGHT.x * v.w * 0.3, y = v.ay + 0.2 + RIGHT.y * v.w * 0.3;
    for (let i = 0; i < n; i++) c.world.put(ref, x + RIGHT.x * ((i % 2) * 0.26 - 0.13), y + RIGHT.y * ((i % 2) * 0.26 - 0.13), 0.14 + Math.floor(i / 2) * 0.13, 0.32, 0.24, 0, 0.1 + i * 0.02, 1, 1, 1, 1);
  }

  /** Fumée sous 65 % de PV, flammes de papier sous 40 %. */
  private damage(c: Ctx, v: BuildingView): void {
    if (v.progress < 1) return;
    const k = v.hp / v.maxHp;
    const busy = v.def.role === 'forge' || v.def.role === 'inn';
    if (k > 0.65) {
      if (busy && (v.smoke += c.dt * 0.55) > 1) { v.smoke = 0; this.puff(c, v, 0.14, 0.9, 'puffWhite', 0.24); }
      return;
    }
    v.smoke += c.dt * (k < 0.4 ? 3.2 : 1.6) * Math.min(1.6, v.size / 2.5);
    if (v.smoke > 1) { v.smoke = 0; this.puff(c, v, (Math.random() - 0.5) * 0.6, 0.45 + Math.random() * 0.35, k < 0.4 ? 'puffDark' : 'puff', 0.34); }
    if (k > 0.4) return;
    const n = Math.min(6, 1 + Math.floor((0.4 - k) * 14) + (v.size > 3 ? 1 : 0));
    for (let i = 0; i < n; i++) {
      const lx = (hash2(v.id, i, 5) - 0.5) * v.w * 0.62, ly = (0.12 + hash2(v.id, i, 9) * 0.5) * v.tall;
      cardPoint(c, v.ax, v.ay, lx, ly, this.p);
      const f = Math.sin(c.time * 11 + i * 2.4 + v.id), s = (0.5 + 0.22 * hash2(v.id, i, 3)) * (0.9 + 0.14 * f);
      c.world.put(c.atlas.get((Math.floor(c.time * 7) + i) % 2 ? 'flame' : 'flame2'), this.p.x, this.p.y, this.p.h + s * 0.35, s * (1 - 0.1 * f), s * 1.25, f * 0.09, 0.12, 1, 1, 1, 1);
    }
  }
  private puff(c: Ctx, v: BuildingView, fx: number, fy: number, name: 'puff' | 'puffDark' | 'puffWhite', size: number): void {
    cardPoint(c, v.ax, v.ay, fx * v.w, fy * v.tall, this.p);
    const e = c.parts.e.reset();
    e.x = this.p.x; e.y = this.p.y; e.h = this.p.h; e.up = 0.75; e.upVar = 0.2; e.dirX = 0.18; e.dirY = -0.18; e.drag = 0.25;
    e.size = size; e.grow = 2.1; e.life = 1.8; e.spin = 0.5; e.floor = false; e.bias = 0.1;
    c.parts.emit(name, 1);
  }

  private create(c: Ctx, b: Building, def: BuildingDef): BuildingView {
    const s = def.size, k = s * FRONT;
    const v: BuildingView = {
      id: b.id, type: b.type, owner: b.owner, label: `building.${b.type}`, x: b.x, y: b.y, size: s, level: b.level, hp: b.hp, maxHp: def.hp[0]!, progress: b.progress, gold: b.gold, def,
      ref: this.scaffold, w: 1, tall: 1, top: 1, mid: 0, ax: b.x + s / 2 + k, ay: b.y + s / 2 + k, mark: 0, seen: true,
      shown: b.progress, open: 0, bounce: 9, hit: 9, done: 9, works: -1, worksIn: 9, worksOut: 9, stir: -1, knock: 0, hurtAt: b.hurtAt, smoke: hash2(b.id, 1, 1), onScreen: false,
    };
    this.dress(c, v);
    return v;
  }
  private dress(c: Ctx, v: BuildingView): void {
    const id = buildingArt(v.type, v.level);
    v.ref = c.lib.get(id);
    v.w = (SPRITES[id]?.width ?? v.size * 1.2) * (isAcademy(v) ? 1.1 : 1);
    v.tall = v.w / v.ref.aspect;
    const b = c.shapes.bounds(v.ref);
    v.top = v.tall * (v.ref.ay - b.top); v.mid = v.w * ((b.left + b.right) / 2 - v.ref.ax);
  }
  private block(c: Ctx): void {
    const b = c.decor.blocked, w = c.map.w, h = c.map.h;
    b.fill(0);
    for (const v of this.views.values()) {
      for (let y = Math.max(0, v.y - 1); y < Math.min(h, v.y + v.size + 1); y++) for (let x = Math.max(0, v.x - 1); x < Math.min(w, v.x + v.size + 1); x++) b[y * w + x] = 1;
    }
    c.decor.invalidate();
  }
}

/** Nuage de poussière et d'éclats, à la taille du bâtiment. */
export function dust(c: Ctx, x: number, y: number, size: number): void {
  const e = c.parts.e.reset();
  e.x = x; e.y = y; e.h = 0.25; e.spread = size * 0.55; e.speed = size * 0.55; e.up = 0.9; e.upVar = 0.5; e.drag = 1.8;
  e.size = 0.42; e.grow = 1.9; e.life = 1.1; e.spin = 1;
  c.parts.emit('puffWhite', 8 + size * 4);
  e.speed = size * 1.1; e.up = 4; e.upVar = 1.6; e.gravity = 10; e.drag = 0; e.size = 0.2; e.grow = 0.9; e.life = 1.2; e.spin = 9;
  c.parts.emit('splinter', 4 + size * 2); c.parts.emit('rock', 3 + size * 2);
}
