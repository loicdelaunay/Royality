/** Écran de campagne. Grand écran : carte, étagère et fiche côte à côte. Téléphone : la carte d'abord, la fiche en pleine page. */
import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { currentMission, isUnlocked, MAX_STARS, missionIndex, progress, starsOf, summary } from '../../../game/campaign.ts';
import { t } from '../../../i18n/index.ts';
import { MISSION, type MissionMeta } from '../../../sim/scenario/meta.ts';
import type { ItemId, ScenarioId } from '../../../sim/types.ts';
import { Button, Glyph, Panel, SpriteImg } from '../../kit/index.ts';
import { campaignSave } from '../../store.ts';
import { LocalReminder } from '../account/Tag.tsx';
import { go } from '../route.ts';
import { Screen } from '../Screen.tsx';
import { COMPACT, useMedia } from '../useMedia.ts';
import { Facts, LaunchButton, MissionSheet, Setup, useLoadout } from './MissionSheet.tsx';
import { RelicModal, RelicShelf } from './Reliquary.tsx';
import { missionDesc, missionName } from './words.ts';
import { Stars, WorldMap } from './WorldMap.tsx';
import './campaign.css';

function Purse(): JSX.Element {
  const s = summary.value;
  return <span class="camp__purse" role="img" aria-label={t('camp.starsAll', { n: s.stars, max: s.maxStars })}><Glyph name="star" class="stars__on" />{s.stars}<small>/{s.maxStars}</small></span>;
}

/** Résumé de l'étape choisie, à côté de la carte sur téléphone. */
function Brief({ m, onOpen }: { m: MissionMeta; onOpen: () => void }): JSX.Element {
  const p = progress.value, open = isUnlocked(p, m.id), stars = starsOf(p, m.id), saved = campaignSave.value?.info.mission === m.id;
  return (
    <Panel tight class="brief" key={m.id}>
      <div class="brief__scene"><SpriteImg id={`s/${m.id}`} /></div>
      <h2>{missionName(m.id)}</h2>
      <Facts m={m} />
      <p class="brief__desc">{open ? missionDesc(m.id) : t('camp.lockedWhy', { n: missionIndex(m.id) })}</p>
      <div class="brief__foot">
        <Stars n={stars} label={t('camp.stars', { n: stars, max: MAX_STARS })} />
        <Button tone={open ? 'gold' : 'kraft'} icon={open ? 'play' : 'lock'} testId="prepare" onClick={onOpen}>{t(!open ? 'camp.locked' : saved ? 'camp.resumeShort' : 'camp.prepare')}</Button>
      </div>
    </Panel>
  );
}

export function Campaign({ arg }: { arg: string }): JSX.Element {
  const compact = useMedia(COMPACT);
  /** Tablette, ou téléphone debout : la place qui reste sous la carte revient au reliquaire. */
  const tall = useMedia('(min-height: 600px)');
  const wanted = MISSION[arg]?.id;
  const [selected, setSelected] = useState<ScenarioId>(() => wanted ?? campaignSave.peek()?.info.mission ?? currentMission(progress.peek()).id);
  const [relic, setRelic] = useState<ItemId | null | undefined>(undefined);
  const [loadout, setLoadout] = useLoadout();
  useEffect(() => { if (wanted) setSelected(wanted); }, [wanted]);
  const m = MISSION[selected] ?? currentMission(progress.value);
  const relics = relic !== undefined && <RelicModal start={relic} onClose={() => setRelic(undefined)} />;

  if (compact && wanted) {
    const page = MISSION[wanted]!;
    return (
      <Screen title={missionName(wanted)} onBack={() => go('campaign', '', { replace: true })} backLabel={t('camp.backToMap')} class="screen--mission" tools={<LaunchButton m={page} loadout={loadout} />}>
        <Panel tight class="mpage"><div class="scroll"><MissionSheet m={page} loadout={loadout}><Setup m={page} loadout={loadout} onChange={setLoadout} /></MissionSheet></div></Panel>
      </Screen>
    );
  }
  const map = <WorldMap selected={m.id} onSelect={setSelected} onOpen={(id) => { if (compact) go('campaign', id); else document.querySelector<HTMLElement>('.camp__go .launch')?.focus(); }} />;
  const tools = <><LocalReminder /><Purse />{compact && !tall && <Button icon="relic" onClick={() => setRelic(null)}>{t('camp.relics')}</Button>}</>;
  return (
    <Screen title={t('camp.title')} subtitle={t('campaign.title')} onBack={() => go('title')} class="screen--campaign" tools={tools}>
      {compact ? (
        <div class="camp camp--compact">{map}<Brief m={m} onOpen={() => go('campaign', m.id)} />{tall && <RelicShelf onPick={setRelic} />}</div>
      ) : (
        <div class="camp">
          <div class="camp__left">{map}<RelicShelf onPick={setRelic} names /></div>
          <Panel class="camp__sheet" label={t('camp.mission', { n: missionIndex(m.id) + 1 })}>
            <div class="camp__scroll scroll" key={m.id}><MissionSheet m={m} loadout={loadout} titled /></div>
            <div class="camp__go"><Setup m={m} loadout={loadout} onChange={setLoadout} /><div class="camp__acts"><LaunchButton m={m} loadout={loadout} big /></div></div>
          </Panel>
        </div>
      )}
      {relics}
    </Screen>
  );
}
