/** Textes d'une mission, lus dans src/i18n/content/campaign.ts. */
import { bookOf, BOOKS, isBookOpen, progress, rankOf } from '../../../game/campaign.ts';
import { t } from '../../../i18n/index.ts';
import type { MissionMeta } from '../../../sim/scenario/meta.ts';
import type { ScenarioId } from '../../../sim/types.ts';

export const missionName = (id: ScenarioId): string => t(`campaign.${id}.name`);
/** Situation de départ, en deux ou trois phrases. */
export const missionDesc = (id: ScenarioId): string => t(`campaign.${id}.brief`);
export const objectiveText = (id: ScenarioId, goal: string): string => t(`campaign.${id}.objective.${goal}`);
export const actName = (act: MissionMeta['act']): string => t(`campaign.act.${act}.name`);
/** « Mission 3 », ou « Livre II, mission 3 » : le livre II se nomme toujours. */
export const missionTag = (id: ScenarioId): string => t(`camp.mission.${bookOf(id)}`, { n: rankOf(id) });
/** Ce qu'il faut réussir pour ouvrir cette mission : la précédente, ou la fin du livre I. */
export function lockedWhy(id: ScenarioId): string {
  const b = bookOf(id), end = BOOKS[1].at(-1)!;
  return b === 2 && !isBookOpen(progress.value, 2) ? t('camp.bookLockedWhy', { n: rankOf(end.id), name: missionName(end.id) }) : t(`camp.lockedWhy.${b}`, { n: rankOf(id) - 1 });
}
