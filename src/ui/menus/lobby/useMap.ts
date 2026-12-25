import { buildMap, FIXED_MAPS } from '../../../sim/map/index.ts';
import type { MapData, MapSize, MapSpec } from '../../../sim/types.ts';
import { has, t } from '../../../i18n/index.ts';

const cache = new Map<string, MapData | null>();
/** Carte prête à dessiner, ou null si elle ne peut pas être construite. Les dernières vues sont gardées. */
export function getMap(spec: MapSpec): MapData | null {
  const key = JSON.stringify(spec);
  let m = cache.get(key);
  if (m === undefined) {
    try { m = buildMap(spec); } catch (e) { console.error(e); m = null; }
    if (cache.size > 16) cache.delete(cache.keys().next().value!);
    cache.set(key, m);
  }
  return m;
}

const sizeOf = (n: number): MapSize => (n <= 64 ? 'small' : n <= 96 ? 'medium' : 'large');
export function fixedMapName(id: string): string {
  const key = `map.${id}.name`;
  return has(key) ? t(key) : id === 'random' ? t('lobby.mapRandom') : id.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
}
export const mapName = (m: MapSpec): string => fixedMapName(m.kind === 'fixed' ? m.id : 'random');
export function mapInfo(m: MapSpec): string {
  const f = m.kind === 'fixed' ? FIXED_MAPS.find((x) => x.id === m.id) : undefined;
  if (m.kind === 'fixed' && !f) return '';
  const biome = f ? f.biome : m.kind === 'random' ? m.biome : 'meadow', size = f ? sizeOf(f.size) : m.kind === 'random' ? m.size : 'medium';
  const n = f ? f.players : m.kind === 'random' ? m.players : 2;
  return t('lobby.mapInfo', { n, biome: t(`biome.${biome}.name`).toLowerCase(), size: t(`lobby.size.${size}`).toLowerCase() });
}
