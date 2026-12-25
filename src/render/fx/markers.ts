/** Repères des objectifs de campagne : une grande flèche de papier au-dessus du lieu, ou au bord de l'écran quand il est hors champ. */
import type { ObjectiveState } from '../../sim/types.ts';
import type { Buildings } from '../buildings.ts';
import { RIGHT } from '../camera.ts';
import type { Ctx } from '../ctx.ts';
import type { Units } from '../units.ts';
import { clamp, clamp01, easeOutBack } from '../util.ts';
import { DECAL } from './decals.ts';

/**
 * Place que l'interface laisse libre, en px : marges des quatre bords, et panneaux posés à gauche (objectifs en haut, mini-carte en bas).
 * Sur un téléphone, les boutons d'action occupent tout le bord droit.
 */
export interface Frame { left: number; right: number; top: number; bottom: number; panelW: number; panelH: number; mapW: number; mapH: number }
const PHONE: Frame = { left: 52, right: 104, top: 84, bottom: 62, panelW: 84, panelH: 112, mapW: 180, mapH: 122 };
const DESK: Frame = { left: 64, right: 64, top: 112, bottom: 156, panelW: 326, panelH: 384, mapW: 318, mapH: 214 };
export const frameFor = (h: number): Frame => (h < 520 ? PHONE : DESK);

export interface EdgePoint { x: number; y: number; /** Angle de la flèche à l'écran, 0 = pointe vers le bas, sens horaire. */ rot: number; off: boolean }
/** Ramène un point de l'écran dans le cadre libre, le long de la droite qui le joint au centre. */
export function toEdge(sx: number, sy: number, w: number, h: number, f: Frame, out: EdgePoint): EdgePoint {
  const cx = (f.left + w - f.right) / 2, cy = (f.top + h - f.bottom) / 2, dx = sx - cx, dy = sy - cy, hx = (w - f.left - f.right) / 2, hy = (h - f.bottom - f.top) / 2;
  const k = Math.max(Math.abs(dx) / Math.max(1, hx), Math.abs(dy) / Math.max(1, hy));
  out.off = k > 1; out.x = sx; out.y = sy; out.rot = 0;
  if (k <= 1) return out;
  out.x = cx + dx / k; out.y = cy + dy / k; out.rot = Math.atan2(dy, dx) - Math.PI / 2;
  // Sous un panneau de gauche, la flèche glisse jusqu'à en sortir, par le côté le plus proche.
  const low = h - f.mapH;
  if (out.x < f.panelW && out.y < f.panelH) { if (f.panelW - out.x < f.panelH - out.y) out.x = f.panelW; else out.y = f.panelH; }
  if (out.x < f.mapW && out.y > low) { if (f.mapW - out.x < out.y - low) out.x = f.mapW; else out.y = low; }
  return out;
}
interface Mark { t: number; edge: number; mark: number }
interface Aim { x: number; y: number; top: number; /** Un simple lieu, sans rien dessus : on l'entoure. */ bare: boolean; grand: boolean }

export class Markers {
  private readonly marks = new Map<string, Mark>();
  private stamp = 0;
  private readonly s = { x: 0, y: 0 };
  private readonly g = { x: 0, y: 0 };
  private readonly a: Aim = { x: 0, y: 0, top: 0, bare: true, grand: false };
  private readonly e: EdgePoint = { x: 0, y: 0, rot: 0, off: false };
  /** Lieux déjà fléchés pour cette image : deux objectifs au même endroit se partagent la flèche. */
  private readonly busy: { x: number; y: number }[] = [];
  /** Flèches déjà posées au bord, en px. */
  private readonly rim: { x: number; y: number }[] = [];

  draw(c: Ctx, units: Units, buildings: Buildings): void {
    const list = c.sim.state.scenario?.objectives;
    this.stamp++;
    this.busy.length = this.rim.length = 0;
    if (list) {
      // Les principaux d'abord : deux flèches ne se posent pas au même endroit.
      for (const o of list) if (o.main && o.status === 'active') this.one(c, units, buildings, o);
      for (const o of list) if (!o.main && o.status === 'active') this.one(c, units, buildings, o);
    }
    for (const [id, m] of this.marks) if (m.mark !== this.stamp) this.marks.delete(id);
  }

  /** Où se tient la cible, et de combien la dépasser vers le haut de l'écran, en tuiles. Vue, elle se suit de près ; cachée par le brouillard, on ne montre que le lieu connu. */
  private aim(c: Ctx, units: Units, buildings: Buildings, o: ObjectiveState): Aim {
    const a = this.a, u = o.target ? units.views.get(o.target) : undefined, b = o.target && !u ? buildings.views.get(o.target) : undefined;
    a.x = o.x; a.y = o.y; a.top = 1.1; a.bare = !u && !b; a.grand = false;
    if (u && u.vis > 0.3) {
      const mid = u.grand ? (u.flip < 0 ? -u.mid : u.mid) * c.unitScale : 0;
      a.x = u.x + RIGHT.x * mid; a.y = u.y + RIGHT.y * mid; a.grand = u.grand;
      // Au-dessus du nom et de la grande barre d'une bête.
      a.top = u.top * c.unitScale + u.hover + (u.grand ? c.cam.worldPerPxAt(u.x, u.y) * 58 : 0.5);
    } else if (b) { a.x = b.ax + RIGHT.x * b.mid; a.y = b.ay + RIGHT.y * b.mid; a.top = b.top + 0.3; }
    else if (c.sim.state.drops.some((d) => Math.abs(d.x - o.x) + Math.abs(d.y - o.y) < 0.6)) a.top = 1.9;
    return a;
  }

  private one(c: Ctx, units: Units, buildings: Buildings, o: ObjectiveState): void {
    const { x, y, top, bare, grand } = this.aim(c, units, buildings, o);
    if (x < 0 || y < 0 || this.busy.some((q) => Math.abs(q.x - x) + Math.abs(q.y - y) < 1.5)) return;
    this.busy.push({ x, y });
    let m = this.marks.get(o.id);
    if (!m) { m = { t: 0, edge: 0, mark: 0 }; this.marks.set(o.id, m); }
    m.mark = this.stamp; m.t += c.dt;
    const cam = c.cam, w = cam.width, h = cam.height, frame = frameFor(h), per = cam.worldPerPxAt(x, y), foot = cam.groundToScreen(x, y, 0, this.s), up = top / per, body = foot.y - up * 0.4;
    // À l'écran dès qu'on en voit le corps : sinon une haute tour désignerait le ciel.
    const shown = foot.x > 20 && foot.x < w - 20 && body > frame.top && body < h - 20, e = toEdge(foot.x, foot.y - up, w, h, frame, this.e), off = e.off && !shown;
    m.edge = clamp01(m.edge + (off ? c.dt : -c.dt) * 6);
    const ref = c.atlas.get(o.main ? 'markMain' : 'markSide'), born = easeOutBack(clamp01(m.t / 0.45)), hop = Math.abs(Math.sin(c.time * 3.1 + (o.main ? 0 : 1)));
    if (!off) {
      const s = clamp(per * (o.main ? 84 : 60) * born, 0.7, 4), r = (o.main ? 1.15 : 0.9) + hop * 0.2, room = (foot.y - frame.top) * per - s * 0.5;
      // Une bête dont la tête sort du cadre se voit bien assez.
      if (grand && top > room) return;
      if (bare) { c.decals.put(DECAL.ring, x, y, r, r, 0, 0.1, 1, 0.88, 0.65, 0.15, 1); c.decals.put(DECAL.area, x, y, r, r, 0, 0.3, 0, 0.98, 0.82, 0.36, 0.6); }
      const rise = Math.min(top + s * (0.55 + 0.28 * hop), room);
      c.over.put(ref, x + cam.upX * rise, y + cam.upZ * rise, cam.upY * rise, s * (1 + 0.06 * hop), s * (1 - 0.06 * hop), Math.sin(c.time * 1.4) * 0.04, 0, 1, 1, 1, 1);
      return;
    }
    // Hors champ : posée à même l'écran, la pointe vers le lieu, avec un petit pas dans cette direction.
    // Deux lieux dans la même direction : les flèches se rangent côte à côte le long du bord.
    const upright = Math.abs(Math.sin(e.rot)) > 0.7 && (e.x < frame.left + 1 || e.x > w - frame.right - 1);
    for (let i = 0; i < 4 && this.rim.some((q) => Math.abs(q.x - e.x) < 58 && Math.abs(q.y - e.y) < 58); i++) { if (upright) e.y += e.y > h / 2 ? -62 : 62; else e.x += e.x > w / 2 ? -62 : 62; }
    this.rim.push({ x: e.x, y: e.y });
    const step = 5 * hop, at = cam.screenToGround(e.x - Math.sin(e.rot) * step, e.y + Math.cos(e.rot) * step, this.g), s = cam.worldPerPxAt(at.x, at.y) * (o.main ? 76 : 56) * easeOutBack(m.edge) * born;
    if (s > 0.01) c.over.put(ref, at.x, at.y, 0, s, s, e.rot, 0, 1, 1, 1, 1);
  }
}
