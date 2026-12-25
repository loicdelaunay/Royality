/** Perception : ennemis visés, rapport de force autour d'un point. */
import type { Building, EntityId, Slot, Unit } from '../types.ts';
import { targetable } from './combat.ts';
import { wallOf } from './mods.ts';
import { dist, distToBuilding } from './spatial.ts';
import { bCx, bCy, bDef, buildingStrength, strength, unitDef } from './stats.ts';
import type { World } from './world.ts';

const units: Unit[] = [], blds: Building[] = [];

/** Unité ennemie la plus intéressante à moins de r : proche d'abord, combattants avant civils. */
export function nearestFoe(w: World, u: Unit, r: number): Unit | undefined {
  let best: Unit | undefined, score = Infinity;
  for (const o of w.near(u.x, u.y, r, units)) {
    if (w.ally(o.owner, u.owner) || !targetable(w, o, u.x, u.y)) continue;
    const s = dist(o.x, o.y, u.x, u.y) + (unitDef(o).attack ? 0 : 1.5) - (o.target === u.id ? 1.5 : 0) + (o.id === u.target ? -1 : 0);
    if (s < score) { score = s; best = o; }
  }
  return best;
}
export function nearestFoeBuilding(w: World, u: Unit, r: number): Building | undefined {
  let best: Building | undefined, score = Infinity;
  for (const b of w.nearBuildings(u.x, u.y, r, blds)) {
    if (w.ally(b.owner, u.owner)) continue;
    const s = distToBuilding(u.x, u.y, b);
    if (s < score) { score = s; best = b; }
  }
  return best;
}

/** Assaillant de ce bâtiment que le héros peut viser : cherché autour des murs et non autour de lui, car il est souvent de l'autre côté. */
export function besieger(w: World, u: Unit, b: Building): Unit | undefined {
  let best: Unit | undefined, score = Infinity;
  for (const o of w.near(bCx(b), bCy(b), 9, units)) {
    if (w.ally(o.owner, u.owner) || !unitDef(o).attack || !targetable(w, o, u.x, u.y)) continue;
    const s = dist(o.x, o.y, u.x, u.y) - (o.target === b.id ? 4 : 0) - (o.id === u.target ? 2 : 0);
    if (s < score) { score = s; best = o; }
  }
  return best;
}

export interface Balance { foe: number; friend: number }
/** Forces en présence autour d'un point, vues par `slot`. `except` n'est pas compté parmi les amis. */
export function balance(w: World, x: number, y: number, r: number, slot: Slot, except: EntityId): Balance {
  const out: Balance = { foe: 0, friend: 0 };
  for (const o of w.near(x, y, r, units)) {
    if (w.ally(o.owner, slot)) { if (o.id !== except && (o.hero || o.owner < 0 || unitDef(o).role !== 'guard')) out.friend += strength(o); else if (o.id !== except) out.friend += strength(o) * 0.6; }
    else out.foe += strength(o);
  }
  for (const b of w.nearBuildings(x, y, r, blds)) {
    const a = bDef(b).attack?.[b.level - 1];
    if (!a || distToBuilding(x, y, b) > a.range + wallOf(b).range) continue;
    if (w.ally(b.owner, slot)) out.friend += buildingStrength(b); else out.foe += buildingStrength(b);
  }
  return out;
}
