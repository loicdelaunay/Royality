/** Règles d'emplacement. */
import { BUILDINGS, RULES } from '../content/index.ts';
import { Terrain, type Building, type BuildingTypeId, type Slot } from '../types.ts';
import type { Verdict } from '../api.ts';
import { onQuestGround } from './quests.ts';
import { gapRects } from './spatial.ts';
import { bDef, done } from './stats.ts';
import type { World } from './world.ts';

const OK: Verdict = { ok: true };
const no = (detail: string): Verdict => ({ ok: false, reason: 'placement', detail });

/** Délai au bout duquel un chantier que personne n'est venu commencer ne retient plus un gisement. */
const IDLE_SITE = 600;
/** Chantier adverse à l'abandon sur ce gisement : qui veut vraiment y bâtir prend la place. */
export function idleRival(w: World, slot: Slot, x: number, y: number): Building | undefined {
  const b = w.depositAt.has(y * w.map.w + x) ? w.buildings.get(w.occ[y * w.map.w + x]!) : undefined;
  return b && b.x === x && b.y === y && b.progress === 0 && w.tick - b.bornAt >= IDLE_SITE && !w.ally(b.owner, slot) ? b : undefined;
}

export function placementOf(w: World, slot: Slot, type: BuildingTypeId, x: number, y: number): Verdict {
  const d = BUILDINGS[type];
  if (!d || !Number.isInteger(x) || !Number.isInteger(y)) return { ok: false, reason: 'invalid' };
  const n = d.size, W = w.map.w, H = w.map.h;
  if (x < 1 || y < 1 || x + n > W - 1 || y + n > H - 1) return no('bounds');
  const team = w.team(slot);
  for (let ty = y; ty < y + n; ty++) for (let tx = x; tx < x + n; tx++) if (w.sight(team, tx, ty) === 0) return { ok: false, reason: 'fog' };
  const spot = d.role === 'post' ? w.map.deposits[(w.depositAt.get(y * W + x) ?? 0) - 1] : undefined;
  if (d.role === 'post' && (!spot || spot.x !== x || spot.y !== y)) return no('deposit');
  const idle = spot ? idleRival(w, slot, x, y)?.id ?? 0 : 0, taken = (i: number): boolean => w.occ[i] !== 0 && w.occ[i] !== idle;
  for (let ty = y; ty < y + n; ty++) {
    for (let tx = x; tx < x + n; tx++) {
      const i = ty * W + tx, t = w.map.terrain[i];
      if (t !== Terrain.Grass && t !== Terrain.Dirt && t !== Terrain.Road) return no('terrain');
      if (taken(i)) return no('occupied');
      if (!spot && w.depositAt.has(i)) return no('deposit');
    }
  }
  for (let ty = y - 1; ty <= y + n; ty++) for (let tx = x - 1; tx <= x + n; tx++) if (taken(ty * W + tx)) return no('spacing');
  if (w.s.quests.length > 0 && onQuestGround(w, x, y, n)) return no('spacing');
  if (!spot && !inRange(w, slot, x, y, n)) return no('range');
  return keepsPassage(w, slot, x, y, n) ? OK : no('blocked');
}

/** Seul un bâtiment achevé étend le royaume : sinon on irait de chantier en chantier jusque chez l'ennemi, en une seconde. */
function inRange(w: World, slot: Slot, x: number, y: number, n: number): boolean {
  for (const b of w.ownBuildings(slot)) if (done(b) && gapRects(x, y, n, b.x, b.y, bDef(b).size) <= RULES.buildRange) return true;
  return false;
}

const M = 5;
/**
 * Un bâtiment ne doit jamais couper un passage : après la pose, les tuiles libres qui le bordent doivent rester
 * reliées entre elles dans un petit voisinage, et être accessibles depuis le palais.
 */
function keepsPassage(w: World, slot: Slot, x: number, y: number, n: number): boolean {
  const g = w.grid, ring: [number, number][] = [];
  for (let i = -1; i < n; i++) ring.push([x + i, y - 1]);
  for (let i = -1; i < n; i++) ring.push([x + n, y + i]);
  for (let i = n; i > -1; i--) ring.push([x + i, y + n]);
  for (let i = n; i > -1; i--) ring.push([x - 1, y + i]);
  let segments = 0, first: [number, number] | null = null;
  for (let i = 0; i < ring.length; i++) {
    const [a, b] = ring[i]!, [c, d] = ring[(i + ring.length - 1) % ring.length]!;
    if (g.isBlocked(a, b)) continue;
    first ??= [a, b];
    if (g.isBlocked(c, d)) segments++;
  }
  if (!first) return false;
  const palace = w.palace(slot);
  if (palace) {
    const door = w.door(palace, 0);
    if (!g.connected(first[0], first[1], Math.floor(door.x), Math.floor(door.y))) return false;
  }
  if (segments <= 1) return true;
  const S = n + 2 * M, seen = new Uint8Array(S * S), stack: number[] = [];
  const visit = (tx: number, ty: number): void => {
    const lx = tx - x + M, ly = ty - y + M;
    if (lx < 0 || ly < 0 || lx >= S || ly >= S || seen[ly * S + lx]) return;
    if (g.isBlocked(tx, ty) || (tx >= x && tx < x + n && ty >= y && ty < y + n)) return;
    seen[ly * S + lx] = 1; stack.push(ty * w.map.w + tx);
  };
  visit(first[0], first[1]);
  while (stack.length) {
    const i = stack.pop()!, tx = i % w.map.w, ty = Math.floor(i / w.map.w);
    visit(tx + 1, ty); visit(tx - 1, ty); visit(tx, ty + 1); visit(tx, ty - 1);
  }
  return ring.every(([a, b]) => g.isBlocked(a, b) || seen[(b - y + M) * S + a - x + M] === 1);
}

/** Maisons et cimetières : mêmes règles, en laissant en plus le voisinage des gisements dégagé. */
export function canPlaceAuto(w: World, slot: Slot, type: BuildingTypeId, x: number, y: number): boolean {
  if (!placementOf(w, slot, type, x, y).ok) return false;
  const n = BUILDINGS[type]!.size;
  for (let ty = y - 1; ty <= y + n; ty++) for (let tx = x - 1; tx <= x + n; tx++) if (w.depositAt.has(ty * w.map.w + tx)) return false;
  return true;
}
