/** Lieux et personnages qui ne se battent pas : autels, coffres, protégés de mission. */
import type { Building, EntityId, Slot, Unit, UnitTypeId } from '../types.ts';
import { approach, halt } from './move.ts';
import { nearestFoe } from './senses.ts';
import { dist } from './spatial.ts';
import type { World } from './world.ts';

/** Un autel ne se casse pas et ne se vise pas. */
export const solid = (b: Building): boolean => b.type === 'quest_altar';

type Vars = Record<string, number>;
const shieldVar = (id: EntityId): string => `immune.${id}`;
/** Protégé par la mission : ni dégâts, ni visée, jusqu'à nouvel ordre. */
export const immune = (w: World, id: EntityId): boolean => w.s.scenario !== null && (w.s.scenario.vars[shieldVar(id)] ?? 0) > 0;
/** `vars` = compteurs de la mission : utilisable aussi pendant sa préparation. */
export function protect(vars: Vars, id: EntityId, on: boolean): void { if (on) vars[shieldVar(id)] = 1; else delete vars[shieldVar(id)]; }

/** Distance à laquelle un ennemi armé l'arrête net. */
const WARY = 5;
/**
 * Personnage escorté. Il appartient au joueur : ses héros le soignent, les monstres et ses ennemis l'attaquent, il voit pour lui.
 * Il ne se bat pas et reste où il est tant que `sendNpc` ne lui a pas donné de destination.
 */
export function spawnNpc(w: World, type: UnitTypeId, x: number, y: number, slot: Slot = 0): Unit {
  const f = w.grid.nearestFree(x, y) ?? { x: Math.floor(x), y: Math.floor(y) };
  return w.addUnit(type, slot, f.x + 0.5, f.y + 0.5, 0);
}
/** Destination, gardée dans les compteurs de la mission : elle survit à la peur, à un détour ou à une sauvegarde. */
export function sendNpc(vars: Vars, id: EntityId, x: number, y: number): void { vars[`npc.${id}.x`] = x; vars[`npc.${id}.y`] = y; }
export function stopNpc(vars: Vars, id: EntityId): void { delete vars[`npc.${id}.x`]; delete vars[`npc.${id}.y`]; }

export function actNpc(w: World, u: Unit): void {
  const v = w.s.scenario?.vars, x = v?.[`npc.${u.id}.x`], y = v?.[`npc.${u.id}.y`];
  if (x === undefined || y === undefined || dist(u.x, u.y, x, y) < 0.7) { rest(u); return; }
  if (w.tick >= u.thinkAt) {
    u.thinkAt = w.tick + 5;
    if (nearestFoe(w, u, WARY)) rest(u); else u.activity = 'travel';
  }
  if (u.activity !== 'travel') return;
  if (approach(w, u, x, y, 0, 0, 0.6) === 'stuck') { rest(u); u.thinkAt = w.tick + 20; }
}
function rest(u: Unit): void { if (u.activity === 'idle') return; u.activity = 'idle'; halt(u); }
