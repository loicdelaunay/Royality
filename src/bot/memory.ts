/** Mémoire d'une IA : du JSON pur rangé dans `player.botMemory`, donc sauvegardé et synchronisé avec la partie. */
import type { BuildingTypeId, EntityId, PlayerState, Slot } from '../sim/types.ts';

/** Un bâtiment étranger tel qu'on l'a vu la dernière fois. */
export interface Sighting { id: EntityId; type: BuildingTypeId; owner: Slot; x: number; y: number; level: number; at: number }
/** Un héros adverse aperçu : [royaume, force, tick]. */
export type Rival = [Slot, number, number];
export interface War {
  foe: Slot;
  since: number;
  /** Bâtiment visé, 0 = à choisir. */
  target: EntityId;
  /** Force engagée au départ : on décroche quand il n'en reste plus assez. */
  force: number;
  /** Point de ralliement tant que la troupe se rassemble. */
  rally: [number, number] | null;
  /** Dernier tick où le siège a progressé. */
  gainAt: number;
}
export interface Memory {
  v: number;
  /** Réflexions vécues : cadence les différentes tâches. */
  beat: number;
  known: Sighting[];
  rivals: Record<string, Rival>;
  /** Endroits à éviter jusqu'à un certain tick : [clé, tick]. */
  shun: [string, number][];
  /** Exploration demandée au tour précédent : si le drapeau n'existe pas, l'endroit est inaccessible. */
  asked: string;
  /** Points d'attaque subis récemment : [x, y, tick]. */
  scars: [number, number, number][];
  war: War | null;
  peaceUntil: number;
  /** Jusqu'à ce tick, on met de côté le trésor de guerre. */
  armingUntil: number;
  /** Objectif disputé qu'on poursuit : force engagée et tick de départ. */
  quest: { id: EntityId; force: number; since: number } | null;
  /** Rassemblements posés au sol pour un objectif ou un objet à terre. */
  camps: [number, number][];
  builtAt: number;
  giftAt: number;
  castAt: number;
  /** Règle de recrutement imposée par l'outil d'équilibrage ('' = armée variée, voir `skew`). */
  only: string;
}

export function recall(p: PlayerState): Memory {
  const raw = p.botMemory;
  if (raw['v'] !== 2) {
    const fresh: Memory = {
      v: 2, beat: 0, known: [], rivals: {}, shun: [], asked: '', scars: [], war: null, peaceUntil: 0, armingUntil: 0, quest: null, camps: [], builtAt: -9999, giftAt: -9999, castAt: -9999, only: '',
    };
    Object.assign(raw, fresh);
  }
  return raw as unknown as Memory;
}

export const shunned = (m: Memory, key: string): boolean => m.shun.some((s) => s[0] === key);
export function shun(m: Memory, key: string, until: number): void {
  const s = m.shun.find((o) => o[0] === key);
  if (s) s[1] = Math.max(s[1], until); else m.shun.push([key, until]);
}
