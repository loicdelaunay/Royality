/** Contre qui se joue une mission : le livre II a sa page d'images, ses effets et sa musique. */
import { MISSION } from '../sim/scenario/meta.ts';
import type { ScenarioId } from '../sim/types.ts';

/** Vrai pour les missions du livre II, où l'ennemi est le Blanc. */
export const facesBlank = (id: ScenarioId | null | undefined): boolean => (MISSION[id ?? '']?.act ?? 0) > 4;
