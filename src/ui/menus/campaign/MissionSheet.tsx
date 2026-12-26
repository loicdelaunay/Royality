/** Fiche de mission : situation, une étoile par ligne à cocher, réglage, relique à emporter, lancement. */
import type { ComponentChildren, JSX } from 'preact';
import { useState } from 'preact/hooks';
import { DIFFICULTIES, isUnlocked, missionIndex, progress, rememberChoice, starsOf } from '../../../game/campaign.ts';
import { t } from '../../../i18n/index.ts';
import type { MissionMeta } from '../../../sim/scenario/meta.ts';
import type { CampaignDifficulty, ItemId } from '../../../sim/types.ts';
import { Button, Glyph, Modal, Select, SpriteImg, toast } from '../../kit/index.ts';
import { campaignSave } from '../../store.ts';
import { launchMission, resumeSaved } from '../flow.ts';
import { relicDesc, RelicIcon, relicName } from '../gear.tsx';
import { missionDesc, missionName, objectiveText } from './words.ts';
import { Stars } from './WorldMap.tsx';

/** Ce que le joueur emporte. Partagé entre la fiche et le bouton du bandeau, et gardé pour la mission suivante. */
export interface Loadout { difficulty: CampaignDifficulty; relic: ItemId | null }
export function useLoadout(): [Loadout, (l: Partial<Loadout>) => void] {
  const last = progress.value.last;
  return [last, (l) => rememberChoice(l.difficulty ?? last.difficulty, l.relic === undefined ? last.relic : l.relic)];
}

/** Difficulté annoncée : dix crans, comme une jauge découpée. */
function Level({ n }: { n: number }): JSX.Element {
  return <span class="level" role="img" aria-label={t('camp.levelOf', { n })}>{Array.from({ length: 10 }, (_, i) => <i key={i} class={i < n ? 'on' : ''} />)}</span>;
}
export function Facts({ m }: { m: MissionMeta }): JSX.Element {
  return (
    <dl class="mfacts">
      <div><dt>{t('camp.level')}</dt><dd><Level n={m.level} /></dd></div>
      <div><dt class="sr-only">{t('camp.people')}</dt><dd>{t(`race.${m.race}.name`)}</dd></div>
      <div><dt class="sr-only">{t('camp.length')}</dt><dd>{t('camp.minutes', { n: m.minutes })}</dd></div>
    </dl>
  );
}

/** La victoire, puis chaque objectif secondaire : trois lignes, trois étoiles. */
function Goals({ m, difficulty }: { m: MissionMeta; difficulty: CampaignDifficulty }): JSX.Element {
  const rec = progress.value.missions[m.id]?.[difficulty];
  const star = (on: boolean): JSX.Element => <><Glyph name="star" class={on ? 'stars__on' : 'stars__off'} /><span class="sr-only">{t(on ? 'camp.starDone' : 'camp.starOpen')}</span></>;
  return (
    <ul class="goals">
      <li><span class="goals__star">{star(rec !== undefined)}</span><div><b>{t('camp.win')}</b><ul>{m.objectives.filter((o) => o.main).map((o) => <li key={o.id}>{objectiveText(m.id, o.id)}</li>)}</ul></div></li>
      {m.objectives.filter((o) => !o.main).map((o) => <li key={o.id}><span class="goals__star">{star(rec?.bonus.includes(o.id) === true)}</span><div>{objectiveText(m.id, o.id)}</div></li>)}
    </ul>
  );
}

/** Réglage et relique : ce que l'on décide avant de partir, toujours à portée du bouton de lancement. */
export function Setup({ m, loadout, onChange }: { m: MissionMeta; loadout: Loadout; onChange: (l: Partial<Loadout>) => void }): JSX.Element | null {
  const p = progress.value, owned = p.relics;
  if (!isUnlocked(p, m.id)) return null;
  const step = (e: KeyboardEvent): void => {
    const i = DIFFICULTIES.indexOf(loadout.difficulty), to = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? i - 1 : -1, next = DIFFICULTIES[to];
    if (!next || !(e.currentTarget instanceof HTMLElement)) return;
    e.preventDefault();
    onChange({ difficulty: next });
    e.currentTarget.querySelectorAll<HTMLElement>('[role=radio]')[to]?.focus();
  };
  return (
    <div class="setup">
      <div class="setup__diff" role="radiogroup" aria-label={t('camp.difficulty')} onKeyDown={step}>
        {DIFFICULTIES.map((d) => (
          <button key={d} type="button" role="radio" aria-checked={d === loadout.difficulty} tabIndex={d === loadout.difficulty ? 0 : -1} data-testid={`diff-${d}`} onClick={() => onChange({ difficulty: d })}>
            <span>{t(`camp.diff.${d}`)}</span><Stars n={starsOf(p, m.id, d)} label={t('camp.stars', { n: starsOf(p, m.id, d), max: 3 })} />
          </button>
        ))}
      </div>
      <p class="setup__hint" aria-live="polite">{t(`camp.diff.${loadout.difficulty}Hint`)}</p>
      {owned.length ? (
        <Select<ItemId> label={t('camp.relic')} value={loadout.relic ?? ''} onChange={(v) => onChange({ relic: v || null })} class="setup__relic"
          render={(o) => <>{o?.icon}<span class="setup__chosen"><small>{t('camp.relic')}</small>{o?.label}</span></>}
          options={[{ value: '', label: t('camp.relicNone'), icon: <span class="relic__icon relic__icon--none"><Glyph name="relic" /></span> },
            ...owned.map((id) => ({ value: id, label: relicName(id), hint: relicDesc(id), icon: <RelicIcon id={id} /> }))]} />
      ) : <p class="setup__hint">{t('camp.relicEmpty')}</p>}
    </div>
  );
}

/** Bouton de départ, avec tout ce qui peut s'y opposer : mission fermée, partie déjà commencée. */
export function LaunchButton({ m, loadout, big }: { m: MissionMeta; loadout: Loadout; big?: boolean }): JSX.Element {
  const [asking, setAsking] = useState(false);
  const save = campaignSave.value, mine = save?.info.mission === m.id;
  if (!isUnlocked(progress.value, m.id)) {
    const why = t('camp.lockedWhy', { n: missionIndex(m.id) });
    return <Button tone="gold" class="launch" size={big ? 'l' : 'm'} icon="lock" softDisabled onClick={() => toast(why, { key: 'locked' })}>{t('camp.locked')}</Button>;
  }
  const start = (): void => { setAsking(false); void launchMission(m.id, loadout.difficulty, loadout.relic); };
  const size = big ? 'l' : 'm';
  return (
    <>
      {mine && <Button size={size} icon="refresh" class="launch--again" onClick={() => setAsking(true)}>{t('camp.restart')}</Button>}
      {mine
        ? <Button tone="gold" class="launch" size={size} icon="play" testId="launch" onClick={() => void resumeSaved(save)}>{t('camp.resume', { min: save.info.minutes })}</Button>
        : <Button tone="gold" class="launch" size={size} icon="play" testId="launch" onClick={() => (save ? setAsking(true) : start())}>{t('camp.launch')}</Button>}
      {asking && save && (
        <Modal size="s" title={t('camp.replaceTitle')} onClose={() => setAsking(false)}
          actions={<><Button onClick={() => setAsking(false)}>{t('menu.cancel')}</Button><Button tone="gold" icon="play" onClick={start}>{t(mine ? 'camp.restart' : 'camp.launch')}</Button></>}>
          <p>{t('camp.replace', { name: missionName(save.info.mission ?? ''), min: save.info.minutes })}</p>
        </Modal>
      )}
    </>
  );
}

const Reward = ({ m }: { m: MissionMeta }): JSX.Element | null => {
  if (!m.reward) return null;
  const got = progress.value.relics.includes(m.reward);
  return <p class="msheet__reward"><RelicIcon id={m.reward} owned={got} /><span>{t(got ? 'camp.rewardGot' : 'camp.reward', { name: relicName(m.reward) })}</span></p>;
};
/** Corps de la fiche. `children` : le réglage, quand la fiche occupe la page entière (téléphone). */
export function MissionSheet({ m, loadout, titled, children }: { m: MissionMeta; loadout: Loadout; titled?: boolean; children?: ComponentChildren }): JSX.Element {
  const open = isUnlocked(progress.value, m.id);
  return (
    <article class={`msheet${open ? '' : ' msheet--locked'}`} data-testid="mission" data-mission={m.id}>
      <div class="msheet__story">
        <div class="msheet__scene"><SpriteImg id={`s/${m.id}`} /><SpriteImg id={`p/${m.race}_advisor`} class="msheet__advisor" /></div>
        {titled && <h2>{missionName(m.id)}</h2>}
        <Facts m={m} />
        <p class="msheet__desc">{open ? missionDesc(m.id) : t('camp.lockedWhy', { n: missionIndex(m.id) })}</p>
        {open && !titled && <Reward m={m} />}
      </div>
      {open && <div class="msheet__plan"><Goals m={m} difficulty={loadout.difficulty} />{titled && <Reward m={m} />}{children}</div>}
    </article>
  );
}
