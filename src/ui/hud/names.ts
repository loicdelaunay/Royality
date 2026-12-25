/** Noms affichés : passe par les textes de contenu, avec repli lisible si une clé manque. */
import { has, t } from '../../i18n/index.ts';
import type { ISim } from '../../sim/api.ts';
import { BUILDINGS, PLAYER_COLORS, UNITS, buildingId } from '../../sim/content/index.ts';
import type { Building, BuildingTypeId, EntityId, RaceId, ResearchId, Slot, SpellId, Unit, UnitTypeId } from '../../sim/types.ts';

const first = (keys: readonly string[], fallback: string): string => {
  const k = keys.find(has);
  return k ? t(k) : fallback;
};
/** « human_knight » → « knight » : seulement si un texte de contenu manque. */
const tail = (id: string): string => id.slice(id.indexOf('_') + 1).replace(/_/g, ' ');

export const buildingName = (type: BuildingTypeId): string => first([`building.${type}.name`, `building.${type}`], tail(type));
export const buildingDesc = (type: BuildingTypeId): string => first([`building.${type}.desc`], '');
export const unitName = (type: UnitTypeId): string => first([`unit.${type}.name`, `unit.${type}`], tail(type));
export const unitDesc = (type: UnitTypeId): string => first([`unit.${type}.desc`], '');
export const spellName = (id: SpellId): string => first([`spell.${id}.name`, `spell.${id}`], tail(id));
export const spellDesc = (id: SpellId): string => first([`spell.${id}.desc`], '');
export const researchName = (id: ResearchId): string => first([`research.${id}.name`, `research.${id}`], id);
export const researchDesc = (id: ResearchId): string => first([`research.${id}.desc`], '');

/** Le sanctuaire porte un autre nom chez chaque race : on dit celui que le joueur verra dans le menu Bâtir. */
export function sanctumNeed(race: RaceId, level: number): string {
  const name = buildingName(buildingId(race, 'sanctum'));
  return level > 1 ? t('hud.need.sanctumLevel', { name, n: level }) : t('hud.need.sanctum', { name });
}

export const teamHex = (sim: ISim, slot: Slot): string =>
  (slot < 0 ? '#8a7c66' : PLAYER_COLORS[sim.state.players[slot]?.color ?? 0]?.hex ?? '#8a7c66');

/** Nom propre d'un héros, sinon nom de la classe. */
export const unitLabel = (u: Unit): string => u.hero?.name ?? unitName(u.type);

export function entityLabel(sim: ISim, id: EntityId): string {
  const u = sim.unit(id);
  if (u) return unitLabel(u);
  const b = sim.building(id);
  return b ? buildingName(b.type) : '';
}
export const isLair = (b: Building): boolean => BUILDINGS[b.type]?.role === 'lair';
export const isHeroType = (type: UnitTypeId): boolean => UNITS[type]?.role === 'hero';
