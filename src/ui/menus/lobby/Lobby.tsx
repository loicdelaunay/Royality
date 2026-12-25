/** Le salon, commun au solo et au réseau. Large : tout à plat. Compact : onglets, bouton de lancement toujours visible. */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { humansIn, mapCapacity } from '../../../game/lobby.ts';
import type { LobbyState } from '../../../net/protocol.ts';
import { t } from '../../../i18n/index.ts';
import { Button, Glyph, Modal, Panel, TabPanel, Tabs, toast, type TabDef } from '../../kit/index.ts';
import { Screen } from '../Screen.tsx';
import { LOBBY_COMPACT, useMedia } from '../useMedia.ts';
import type { LobbyControl } from './controller.ts';
import { MapPicker, RandomFields } from './MapPicker.tsx';
import { Chat, Invite, RaceCard, Rules } from './side.tsx';
import { SlotRow, type RacePick } from './SlotRow.tsx';
import { slotLabel, StartMarkers } from './StartMarkers.tsx';
import { getMap, mapInfo, mapName } from './useMap.ts';

type TabId = 'slots' | 'map' | 'chat' | 'invite';

export function problemText(ctl: LobbyControl, l: LobbyState): string | null {
  if (!getMap(l.map)) return t('lobby.problem.map');
  const p = ctl.problem.value;
  if (!p) return null;
  if (p !== 'notReady') return t(`lobby.problem.${p}`);
  const names = l.slots.filter((s) => s.kind === 'human' && !s.ready && s.peer !== l.hostPeer).map(slotLabel);
  return t('lobby.problem.notReady', { names: names.join(', ') });
}

export function Lobby({ ctl, onLeave }: { ctl: LobbyControl; onLeave: () => void }): JSX.Element | null {
  const compact = useMedia(LOBBY_COMPACT);
  /** Écran d'ordinateur portable : le bouton de lancement monte dans le bandeau pour laisser la place à la carte. */
  const low = useMedia('(max-height: 820px)');
  /** Tablette, ou téléphone debout : assez de hauteur pour mettre la carte sous la liste. */
  const tall = useMedia('(min-height: 640px)');
  const [tab, setTab] = useState<TabId>('slots');
  const [peek, setPeek] = useState<RacePick | null>(null);
  const [peekStart, setPeekStart] = useState(-1);
  const [picking, setPicking] = useState(false);
  const [kicking, setKicking] = useState(-1);
  /** Dernier message lu : ceux échangés pendant la partie précédente ne sont plus à lire. */
  const [read, setRead] = useState(() => ctl.chat.peek().at(-1)?.id ?? 0);
  const l = ctl.lobby.value;
  if (!l) return null;
  const host = ctl.isHost.value, mine = ctl.mine.value, room = ctl.room.value, solo = ctl.mode === 'solo';
  const cap = mapCapacity(l.map);
  const problem = ctl.cut.value ? t('lobby.reconnecting') : problemText(ctl, l);
  const me = l.slots[mine];
  const heard = ctl.chat.value.at(-1)?.id ?? 0;
  if (tab === 'chat' && read !== heard) setRead(heard);

  const title = solo ? t('lobby.solo') : l.visibility === 'public' ? t('lobby.public') : t('lobby.private');
  const start = (): void => { if (problem) toast(problem, { key: 'problem' }); else ctl.start(); };
  const launch = host ? (
    <Button tone="gold" size={compact ? 'm' : 'l'} icon="play" class="launch" softDisabled={problem !== null} describedBy="lobby-problem" onClick={start}>{t('lobby.start')}</Button>
  ) : me ? (
    <Button tone={me.ready ? 'moss' : 'gold'} size={compact ? 'm' : 'l'} icon={me.ready ? 'check' : undefined} class="launch" onClick={() => ctl.patch(mine, { ready: !me.ready })}>
      {me.ready ? t('lobby.unready') : t('lobby.setReady')}
    </Button>
  ) : null;
  const note = host || ctl.cut.value ? problem : me?.ready ? t('lobby.waitHost') : null;
  const warn = note !== null && note === problem;

  const slots = (
    <div class={`slots${solo ? ' slots--solo' : ''}`}>
      {note && compact
        ? <p class="slots__note" id="lobby-problem"><Glyph name={warn ? 'warn' : 'info'} />{note}</p>
        : <div class="slots__head" aria-hidden="true"><span>{t('lobby.col.who')}</span><span>{t('lobby.col.race')}</span><span>{t('lobby.col.color')}</span><span>{t('lobby.col.team')}</span><span>{t('lobby.col.start')}</span>{!solo && <span>{t('lobby.col.ready')}</span>}</div>}
      <ol class="slots__list">
        {l.slots.slice(0, cap).map((_, i) => <SlotRow key={i} ctl={ctl} lobby={l} index={i} onPeekRace={setPeek} onPeekStart={setPeekStart} onKick={setKicking} />)}
      </ol>
    </div>
  );
  const mapPanel = (
    <div class="mapbox">
      <StartMarkers ctl={ctl} highlight={peekStart} />
      <div class="mapbox__foot">
        <div class="mapbox__name"><h2>{mapName(l.map)}</h2><p>{mapInfo(l.map)}</p></div>
        {host && <Button icon="map" onClick={() => setPicking(true)}>{t('lobby.mapChange')}</Button>}
      </div>
    </div>
  );
  const random = l.map.kind === 'random' && <RandomFields map={l.map} humans={humansIn(l)} disabled={!host} onChange={(m) => ctl.setMap(m)} />;
  const modals = (
    <>
      {picking && <MapPicker value={l.map} players={l.slots.filter((s) => s.kind === 'human' || s.kind === 'bot').length} humans={humansIn(l)} onPick={(m) => ctl.setMap(m)} onClose={() => setPicking(false)} />}
      {kicking >= 0 && l.slots[kicking]?.kind === 'human' && (
        <Modal size="s" title={t('lobby.kickTitle', { name: slotLabel(l.slots[kicking]!) })} onClose={() => setKicking(-1)}
          actions={<><Button onClick={() => setKicking(-1)}>{t('menu.cancel')}</Button><Button tone="seal" onClick={() => { ctl.kick(kicking); setKicking(-1); }}>{t('lobby.kickGo')}</Button></>}>
          <p>{t('lobby.kickText')}</p>
        </Modal>
      )}
    </>
  );

  const noteLine = <p class={`lobgrid__note${warn ? ' lobgrid__note--warn' : ''}`} id="lobby-problem">{note}</p>;

  if (compact) {
    const tabs: TabDef<TabId>[] = [{ id: 'slots', label: t('lobby.tab.slots') }];
    if (!tall) tabs.push({ id: 'map', label: t('lobby.tab.map') });
    const shown = tall && tab === 'map' ? 'slots' : tab;
    const side = <div class="lobtab__side scroll">{random}<Rules ctl={ctl} lobby={l} /></div>;
    if (room) tabs.push({ id: 'chat', label: t('lobby.tab.chat'), badge: tab === 'chat' ? 0 : ctl.chat.value.filter((m) => m.id > read && !m.mine).length }, { id: 'invite', label: room.code, icon: 'share' });
    return (
      <Screen title={title} onBack={onLeave} backLabel={solo ? t('menu.back') : t('lobby.leave')} class="screen--lobby screen--compact" tools={launch}
        middle={tabs.length > 1 ? <Tabs<TabId> tabs={tabs} value={shown} onChange={setTab} label={t('lobby.tab.label')} idBase="lob" /> : undefined}>
        <TabPanel idBase="lob" value={shown} class={`lobtab lobtab--${shown} sheet scroll${tall && shown === 'slots' ? ' lobtab--stack' : ''}`}>
          {shown === 'slots' && <>{slots}{tall && <div class="lobtab__low">{mapPanel}{side}</div>}</>}
          {shown === 'map' && <>{mapPanel}{side}</>}
          {shown === 'chat' && <Chat ctl={ctl} lobby={l} />}
          {shown === 'invite' && room && <Invite room={room} />}
        </TabPanel>
        {modals}
      </Screen>
    );
  }
  return (
    <Screen title={title} onBack={onLeave} backLabel={solo ? t('menu.back') : t('lobby.leave')} class="screen--lobby" tools={low ? <>{noteLine}{launch}</> : undefined}>
      <div class="lobgrid">
        <div class="lobgrid__left">
          <Panel class="lobgrid__slots" label={t('lobby.tab.slots')}>{slots}</Panel>
          <div class={`lobgrid__low${room ? ' lobgrid__low--net' : ''}`}>
            <Panel tone="kraft" class="lobgrid__race" label={t('lobby.col.race')}><RaceCard race={peek ?? me?.race ?? 'random'} /></Panel>
            {room && <Panel tight class="lobgrid__chat" label={t('lobby.chat')}><Chat ctl={ctl} lobby={l} /></Panel>}
          </div>
        </div>
        <div class="lobgrid__right">
          {room && <Panel tight class="lobgrid__invite" label={t('lobby.tab.invite')}><Invite room={room} /></Panel>}
          <Panel tight class="lobgrid__map" label={t('lobby.tab.map')}>{mapPanel}{random}</Panel>
          <Panel tight class="lobgrid__rules" label={t('lobby.tab.rules')}><Rules ctl={ctl} lobby={l} /></Panel>
          {!low && <div class="lobgrid__go">{noteLine}{launch}</div>}
        </div>
      </div>
      {modals}
    </Screen>
  );
}
