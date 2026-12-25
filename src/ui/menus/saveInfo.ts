import { missionIndex } from '../../game/campaign.ts';
import { t } from '../../i18n/index.ts';
import { soloSave, type SoloSave } from '../store.ts';

/** « Humains, 12 min de règne » ou « Mission 3, 5 min ». */
export function saveInfo(save: SoloSave | null = soloSave.value): string {
  if (!save) return '';
  const { mission, race, minutes: min } = save.info;
  return mission === undefined ? t('title.resumeInfo', { race: t(`race.${race}.name`), min }) : t('title.resumeMission', { n: missionIndex(mission) + 1, min });
}
