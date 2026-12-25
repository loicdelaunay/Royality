/** Déplacements : chemins, pas, séparation douce. */
import { Terrain, type Unit } from '../types.ts';
import { dist, distToRect } from './spatial.ts';
import { sheetOf } from './mods.ts';
import { has, mag, unitDef } from './stats.ts';
import type { World } from './world.ts';

export type Move = 'arrived' | 'moving' | 'stuck';

/** Vitesse en tuiles par tick, effets et route compris. */
export function speedOf(w: World, u: Unit): number {
  const t = w.tick;
  if (has(u, 'stun', t) || has(u, 'root', t)) return 0;
  let v = (unitDef(u).speed / 10) * sheetOf(u).speed;
  if (u.effects.length) v *= (1 + mag(u, 'haste', t)) * Math.max(0.15, 1 - mag(u, 'slow', t));
  const tile = Math.floor(u.y) * w.map.w + Math.floor(u.x);
  if (w.map.terrain[tile] === Terrain.Road) v *= 1.25;
  return v;
}

export function halt(u: Unit): void { u.path = []; u.dx = -1; u.dy = -1; }

export function faceTo(u: Unit, x: number, y: number): void {
  const a = x - u.x - (y - u.y);
  if (a > 0.05) u.face = 1; else if (a < -0.05) u.face = -1;
}

const free = (w: World, x: number, y: number): boolean => !w.grid.isBlocked(Math.floor(x), Math.floor(y));

/** Avance vers un point sans entrer dans une tuile pleine. Rend la distance non parcourue, ou -1 si bloqué. */
function stepTo(w: World, u: Unit, tx: number, ty: number, left: number): number {
  const dx = tx - u.x, dy = ty - u.y, d = Math.sqrt(dx * dx + dy * dy);
  if (d < 1e-6) return left;
  const k = d <= left ? 1 : left / d;
  const nx = u.x + dx * k, ny = u.y + dy * k;
  if (!free(w, nx, ny) && free(w, u.x, u.y)) return -1;
  faceTo(u, nx + dx * 0.1, ny + dy * 0.1);
  u.x = nx; u.y = ny;
  return d <= left ? left - d : 0;
}

/** Ligne droite dégagée avec une petite marge de chaque côté : sans elle, un arrondi suffit à accrocher un coin. */
function roomy(w: World, x0: number, y0: number, x1: number, y1: number): boolean {
  const dx = x1 - x0, dy = y1 - y0, d = Math.sqrt(dx * dx + dy * dy);
  if (d < 1e-6) return true;
  const ox = (-dy / d) * 0.12, oy = (dx / d) * 0.12;
  return w.grid.lineClear(x0 + ox, y0 + oy, x1 + ox, y1 + oy) && w.grid.lineClear(x0 - ox, y0 - oy, x1 - ox, y1 - oy);
}
/** Un point de passage frôlé suffit si la suite est dégagée : dans une foule, personne ne tourne autour. */
function cutCorner(w: World, u: Unit): boolean {
  const n = u.path[u.path.length - 2];
  return n !== undefined && roomy(w, u.x, u.y, (n % w.map.w) + 0.5, Math.floor(n / w.map.w) + 0.5);
}
/** Suit `u.path` pendant un tick. */
function follow(w: World, u: Unit, speed: number): void {
  let left = speed;
  while (left > 1e-6 && u.path.length > 0) {
    const i = u.path[u.path.length - 1]!, tx = i % w.map.w, ty = Math.floor(i / w.map.w);
    if (w.grid.isBlocked(tx, ty)) { u.path = []; return; }
    const cx = tx + 0.5, cy = ty + 0.5, d = dist(u.x, u.y, cx, cy);
    if (d < 0.02 || (d < 0.4 && cutCorner(w, u))) { u.path.pop(); continue; }
    const r = stepTo(w, u, cx, cy, left);
    if (r < 0) {
      // Accroché à un coin (bousculade) : retour au centre de sa tuile, puis nouveau chemin, garanti franchissable de là.
      const ox = Math.floor(u.x), oy = Math.floor(u.y);
      u.path = dist(u.x, u.y, ox + 0.5, oy + 0.5) < 0.02 ? [] : [oy * w.map.w + ox];
      return;
    }
    left = r;
  }
}

/**
 * Avance vers un rectangle (bâtiment) ou un point (sw = sh = 0) jusqu'à `reach`.
 * 'stuck' = impossible d'approcher davantage.
 */
export function approach(w: World, u: Unit, x: number, y: number, sw: number, sh: number, reach: number): Move {
  const d = distToRect(u.x, u.y, x, y, sw, sh);
  if (d <= reach && free(w, u.x, u.y)) { u.path = []; return 'arrived'; }
  const speed = speedOf(w, u);
  if (speed <= 0) return 'moving';
  const gx = x + sw / 2, gy = y + sh / 2;
  const drift = Math.abs(u.dx - gx) + Math.abs(u.dy - gy);
  if (sw === 0 && d < 5 && roomy(w, u.x, u.y, gx, gy)) {
    u.path = []; u.dx = gx; u.dy = gy;
    return stepTo(w, u, gx, gy, speed) < 0 ? 'stuck' : 'moving';
  }
  const stale = u.dx < 0 || drift > (sw > 0 ? 0.01 : 0.7 + d * 0.12);
  if (u.path.length === 0 || stale) {
    if (w.pathBudget > 0) {
      const goal = sw > 0 ? { x, y, w: sw, h: sh } : { x: Math.floor(x), y: Math.floor(y), w: 1, h: 1 };
      const path = w.grid.findPath(u.x, u.y, goal, sw > 0 ? reach : Math.max(0, reach - 1.42), undefined, true);
      w.pathBudget -= 60 + w.grid.expanded;
      if (!path) return 'stuck';
      u.dx = gx; u.dy = gy;
      u.path = path.length > 2 ? w.grid.smooth(path, u.x, u.y) : path;
      if (path.length === 0) {
        // Bonne tuile, mais au mauvais bord : on finit au centre avant de conclure.
        const cx = Math.floor(u.x) + 0.5, cy = Math.floor(u.y) + 0.5;
        if (dist(u.x, u.y, cx, cy) < 0.05) return 'stuck';
        return stepTo(w, u, cx, cy, speed) < 0 ? 'stuck' : 'moving';
      }
    } else if (u.path.length === 0) return 'moving';
  }
  follow(w, u, speed);
  return 'moving';
}

/** Rejoint la destination `dx,dy` déjà inscrite sur l'unité. */
export function approachPoint(w: World, u: Unit, reach: number): Move {
  if (u.dx < 0) return 'arrived';
  return approach(w, u, u.dx, u.dy, 0, 0, reach);
}

/** Fuit en ligne approximative à l'opposé d'un point (effet de peur). */
export function runFrom(w: World, u: Unit, x: number, y: number): void {
  const speed = speedOf(w, u);
  if (speed <= 0) return;
  let dx = u.x - x, dy = u.y - y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 0.01) { dx = u.id % 2 ? 1 : -1; dy = 0.5; } else { dx /= d; dy /= d; }
  u.path = [];
  // En face d'un mur, on dévie d'un côté fixe par unité pour ne pas trépigner.
  const s = u.id % 2 ? 1 : -1;
  for (const [ax, ay] of [[dx, dy], [dx * 0.7 - dy * 0.7 * s, dy * 0.7 + dx * 0.7 * s], [-dy * s, dx * s], [dy * s, -dx * s]] as const) {
    if (free(w, u.x + ax * 0.6, u.y + ay * 0.6) && stepTo(w, u, u.x + ax * 2, u.y + ay * 2, speed) >= 0) return;
  }
}

const scratch: Unit[] = [];
/** Séparation douce : deux corps qui se chevauchent s'écartent un peu à chaque tick, jamais dans un mur. */
export function separate(w: World): void {
  for (const a of w.s.units) {
    if (a.hp <= 0 || a.inside !== 0) continue;
    if (!free(w, a.x, a.y)) {
      // Coincée (chantier posé dessus, poussée) : elle rejoint la tuile libre la plus proche à pied.
      const f = w.grid.nearestFree(a.x, a.y);
      if (f) stepTo(w, a, f.x + 0.5, f.y + 0.5, 0.25);
    }
    const ra = unitDef(a).radius;
    for (const b of w.near(a.x, a.y, ra + 0.95, scratch)) {
      if (b.id <= a.id) continue;
      const min = (ra + unitDef(b).radius) * 0.95;
      let dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d >= min) continue;
      if (d < 0.01) { dx = ((a.id * 7 + b.id * 3) % 5) - 2.5; dy = ((a.id * 3 + b.id * 5) % 5) - 1.5; d = Math.sqrt(dx * dx + dy * dy); dx /= d; dy /= d; }
      else { dx /= d; dy /= d; }
      const push = Math.min(0.07, (min - Math.min(d, min)) * 0.3);
      const ma = unitDef(b).radius / (ra + unitDef(b).radius);
      nudge(w, a, -dx * push * 2 * ma, -dy * push * 2 * ma);
      nudge(w, b, dx * push * 2 * (1 - ma), dy * push * 2 * (1 - ma));
    }
  }
}
function nudge(w: World, u: Unit, dx: number, dy: number): void {
  if (free(w, u.x + dx, u.y + dy)) { u.x += dx; u.y += dy; }
  else if (free(w, u.x + dx, u.y)) u.x += dx;
  else if (free(w, u.x, u.y + dy)) u.y += dy;
}
