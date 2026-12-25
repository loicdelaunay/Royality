/** Index spatial par seaux, reconstruit à chaque début de tick : l'ordre des résultats ne dépend que de l'état. */
import type { Building, Unit } from '../types.ts';
import { BUILDINGS } from '../content/index.ts';

const CELL = 4;

export class UnitIndex {
  private readonly cw: number;
  private readonly ch: number;
  private readonly start: Int32Array;
  private readonly fill: Int32Array;
  private cells = new Int32Array(256);
  private items: Unit[] = [];

  constructor(w: number, h: number) {
    this.cw = Math.ceil(w / CELL); this.ch = Math.ceil(h / CELL);
    this.start = new Int32Array(this.cw * this.ch + 1);
    this.fill = new Int32Array(this.cw * this.ch + 1);
  }

  private cell(x: number, y: number): number {
    const cx = Math.max(0, Math.min(this.cw - 1, Math.floor(x / CELL)));
    const cy = Math.max(0, Math.min(this.ch - 1, Math.floor(y / CELL)));
    return cy * this.cw + cx;
  }

  rebuild(units: readonly Unit[]): void {
    const { start, fill } = this;
    if (this.cells.length < units.length) this.cells = new Int32Array(units.length * 2);
    start.fill(0);
    let n = 0;
    for (let i = 0; i < units.length; i++) {
      const u = units[i]!;
      if (u.hp <= 0 || u.inside !== 0) { this.cells[i] = -1; continue; }
      const c = this.cell(u.x, u.y);
      this.cells[i] = c; start[c + 1]!++; n++;
    }
    for (let c = 0; c < start.length - 1; c++) { start[c + 1]! += start[c]!; fill[c] = start[c]!; }
    this.items.length = n;
    for (let i = 0; i < units.length; i++) {
      const c = this.cells[i]!;
      if (c >= 0) this.items[fill[c]!++] = units[i]!;
    }
  }

  /** Unités vivantes et dehors à moins de r, ajoutées à `out` (vidé d'abord). */
  query(x: number, y: number, r: number, out: Unit[]): Unit[] {
    out.length = 0;
    const x0 = Math.max(0, Math.floor((x - r) / CELL)), x1 = Math.min(this.cw - 1, Math.floor((x + r) / CELL));
    const y0 = Math.max(0, Math.floor((y - r) / CELL)), y1 = Math.min(this.ch - 1, Math.floor((y + r) / CELL));
    const r2 = r * r;
    for (let cy = y0; cy <= y1; cy++) {
      const a = this.start[cy * this.cw + x0]!, b = this.start[cy * this.cw + x1 + 1]!;
      for (let i = a; i < b; i++) {
        const u = this.items[i]!;
        const dx = u.x - x, dy = u.y - y;
        if (dx * dx + dy * dy <= r2 && u.hp > 0 && u.inside === 0) out.push(u);
      }
    }
    return out;
  }
}

const BCELL = 8;
/** Les bâtiments bougent rarement : l'index n'est refait que quand leur liste change. */
export class BuildingIndex {
  private readonly cw: number;
  private readonly ch: number;
  private readonly cells: Building[][];

  constructor(w: number, h: number) {
    this.cw = Math.ceil(w / BCELL); this.ch = Math.ceil(h / BCELL);
    this.cells = Array.from({ length: this.cw * this.ch }, () => []);
  }

  rebuild(list: readonly Building[]): void {
    for (const c of this.cells) c.length = 0;
    for (const b of list) {
      if (b.hp <= 0) continue;
      const half = BUILDINGS[b.type]!.size / 2;
      this.cells[Math.floor((b.y + half) / BCELL) * this.cw + Math.floor((b.x + half) / BCELL)]!.push(b);
    }
  }

  /** Bâtiments debout dont le bord est à moins de r. */
  query(x: number, y: number, r: number, out: Building[]): Building[] {
    out.length = 0;
    const m = r + 2;
    const x0 = Math.max(0, Math.floor((x - m) / BCELL)), x1 = Math.min(this.cw - 1, Math.floor((x + m) / BCELL));
    const y0 = Math.max(0, Math.floor((y - m) / BCELL)), y1 = Math.min(this.ch - 1, Math.floor((y + m) / BCELL));
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        for (const b of this.cells[cy * this.cw + cx]!) {
          if (b.hp > 0 && distToBuilding(x, y, b) <= r) out.push(b);
        }
      }
    }
    return out;
  }
}

export function distToRect(px: number, py: number, x: number, y: number, w: number, h: number): number {
  const dx = Math.max(x - px, 0, px - x - w), dy = Math.max(y - py, 0, py - y - h);
  return Math.sqrt(dx * dx + dy * dy);
}
export function distToBuilding(px: number, py: number, b: Building): number {
  const s = BUILDINGS[b.type]!.size;
  return distToRect(px, py, b.x, b.y, s, s);
}
export function dist(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx, dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}
/** Écart bord à bord de deux carrés posés sur la grille. */
export function gapRects(ax: number, ay: number, as: number, bx: number, by: number, bs: number): number {
  const dx = Math.max(bx - ax - as, 0, ax - bx - bs), dy = Math.max(by - ay - as, 0, ay - by - bs);
  return Math.sqrt(dx * dx + dy * dy);
}
