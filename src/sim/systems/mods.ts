/** Lecture des modificateurs (édits, objets, campagne). PROVISOIRE : implémenté par le module « légendes ». */
import { ADDITIVE_MODS } from '../content/index.ts';
import type { AbilityId, ModKey, Slot, Unit } from '../types.ts';
import type { World } from './world.ts';

/** Total d'un royaume pour une clé : facteur (1 = neutre) ou somme (0 = neutre) selon ADDITIVE_MODS. `who` = classe ou rôle. */
export function realmMod(_w: World, _slot: Slot, k: ModKey, _who?: string): number { return ADDITIVE_MODS.has(k) ? 0 : 1; }
/** Idem pour un héros : édits de son royaume et objet porté. */
export function heroMod(_w: World, _u: Unit, k: ModKey): number { return ADDITIVE_MODS.has(k) ? 0 : 1; }
/** Capacités ajoutées à celles de sa classe (édits puis objet). */
export function extraAbilities(_w: World, _u: Unit): readonly AbilityId[] { return []; }
