/** Noms affichés : passe par les textes de contenu, avec repli lisible si une clé manque. */
import { has, t } from '../../i18n/index.ts';
import type { ISim } from '../../sim/api.ts';
import { BUILDINGS, ITEMS, PLAYER_COLORS, UNITS, buildingId } from '../../sim/content/index.ts';
import type { AbilityId, Building, BuildingTypeId, DoctrineId, EntityId, ItemId, QuestKind, RaceId, ResearchId, ScenarioId, Slot, SpellId, Unit, UnitTypeId } from '../../sim/types.ts';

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
export const abilityName = (id: AbilityId): string => first([`ability.${id}.name`], tail(id));
export const abilityDesc = (id: AbilityId): string => first([`ability.${id}.desc`], '');
/** Édits et objets : un nom, un effet chiffré, et une phrase d'humeur. */
export const edictName = (id: DoctrineId): string => first([`edict.${id}.name`], tail(id));
export const edictDesc = (id: DoctrineId): string => first([`edict.${id}.desc`], '');
export const edictMood = (id: DoctrineId): string => first([`edict.${id}.lore`], '');
export const itemName = (id: ItemId): string => first([`item.${id}.name`], id.replace(/_/g, ' '));
export const itemMood = (id: ItemId): string => first([`item.${id}.lore`], '');
/** Tout ce que fait l'objet, bonus compris ; ou l'essentiel en une phrase, pour une liste. */
export const itemPower = (id: ItemId): string => first([`item.${id}.desc`], '');
export function itemShort(id: ItemId): string {
  const a = ITEMS[id]?.ability;
  return a && has(`ability.${a}.desc`) ? abilityDesc(a) : itemPower(id);
}
/** Objectif disputé : la bête porte son nom, l'autel et le coffre le leur. */
export function questTitle(sim: ISim, q: { kind: QuestKind; target: EntityId }): string {
  const u = q.kind === 'beast' ? sim.unit(q.target) : undefined;
  return u ? unitName(u.type) : q.kind === 'beast' ? t('hud.quest.beast') : first([`building.quest_${q.kind}.name`], t(`hud.quest.${q.kind}`));
}
export const missionName = (id: ScenarioId): string => first([`campaign.${id}.name`], id);
export const objectiveText = (mission: ScenarioId, id: string): string => first([`campaign.${mission}.objective.${id}`], id);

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
