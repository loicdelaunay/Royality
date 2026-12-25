/**
 * Dessin de la mini-carte : le même relief de papier que l'aperçu du salon, vu dans l'orientation de la caméra (droite = x - y, bas = x + y).
 * L'inexploré est une feuille bleu nuit ; ce qui est découvert y est découpé, en couleur quand on le voit, assombri quand on s'en souvient.
 */
import type { ISim } from '../../sim/api.ts';
import type { EntityId, Slot } from '../../sim/types.ts';
import { drawTerrain, PALETTES, shifted, trace } from '../menus/lobby/preview-draw.ts';
import { outlines } from '../menus/lobby/preview-shapes.ts';
import { teamHex } from './names.ts';

/** Écrasement vertical : la mini-carte a l'inclinaison de la table et prend moins de hauteur sur téléphone. */
export const SQUASH = 0.62;

const NIGHT = '#24344a', UNKNOWN = '#33485f', HINT = '#7288a0', RIM = '#fbf5e8', SHADE = 'rgba(20,14,8,.34)', FOE = '#c4402f';

/** quest : objectif disputé. goal, bonus : lieu d'un objectif de mission. drop : objet légendaire à terre. */
export interface Mark { x: number; y: number; k: 'quest' | 'goal' | 'bonus' | 'drop' }
export interface Ping { x: number; y: number; slot: Slot; at: number }
export interface MinimapInput {
  sim: ISim; team: number; reveal: boolean; now: number;
  footprint: readonly [number, number][] | null;
  selection: EntityId | null;
  pings: readonly Ping[];
  /** Objectifs et objets à terre : ils passent au-dessus de tout le reste. */
  marks: readonly Mark[];
}

export class MinimapPainter {
  private readonly ctx: CanvasRenderingContext2D;
  /** Terrain seul (une fois par taille), puis feuille + terrain + brouillard (à chaque changement de vision). */
  private readonly ground = document.createElement('canvas');
  private readonly base = document.createElement('canvas');
  private fogAt = 0;
  private fogVersion = -1;
  private fogReveal = false;
  private map: ISim['map'] | null = null;
  private w = 1; private h = 1; private dpr = 1;
  /** Bâtiments étrangers déjà aperçus : ils restent marqués dans le brouillard, comme sur une vraie carte. */
  private readonly seen = new Map<EntityId, { x: number; y: number; s: number; owner: Slot; lair: boolean; palace: boolean }>();
  private readonly canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
  }

  resize(w: number, h: number, dpr: number): void {
    this.w = w; this.h = h; this.dpr = Math.min(2, dpr);
    for (const c of [this.canvas, this.ground, this.base]) { c.width = Math.round(w * this.dpr); c.height = Math.round(h * this.dpr); }
    if (this.map) this.paintGround(this.map);
  }
  private get k(): number {
    const m = this.map;
    // La diagonale de la carte tient dans la largeur, avec une marge pour les repères au bord.
    return m ? Math.min((this.w - 16) / (m.w + m.h), (this.h - 16) / ((m.w + m.h) * SQUASH)) : 1;
  }
  toScreen(x: number, y: number): { x: number; y: number } {
    const m = this.map;
    if (!m) return { x: 0, y: 0 };
    const k = this.k;
    return { x: this.w / 2 + (x - y - (m.w - m.h) / 2) * k, y: this.h / 2 + (x + y - (m.w + m.h) / 2) * k * SQUASH };
  }
  toGround(sx: number, sy: number): { x: number; y: number } {
    const m = this.map;
    if (!m) return { x: 0, y: 0 };
    const k = this.k;
    const u = (sx - this.w / 2) / k + (m.w - m.h) / 2, v = (sy - this.h / 2) / (k * SQUASH) + (m.w + m.h) / 2;
    return { x: Math.min(m.w - 1, Math.max(1, (u + v) / 2)), y: Math.min(m.h - 1, Math.max(1, (v - u) / 2)) };
  }

  private readonly at = (x: number, y: number): [number, number] => { const p = this.toScreen(x, y); return [p.x, p.y]; };
  /** Losange de la carte, agrandi de `grow` pixels de chaque côté. */
  private diamond(grow: number): Path2D {
    const m = this.map!, g = grow / this.k, p = new Path2D();
    for (const [x, y] of [[-g, -g], [m.w + g, -g], [m.w + g, m.h + g], [-g, m.h + g]] as const) p.lineTo(...this.at(x, y));
    p.closePath();
    return p;
  }
  private clean(c: HTMLCanvasElement): CanvasRenderingContext2D {
    const g = c.getContext('2d')!;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, this.w, this.h);
    g.lineJoin = 'round';
    return g;
  }
  private paintGround(map: ISim['map']): void {
    if (this.map !== map) this.seen.clear();
    this.map = map;
    this.fogVersion = -1;
    const g = this.clean(this.ground);
    const sheet = this.diamond(0);
    g.save();
    g.clip(sheet);
    g.fillStyle = PALETTES[map.biome].ground; g.fill(sheet);
    drawTerrain(g, map, this.at, Math.max(0.4, this.w / 480));
    g.restore();
  }
  private paintBase(sim: ISim, team: number, reveal: boolean): void {
    if (this.fogVersion === sim.visibilityVersion && this.fogReveal === reveal) return;
    // Redécouper le brouillard coûte cher sur téléphone : au plus une fois par seconde, sauf changement complet de vue.
    const now = performance.now();
    if (this.fogReveal === reveal && this.fogVersion >= 0 && now - this.fogAt < 1000) return;
    this.fogAt = now;
    this.fogVersion = sim.visibilityVersion; this.fogReveal = reveal;
    const g = this.clean(this.base), map = sim.map, sheet = this.diamond(0), rim = this.diamond(4);
    g.fillStyle = SHADE; g.fill(shifted(rim, 2, 4));
    g.fillStyle = NIGHT; g.fill(rim);
    g.fillStyle = UNKNOWN; g.fill(sheet);
    const lay = (): void => { g.drawImage(this.ground, 0, 0, this.w, this.h); };
    if (reveal) { lay(); return; }
    const vis = sim.visibility(team);
    const zone = (min: number): Path2D => trace(outlines(Float32Array.from(vis, (v) => (v >= min ? 1 : 0)), map.w, map.h, 0.45, 1), this.at);
    const known = zone(1);
    // Les départs possibles sont connus depuis le salon : ils servent de repères tant qu'on n'y est pas allé.
    for (const s of map.starts) if (!vis[Math.floor(s.y) * map.w + Math.floor(s.x)]) { const [x, y] = this.at(s.x, s.y); g.fillStyle = HINT; g.fill(castle(x, y, 4.6)); }
    g.save();
    g.clip(sheet);
    // Le bord de papier, puis le trou qui laisse voir le terrain.
    g.strokeStyle = RIM; g.lineWidth = 3; g.stroke(known);
    g.save(); g.clip(known, 'evenodd'); lay(); g.restore();
    const past = new Path2D(known);
    past.addPath(zone(2));
    g.fillStyle = 'rgba(36,52,74,.5)'; g.fill(past, 'evenodd');
    g.restore();
  }

  paint(q: MinimapInput): void {
    const { sim } = q;
    if (this.canvas.width < 1 || this.canvas.height < 1) return; // carte masquée
    if (this.map !== sim.map) this.paintGround(sim.map);
    this.paintBase(sim, q.team, q.reveal);
    const g = this.clean(this.canvas);
    g.drawImage(this.base, 0, 0, this.w, this.h);
    this.deposits(sim, q);
    this.buildings(sim, q);
    this.units(sim, q);
    for (const f of sim.state.flags) if (q.reveal || sim.player(f.owner).team === q.team) this.flag(f.x, f.y, teamHex(sim, f.owner));
    for (const m of q.marks) this.mark(m);
    if (q.footprint) {
      // Le cadre s'arrête au bord de la carte au lieu de flotter à côté.
      const frame = new Path2D();
      for (const [x, y] of q.footprint) frame.lineTo(...this.at(x, y));
      frame.closePath();
      g.save();
      g.clip(this.diamond(2));
      g.lineJoin = 'miter';
      g.strokeStyle = 'rgba(27,41,57,.6)'; g.lineWidth = 5; g.stroke(frame);
      g.strokeStyle = '#fffaf0'; g.lineWidth = 2.2; g.stroke(frame);
      g.restore();
    }
    for (const p of q.pings) this.ping(p, q.now, teamHex(sim, p.slot));
  }

  private deposits(sim: ISim, q: MinimapInput): void {
    const g = this.ctx;
    const vis = sim.visibility(q.team);
    for (const p of sim.map.deposits) {
      if (!q.reveal && !vis[p.y * sim.map.w + p.x]) continue;
      const s = this.toScreen(p.x + 1, p.y + 1);
      const d = new Path2D();
      d.moveTo(s.x, s.y - 3.4); d.lineTo(s.x + 3.8, s.y); d.lineTo(s.x, s.y + 3.4); d.lineTo(s.x - 3.8, s.y); d.closePath();
      g.strokeStyle = RIM; g.lineWidth = 2; g.stroke(d);
      g.fillStyle = '#e4ab30'; g.fill(d);
    }
  }
  private buildings(sim: ISim, q: MinimapInput): void {
    const mine = (o: Slot): boolean => o >= 0 && sim.player(o).team === q.team;
    for (const b of sim.state.buildings) {
      const s = sim.buildingDef(b).size;
      const cx = b.x + s / 2, cy = b.y + s / 2;
      if (mine(b.owner) || q.reveal || sim.isVisible(q.team, cx, cy)) this.seen.set(b.id, { x: cx, y: cy, s, owner: b.owner, lair: b.owner < 0, palace: b.owner >= 0 && sim.player(b.owner).palace === b.id });
    }
    for (const [id, m] of this.seen) {
      if (!sim.building(id) && (mine(m.owner) || q.reveal || sim.isVisible(q.team, m.x, m.y) || (m.owner >= 0 && !sim.player(m.owner).alive))) { this.seen.delete(id); continue; }
      const p = this.toScreen(m.x, m.y);
      if (m.lair) this.skull(p.x, p.y);
      else this.block(m.palace ? castle(p.x, p.y, Math.max(6, this.w * 0.024)) : house(p.x, p.y, Math.max(3, m.s * this.k * 0.7)), teamHex(sim, m.owner), id === q.selection);
    }
  }
  private units(sim: ISim, q: MinimapInput): void {
    const g = this.ctx;
    for (const u of sim.state.units) {
      if (u.inside) continue;
      const own = u.owner >= 0 && sim.player(u.owner).team === q.team;
      if (!own && !q.reveal && !sim.isVisible(q.team, u.x, u.y)) continue;
      const p = this.toScreen(u.x, u.y);
      const r = u.id === q.selection ? 3.6 : u.hero ? 2.6 : 1.5;
      g.beginPath(); g.arc(p.x, p.y, r, 0, Math.PI * 2);
      if (r > 2) { g.lineWidth = 2; g.strokeStyle = RIM; g.stroke(); }
      g.fillStyle = u.owner < 0 ? FOE : teamHex(sim, u.owner); g.fill();
    }
  }
  /** Une découpe vue de loin : son ombre, son bord de papier, sa couleur. */
  private block(p: Path2D, hex: string, selected: boolean): void {
    const g = this.ctx;
    g.fillStyle = SHADE; g.fill(shifted(p, 1.5, 2.5));
    g.strokeStyle = selected ? '#e4ab30' : RIM; g.lineWidth = selected ? 4 : 2.4; g.stroke(p);
    g.fillStyle = hex; g.fill(p);
  }
  /** Tanière : une croix rouge sur papier. */
  private skull(x: number, y: number): void {
    const g = this.ctx;
    for (const [w, c] of [[4.4, RIM], [2.2, FOE]] as const) {
      g.lineWidth = w; g.strokeStyle = c;
      g.beginPath(); g.moveTo(x - 3, y - 3); g.lineTo(x + 3, y + 3); g.moveTo(x + 3, y - 3); g.lineTo(x - 3, y + 3); g.stroke();
    }
  }
  private flag(fx: number, fy: number, hex: string): void {
    const { x, y } = this.toScreen(fx, fy);
    const p = new Path2D();
    p.moveTo(x - 0.8, y); p.lineTo(x - 0.8, y - 10); p.lineTo(x + 7.5, y - 7.2); p.lineTo(x + 0.8, y - 4.4); p.lineTo(x + 0.8, y); p.closePath();
    this.block(p, hex, false);
  }
  /** Une étoile d'or pour un trésor à gagner, un losange de nuit pour un objet tombé, une épingle pour un lieu de mission. */
  private mark(m: Mark): void {
    const { x, y } = this.toScreen(m.x, m.y), p = new Path2D(), r = Math.max(6, this.w * 0.026);
    if (m.k === 'drop') for (const [a, b] of [[0, -0.8], [0.7, 0], [0, 0.8], [-0.7, 0]] as const) p.lineTo(x + a * r, y + b * r);
    else if (m.k === 'quest') for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, d = i % 2 ? r * 0.46 : r; p.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
    else for (const [a, b] of [[0, 0], [-0.7, -1.05], [-0.42, -1.7], [0.42, -1.7], [0.7, -1.05]] as const) p.lineTo(x + a * r, y + b * r);
    p.closePath();
    this.block(p, m.k === 'drop' ? '#c2402f' : m.k === 'bonus' ? '#ead9b5' : '#e4ab30', false);
  }
  private ping(p: Ping, now: number, hex: string): void {
    const g = this.ctx;
    const s = this.toScreen(p.x, p.y);
    const t = ((now - p.at) % 1200) / 1200;
    g.globalAlpha = 1 - t; g.lineWidth = 2.5; g.strokeStyle = hex;
    g.beginPath(); g.ellipse(s.x, s.y, 3 + t * 16, (3 + t * 16) * SQUASH, 0, 0, Math.PI * 2); g.stroke();
    g.globalAlpha = 1;
  }
}

/** Silhouettes : trois créneaux pour un palais, un pignon pour le reste. `r` = demi-largeur. */
function castle(x: number, y: number, r: number): Path2D {
  const p = new Path2D();
  for (const [a, b] of [[-1, 0.8], [-1, -0.9], [-0.55, -0.9], [-0.55, -0.45], [-0.24, -0.45], [-0.24, -1.1], [0.24, -1.1], [0.24, -0.45], [0.55, -0.45], [0.55, -0.9], [1, -0.9], [1, 0.8]] as const) p.lineTo(x + a * r, y + b * r);
  p.closePath();
  return p;
}
function house(x: number, y: number, r: number): Path2D {
  const p = new Path2D();
  for (const [a, b] of [[-1, 0.7], [-1, -0.4], [0, -1.2], [1, -0.4], [1, 0.7]] as const) p.lineTo(x + a * r, y + b * r);
  p.closePath();
  return p;
}
