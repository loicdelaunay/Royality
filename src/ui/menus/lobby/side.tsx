/** Panneaux du salon autour de la liste : fiche de race, règles, invitation, discussion. */
import { encode } from 'uqr';
import type { JSX } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { HEROES_BY_RACE } from '../../../sim/content/units.ts';
import { PLAYER_COLORS } from '../../../sim/content/colors.ts';
import type { ChatMsg, LobbyState } from '../../../net/protocol.ts';
import type { RoomView } from '../../../net/api.ts';
import { RACES, type MatchOptions } from '../../../sim/types.ts';
import { has, t } from '../../../i18n/index.ts';
import { Button, Glyph, Icon, Select, SpriteImg, TextField, Toggle, toast, Tooltip } from '../../kit/index.ts';
import type { LobbyControl } from './controller.ts';
import type { RacePick } from './SlotRow.tsx';

export function RaceCard({ race }: { race: RacePick }): JSX.Element {
  if (race === 'random') {
    return (
      <div class="racecard">
        <span class="racecard__dice"><Glyph name="dice" /></span>
        <div class="racecard__text"><h3>{t('lobby.random')}</h3><p>{t('lobby.randomDesc')}</p></div>
        <ul class="racecard__heroes">
          {RACES.map((r) => <li key={r}><span class="racecard__hero racecard__hero--cut"><SpriteImg id={`p/${r}_advisor`} /><small>{t(`race.${r}.name`)}</small></span></li>)}
        </ul>
      </div>
    );
  }
  return (
    <div class="racecard" key={race}>
      <SpriteImg id={`p/${race}_advisor`} class="racecard__face" />
      <div class="racecard__text">
        <h3>{t(`race.${race}.name`)}</h3>
        <p>{t(`race.${race}.desc`)}</p>
        <p class="racecard__trait">{t(`race.${race}.trait`)}</p>
      </div>
      <ul class="racecard__heroes">
        {HEROES_BY_RACE[race].map((h) => (
          <li key={h}>
            <Tooltip tip={<><strong>{t(`unit.${h}.name`)}</strong><br />{t(`unit.${h}.desc`)}</>}>
              <span class="racecard__hero" tabIndex={0}><SpriteImg id={`p/${h}`} /><small>{t(`unit.${h}.name`)}</small></span>
            </Tooltip>
            <p class="racecard__about">{t(`unit.${h}.desc`)}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

const GOLDS = [1000, 1500, 3000] as const;
const MONSTERS: readonly MatchOptions['monsters'][] = ['low', 'normal', 'high'];
export function Rules({ ctl, lobby }: { ctl: LobbyControl; lobby: LobbyState }): JSX.Element {
  const o = lobby.options, off = !ctl.isHost.value;
  return (
    <div class="rules">
      <div class="rules__row"><span class="rules__label"><Icon name="gold" size={1.4} />{t('lobby.gold')}</span>
        <Select<number> label={t('lobby.gold')} value={o.startGold} disabled={off} options={GOLDS.map((g) => ({ value: g, label: t(`lobby.gold.${g}`) }))} onChange={(startGold) => ctl.setOptions({ startGold })} /></div>
      <div class="rules__row"><span class="rules__label"><Icon name="skull" size={1.4} />{t('lobby.monsters')}</span>
        <Select<MatchOptions['monsters']> label={t('lobby.monsters')} value={o.monsters} disabled={off} options={MONSTERS.map((m) => ({ value: m, label: t(`lobby.monsters.${m}`) }))} onChange={(monsters) => ctl.setOptions({ monsters })} /></div>
      <Toggle label={t('lobby.fog')} hint={t('lobby.fogHint')} checked={o.fog} disabled={off} onChange={(fog) => ctl.setOptions({ fog })} />
      <Toggle label={t('lobby.legends')} hint={t('lobby.legendsHint')} checked={o.legends !== false} disabled={off} onChange={(legends) => ctl.setOptions({ legends })} />
      {off && <p class="rules__note">{t('lobby.hostOnly')}</p>}
    </div>
  );
}

export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* page non sécurisée ou refus */ }
  // Repli pour http:// sur le réseau local, où l'API moderne est absente.
  const a = document.createElement('textarea');
  a.value = text; a.style.cssText = 'position:fixed;opacity:0;top:0'; a.readOnly = true;
  document.body.append(a); a.select();
  const ok = document.execCommand('copy');
  a.remove();
  return ok;
}

function QrCode({ text }: { text: string }): JSX.Element {
  const { d, size } = useMemo(() => {
    const q = encode(text, { ecc: 'M', border: 2 });
    let path = '';
    q.data.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x]) { let n = 1; while (row[x + n]) n++; path += `M${x} ${y}h${n}v1h-${n}z`; x += n; } });
    return { d: path, size: q.size };
  }, [text]);
  return <svg class="qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={t('lobby.qr')} shape-rendering="crispEdges"><rect width={size} height={size} fill="#fffaf0" /><path d={d} fill="#2b2118" /></svg>;
}
/** Code en carreaux découpés, dans la police de texte : la gothique confond trop de lettres. */
export function CodeTiles({ code }: { code: string }): JSX.Element {
  return <p class="invite__code"><span class="sr-only">{[...code].join(' ')}</span>{[...code].map((c, i) => <i key={i} aria-hidden="true">{c}</i>)}</p>;
}
export function Invite({ room }: { room: RoomView }): JSX.Element {
  const copy = async (): Promise<void> => {
    if (await copyText(room.joinUrl)) toast(t('lobby.linkCopied'), { tone: 'moss', key: 'copy' }); else toast(t('lobby.copyFailed', { code: room.code }), { key: 'copy', ms: 7000 });
  };
  const share = (): void => { void navigator.share({ title: 'Royality', text: t('lobby.shareText', { code: room.code }), url: room.joinUrl }).catch(() => undefined); };
  return (
    <div class="invite">
      <QrCode text={room.joinUrl} />
      <div class="invite__main">
        <p class="invite__label">{t('lobby.code')}</p>
        <CodeTiles code={room.code} />
        <div class="invite__acts">
          <Button icon="copy" size="s" onClick={() => void copy()}>{t('lobby.copyLink')}</Button>
          {typeof navigator.share === 'function' && <Button icon="share" size="s" onClick={share}>{t('lobby.share')}</Button>}
        </div>
        <p class="invite__hint">{t('lobby.qrHint')}</p>
      </div>
    </div>
  );
}

const PHRASES = Array.from({ length: 40 }, (_, i) => i).filter((i) => has(`chat.phrase.${i}`));
const chatLine = (m: ChatMsg): string => (m.phrase !== undefined ? t(`chat.phrase.${m.phrase}`) : m.text ?? '');
export function Chat({ ctl, lobby }: { ctl: LobbyControl; lobby: LobbyState }): JSX.Element {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const log = useRef<HTMLOListElement>(null);
  const msgs = ctl.chat.value;
  const free = lobby.visibility === 'private';
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [msgs.length]);
  const send = (): void => { const s = text.trim(); if (s) { ctl.say(s); setText(''); } };
  const phrases = (
    <div class="chat__phrases scroll" role="group" aria-label={t('lobby.chatPhrases')}>
      {PHRASES.map((n) => <Button key={n} size="s" tone="kraft" onClick={() => { ctl.phrase(n); setOpen(false); }}>{t(`chat.phrase.${n}`)}</Button>)}
    </div>
  );
  return (
    <div class="chat">
      <ol class="chat__log scroll" ref={log} aria-live="polite" tabIndex={0} aria-label={t('lobby.chat')}>
        {msgs.length === 0 && <li class="chat__none">{free ? t('lobby.chatEmpty') : t('lobby.chatPublic')}</li>}
        {msgs.map((m) => (
          <li key={m.id}><span class="dot" style={{ background: PLAYER_COLORS[m.color ?? -1]?.hex ?? '#8b7c64' }} /><b>{m.from}</b> <span>{chatLine(m)}</span></li>
        ))}
      </ol>
      {free ? (
        <div class="chat__bar">
          <Button icon="chat" iconOnly label={t('lobby.chatPhrases')} expanded={open} onClick={() => setOpen(!open)} />
          <TextField label={t('lobby.chatPlaceholder')} hideLabel placeholder={t('lobby.chatPlaceholder')} value={text} maxLength={200} enterKeyHint="send" onInput={setText} onEnter={send} class="chat__field" />
          <Button icon="send" iconOnly tone="night" label={t('lobby.chatSend')} disabled={!text.trim()} onClick={send} />
        </div>
      ) : phrases}
      {free && open && phrases}
    </div>
  );
}
