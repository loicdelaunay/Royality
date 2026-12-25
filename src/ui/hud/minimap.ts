/** Dessin de la mini-carte : la table vue de biais, dans la même orientation que la caméra (droite = x - y, bas = x + y). */
import type { ISim } from '../../sim/api.ts';
import { Terrain, type BiomeId, type EntityId, type Slot } from '../../sim/types.ts';
import { teamHex } from './names.ts';

/** Écrasement vertical : la mini-carte a l'inclinaison de la table et prend moins de hauteur sur téléphone. */
export const SQUASH = 0.62;

const GROUND: Record<BiomeId, [grass: string, dirt: string, forest: string, rock: string, water: string]> = {
  meadow: ['#b4c786', '#cbb084', '#6f8f4e', '#938a79', '#7ba4b4'],
  snow: ['#e6ebe8', '#cfc6b4', '#7d968c', '#98a0a5', '#8fb1c4'],
  desert: ['#e3c98f', '#d1ab70', '#9a9a55', '#a98763', '#7fb0ad'],
  swamp: ['#a5a677', '#a08c66', '#5f7350', '#7d776b', '#6d8a7c'],
};
const rgb = (hex: string): [number, number, number] => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const PARCHMENT = rgb('#d9c79f');

export interface Ping { x: number; y: number; slot: Slot; at: number }
export interface MinimapInput {
  sim: ISim; team: number; reveal: boolean; now: number;
  footprint: readonly [number, number][] | null;
  selection: EntityId | null;
  pings: readonly Ping[];
}

export class MinimapPainter {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly ground = document.createElement('canvas');
  private readonly fog = document.createElement('canvas');
  private fogVersion = -1;
  private fogReveal = false;
  private map: ISim['map'] | null = null;
  private w = 1; private h = 1; private dpr = 1;
  /** Bâtiments étrangers déjà aperçus : ils restent marqués dans le brouillard, comme sur une vraie carte. */
  private readonly seen = new Map<EntityId, { x: number; y: number; s: number; owner: Slot; lair: boolean }>();
  private readonly canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
  }

  resize(w: number, h: number, dpr: number): void {
    this.w = w; this.h = h; this.dpr = Math.min(2, dpr);
    this.canvas.width = Math.round(w * this.dpr); this.canvas.height = Math.round(h * this.dpr);
  }
  private get k(): number {
    const m = this.map;
    // La diagonale de la carte tient dans la largeur, avec une marge pour les repères au bord.
    return m ? Math.min((this.w - 10) / (m.w + m.h), (this.h - 10) / ((m.w + m.h) * SQUASH)) : 1;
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

  private paintGround(sim: ISim): void {
    const m = sim.map;
    this.map = m;
    this.fogVersion = -1;
    this.seen.clear();
    for (const c of [this.ground, this.fog]) { c.width = m.w; c.height = m.h; }
    const g = this.ground.getContext('2d')!;
    const img = g.createImageData(m.w, m.h);
    const [grass, dirt, forest, rock, water] = GROUND[m.biome].map(rgb) as [number, number, number][];
    for (let i = 0; i < m.terrain.length; i++) {
      const c = m.terrain[i];
      const col = c === Terrain.Water ? water : c === Terrain.Rock ? rock : c === Terrain.Forest ? forest : c === Terrain.Grass ? grass : dirt;
      img.data.set([...(col ?? PARCHMENT), 255], i * 4);
    }
    g.putImageData(img, 0, 0);
  }
  private paintFog(sim: ISim, team: number, reveal: boolean): void {
    if (this.fogVersion === sim.visibilityVersion && this.fogReveal === reveal) return;
    this.fogVersion = sim.visibilityVersion; this.fogReveal = reveal;
    const g = this.fog.getContext('2d')!;
    const { w, h } = sim.map;
    g.clearRect(0, 0, w, h);
    if (reveal) return;
    const vis = sim.visibility(team);
    const img = g.createImageData(w, h);
    for (let i = 0; i < vis.length; i++) {
      if (vis[i] === 2) continue;
      img.data[i * 4] = PARCHMENT[0]; img.data[i * 4 + 1] = PARCHMENT[1]; img.data[i * 4 + 2] = PARCHMENT[2];
      img.data[i * 4 + 3] = vis[i] === 0 ? 255 : 120;
    }
    g.putImageData(img, 0, 0);
  }

  paint(q: MinimapInput): void {
    const { sim } = q;
    if (this.map !== sim.map) this.paintGround(sim);
    this.paintFog(sim, q.team, q.reveal);
    const g = this.ctx, { w: mw, h: mh } = sim.map, k = this.k, d = this.dpr;
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, this.w, this.h);
    const o = this.toScreen(0, 0);
    g.save();
    g.transform(k, k * SQUASH, -k, k * SQUASH, o.x, o.y);
    g.imageSmoothingEnabled = true;
    g.drawImage(this.ground, 0, 0);
    g.drawImage(this.fog, 0, 0);
    g.restore();
    this.outline([[0, 0], [mw, 0], [mw, mh], [0, mh]], '#2b2118', 2);
    this.deposits(sim, q);
    this.buildings(sim, q);
    this.units(sim, q);
    for (const f of sim.state.flags) if (q.reveal || sim.player(f.owner).team === q.team) this.flag(f.x, f.y, teamHex(sim, f.owner));
    if (q.footprint) {
      // Le cadre s'arrête au bord de la carte au lieu de flotter à côté.
      g.save();
      this.trace([[0, 0], [mw, 0], [mw, mh], [0, mh]]);
      g.clip();
      this.outline(q.footprint, '#fffaf0', 3.5);
      this.outline(q.footprint, '#2b2118', 1.5);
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
      g.beginPath(); g.moveTo(s.x, s.y - 3); g.lineTo(s.x + 3.4, s.y); g.lineTo(s.x, s.y + 3); g.lineTo(s.x - 3.4, s.y); g.closePath();
      g.fillStyle = '#e0a526'; g.fill(); g.lineWidth = 1; g.strokeStyle = '#2b2118'; g.stroke();
    }
  }
  private buildings(sim: ISim, q: MinimapInput): void {
    const mine = (o: Slot): boolean => o >= 0 && sim.player(o).team === q.team;
    for (const b of sim.state.buildings) {
      const s = sim.buildingDef(b).size;
      const cx = b.x + s / 2, cy = b.y + s / 2;
      if (mine(b.owner) || q.reveal || sim.isVisible(q.team, cx, cy)) this.seen.set(b.id, { x: cx, y: cy, s, owner: b.owner, lair: b.owner < 0 });
    }
    for (const [id, m] of this.seen) {
      if (!sim.building(id) && (mine(m.owner) || q.reveal || sim.isVisible(q.team, m.x, m.y) || (m.owner >= 0 && !sim.player(m.owner).alive))) { this.seen.delete(id); continue; }
      const p = this.toScreen(m.x, m.y);
      if (m.lair) this.skull(p.x, p.y); else this.block(p.x, p.y, Math.max(2.6, m.s * this.k * 0.72), teamHex(sim, m.owner), id === q.selection);
    }
  }
  private units(sim: ISim, q: MinimapInput): void {
    const g = this.ctx;
    for (const u of sim.state.units) {
      if (u.inside) continue;
      const own = u.owner >= 0 && sim.player(u.owner).team === q.team;
      if (!own && !q.reveal && !sim.isVisible(q.team, u.x, u.y)) continue;
      const p = this.toScreen(u.x, u.y);
      const r = u.id === q.selection ? 3.4 : u.hero ? 2.4 : 1.5;
      g.beginPath(); g.arc(p.x, p.y, r, 0, Math.PI * 2);
      g.fillStyle = u.owner < 0 ? '#b3372b' : teamHex(sim, u.owner); g.fill();
      if (r > 2) { g.lineWidth = 1; g.strokeStyle = '#2b2118'; g.stroke(); }
    }
  }
  /** Petit pavé debout, comme une découpe vue de loin. */
  private block(x: number, y: number, r: number, hex: string, selected: boolean): void {
    const g = this.ctx;
    g.fillStyle = hex; g.lineWidth = selected ? 2 : 1; g.strokeStyle = selected ? '#fffaf0' : '#2b2118';
    g.beginPath(); g.moveTo(x - r, y + r * 0.7); g.lineTo(x - r, y - r * 0.5); g.lineTo(x, y - r * 1.25); g.lineTo(x + r, y - r * 0.5); g.lineTo(x + r, y + r * 0.7); g.closePath();
    g.fill(); g.stroke();
  }
  private skull(x: number, y: number): void {
    const g = this.ctx;
    g.lineWidth = 2.4; g.strokeStyle = '#fffaf0';
    for (const pass of [0, 1]) {
      if (pass) { g.lineWidth = 1.5; g.strokeStyle = '#9c2b20'; }
      g.beginPath(); g.moveTo(x - 3, y - 3); g.lineTo(x + 3, y + 3); g.moveTo(x + 3, y - 3); g.lineTo(x - 3, y + 3); g.stroke();
    }
  }
  private flag(fx: number, fy: number, hex: string): void {
    const g = this.ctx;
    const { x, y } = this.toScreen(fx, fy);
    g.lineWidth = 1.2; g.strokeStyle = '#2b2118';
    g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 9); g.lineTo(x + 6.5, y - 6.8); g.lineTo(x, y - 4.6);
    g.fillStyle = hex; g.fill(); g.stroke();
  }
  private ping(p: Ping, now: number, hex: string): void {
    const g = this.ctx;
    const s = this.toScreen(p.x, p.y);
    const t = ((now - p.at) % 1200) / 1200;
    g.globalAlpha = 1 - t; g.lineWidth = 2.5; g.strokeStyle = hex;
    g.beginPath(); g.ellipse(s.x, s.y, 3 + t * 16, (3 + t * 16) * SQUASH, 0, 0, Math.PI * 2); g.stroke();
    g.globalAlpha = 1;
  }
  private trace(pts: readonly (readonly [number, number])[]): void {
    const g = this.ctx;
    g.beginPath();
    pts.forEach(([x, y], i) => { const p = this.toScreen(x, y); if (i) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); });
    g.closePath();
  }
  private outline(pts: readonly (readonly [number, number])[], color: string, width: number): void {
    const g = this.ctx;
    this.trace(pts);
    g.lineWidth = width; g.lineJoin = 'round'; g.strokeStyle = color; g.stroke();
  }
}
