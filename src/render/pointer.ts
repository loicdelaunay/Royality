/** Retours de visée et de sélection posés au sol : anneaux, portées, fantôme de construction, cercles de sorts. */
import { SPRITES } from '../assets/catalog.ts';
import type { GameView } from '../game/contracts.ts';
import { BUILDINGS } from '../sim/content/index.ts';
import { Terrain } from '../sim/types.ts';
import { AWAY } from './camera.ts';
import { FRONT, PICKED, POINTED, type Buildings } from './buildings.ts';
import { colorOf, isMine, type Ctx } from './ctx.ts';
import { DECAL } from './fx/decals.ts';
import type { FxName } from './fx/art.ts';
import { FOOT, type Units } from './units.ts';
import type { RGB } from './util.ts';

type Ghost = Parameters<GameView['setGhost']>[0];
type Aim = Parameters<GameView['setAim']>[0];
const OK: RGB = [0.40, 0.62, 0.26], BAD: RGB = [0.76, 0.22, 0.16];
const AIM: Record<NonNullable<Aim>['kind'], { art: FxName; col: RGB }> = {
  spell: { art: 'sparkle', col: [0.24, 0.42, 0.62] }, attack: { art: 'sword', col: [0.70, 0.22, 0.17] }, explore: { art: 'eye', col: [0.24, 0.42, 0.62] },
  defend: { art: 'shield', col: [0.36, 0.52, 0.24] }, ping: { art: 'bang', col: [0.85, 0.60, 0.12] },
};

export class Pointer {
  ghost: Ghost = null;
  aim: Aim = null;
  private selectedAt = 0;
  private lastSel = 0;

  /** Sous les unités : sélection, portée, chemin du héros choisi. */
  draw(c: Ctx, units: Units, buildings: Buildings): void {
    if (c.selection !== this.lastSel) { this.lastSel = c.selection; this.selectedAt = c.time; }
    if (c.hover && c.hover !== c.selection) this.ring(c, units, buildings, c.hover, 1, false);
    if (c.selection) this.ring(c, units, buildings, c.selection, Math.min(1, (c.time - this.selectedAt) * 4.5), true);
    if (this.ghost) this.drawGhost(c, this.ghost);
    if (this.aim) this.drawAim(c, this.aim);
  }

  private ring(c: Ctx, units: Units, buildings: Buildings, id: number, trace: number, picked: boolean): void {
    const v = units.views.get(id);
    if (v) {
      if (!v.onScreen || v.vis < 0.5) return;
      const r = 0.34 + v.w * c.unitScale * 0.26;
      const col = picked ? PICKED : POINTED;
      c.decals.put(DECAL.ring, v.x + AWAY.x * FOOT, v.y + AWAY.y * FOOT, r, r, -0.8, picked ? 0.085 : 0.06, trace, col[0], col[1], col[2], 1);
      if (picked) this.steps(c, id);
      return;
    }
    const b = buildings.views.get(id);
    if (!b || !b.onScreen) return;
    // Le socle du bâtiment montre déjà le choix (voir Buildings.pad) ; ici, seulement sa portée.
    const x = b.x + b.size / 2, y = b.y + b.size / 2, a = b.def.attack?.[b.level - 1];
    if (a && picked) { const q = a.range + b.size / 2, col = colorOf(c, b.owner); c.decals.put(DECAL.dashes, x, y, q, q, 0, 0.07, c.time * 0.12, col[0] * 0.8, col[1] * 0.8, col[2] * 0.8, 0.95); }
  }
  /** Petits jetons vers la destination du héros choisi. */
  private steps(c: Ctx, id: number): void {
    const u = c.sim.unit(id);
    if (!u || !u.hero || !isMine(c, u.owner) || u.dx < 0) return;
    const w = c.map.w, n = u.path.length;
    for (let i = n - 1, k = 0; i >= 0 && k < 60; i--, k++) {
      const p = u.path[i]!, x = (p % w) + 0.5, y = Math.floor(p / w) + 0.5, s = k % 2 ? 0.09 : -0.09;
      c.decals.put(DECAL.pawn, x + s, y - s, 0.13, 0.13, 0, 0, 0, PICKED[0], PICKED[1], PICKED[2], 1);
    }
    c.decals.put(DECAL.ring, u.dx, u.dy, 0.4, 0.4, 0, 0.075, 1, 0.70, 0.22, 0.17, 1);
  }

  private drawGhost(c: Ctx, g: NonNullable<Ghost>): void {
    const def = BUILDINGS[g.type];
    if (!def) return;
    const s = def.size, m = c.map, col = g.ok ? OK : BAD;
    for (let j = -1; j <= s; j++) for (let i = -1; i <= s; i++) {
      const x = g.x + i, y = g.y + j;
      if (x < 0 || y < 0 || x >= m.w || y >= m.h) continue;
      const border = i < 0 || j < 0 || i >= s || j >= s, t = m.terrain[y * m.w + x]!;
      const free = (t === Terrain.Grass || t === Terrain.Dirt || t === Terrain.Road) && c.fog.explored(x, y) && !c.sim.buildingAt(x, y);
      if (border) { if (!c.sim.buildingAt(x, y)) c.decals.put(DECAL.cell, x + 0.5, y + 0.5, 0.5, 0.5, 0, 0, 0, col[0], col[1], col[2], 0.2); continue; }
      const k = free && g.ok ? OK : free ? BAD : BAD;
      c.decals.put(DECAL.cell, x + 0.5, y + 0.5, 0.5, 0.5, 0, free ? 1 : 0, 0, k[0], k[1], k[2], free ? 0.85 : 1);
    }
    const cx = g.x + s / 2, cy = g.y + s / 2, a = def.attack?.[0];
    if (a) { const q = a.range + s / 2; c.decals.put(DECAL.dashes, cx, cy, q, q, 0, 0.07, c.time * 0.12, col[0], col[1], col[2], 0.9); }
    const id = `b/${g.type}_1`, ref = c.lib.get(id), w = SPRITES[id]?.width ?? s * 1.2, own = colorOf(c, c.slot), d = c.stand.d.reset();
    d.x = cx + s * FRONT; d.y = cy + s * FRONT; d.bias = -s * FRONT * Math.SQRT2 + 0.02; d.w = w; d.tall = w / ref.aspect; d.fog = 2;
    d.r = own[0]; d.g = own[1]; d.b = own[2]; d.flash = g.ok ? 0.2 + 0.12 * Math.sin(c.time * 5) : -0.6;
    d.h = 0.06 + 0.05 * Math.sin(c.time * 3);
    c.stand.put(ref);
  }

  private drawAim(c: Ctx, a: NonNullable<Aim>): void {
    const k = AIM[a.kind], col = a.ok ? k.col : BAD, r = Math.max(0.6, a.radius);
    c.decals.put(DECAL.area, a.x, a.y, r, r, 0, Math.max(0.2, Math.min(0.42, r * 0.12)), 0, col[0], col[1], col[2], 0.55);
    c.decals.put(DECAL.ring, a.x, a.y, r, r, 0, 0.075, 1, col[0], col[1], col[2], 1);
    c.decals.put(DECAL.dashes, a.x, a.y, r * 0.86, r * 0.86, 0, 0.04, c.time * (a.ok ? 0.35 : 0), col[0], col[1], col[2], 0.9);
    const ref = c.atlas.get(k.art), s = c.cam.worldPerPxAt(a.x, a.y) * 30, bob = Math.sin(c.time * 4) * 0.08;
    c.over.put(ref, a.x, a.y, 0.6 + bob + s * 0.5, s * ref.aspect, s, a.ok ? 0 : 0.5, 0, 1, a.ok ? 1 : 0.6, a.ok ? 1 : 0.55, a.ok ? 1 : 0.8);
  }
}
