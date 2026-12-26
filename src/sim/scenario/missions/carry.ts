/**
 * Objets de mission à rapporter au palais (la Plume de m09, les lettres de m17) : absents du catalogue, ils ne vont ni au trésor ni
 * dans la fiche d'un héros. Posés à terre (`drops`), ou portés par un acteur de la mission ; jamais perdus, jamais rendus tout seuls.
 */
import { SHOP, UNITS } from '../../content/index.ts';
import { addEffect, healUnit } from '../../systems/effects.ts';
import { setActivity } from '../../systems/heroThink.ts';
import { dist, distToBuilding } from '../../systems/spatial.ts';
import type { Drop, ItemId, Unit } from '../../types.ts';
import { ME, SEC, type Stage } from '../stage.ts';

/** On le prend à bout de bras ; on le remet sur le pas de la porte. */
const REACH = 1.9, DOOR = 2.4;
const near: Unit[] = [];

export const lying = (k: Stage, item: ItemId): Drop | undefined => k.w.s.drops.find((d) => d.item === item);
export const pickUp = (k: Stage, d: Drop): void => { k.w.s.drops = k.w.s.drops.filter((o) => o !== d); };
/** Le porteur vient de tomber : l'objet reste où il est mort. Rend l'objet reposé, ou rien. */
export function spilt(k: Stage, item: ItemId, bearer: string): Drop | undefined {
  if (k.idOf(bearer) === 0 || k.unit(bearer)) return undefined;
  k.cast(bearer, 0);
  return k.drop(item, { x: k.get(`${item}.x`), y: k.get(`${item}.y`) });
}
/** Le héros le plus proche qui a l'objet sous la main. Un colosse a de trop gros doigts, et l'on ne porte qu'une chose à la fois. */
export function taker(k: Stage, d: Drop, busy: readonly string[] = []): Unit | undefined {
  if (k.tick - d.at < 5) return undefined;
  // Personne ne le rendra à sa place : le délai des objets ordinaires ne le concerne pas.
  if (k.tick - d.at > 60 * SEC) d.at = k.tick - 5;
  let best: Unit | undefined, far = Infinity;
  for (const u of k.w.near(d.x, d.y, REACH, near)) {
    if (!u.hero || UNITS[u.type]!.titan || busy.some((n) => k.idOf(n) === u.id)) continue;
    const e = dist(u.x, u.y, d.x, d.y);
    if (e < far) { far = e; best = u; }
  }
  return best;
}
export function take(k: Stage, d: Drop, u: Unit, bearer: string): void {
  pickUp(k, d);
  k.cast(bearer, u.id);
  k.set(`${d.item}.x`, u.x); k.set(`${d.item}.y`, u.y);
  k.w.emit({ t: 'itemGiven', slot: u.owner, item: d.item, hero: u.id });
  k.w.speak(u, 'item', 1, true);
}
/** Le porteur ne pense plus qu'à rentrer, potion comprise. Son fardeau lui donne des ailes et du cuir. */
export function homeward(k: Stage, u: Unit, item: ItemId): void {
  const h = k.w.palace(ME);
  if (!h) return;
  k.set(`${item}.x`, u.x); k.set(`${item}.y`, u.y);
  if (u.inside !== 0) k.w.leave(u);
  const at = k.w.door(h, 1), o = u.hero!;
  setActivity(k.w, u, 'travel', 0, at.x, at.y);
  u.thinkAt = k.tick + SEC;
  if (k.tick % 10 === 0) { addEffect(k.w, u, 'haste', 0.25, 15, ME); addEffect(k.w, u, 'shield', 0.35, 15, ME); }
  if (o.potions > 0 && u.hp < u.maxHp * 0.45) { o.potions--; healUnit(k.w, u, u.maxHp * SHOP.potionHeal); }
}
export function delivered(k: Stage, bearer: string): boolean {
  const u = k.unit(bearer), h = k.w.palace(ME);
  return u !== undefined && h !== undefined && distToBuilding(u.x, u.y, h) < DOOR;
}
