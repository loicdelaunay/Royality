/** Point d'entrée des cartes. */
import { missionMap } from '../scenario/maps/index.ts';
import { BIOMES, type BiomeId, type MapData, type MapSpec } from '../types.ts';
import { compose, type Plan } from './compose.ts';
import { threePasses, twoFords } from './fixed/duel.ts';
import { dragonCrown, frostFjords } from './fixed/grand.ts';
import { causeways, oasis } from './fixed/quartet.ts';
import { generateMap, SIZES } from './generate.ts';

export interface FixedMapInfo { id: string; players: number; size: number; biome: BiomeId }

const PLANS: Record<string, () => Plan> = {
  two_fords: twoFords, three_passes: threePasses, oasis, causeways, dragon_crown: dragonCrown, frost_fjords: frostFjords,
};
/** Les noms et descriptions sont dans texts.ts : `map.<id>.name` et `map.<id>.desc`. */
export const FIXED_MAPS: readonly FixedMapInfo[] = Object.values(PLANS).map((plan) => {
  const p = plan();
  return { id: p.id, players: p.n, size: p.size, biome: p.biome };
});

const CACHE_MAX = 12;
const cache = new Map<string, MapData>();

/** Pure et déterministe : même MapSpec → même MapData. Appelée par la sim et par l'aperçu du salon (< 60 ms). */
export function buildMap(spec: MapSpec): MapData {
  if (spec.kind === 'scenario') return copyOf(missionMap(spec.id));
  const players = spec.kind === 'random' ? Math.max(2, Math.min(6, Math.trunc(spec.players) || 2)) : 0;
  const key = spec.kind === 'fixed' ? `f:${spec.id}` : `r:${spec.seed >>> 0}:${spec.biome}:${spec.size}:${players}`;
  let map = cache.get(key);
  if (map) cache.delete(key);
  else if (spec.kind === 'fixed') {
    const plan = Object.hasOwn(PLANS, spec.id) ? PLANS[spec.id] : undefined;
    if (!plan) throw new Error(`carte inconnue : ${spec.id}`);
    map = compose(plan());
  } else {
    if (!BIOMES.includes(spec.biome) || !Object.hasOwn(SIZES, spec.size)) throw new Error('réglages de carte invalides');
    map = generateMap(spec.seed, spec.biome, spec.size, players);
  }
  // Réinsérée en dernier : la Map garde l'ordre d'usage, on évince la plus ancienne.
  cache.set(key, map);
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value!);
  return copyOf(map);
}

/** Copie complète : l'appelant peut modifier la sienne sans toucher au cache. */
const copyOf = (m: MapData): MapData => ({
  ...m, terrain: m.terrain.slice(), starts: m.starts.map((p) => ({ ...p })), deposits: m.deposits.map((p) => ({ ...p })), lairs: m.lairs.map((p) => ({ ...p })),
});
