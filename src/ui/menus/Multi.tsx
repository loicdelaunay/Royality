/** Multijoueur : créer, rejoindre par code, parties de mon réseau, parties publiques. Et la page d'arrivée d'une invitation. */
import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { NetClient } from '../../net/api.ts';
import type { RoomSummary, RoomVisibility } from '../../net/protocol.ts';
import { CODE_LENGTH } from '../../net/text.ts';
import { t } from '../../i18n/index.ts';
import { Button, Glyph, Panel, TextField, type GlyphName } from '../kit/index.ts';
import { cleanName, settings } from '../store.ts';
import { ensureNet, netClient } from './flow.ts';
import { CodeTiles } from './lobby/side.tsx';
import { fixedMapName } from './lobby/useMap.ts';
import { cleanCode, go } from './route.ts';
import { Screen } from './Screen.tsx';

function NameField({ error }: { error: boolean }): JSX.Element {
  return <TextField label={t('multi.name')} value={settings.name.value} maxLength={20} placeholder={t('options.namePlaceholder')} autoComplete="nickname" enterKeyHint="done"
    hint={error ? <span class="fielderror">{t('multi.nameNeeded')}</span> : undefined} onInput={(v) => { settings.name.value = cleanName(v); }} />;
}
function Status({ net, failed }: { net: NetClient | null; failed: boolean }): JSX.Element {
  const s = failed ? 'offline' : net?.status.value ?? 'connecting';
  return <p class={`netstate netstate--${s}`} role="status"><i aria-hidden="true" />{t(`multi.status.${s}`)}</p>;
}
function Unreachable({ retry }: { retry: () => void }): JSX.Element {
  return (
    <Panel tone="framed" class="unreach">
      <h2><Glyph name="warn" />{t('multi.unreachable')}</h2>
      <p>{t('multi.unreachableWhy')}</p>
      <div class="unreach__acts"><Button icon="refresh" tone="gold" onClick={retry}>{t('menu.retry')}</Button><Button icon="play" onClick={() => go('solo', '', { replace: true })}>{t('multi.playSolo')}</Button></div>
    </Panel>
  );
}

/** Connexion partagée par la page Multijoueur et la page d'invitation. */
function useNet(listen: boolean): { net: NetClient | null; failed: boolean; retry: () => void; ready: () => Promise<NetClient | null> } {
  const [failed, setFailed] = useState(false);
  const net = netClient.value;
  const ready = async (): Promise<NetClient | null> => {
    setFailed(false);
    try {
      const c = await ensureNet();
      // Sans effet si l'on est déjà connecté sous ce nom ; sinon, connecte ou change de nom.
      if (await c.connect(settings.name.peek().trim() || t('options.namePlaceholder'))) return c;
      // Nom refusé, version périmée... : le serveur répond, une annonce dit déjà pourquoi.
      const why = c.error.peek();
      if (why && why !== 'offline' && why !== 'lost') return null;
    } catch (e) { console.warn('réseau', e); }
    setFailed(true);
    return null;
  };
  useEffect(() => { void ready().then((c) => { if (c && listen) c.watchRooms(true); }); return () => { if (listen) netClient.peek()?.watchRooms(false); }; }, []);
  // La liste revient d'elle-même après une coupure.
  const status = net?.status.value;
  useEffect(() => { if (status === 'online') { setFailed(false); if (listen) net?.watchRooms(true); } }, [status]);
  return { net, failed: failed && status !== 'online' && status !== 'connecting', retry: () => void ready(), ready };
}

export function Multi(): JSX.Element {
  const { net, failed, retry, ready } = useNet(true);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [needName, setNeedName] = useState(false);
  const online = net?.status.value === 'online';
  const rooms = net?.rooms.value ?? [];

  const act = async (label: string, f: (c: NetClient) => Promise<boolean>): Promise<void> => {
    if (!settings.name.peek().trim()) { setNeedName(true); return; }
    setNeedName(false);
    setBusy(label);
    try {
      const c = await ready();
      if (c) await f(c);
    } finally { setBusy(null); }
  };
  const create = (v: RoomVisibility): void => void act(t('multi.creating'), (c) => c.create(v));
  const join = (k: string): void => void act(t('multi.joining', { code: k }), (c) => c.join(k));
  const lan = rooms.filter((r) => r.lan), open = rooms.filter((r) => r.visibility === 'public' && !r.lan);

  return (
    <Screen title={t('multi.title')} onBack={() => go('title')} class="screen--multi" tools={<Status net={net} failed={failed} />}>
      <div class="multi scroll">
        {failed && <Unreachable retry={retry} />}
        <Panel class="multi__me" tight>
          <NameField error={needName} />
          <h2>{t('multi.create')}</h2>
          <div class="multi__create">
            <Choice icon="lock" title={t('multi.createPrivate')} hint={t('multi.createPrivateHint')} disabled={!online || busy !== null} onClick={() => create('private')} />
            <Choice icon="globe" title={t('multi.createPublic')} hint={t('multi.createPublicHint')} disabled={!online || busy !== null} onClick={() => create('public')} />
          </div>
          <form class="multi__join" onSubmit={(e) => { e.preventDefault(); if (code.length === CODE_LENGTH) join(code); }}>
            <TextField label={t('multi.join')} hint={t('multi.codeHint')} value={code} maxLength={8} autoCapitalize="characters" enterKeyHint="go" class="codefield" onInput={(v) => setCode(cleanCode(v))} />
            <Button type="submit" tone="gold" icon="door" disabled={code.length !== CODE_LENGTH || !online || busy !== null}>{t('multi.joinGo')}</Button>
          </form>
          {busy && <p class="multi__busy" role="status">{busy}</p>}
        </Panel>
        <Panel class="multi__lists" tight>
          <RoomList icon="wifi" title={t('multi.lan')} rooms={lan} empty={online ? t('multi.lanEmpty') : t('multi.listWait')} onJoin={join} busy={busy !== null} />
          <RoomList icon="globe" title={t('multi.public')} rooms={open} empty={online ? t('multi.publicEmpty') : t('multi.listWait')} onJoin={join} busy={busy !== null} />
          <p class="multi__privacy">{t('multi.privacyDirect')}</p>
        </Panel>
      </div>
    </Screen>
  );
}

function Choice({ icon, title, hint, disabled, onClick }: { icon: GlyphName; title: string; hint: string; disabled: boolean; onClick: () => void }): JSX.Element {
  return <button type="button" class="k-btn choice" disabled={disabled} onClick={onClick}><Glyph name={icon} /><span><b>{title}</b><small>{hint}</small></span></button>;
}
function RoomList({ icon, title, rooms, empty, onJoin, busy }: { icon: GlyphName; title: string; rooms: readonly RoomSummary[]; empty: string; onJoin: (code: string) => void; busy: boolean }): JSX.Element {
  return (
    <section class="rooms">
      <h2><Glyph name={icon} />{title}</h2>
      {rooms.length === 0 ? <p class="rooms__empty">{empty}</p> : (
        <ul>
          {rooms.map((r) => {
            const full = r.humans >= r.maxHumans;
            return (
              <li key={r.code} class="room">
                <span class="room__text"><b>{t('multi.hostedBy', { name: r.host })}</b>
                  <small>{fixedMapName(r.map)}, {t('multi.players', { n: r.humans, max: r.maxHumans })}{r.bots > 0 && `, ${t('multi.bots', { n: r.bots })}`}</small></span>
                {r.started || full ? <span class="room__state">{t(r.started ? 'multi.started' : 'multi.full')}</span>
                  : <Button size="s" tone="gold" disabled={busy} label={`${t('multi.joinGo')}${t('menu.colon')}${r.host}`} onClick={() => onJoin(r.code)}>{t('multi.joinGo')}</Button>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Arrivée par un lien ou un QR code : un nom, un bouton. */
export function Join({ code }: { code: string }): JSX.Element {
  const { net, failed, retry, ready } = useNet(false);
  const [busy, setBusy] = useState(false);
  const enter = async (): Promise<void> => {
    if (!settings.name.peek().trim()) settings.name.value = t('options.namePlaceholder');
    setBusy(true);
    try {
      const c = await ready();
      if (c) await c.join(code);
    } finally { setBusy(false); }
  };
  return (
    <Screen title={t('multi.title')} onBack={() => go('multi', '', { replace: true })} tools={<Status net={net} failed={failed} />}>
      <div class="joinbox scroll">
        {failed ? <Unreachable retry={retry} /> : (
          <Panel tone="framed" class="joinbox__card">
            <h2>{t('multi.invited')}</h2>
            <CodeTiles code={code} />
            <p>{t('multi.invitedHint')}</p>
            <form onSubmit={(e) => { e.preventDefault(); void enter(); }}>
              <NameField error={false} />
              <Button type="submit" tone="gold" size="l" icon="door" disabled={busy}>{busy ? t('multi.joining', { code }) : t('multi.enter')}</Button>
            </form>
          </Panel>
        )}
      </div>
    </Screen>
  );
}
