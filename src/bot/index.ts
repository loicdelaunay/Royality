/** Point d'entrée des IA. PROVISOIRE. Appelée par la sim au début de chaque tour (state.tick % TICKS_PER_TURN === 0). */
import type { ISim } from '../sim/api.ts';
import type { Command, Slot } from '../sim/types.ts';

/** Décide des ordres d'un royaume IA. Déterministe ; mémoire dans sim.state.players[slot].botMemory. */
export function thinkBot(_sim: ISim, _slot: Slot): Command[] {
  return [];
}
