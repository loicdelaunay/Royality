/** Point d'entrée des cartes. PROVISOIRE : remplacé par le module de génération. */
import type { BiomeId, MapData, MapSpec } from '../types.ts';

export interface FixedMapInfo { id: string; players: number; size: number; biome: BiomeId }
export const FIXED_MAPS: readonly FixedMapInfo[] = [];

/** Pure et déterministe : même MapSpec → même MapData. Appelée par la sim et par l'aperçu du salon (< 60 ms). */
export function buildMap(_spec: MapSpec): MapData {
  throw new Error('carte non implémentée');
}
