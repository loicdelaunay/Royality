/**
 * Point d'entrée des IA. Appelée par la simulation un tour sur six pour chaque royaume sans joueur.
 * Une IA donne les mêmes ordres qu'un joueur, et ne juge que sur ce que son équipe voit ou a vu.
 */
import type { ISim } from '../sim/api.ts';
import type { Command, Slot } from '../sim/types.ts';
import { alarm, defend, support } from './guard.ts';
import { hunt } from './hunt.ts';
import { enchant } from './magic.ts';
import { recall } from './memory.ts';
import { profileOf } from './profile.ts';
import { Realm } from './realm.ts';
import { scout } from './scout.ts';
import { manage } from './steward.ts';
import { peace, wage } from './war.ts';

/** Décide des ordres d'un royaume IA. Déterministe ; mémoire dans sim.state.players[slot].botMemory. */
export function thinkBot(sim: ISim, slot: Slot): Command[] {
  const p = sim.player(slot), palace = sim.building(p.palace);
  if (!p.bot || !p.alive || !palace) return [];
  const prof = profileOf(p.bot.level, p.bot.temperament), mem = recall(p), beat = mem.beat++;
  const plan = beat % prof.pace === 0, reflex = beat % prof.reflex === 0;
  if (!plan && !reflex) return [];
  const r = new Realm(sim, slot, palace);
  if (reflex) {
    const a = alarm(r);
    // Le palais cède pendant que la troupe est au loin : on rappelle tout le monde.
    if (mem.war && prof.tactics && a?.own && a.b.id === palace.id && palace.hp < sim.buildingDef(palace).hp[palace.level - 1]! * 0.6 && a.threat > a.help) peace(r, 400);
    defend(r, a);
    enchant(r, a);
    wage(r, a !== null && a.own && a.threat > a.help);
  }
  if (plan) {
    manage(r);
    scout(r);
    if (prof.hunter) hunt(r);
    support(r);
  }
  return r.out;
}
