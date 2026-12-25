/**
 * Grille de déplacement et A* à 8 directions. Fonction pure de (terrain, tuiles bloquées) :
 * aucun résultat ne dépend des recherches précédentes, un instantané restauré donne donc les mêmes chemins.
 */
import { Terrain } from './types.ts';

export interface TileRect { x: number; y: number; w: number; h: number }

/** Coûts entiers. La route (vitesse x1.25) coûte 10 / 1.25 = 8. */
const ORTHO = 10, DIAG = 14, ROAD_ORTHO = 8, ROAD_DIAG = 11;
/** Clé du tas = ((f * KH) + h) * KN + nœud : un ordre total, donc un résultat indépendant de la forme du tas. */
const KH = 8192, KN = 131072;
/** Un bâtiment visé est « atteint » au contact, diagonale comprise (√0.5 ≈ 0.707). */
const TOUCH = 0.75;

export class PathGrid {
  readonly w: number;
  readonly h: number;
  /** Grilles internes bordées d'une tuile pleine : la boucle chaude se passe de tests de bornes. */
  private readonly W: number;
  private readonly natural: Uint8Array;
  private readonly solid: Uint8Array;
  private readonly ortho: Uint8Array;
  private readonly diag: Uint8Array;
  private readonly px: Int16Array;
  private readonly py: Int16Array;
  private readonly g: Int32Array;
  private readonly parent: Int32Array;
  private readonly mark: Int32Array;
  private gen = 0;
  private heap: Float64Array;
  private heapN = 0;
  private readonly area: Int32Array;
  private readonly queue: Int32Array;
  private areaVersion = -1;
  private ver = 0;
  private lastExpanded = 0;

  constructor(w: number, h: number, terrain: Uint8Array) {
    this.w = w; this.h = h;
    const W = w + 2, n = W * (h + 2);
    this.W = W;
    this.natural = new Uint8Array(n).fill(1);
    this.ortho = new Uint8Array(n).fill(ORTHO);
    this.diag = new Uint8Array(n).fill(DIAG);
    this.px = new Int16Array(n); this.py = new Int16Array(n);
    for (let i = 0; i < n; i++) { this.px[i] = (i % W) - 1; this.py[i] = Math.floor(i / W) - 1; }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const t = terrain[y * w + x]!, p = (y + 1) * W + x + 1;
        this.natural[p] = t === Terrain.Water || t === Terrain.Rock || t === Terrain.Forest ? 1 : 0;
        if (t === Terrain.Road) { this.ortho[p] = ROAD_ORTHO; this.diag[p] = ROAD_DIAG; }
      }
    }
    this.solid = this.natural.slice();
    this.g = new Int32Array(n); this.parent = new Int32Array(n); this.mark = new Int32Array(n);
    this.area = new Int32Array(n); this.queue = new Int32Array(n);
    this.heap = new Float64Array(n * 2);
  }

  /** Incrémenté quand la grille change réellement. Sert à invalider des chemins, jamais à décider d'un résultat. */
  get version(): number { return this.ver; }
  /** Nœuds développés par la dernière recherche (mesure de performance). */
  get expanded(): number { return this.lastExpanded; }

  /** Pose ou retire un bâtiment carré. Le terrain infranchissable le reste toujours. */
  setBlocked(x: number, y: number, size: number, blocked: boolean): void {
    let changed = false;
    for (let ty = Math.max(0, y); ty < Math.min(this.h, y + size); ty++) {
      for (let tx = Math.max(0, x); tx < Math.min(this.w, x + size); tx++) {
        const p = (ty + 1) * this.W + tx + 1;
        const v = blocked ? 1 : this.natural[p]!;
        if (this.solid[p] !== v) { this.solid[p] = v; changed = true; }
      }
    }
    if (changed) this.ver++;
  }

  isBlocked(tx: number, ty: number): boolean {
    if (tx < 0 || ty < 0 || tx >= this.w || ty >= this.h) return true;
    return this.solid[(ty + 1) * this.W + tx + 1] !== 0;
  }

  /** Les deux tuiles libres sont-elles reliées à pied ? (O(1) tant que la grille ne change pas) */
  connected(ax: number, ay: number, bx: number, by: number): boolean {
    if (this.isBlocked(ax, ay) || this.isBlocked(bx, by)) return false;
    this.refreshAreas();
    return this.area[(ay + 1) * this.W + ax + 1] === this.area[(by + 1) * this.W + bx + 1];
  }

  /**
   * Chemin en indices de tuile (y*w+x), ordre INVERSE : la prochaine étape est le dernier élément. La tuile de départ
   * n'y figure pas ; [] = déjà arrivé. `reach` = distance acceptée entre le centre de la tuile d'arrivée et le bord du
   * rectangle visé ; si ce rectangle est entièrement bloqué (bâtiment), son contact suffit toujours.
   * Rend null si inaccessible, ou, avec `allowPartial`, le chemin vers le point accessible le plus proche
   * ([] si l'unité y est déjà : l'appelant voit qu'elle ne peut pas s'approcher davantage).
   * Départ bloqué (unité sous un chantier, sortie de bâtiment) : le chemin commence par la tuile libre la plus proche.
   */
  findPath(sx: number, sy: number, goal: TileRect, reach: number, maxNodes = this.w * this.h, allowPartial = false): number[] | null {
    this.lastExpanded = 0;
    sx = Math.max(0, Math.min(this.w - 1, Math.floor(sx)));
    sy = Math.max(0, Math.min(this.h - 1, Math.floor(sy)));
    const r = Math.max(reach, this.fullyBlocked(goal) ? TOUCH : 0);
    if (rectDist2(sx, sy, goal) <= r * r) return [];
    this.refreshAreas();

    let exit = -1;
    if (this.isBlocked(sx, sy)) {
      const e = this.exitTile(sx, sy, goal);
      if (!e) return null;
      exit = e.y * this.w + e.x; sx = e.x; sy = e.y;
      if (rectDist2(sx, sy, goal) <= r * r) return [exit];
    }
    const zone = this.area[(sy + 1) * this.W + sx + 1]!;
    let target = goal, tr = r;
    if (!this.reachable(goal, r, zone)) {
      if (!allowPartial) return null;
      target = this.closestInZone(goal, zone, sx, sy); tr = 0;
    }
    const path = this.search(sx, sy, target, tr, maxNodes, allowPartial);
    if (path && exit >= 0) path.push(exit);
    return path;
  }

  /** Tuile libre la plus proche (distance euclidienne, puis indice), elle-même si elle est libre. */
  nearestFree(x: number, y: number, maxR = 16): { x: number; y: number } | null {
    const cx = Math.floor(x), cy = Math.floor(y);
    if (!this.isBlocked(cx, cy)) return { x: cx, y: cy };
    let best = Infinity, bx = -1, by = -1;
    for (let r = 1; r <= maxR && r * r < best; r++) {
      for (let ty = cy - r; ty <= cy + r; ty++) {
        const edge = ty === cy - r || ty === cy + r;
        for (let tx = cx - r; tx <= cx + r; tx += edge ? 1 : 2 * r) {
          if (this.isBlocked(tx, ty)) continue;
          const d = (tx - cx) * (tx - cx) + (ty - cy) * (ty - cy);
          if (d < best || (d === best && (ty < by || (ty === by && tx < bx)))) { best = d; bx = tx; by = ty; }
        }
      }
    }
    return bx < 0 || best > maxR * maxR ? null : { x: bx, y: by };
  }

  /**
   * Segment libre entre deux points réels : toutes les tuiles touchées sont franchissables et, quand il passe
   * exactement par un coin, les deux tuiles voisines aussi (même règle que les diagonales du A*).
   */
  lineClear(x0: number, y0: number, x1: number, y1: number): boolean {
    let tx = Math.floor(x0), ty = Math.floor(y0);
    const ex = Math.floor(x1), ey = Math.floor(y1);
    if (this.isBlocked(tx, ty) || this.isBlocked(ex, ey)) return false;
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
    const sx = ex > tx ? 1 : -1, sy = ey > ty ? 1 : -1;
    // Distances jusqu'à la prochaine frontière, multipliées par dx*dy pour comparer sans diviser.
    let nx = (sx > 0 ? tx + 1 - x0 : x0 - tx) * dy, ny = (sy > 0 ? ty + 1 - y0 : y0 - ty) * dx;
    while (tx !== ex || ty !== ey) {
      if (tx === ex) { ty += sy; ny += dx; }
      else if (ty === ey) { tx += sx; nx += dy; }
      else if (nx < ny) { tx += sx; nx += dy; }
      else if (ny < nx) { ty += sy; ny += dx; }
      else {
        if (this.isBlocked(tx + sx, ty) || this.isBlocked(tx, ty + sy)) return false;
        tx += sx; ty += sy; nx += dy; ny += dx;
      }
      if (this.isBlocked(tx, ty)) return false;
    }
    return true;
  }

  /**
   * Lissage facultatif : ne garde que les points de passage utiles, reliés par des segments libres (`lineClear`).
   * Les tronçons sur route sont laissés tels quels, pour qu'une unité ne coupe pas à travers champs.
   */
  smooth(path: readonly number[], sx: number, sy: number): number[] {
    const out: number[] = [];
    const w = this.w;
    const road = (i: number): boolean => this.ortho[(Math.floor(i / w) + 1) * this.W + (i % w) + 1] === ROAD_ORTHO;
    let ax = Math.floor(sx), ay = Math.floor(sy);
    for (let i = path.length - 1; i >= 0; i--) {
      const here = path[i]!, next = i > 0 ? path[i - 1]! : -1;
      const keep = next < 0 || road(here) || road(next)
        || !this.lineClear(ax + 0.5, ay + 0.5, (next % w) + 0.5, Math.floor(next / w) + 0.5);
      if (keep) { out.push(here); ax = here % w; ay = Math.floor(here / w); }
    }
    return out.reverse();
  }

  // ───────────── Interne ─────────────

  private fullyBlocked(g: TileRect): boolean {
    for (let y = g.y; y < g.y + g.h; y++) for (let x = g.x; x < g.x + g.w; x++) if (!this.isBlocked(x, y)) return false;
    return true;
  }

  /** Étiquette les zones reliées. Sans coupe de coin, la connexité à 8 directions égale celle à 4. */
  private refreshAreas(): void {
    if (this.areaVersion === this.ver) return;
    this.areaVersion = this.ver;
    const { area, solid, queue, W } = this;
    area.fill(0);
    let label = 0;
    for (let i = 0; i < area.length; i++) {
      if (area[i] !== 0 || solid[i] !== 0) continue;
      label++;
      let head = 0, tail = 0;
      queue[tail++] = i; area[i] = label;
      while (head < tail) {
        const p = queue[head++]!;
        if (area[p + 1] === 0 && solid[p + 1] === 0) { area[p + 1] = label; queue[tail++] = p + 1; }
        if (area[p - 1] === 0 && solid[p - 1] === 0) { area[p - 1] = label; queue[tail++] = p - 1; }
        if (area[p + W] === 0 && solid[p + W] === 0) { area[p + W] = label; queue[tail++] = p + W; }
        if (area[p - W] === 0 && solid[p - W] === 0) { area[p - W] = label; queue[tail++] = p - W; }
      }
    }
  }

  private zoneAt(x: number, y: number): number {
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.area[(y + 1) * this.W + x + 1]!;
  }

  private reachable(g: TileRect, r: number, zone: number): boolean {
    const m = Math.ceil(r), r2 = r * r;
    for (let y = g.y - m; y < g.y + g.h + m; y++) {
      for (let x = g.x - m; x < g.x + g.w + m; x++) {
        if (this.zoneAt(x, y) === zone && rectDist2(x, y, g) <= r2) return true;
      }
    }
    return false;
  }

  /** Tuile de la zone la plus proche du rectangle ; à égalité, la plus proche du départ, puis le plus petit indice. */
  private closestInZone(g: TileRect, zone: number, sx: number, sy: number): TileRect {
    let best = Infinity, near = Infinity, bx = sx, by = sy;
    const span = Math.max(this.w, this.h) + Math.max(Math.abs(g.x), Math.abs(g.y));
    for (let m = 0; m <= span && (m - 1) * (m - 1) <= best; m++) {
      const y0 = g.y - m, y1 = g.y + g.h - 1 + m, x0 = g.x - m, x1 = g.x + g.w - 1 + m;
      for (let y = Math.max(0, y0); y <= Math.min(this.h - 1, y1); y++) {
        const edge = m === 0 || y === y0 || y === y1;
        for (let x = x0; x <= x1; x += edge || x1 === x0 ? 1 : x1 - x0) {
          if (this.zoneAt(x, y) !== zone) continue;
          const d = rectDist2(x, y, g), n = (x - sx) * (x - sx) + (y - sy) * (y - sy);
          if (d < best || (d === best && (n < near || (n === near && (y < by || (y === by && x < bx)))))) { best = d; near = n; bx = x; by = y; }
        }
      }
    }
    return { x: bx, y: by, w: 1, h: 1 };
  }

  /** Sortie d'une tuile bloquée : premier anneau qui contient du libre, en préférant le côté du but. */
  private exitTile(sx: number, sy: number, g: TileRect): { x: number; y: number } | null {
    for (let r = 1; r <= 12; r++) {
      let best = Infinity, bx = -1, by = -1;
      for (let y = sy - r; y <= sy + r; y++) {
        const edge = y === sy - r || y === sy + r;
        for (let x = sx - r; x <= sx + r; x += edge ? 1 : 2 * r) {
          if (this.isBlocked(x, y)) continue;
          const d = Math.sqrt(rectDist2(x, y, g)) + Math.sqrt((x - sx) * (x - sx) + (y - sy) * (y - sy));
          if (d < best) { best = d; bx = x; by = y; }
        }
      }
      if (bx >= 0) return { x: bx, y: by };
    }
    return null;
  }

  private push(key: number): void {
    let h = this.heap;
    if (this.heapN === h.length) { const b = new Float64Array(h.length * 2); b.set(h); h = this.heap = b; }
    let i = this.heapN++;
    while (i > 0) {
      const up = (i - 1) >> 1, k = h[up]!;
      if (k <= key) break;
      h[i] = k; i = up;
    }
    h[i] = key;
  }

  private pop(): number {
    const h = this.heap, top = h[0]!, n = --this.heapN;
    if (n > 0) {
      const last = h[n]!;
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && h[c + 1]! < h[c]!) c++;
        if (h[c]! >= last) break;
        h[i] = h[c]!; i = c;
      }
      h[i] = last;
    }
    return top;
  }

  private search(sx: number, sy: number, goal: TileRect, reach: number, maxNodes: number, partial: boolean): number[] | null {
    const { W, solid, ortho, diag, g, parent, mark, px, py } = this;
    const open = ++this.gen * 2, closed = open + 1;
    this.heapN = 0;
    const r2 = reach * reach, m = Math.ceil(reach);
    // Carré englobant de la zone d'arrivée : l'estimation reste un minorant exact.
    const gx0 = goal.x - m, gx1 = goal.x + goal.w - 1 + m, gy0 = goal.y - m, gy1 = goal.y + goal.h - 1 + m;
    const start = (sy + 1) * W + sx + 1;
    const est = (p: number): number => {
      const x = px[p]!, y = py[p]!;
      const dx = x < gx0 ? gx0 - x : x > gx1 ? x - gx1 : 0, dy = y < gy0 ? gy0 - y : y > gy1 ? y - gy1 : 0;
      return dx > dy ? ROAD_ORTHO * dx + (ROAD_DIAG - ROAD_ORTHO) * dy : ROAD_ORTHO * dy + (ROAD_DIAG - ROAD_ORTHO) * dx;
    };
    const relax = (p: number, q: number, cost: number): void => {
      const s = mark[q]!;
      if (s === closed || (s === open && g[q]! <= cost)) return;
      mark[q] = open; g[q] = cost; parent[q] = p;
      const e = est(q);
      this.push(((cost + e) * KH + e) * KN + q);
    };
    mark[start] = open; g[start] = 0; parent[start] = -1;
    this.push((est(start) * KH + est(start)) * KN + start);
    let bestH = Infinity, bestP = start, count = 0, found = -1;
    while (this.heapN > 0) {
      const key = this.pop(), p = key - Math.floor(key / KN) * KN;
      if (mark[p] === closed) continue;
      mark[p] = closed;
      const x = px[p]!, y = py[p]!;
      const ddx = x + 0.5 < goal.x ? goal.x - x - 0.5 : x + 0.5 > goal.x + goal.w ? x + 0.5 - goal.x - goal.w : 0;
      const ddy = y + 0.5 < goal.y ? goal.y - y - 0.5 : y + 0.5 > goal.y + goal.h ? y + 0.5 - goal.y - goal.h : 0;
      const d2 = ddx * ddx + ddy * ddy;
      if (d2 <= r2) { found = p; break; }
      if (d2 < bestH) { bestH = d2; bestP = p; }
      if (++count >= maxNodes) break;
      const c = g[p]!;
      const e = solid[p + 1] === 0, o = solid[p - 1] === 0, s = solid[p + W] === 0, n = solid[p - W] === 0;
      if (e) relax(p, p + 1, c + ortho[p + 1]!);
      if (o) relax(p, p - 1, c + ortho[p - 1]!);
      if (s) relax(p, p + W, c + ortho[p + W]!);
      if (n) relax(p, p - W, c + ortho[p - W]!);
      if (s && e && solid[p + W + 1] === 0) relax(p, p + W + 1, c + diag[p + W + 1]!);
      if (s && o && solid[p + W - 1] === 0) relax(p, p + W - 1, c + diag[p + W - 1]!);
      if (n && e && solid[p - W + 1] === 0) relax(p, p - W + 1, c + diag[p - W + 1]!);
      if (n && o && solid[p - W - 1] === 0) relax(p, p - W - 1, c + diag[p - W - 1]!);
    }
    this.lastExpanded = count;
    if (found < 0) { if (!partial) return null; found = bestP; }
    const path: number[] = [];
    for (let p = found; p !== start; p = parent[p]!) path.push(py[p]! * this.w + px[p]!);
    return path;
  }
}

/** Carré de la distance entre le centre de la tuile et le bord du rectangle (0 dedans). */
function rectDist2(tx: number, ty: number, g: TileRect): number {
  const dx = Math.max(g.x - tx - 0.5, 0, tx + 0.5 - g.x - g.w), dy = Math.max(g.y - ty - 0.5, 0, ty + 0.5 - g.y - g.h);
  return dx * dx + dy * dy;
}
