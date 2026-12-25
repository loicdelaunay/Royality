/** Coquille : choisit l'écran, monte la partie, tient le rideau, les annonces et l'invite à tourner le téléphone. */
import { Component, lazy, Suspense } from 'preact/compat';
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { startAccount } from '../account/account.ts';
import { t } from '../i18n/index.ts';
import { RACES } from '../sim/types.ts';
import { Button, Glyph, Modal, toast, ToastHost } from './kit/index.ts';
import { settings, soloSave } from './store.ts';
import { Account } from './menus/account/Account.tsx';
import { AccountDialogs } from './menus/account/Dialogs.tsx';
import { isWelcome, Welcome } from './menus/account/Welcome.tsx';
import { acceptResume, curtain, declineResume, dropMatch, exitMatch, launchSolo, netClient, playing, restart, resumable, resumeNet, resumeState } from './menus/flow.ts';
import { Help } from './menus/Help.tsx';
import { Legal } from './menus/Legal.tsx';
import { netControl, REFUSAL, soloControl } from './menus/lobby/controller.ts';
import { Lobby } from './menus/lobby/Lobby.tsx';
import { slotLabel } from './menus/lobby/StartMarkers.tsx';
import { Join, Multi } from './menus/Multi.tsx';
import { Options } from './menus/Options.tsx';
import { updateReady } from './menus/pwa.ts';
import { Races } from './menus/Races.tsx';
import { go, route, setGuard } from './menus/route.ts';
import { Screen } from './menus/Screen.tsx';
import { Backstage, CurtainCall } from './menus/scenery.tsx';
import { saveInfo } from './menus/saveInfo.ts';
import { Title } from './menus/Title.tsx';
import { Campaign } from './menus/campaign/Campaign.tsx';
import './menus/menus.css';

const GameScreen = lazy(() => import('./hud/GameScreen.tsx').then((m) => ({ default: m.GameScreen })));

/** Un écran qui échoue ne doit pas laisser une page blanche. */
class Safety extends Component<{ children: ComponentChildren; onReset: () => void }, { failed: boolean }> {
  override state = { failed: false };
  static override getDerivedStateFromError(): { failed: boolean } { return { failed: true }; }
  override componentDidCatch(e: unknown): void { console.error(e); }
  override render(): ComponentChildren {
    if (!this.state.failed) return this.props.children;
    return (
      <Modal size="s" title={t('menu.crashTitle')} actions={<Button tone="gold" onClick={() => { this.props.onReset(); this.setState({ failed: false }); }}>{t('menu.crashBack')}</Button>}>
        <p>{t('menu.crash')}</p>
      </Modal>
    );
  }
}

function SoloLobby({ race }: { race: string }): JSX.Element {
  const [confirm, setConfirm] = useState<(() => void) | null>(null);
  const ctl = useMemo(() => {
    const c = soloControl(settings.name.peek(), (config) => {
      const run = (): void => void launchSolo(config);
      if (soloSave.peek()) setConfirm(() => run); else run();
    });
    const r = RACES.find((x) => x === race);
    if (r) c.patch(c.mine.peek(), { race: r });
    return c;
  }, []);
  return (
    <>
      <Lobby ctl={ctl} onLeave={() => go('title')} />
      {confirm && (
        <Modal size="s" title={t('title.replaceTitle')} onClose={() => setConfirm(null)}
          actions={<><Button onClick={() => setConfirm(null)}>{t('menu.cancel')}</Button><Button tone="gold" icon="play" onClick={() => { const f = confirm; setConfirm(null); f(); }}>{t('title.replaceGo')}</Button></>}>
          <p>{t('title.replace', { info: saveInfo() })}</p>
        </Modal>
      )}
    </>
  );
}

function NetLobby(): JSX.Element | null {
  const net = netClient.value;
  const [asking, setAsking] = useState(false);
  const ctl = useMemo(() => (net ? netControl(net, (why) => toast(t(REFUSAL[why]), { tone: 'seal', key: 'problem' })) : null), [net]);
  const leave = (): void => { net?.leave(); go('multi', '', { replace: true, force: true }); };
  const others = net?.lobby.value?.slots.filter((s) => s.kind === 'human' && s.peer !== net.room.value?.me) ?? [];
  const crowded = others.length > 0;
  // Le bouton Retour du téléphone ne doit pas faire tomber un salon par accident.
  useEffect(() => setGuard((to) => {
    if (to.page === 'room' || to.page === 'play') return true;
    if (crowded) { setAsking(true); return false; }
    net?.leave();
    return true;
  }), [crowded, net]);
  const names = others.map(slotLabel).join('|');
  // Avant le premier état reçu, on ne sait pas encore qui était là : rien à annoncer.
  useNotices(net?.lobby.value ? names : null, net?.room.value?.isHost ?? false);
  if (!net || !ctl) return null;
  // Entré, mais l'hôte n'a pas encore envoyé l'état du salon (ou celui de la partie à reprendre).
  if (!net.lobby.value) return <Screen title={t('multi.title')} onBack={leave} backLabel={t('lobby.leave')}><p class="waiting" role="status">{t('multi.joining', { code: net.room.value?.code ?? '' })}</p></Screen>;
  return (
    <>
      <Lobby ctl={ctl} onLeave={() => (crowded ? setAsking(true) : leave())} />
      {asking && (
        <Modal size="s" title={t('lobby.leaveTitle')} onClose={() => setAsking(false)}
          actions={<><Button onClick={() => setAsking(false)}>{t('lobby.stay')}</Button><Button tone="seal" icon="door" onClick={leave}>{t('lobby.leave')}</Button></>}>
          <p>{net.room.value?.isHost ? t('lobby.leaveHost') : t('lobby.leaveGuest')}</p>
        </Modal>
      )}
    </>
  );
}
/** Annonce les arrivées, les départs et le changement d'hôte. */
function useNotices(names: string | null, host: boolean): void {
  const [seen, setSeen] = useState<{ names: string; host: boolean } | null>(null);
  useEffect(() => {
    if (names === null) return;
    if (seen) {
      const a = seen.names.split('|').filter(Boolean), b = names.split('|').filter(Boolean);
      for (const n of b) if (!a.includes(n)) toast(t('lobby.joined', { name: n }), { key: `p-${n}` });
      for (const n of a) if (!b.includes(n)) toast(t('lobby.left', { name: n }), { key: `p-${n}` });
      if (host && !seen.host) toast(t('lobby.youHost'), { tone: 'moss', key: 'host' });
    }
    setSeen({ names, host });
  }, [names, host]);
}

/** Messages du réseau, où que l'on soit dans les menus. */
function NetErrors(): null {
  const net = netClient.value;
  const error = net?.error.value;
  useEffect(() => {
    if (!net || !error) return;
    // « Injoignable » est déjà expliqué en toutes lettres sur la page Multijoueur.
    if (error !== 'offline') toast(t(`net.error.${error}`), { tone: 'seal', key: 'net', ms: 6000, ...(error === 'version' ? { action: { label: t('menu.reload'), run: () => location.reload() } } : {}) });
    net.clearError();
  }, [net, error]);
  return null;
}
/** Page rechargée en pleine partie réseau : proposer d'y revenir, puis montrer qu'on y travaille. */
function ResumeGate(): JSX.Element | null {
  const ticket = resumable.value, state = resumeState.value, net = netClient.value;
  if (net?.rejoining.value || (ticket && state === 'busy')) {
    return (
      <Modal size="s" title={t('resume.busy')} key="busy" actions={net?.rejoining.value ? <Button onClick={() => { net.leave(); go('title', '', { replace: true, force: true }); }}>{t('resume.no')}</Button> : undefined}>
        <p role="status">{t('resume.busyText')}</p>
      </Modal>
    );
  }
  if (!ticket) return null;
  return (
    <Modal size="s" title={t('resume.title')} key="ask"
      actions={<><Button onClick={declineResume}>{t('resume.no')}</Button><Button tone="gold" icon="play" autoFocus onClick={() => void acceptResume()}>{t(state === 'failed' ? 'menu.retry' : 'resume.go')}</Button></>}>
      <p>{state === 'failed' ? t('resume.failed') : t('resume.text', { code: ticket.code })}</p>
    </Modal>
  );
}
function UpdateNotice(): null {
  const ready = updateReady.value && !playing.value && route.value.page !== 'room';
  useEffect(() => { if (ready) toast(t('menu.updateReady'), { key: 'update', ms: Infinity, action: { label: t('menu.reload'), run: () => location.reload() } }); }, [ready]);
  return null;
}

/** `quiet` : un formulaire se remplit très bien debout. */
function RotateHint({ game, quiet }: { game: boolean; quiet: boolean }): JSX.Element | null {
  const [off, setOff] = useState(false);
  if (off || quiet) return null;
  return game ? (
    <div class="rotate rotate--game" role="alertdialog" aria-label={t('menu.rotateGame')}>
      <Glyph name="rotate" /><h2>{t('menu.rotateGame')}</h2><p>{t('menu.rotate')}</p><Button onClick={() => setOff(true)}>{t('menu.rotateGo')}</Button>
    </div>
  ) : <p class="rotate rotate--menu"><Glyph name="rotate" /><span>{t('menu.rotate')}</span><Button tone="bare" icon="close" iconOnly label={t('menu.close')} onClick={() => setOff(true)} /></p>;
}

function Page(): JSX.Element | null {
  const { page, arg } = route.value;
  // Une adresse de salon sans salon (lien gardé, retour arrière) ramène à la liste.
  const lost = (page === 'room' && !netClient.value?.room.value) || (page === 'play' && !playing.value);
  useEffect(() => { if (lost) go(page === 'room' ? 'multi' : 'title', '', { replace: true, force: true }); }, [lost]);
  if (lost) return null;
  switch (page) {
    case 'title': return <Title />;
    case 'campaign': return <Campaign arg={arg} />;
    case 'solo': return <SoloLobby race={arg} />;
    case 'multi': return <Multi />;
    case 'join': return <Join code={arg} key={arg} />;
    case 'room': return <NetLobby />;
    case 'options': return <Options />;
    case 'help': return <Help />;
    case 'races': return <Races race={arg} />;
    case 'legal': return <Legal tab={arg} />;
    case 'account': return <Account arg={arg} />;
    case 'play': return null;
  }
}

export function App(): JSX.Element {
  const game = playing.value;
  const page = route.value.page;
  useEffect(() => {
    startAccount();
    void resumeNet();
  }, []);
  const rejoin = resumable.value !== null || netClient.value?.rejoining.value === true;
  return (
    <Safety onReset={() => { dropMatch(); go('title', '', { replace: true, force: true }); }}>
      {game ? (
        <Suspense fallback={<div class="loading"><p role="status">{t('menu.loading')}</p></div>}>
          <GameScreen key={game.key} session={game.session} onExit={() => void exitMatch()} chat={game.chat} campaign={game.campaign} {...(game.isHost ? { isHost: game.isHost } : { onRestart: restart })} />
        </Suspense>
      ) : (
        <>
          {page !== 'title' && <Backstage />}
          <div class="page" key={page}><Page /></div>
        </>
      )}
      {!game && <ResumeGate />}
      {/* Une partie en réseau à retrouver, un salon ou une invitation passent avant. */}
      {!game && !rejoin && page !== 'room' && page !== 'join' && (isWelcome() ? <Welcome /> : <AccountDialogs />)}
      <NetErrors />
      <UpdateNotice />
      <RotateHint game={game !== null} quiet={page === 'account'} key={game ? 'g' : 'm'} />
      <CurtainCall state={curtain.value} />
      <ToastHost />
    </Safety>
  );
}
