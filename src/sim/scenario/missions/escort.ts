/** Escorte à étapes : un personnage marche de lieu en lieu, s'y arrête un moment, et ne repart qu'avec un héros à portée de voix (m02, m15). */
import { sendNpc, stopNpc } from '../../systems/npc.ts';
import { dist } from '../../systems/spatial.ts';
import type { Stage } from '../stage.ts';

/** Entre deux alertes, il se remet : seule une vraie négligence le tue. */
const MEND_EVERY = 10, MEND = 5;
export interface Escort {
  /** Acteur escorté, qui est aussi le nom de l'objectif « il survit ». */
  who: string;
  stops: readonly string[];
  /** Ticks passés à chaque étape. */
  pause: number;
  /** Ticks de repos avant de repartir, une fois l'étape finie. */
  rest?: number;
  /** Objectif secondaire : jamais sous la moitié de ses PV. */
  unhurt: string;
  /** Il ne marche que si un héros est à cette distance. */
  leash: number;
  arrive(k: Stage, i: number): void;
  leave?(k: Stage, i: number): void;
}
/** À appeler à chaque tick. La marche commence quand la mission note `depart`. */
export function walk(k: Stage, e: Escort): void {
  const u = k.unit(e.who), v = k.s.vars;
  if (!u) { k.fail(e.who); return; }
  if (u.hp < u.maxHp * 0.5) k.fail(e.unhurt);
  if (k.tick % MEND_EVERY === 0 && u.hp < u.maxHp && k.tick - u.hurtAt > 50) u.hp = Math.min(u.maxHp, u.hp + MEND);
  const i = k.get('stop'), goal = e.stops[i];
  if (k.since('depart') < 0 || !goal) return;
  if (k.tick < k.get('rested')) return;
  const p = k.spot(goal), wait = k.get('stamp');
  if (wait > 0) {
    if (k.tick < wait) return;
    k.set('stamp', 0); k.set('stop', i + 1);
    if (e.rest) k.set('rested', k.tick + e.rest);
    e.leave?.(k, i);
    return;
  }
  // Arrivé à une étape : il s'arrête, travaille, puis vise la suivante.
  if (dist(u.x, u.y, p.x, p.y) <= 1.6) { k.set('stamp', k.tick + e.pause); k.note(goal); stopNpc(v, u.id); e.arrive(k, i); return; }
  if (k.tick % 5 !== 0) return;
  if (k.heroes().some((h) => h.inside === 0 && dist(h.x, h.y, u.x, u.y) <= e.leash)) sendNpc(v, u.id, p.x, p.y); else stopNpc(v, u.id);
}
