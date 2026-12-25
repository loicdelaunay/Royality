/** Civils et troupes sans volonté propre : bâtisseurs, collecteurs, caravanes, gardes, invocations. */
import { RULES } from '../content/index.ts';
import type { Building, Unit } from '../types.ts';
import { engage } from './combat.ts';
import { repairable, workOn } from './kingdom.ts';
import { realmMod } from './mods.ts';
import { approach, approachPoint, halt, type Move } from './move.ts';
import { nearestFoe, nearestFoeBuilding } from './senses.ts';
import { dist, distToBuilding } from './spatial.ts';
import { bCx, bCy, bDef, done, unitDef } from './stats.ts';
import type { World } from './world.ts';

const go = (w: World, u: Unit, b: Building, reach: number): Move => { const s = bDef(b).size; return approach(w, u, b.x, b.y, s, s, reach); };

function enter(u: Unit, b: Building): void { halt(u); u.inside = b.id; u.x = u.px = bCx(b); u.y = u.py = bCy(b); u.target = 0; u.activity = 'idle'; }
/** Retour au palais ; rend true une fois dedans. */
function goInside(w: World, u: Unit): boolean {
  const h = w.palace(u.owner);
  if (!h) return false;
  if (go(w, u, h, 0.9) !== 'arrived') return false;
  enter(u, h);
  return true;
}

// ───────────── Bâtisseurs ─────────────
function crews(w: World, u: Unit): Map<number, number> {
  const m = new Map<number, number>();
  for (const o of w.own(u.owner)) if (o.id !== u.id && o.hp > 0 && (o.activity === 'build' || o.activity === 'repair')) m.set(o.target, (m.get(o.target) ?? 0) + 1);
  return m;
}
/** Chantier le plus proche d'abord, en évitant d'entasser tout le monde ; puis les réparations. */
function findJob(w: World, u: Unit): Building | undefined {
  const crew = crews(w, u);
  let best: Building | undefined, score = Infinity;
  for (const b of w.ownBuildings(u.owner)) {
    if (b.hp <= 0) continue;
    const site = b.progress < 1 && bDef(b).playerBuilt;
    if (!site && !repairable(w, b)) continue;
    const n = crew.get(b.id) ?? 0;
    if (n >= RULES.buildersMaxPerSite) continue;
    const s = distToBuilding(u.x, u.y, b) + n * 14 + (site ? 0 : 60) - (b.id === u.target ? 4 : 0) - (site ? b.progress * 6 : 0);
    if (s < score) { score = s; best = b; }
  }
  return best;
}
export function thinkBuilder(w: World, u: Unit): void {
  u.thinkAt = w.tick + 12 + (u.id % 5);
  const cur = w.buildings.get(u.target);
  if (u.activity === 'build' && cur && cur.progress < 1) return;
  const b = findJob(w, u);
  if (!b) { if (u.inside === 0) { u.activity = 'goHome'; u.target = 0; } return; }
  if (u.inside !== 0) w.leave(u);
  u.activity = b.progress < 1 ? 'build' : 'repair';
  u.target = b.id;
}
export function actBuilder(w: World, u: Unit): void {
  if (u.inside !== 0) return;
  if (u.activity === 'goHome') { goInside(w, u); return; }
  if (u.activity !== 'build' && u.activity !== 'repair') return;
  const b = w.buildings.get(u.target);
  if (!b || (b.progress >= 1 && !repairable(w, b))) { u.target = 0; u.activity = 'idle'; u.thinkAt = w.tick; return; }
  const m = go(w, u, b, 0.95);
  if (m === 'arrived') workOn(w, b);
  else if (m === 'stuck') { u.activity = 'goHome'; u.target = 0; u.thinkAt = w.tick + 30; }
}

// ───────────── Collecteurs ─────────────
function findTill(w: World, u: Unit, min: number, r: number): Building | undefined {
  let best: Building | undefined, score = 0;
  const own = w.own(u.owner);
  for (const b of w.ownBuildings(u.owner)) {
    if (b.gold < min || !done(b) || bDef(b).role === 'palace') continue;
    const d = distToBuilding(u.x, u.y, b);
    if (d > r || own.some((o) => o.id !== u.id && o.hp > 0 && o.activity === 'collect' && o.target === b.id)) continue;
    const s = Math.min(b.gold, RULES.collectorCapacity) / (12 + d);
    if (s > score) { score = s; best = b; }
  }
  return best;
}
export function thinkCollector(w: World, u: Unit): void {
  u.thinkAt = w.tick + 10 + (u.id % 7);
  // Frappé en route : on rentre au palais avec ce qu'on a.
  if (u.inside === 0 && w.tick - u.hurtAt < 30) { u.activity = u.gold > 0 ? 'deliver' : 'flee'; u.target = 0; return; }
  if (u.activity === 'collect' && w.buildings.has(u.target)) return;
  if (u.activity === 'deliver' || u.activity === 'flee') return;
  const b = findTill(w, u, RULES.collectorMinGold, 999);
  if (!b) { if (u.inside === 0) u.activity = u.gold > 0 ? 'deliver' : 'goHome'; return; }
  if (u.inside !== 0) w.leave(u);
  u.activity = 'collect'; u.target = b.id;
}
export function actCollector(w: World, u: Unit): void {
  if (u.inside !== 0) return;
  if (u.activity === 'collect') {
    const b = w.buildings.get(u.target);
    if (!b) { u.target = 0; u.activity = u.gold > 0 ? 'deliver' : 'idle'; u.thinkAt = w.tick; return; }
    const m = go(w, u, b, 0.95);
    if (m === 'moving') return;
    if (m === 'arrived') { const n = Math.min(b.gold, RULES.collectorCapacity - u.gold); b.gold -= n; u.gold += n; }
    const next = u.gold < RULES.collectorCapacity - 20 ? findTill(w, u, 15, 16) : undefined;
    if (next && next.id !== b.id) u.target = next.id; else { u.activity = 'deliver'; u.target = 0; }
    return;
  }
  if (u.activity !== 'deliver' && u.activity !== 'goHome' && u.activity !== 'flee') return;
  if (!goInside(w, u)) return;
  deposit(w, u, (w.player(u.owner).race === 'human' ? RULES.humanTaxBonus : 1) * realmMod(w, u.owner, 'tax'));
  u.thinkAt = w.tick + 8;
}
function deposit(w: World, u: Unit, mul: number): void {
  if (u.gold <= 0) return;
  const h = w.palace(u.owner)!;
  w.pay(u.owner, Math.round(u.gold * mul), bCx(h), bCy(h));
  u.gold = 0;
}

// ───────────── Caravanes ─────────────
export function actCaravan(w: World, u: Unit): void {
  if (u.activity === 'travel') {
    const b = w.buildings.get(u.target);
    if (!b) { u.activity = 'deliver'; u.target = 0; return; }
    const m = go(w, u, b, 1.1);
    if (m === 'moving') return;
    const from = w.buildings.get(u.home) ?? w.palace(u.owner);
    if (m === 'arrived' && from) u.gold = Math.round(Math.max(RULES.caravanMinGold, dist(bCx(from), bCy(from), bCx(b), bCy(b)) * RULES.caravanGoldPerTile) * realmMod(w, u.owner, 'caravan'));
    u.activity = 'deliver'; u.target = 0;
    return;
  }
  const h = w.palace(u.owner);
  if (!h) return;
  const m = go(w, u, h, 1);
  if (m === 'moving') return;
  if (m === 'arrived') deposit(w, u, 1);
  // Voyage terminé : la caravane rentre à l'écurie et disparaît sans bruit.
  w.dropUnit(u);
}

// ───────────── Gardes ─────────────
const GUARD_AGGRO = 9, GUARD_LEASH = 13;
export function thinkGuard(w: World, u: Unit): void {
  u.thinkAt = w.tick + 8 + (u.id % 4);
  const h = w.palace(u.owner);
  if (!h) return;
  const cx = bCx(h), cy = bCy(h), away = dist(u.x, u.y, cx, cy);
  const foe = away > GUARD_LEASH ? undefined : nearestFoe(w, u, GUARD_AGGRO);
  if (foe && dist(foe.x, foe.y, cx, cy) < GUARD_LEASH) { u.activity = 'fight'; u.target = foe.id; return; }
  if (u.activity === 'fight') { u.activity = 'guard'; u.target = 0; halt(u); }
  if (u.dx >= 0) return;
  if (away < 8 && w.rand() < 0.8) return;
  const f = w.grid.nearestFree(cx + (w.rand() * 2 - 1) * 5.5, cy + (w.rand() * 2 - 1) * 5.5, 4);
  if (f) { u.activity = 'guard'; u.path = []; u.dx = f.x + 0.5; u.dy = f.y + 0.5; }
}
export function actGuard(w: World, u: Unit): void {
  if (u.activity === 'fight') {
    const e = engage(w, u, u.target);
    if (e === 'gone' || e === 'stuck') { u.activity = 'guard'; u.target = 0; halt(u); u.thinkAt = Math.min(u.thinkAt, w.tick + 2); }
  } else if (u.dx >= 0 && approachPoint(w, u, 0.6) !== 'moving') halt(u);
  if ((w.tick + u.id) % 10 === 0 && u.hp < u.maxHp && w.tick - u.hurtAt > 60) u.hp = Math.min(u.maxHp, u.hp + 3);
}

// ───────────── Invocations ─────────────
export function thinkSummon(w: World, u: Unit): void {
  u.thinkAt = w.tick + 7 + (u.id % 4);
  const foe = nearestFoe(w, u, unitDef(u).sight + 2);
  if (foe) { if (u.activity !== 'fight') halt(u); u.activity = 'fight'; u.target = foe.id; return; }
  const b = nearestFoeBuilding(w, u, 9);
  if (b && b.owner >= 0) { u.activity = 'raid'; u.target = b.id; return; }
  // Rien à frapper : il suit un héros proche, ou garde son bâtiment.
  const cur = u.activity === 'follow' ? w.units.get(u.target) : undefined;
  if (cur && cur.inside === 0 && dist(cur.x, cur.y, u.x, u.y) < 14) return;
  let best: Unit | undefined, d = 12;
  for (const o of w.own(u.owner)) {
    if (!o.hero || o.hp <= 0 || o.inside !== 0) continue;
    const e = dist(o.x, o.y, u.x, u.y);
    if (e < d) { d = e; best = o; }
  }
  const home = w.buildings.get(u.home);
  if (best && !home) { u.activity = 'follow'; u.target = best.id; return; }
  if (u.activity !== 'wander' || u.dx < 0) {
    u.target = 0; u.activity = 'idle';
    if (w.rand() > 0.2) return;
    const f = w.grid.nearestFree((home ? bCx(home) : u.x) + (w.rand() * 2 - 1) * 4, (home ? bCy(home) : u.y) + (w.rand() * 2 - 1) * 4, 3);
    if (f) { u.activity = 'wander'; u.path = []; u.dx = f.x + 0.5; u.dy = f.y + 0.5; }
  }
}
export function actSummon(w: World, u: Unit): void {
  if (u.activity === 'fight' || u.activity === 'raid') {
    const e = engage(w, u, u.target);
    if (e === 'gone' || e === 'stuck') { u.activity = 'idle'; u.target = 0; halt(u); u.thinkAt = Math.min(u.thinkAt, w.tick + 2); }
  } else if (u.activity === 'follow') {
    const t = w.units.get(u.target);
    if (!t || t.inside !== 0) { u.activity = 'idle'; u.target = 0; halt(u); } else approach(w, u, t.x, t.y, 0, 0, 1.8);
  } else if (u.activity === 'wander' && approachPoint(w, u, 0.6) !== 'moving') { halt(u); u.activity = 'idle'; }
}
