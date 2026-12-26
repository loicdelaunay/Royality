/** Choix de la maîtrise d'un héros : par le joueur, ou par le héros lui-même s'il attend trop. */
import { masterLesson, MASTERIES, MASTERY_LEVEL, RULES, UNITS } from '../content/index.ts';
import type { Verdict } from '../api.ts';
import type { AbilityId, EntityId, Slot, Unit } from '../types.ts';
import { no } from './rules.ts';
import { learn } from './tune.ts';
import type { World } from './world.ts';

/** Les maîtrises entre lesquelles ce héros doit encore choisir, ou null : il lui faut le niveau, et la leçon de sa guilde. */
export const masteryOffer = (w: World, u: Unit): readonly [AbilityId, AbilityId] | null =>
  (u.hero && u.hero.mastery === null && u.hero.level >= MASTERY_LEVEL && w.player(u.owner).research.includes(masterLesson(u.type)) ? MASTERIES[u.type] ?? null : null);

export function canMaster(w: World, slot: Slot, hero: EntityId, pick: AbilityId): Verdict {
  const u = w.units.get(hero);
  if (!u || u.owner !== slot || !u.hero || u.hp <= 0) return no('target');
  return masteryOffer(w, u)?.includes(pick) ? { ok: true } : no('invalid');
}
export function master(w: World, u: Unit, pick: AbilityId): void {
  learn(w, u, pick);
  w.emit({ t: 'mastered', id: u.id, ability: pick });
}
/** À chaque tick d'un héros. Un audacieux prend l'attaque, un prudent la ruse. */
export function tickMastery(w: World, u: Unit): void {
  const offer = masteryOffer(w, u), h = u.hero!;
  if (!offer) return;
  if (h.masteryBy === 0) { h.masteryBy = w.tick + RULES.masteryTicks; w.emit({ t: 'masteryReady', id: u.id }); }
  else if (w.tick >= h.masteryBy) master(w, u, h.courage >= (UNITS[u.type]!.traits?.courage ?? 50) ? offer[0] : offer[1]);
}
