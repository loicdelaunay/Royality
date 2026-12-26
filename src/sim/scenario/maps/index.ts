/** Cartes de campagne : un plan dessiné par mission, et les lieux nommés dont la logique a besoin. */
import { compose, type Plan } from '../../map/compose.ts';
import type { Vec } from '../../map/geom.ts';
import type { MapData, ScenarioId } from '../../types.ts';
import { m01, m02, m03 } from './act1.ts';
import { m04, m05, m06 } from './act2.ts';
import { m07, m08, m09 } from './act3.ts';
import { m10, m11, m12 } from './act4.ts';
import { m13, m14, m15, m16 } from './act5.ts';
import { m17, m18, m19, m20 } from './act7.ts';

export interface MissionMap {
  plan: Plan;
  /** Lieux nommés, dans le repère du plan (origine au centre). */
  spots: Readonly<Record<string, Vec>>;
}
const MAPS: Record<ScenarioId, () => MissionMap> = { m01, m02, m03, m04, m05, m06, m07, m08, m09, m10, m11, m12, m13, m14, m15, m16, m17, m18, m19, m20 };

const plans = new Map<ScenarioId, MissionMap>(), maps = new Map<ScenarioId, MapData>();
function planOf(id: ScenarioId): MissionMap {
  let m = plans.get(id);
  if (!m) {
    const make = Object.hasOwn(MAPS, id) ? MAPS[id] : undefined;
    if (!make) throw new Error(`mission inconnue : ${id}`);
    plans.set(id, m = make());
  }
  return m;
}
/** Carte d'une mission. L'appelant ne doit pas la modifier (buildMap en rend une copie). */
export function missionMap(id: ScenarioId): MapData {
  let m = maps.get(id);
  if (!m) maps.set(id, m = compose(planOf(id).plan));
  return m;
}
/** Lieu nommé d'une mission, en tuiles. */
export function spotOf(id: ScenarioId, name: string): Vec {
  const m = planOf(id), v = m.spots[name];
  if (!v) throw new Error(`lieu inconnu : ${id}.${name}`);
  return { x: v.x + m.plan.size / 2, y: v.y + m.plan.size / 2 };
}
export const spotNames = (id: ScenarioId): string[] => Object.keys(planOf(id).spots);
