/** Textes d'une mission, lus dans src/i18n/content/campaign.ts. */
import { t } from '../../../i18n/index.ts';
import type { MissionMeta } from '../../../sim/scenario/meta.ts';
import type { ScenarioId } from '../../../sim/types.ts';

export const missionName = (id: ScenarioId): string => t(`campaign.${id}.name`);
/** Situation de départ, en deux ou trois phrases. */
export const missionDesc = (id: ScenarioId): string => t(`campaign.${id}.brief`);
export const objectiveText = (id: ScenarioId, goal: string): string => t(`campaign.${id}.objective.${goal}`);
export const actName = (act: MissionMeta['act']): string => t(`campaign.act.${act}.name`);
