/** Une ligne du salon : qui, quelle race, quelle couleur, avec qui, d'où, et prêt ou non. */
import type { JSX } from 'preact';
import { HEROES_BY_RACE } from '../../../sim/content/units.ts';
import { PLAYER_COLORS } from '../../../sim/content/colors.ts';
import { DEFAULT_BOT, mapCapacity } from '../../../game/lobby.ts';
import type { LobbySlot, LobbyState } from '../../../net/protocol.ts';
import { MAX_PLAYERS, RACES, type BotLevel, type BotTemperament, type RaceId } from '../../../sim/types.ts';
import { t } from '../../../i18n/index.ts';
import { Button, Glyph, Icon, Select, SpriteImg, Tooltip, type SelectOption } from '../../kit/index.ts';
import { cleanName, settings } from '../../store.ts';
import type { LobbyControl, SlotKind } from './controller.ts';
import { botLabel, inkOn, slotLabel } from './StartMarkers.tsx';

export type RacePick = RaceId | 'random';
const LEVELS: readonly BotLevel[] = [0, 1, 2, 3, 4];
const TEMPERS: readonly { id: BotTemperament; icon: string }[] = [{ id: 'aggressive', icon: 'attack' }, { id: 'balanced', icon: 'star' }, { id: 'economic', icon: 'gold' }];
export const teamLetter = (n: number): string => String.fromCharCode(65 + n);

export function RaceMark({ race, size = 1.9 }: { race: RacePick; size?: number }): JSX.Element {
  return race === 'random'
    ? <span class="racemark racemark--random" style={{ width: `${size}rem`, height: `${size}rem` }}><Glyph name="dice" /></span>
    : <SpriteImg id={`p/${HEROES_BY_RACE[race][0]!}`} size={size} class="racemark" />;
}
const Dot = ({ color }: { color: number }): JSX.Element => <span class="dot dot--l" style={{ background: PLAYER_COLORS[color]?.hex }} />;
const Team = ({ n }: { n: number }): JSX.Element => <span class="teamtag">{teamLetter(n)}</span>;

export interface SlotRowProps {
  ctl: LobbyControl; lobby: LobbyState; index: number;
  onPeekRace: (r: RacePick | null) => void;
  onPeekStart: (n: number) => void;
  onKick: (i: number) => void;
}
export function SlotRow({ ctl, lobby, index: i, onPeekRace, onPeekStart, onKick }: SlotRowProps): JSX.Element {
  const s = lobby.slots[i]!;
  const host = ctl.isHost.value, me = ctl.mine.value === i;
  const solo = ctl.mode === 'solo';
  const on = s.kind === 'human' || s.kind === 'bot';
  const edit = me || (host && s.kind === 'bot');
  const name = slotLabel(s);
  const cap = mapCapacity(lobby.map);

  return (
    <li class={`slot${me ? ' slot--me' : ''}${on ? '' : ' slot--empty'}${lobby.slots[i]!.ready || !on || s.peer === lobby.hostPeer ? '' : ' slot--wait'}`} aria-label={t('lobby.slot', { n: i + 1 })}>
      <Who ctl={ctl} s={s} i={i} lobby={lobby} />
      {on ? (
        <>
          <Select<RacePick> class="slot__race" label={t('lobby.raceOf', { name })} value={s.race} disabled={!edit}
            options={[{ value: 'random', label: t('lobby.random'), icon: <RaceMark race="random" /> },
              ...RACES.map((r): SelectOption<RacePick> => ({ value: r, label: t(`race.${r}.name`), hint: t(`race.${r}.desc`), icon: <RaceMark race={r} /> }))]}
            onPeek={onPeekRace} onChange={(race) => ctl.patch(i, { race })} />
          <Select<number> class="slot__color" compact label={t('lobby.colorOf', { name })} value={s.color} disabled={!edit}
            options={PLAYER_COLORS.map((c, k) => {
              const taken = lobby.slots.some((o, j) => j !== i && (o.kind === 'human' || o.kind === 'bot') && o.color === k);
              return { value: k, label: t(`color.${c.id}`), icon: <Dot color={k} />, disabled: taken, ...(taken ? { hint: t('lobby.colorTaken') } : {}) };
            })} onChange={(color) => ctl.patch(i, { color })} />
          <Select<number> class="slot__team" compact label={t('lobby.teamOf', { name })} value={s.team} disabled={!edit}
            options={Array.from({ length: MAX_PLAYERS }, (_, k) => ({ value: k, label: t('lobby.team', { t: teamLetter(k) }), icon: <Team n={k} /> }))}
            onChange={(team) => ctl.patch(i, { team })} />
          <Select<number> class="slot__start" compact label={t('lobby.startOf', { name })} value={s.start} disabled={!edit}
            render={() => <span class="startnum">{s.start < 0 ? '?' : s.start + 1}</span>}
            options={[{ value: -1, label: t('lobby.random') }, ...Array.from({ length: cap }, (_, k) => {
              const by = lobby.slots.find((o, j) => j !== i && (o.kind === 'human' || o.kind === 'bot') && o.start === k);
              return { value: k, label: t('lobby.startN', { n: k + 1 }), disabled: by !== undefined, ...(by ? { hint: t('lobby.startTaken', { name: slotLabel(by) }) } : {}) };
            })]}
            onPeek={(v) => onPeekStart(v ?? -1)} onChange={(start) => ctl.patch(i, { start })} />
          {!solo && <Status ctl={ctl} s={s} lobby={lobby} me={me} onKick={() => onKick(i)} />}
        </>
      ) : <EmptyActions ctl={ctl} s={s} i={i} />}
    </li>
  );
}

function Who({ ctl, s, i, lobby }: { ctl: LobbyControl; s: LobbySlot; i: number; lobby: LobbyState }): JSX.Element {
  const host = ctl.isHost.value, me = ctl.mine.value === i, solo = ctl.mode === 'solo';
  if (s.kind === 'human') {
    return (
      <div class="slot__who slot__who--human">
        <span class="slot__flag" style={{ background: PLAYER_COLORS[s.color]?.hex, color: inkOn(PLAYER_COLORS[s.color]?.hex ?? '#000000') }}><Glyph name={s.peer === lobby.hostPeer && !solo ? 'crown' : 'person'} /></span>
        {solo && me ? (
          <input class="slot__name" value={s.name} maxLength={20} placeholder={t('options.namePlaceholder')} aria-label={t('options.name')} spellcheck={false} autoComplete="off" enterKeyHint="done"
            onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
            onInput={(e) => { const n = cleanName(e.currentTarget.value); settings.name.value = n; ctl.patch(i, { name: n }); }} />
        ) : <span class="slot__label"><b>{slotLabel(s)}</b>{me && <small> ({t('lobby.you')})</small>}{s.peer === lobby.hostPeer && !solo && <span class="sr-only">{t('lobby.host')}</span>}</span>}
      </div>
    );
  }
  const flag = s.kind === 'bot' ? { background: PLAYER_COLORS[s.color]?.hex, color: inkOn(PLAYER_COLORS[s.color]?.hex ?? '#000000') } : {};
  if (!host) {
    return (
      <div class="slot__who slot__who--human">
        <span class={`slot__flag${s.kind === 'bot' ? '' : ' slot__flag--none'}`} style={flag}><Glyph name={s.kind === 'bot' ? (s.bot?.level === 4 ? 'crown' : 'bot') : s.kind === 'closed' ? 'lock' : 'door'} /></span>
        <span class="slot__label">{s.kind === 'bot' ? slotLabel(s) : t(`lobby.${s.kind}`)}</span>
      </div>
    );
  }

  const bot = s.bot ?? DEFAULT_BOT;
  type V = 'open' | 'closed' | `b${BotLevel}`;
  const value: V = s.kind === 'bot' ? `b${bot.level}` : s.kind === 'closed' && !solo ? 'closed' : 'open';
  const options: SelectOption<V>[] = [
    ...(solo ? [{ value: 'open' as V, label: t('lobby.nobody'), icon: <Glyph name="close" /> }]
      : [{ value: 'open' as V, label: t('lobby.open'), hint: t('lobby.openHint'), icon: <Glyph name="door" /> }, { value: 'closed' as V, label: t('lobby.closed'), hint: t('lobby.closedHint'), icon: <Glyph name="lock" /> }]),
    ...LEVELS.map((l): SelectOption<V> => ({
      value: `b${l}`, label: botLabel(l), hint: t(`bot.level.${l}.desc`), icon: <Glyph name={l === 4 ? 'crown' : 'bot'} />,
      ...(l === 0 ? { group: t('lobby.botGroup') } : {}),
    })),
  ];
  const pickWho = (v: V): void => {
    if (v === 'open' || v === 'closed') ctl.setKind(i, v as SlotKind);
    else {
      const level = Number(v.slice(1)) as BotLevel;
      if (s.kind === 'bot') ctl.patch(i, { bot: { ...bot, level } }); else ctl.setKind(i, 'bot', { ...DEFAULT_BOT, level });
    }
  };
  return (
    <div class="slot__who">
      <Select<V> class="slot__kind" label={t('lobby.who', { n: i + 1 })} value={value} options={options} onChange={pickWho}
        render={(o) => (
          <><span class={`slot__flag${s.kind === 'bot' ? '' : ' slot__flag--none'}`} style={flag}>{o?.icon}</span>
            <span class="k-select__text">{o?.label}</span></>
        )} />
      {s.kind === 'bot' && (
        <Select<BotTemperament> class="slot__temper" compact label={t('lobby.temperament')} value={bot.temperament}
          options={TEMPERS.map((x) => ({ value: x.id, label: t(`bot.temperament.${x.id}.name`), icon: <Icon name={x.icon} size={1.4} /> }))}
          onChange={(temperament) => ctl.patch(i, { bot: { ...bot, temperament } })} />
      )}
    </div>
  );
}

function EmptyActions({ ctl, s, i }: { ctl: LobbyControl; s: LobbySlot; i: number }): JSX.Element {
  const host = ctl.isHost.value, solo = ctl.mode === 'solo';
  return (
    <div class="slot__empty">
      {host && <Button tone="kraft" size="s" icon="plus" onClick={() => ctl.setKind(i, 'bot', DEFAULT_BOT)}>{t('lobby.addBot')}</Button>}
      {(s.kind === 'open' || solo) && ctl.mine.value >= 0 && <Button tone="bare" size="s" onClick={() => ctl.sit(i)}>{t('lobby.sit')}</Button>}
    </div>
  );
}

function Status({ ctl, s, lobby, me, onKick }: { ctl: LobbyControl; s: LobbySlot; lobby: LobbyState; me: boolean; onKick: () => void }): JSX.Element {
  const link = s.peer ? ctl.room.value?.links[s.peer] : undefined;
  const ping = s.ping || link?.ping || 0;
  const isHostSlot = s.peer === lobby.hostPeer;
  const ready = s.kind === 'bot' || s.ready || isHostSlot;
  const state = !me && link && link.link !== 'direct' && link.link !== 'relay' ? link.link : null;
  return (
    <div class="slot__status">
      <span class={`slot__ready${ready ? ' slot__ready--yes' : ''}${state === 'lost' ? ' slot__ready--lost' : ''}`} role="img"
        aria-label={state ? t(`lobby.link.${state}`) : ready ? t('lobby.ready') : t('lobby.notReady')} title={state ? t(`lobby.link.${state}`) : ready ? t('lobby.ready') : t('lobby.notReady')}>
        <Glyph name={state === 'lost' ? 'warn' : ready ? 'check' : 'dots'} />
      </span>
      {s.kind === 'human' && !me && ping > 0 && (
        <Tooltip tip={link && link.link !== 'lost' ? t(`lobby.link.${link.link}`) : ''}>
          <span class={`slot__ping${ping > 250 ? ' slot__ping--slow' : ''}`} tabIndex={0}>{t('lobby.ping', { ms: Math.round(ping) })}</span>
        </Tooltip>
      )}
      {s.kind === 'human' && !me && ctl.isHost.value && <Button tone="bare" icon="kick" iconOnly label={t('lobby.kick', { name: slotLabel(s) })} onClick={onKick} />}
    </div>
  );
}
