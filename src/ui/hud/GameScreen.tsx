/** Écran de partie : la vue 3D dessous, l'interface de papier dessus. */
import type { ReadonlySignal } from '@preact/signals';
import type { JSX } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { t, tn } from '../../i18n/index.ts';
import type { CampaignContext } from '../../game/campaign.ts';
import type { GameSession } from '../../game/contracts.ts';
import { Button, SpriteImg } from '../kit/index.ts';
import { COMPACT, useMedia } from '../menus/useMedia.ts';
import { ActionBar } from './ActionBar.tsx';
import { Advisor } from './Advisor.tsx';
import { Banners, NewsDesk } from './Banners.tsx';
import { ChatPanel, ChatPeeks } from './Chat.tsx';
import type { ChatPort } from './chat.ts';
import { DialogBar } from './Dialog.tsx';
import { DrawerHost } from './Drawers.tsx';
import { EndScreen } from './EndScreen.tsx';
import { Goals } from './Goals.tsx';
import { edictsOpen } from './edicts.ts';
import { bindKeyboard, bindPointer, guardPage, type KeyAction } from './input.ts';
import { Stage, type LoadView } from './loop.ts';
import { Minimap } from './Minimap.tsx';
import { MissionEnd } from './MissionEnd.tsx';
import { PauseMenu } from './PauseMenu.tsx';
import { PlacementBar, Toasts } from './Placement.tsx';
import { SelectionPanel } from './Selection.tsx';
import { HudContext, HudState } from './state.ts';
import { Tips } from './Tips.tsx';
import { ClockTags, ResourceTags, nextSpeed } from './TopBar.tsx';
import { ItemReveal } from './Treasure.tsx';
import './hud.css';
import './panels.css';
import './end.css';
import './goals.css';
import './edicts.css';
import './treasure.css';
import './campaign.css';

export interface GameScreenProps {
  session: GameSession;
  onExit: () => void;
  /** Absent : pas de bouton Revanche (réseau). */
  onRestart?: () => void;
  /** En réseau seul l'hôte règle la vitesse. Défaut : oui en solo, non en réseau. */
  isHost?: ReadonlySignal<boolean>;
  /** Discussion d'une partie réseau à plusieurs humains ; absente en solo. */
  chat?: ChatPort | null;
  /** Mission de campagne : sa feuille d'objectifs, ses dialogues et son rideau de fin remplacent ceux de l'escarmouche. */
  campaign?: CampaignContext | null;
  /** Réservé aux démonstrations et aux tests : une autre vue que le rendu 3D. */
  loadView?: LoadView;
}

export function GameScreen({ session, onExit, onRestart, isHost, chat, campaign, loadView }: GameScreenProps): JSX.Element {
  const compact = useMedia(COMPACT);
  const [hud, desk] = useMemo(() => {
    const h = new HudState(session, chat ?? null);
    h.compact.value = compact;
    return [h, new NewsDesk(session)] as const;
  }, [session]);
  const root = useRef<HTMLDivElement>(null);
  const stageBox = useRef<HTMLDivElement>(null);
  const [attempt, setAttempt] = useState(0);
  const stage = useMemo(() => new Stage(hud, desk), [hud, desk, attempt]);
  const [watching, setWatching] = useState(false);
  const canSpeed = session.net.value === 'solo' || isHost?.value === true;
  const phase = stage.phase.value;
  const ready = phase === 'ready';

  useLayoutEffect(() => { hud.compact.value = compact; }, [hud, compact]);
  useEffect(() => {
    if (matchMedia('(pointer: coarse)').matches) hud.touch.value = true;
  }, [hud]);
  useEffect(() => {
    const el = stageBox.current;
    if (!el) return;
    void stage.start(el, loadView);
    return () => stage.stop();
  }, [stage]);

  // Entracte : en solo le temps s'arrête avec le menu, et repart comme il était.
  const wasPaused = useRef(false);
  const openMenu = (): void => {
    if (hud.menu.peek()) return;
    wasPaused.current = session.paused.peek();
    if (session.net.peek() === 'solo') session.paused.value = true;
    hud.menu.value = true;
  };
  const closeMenu = (): void => {
    hud.menu.value = false;
    if (session.net.peek() === 'solo') session.paused.value = wasPaused.current;
  };

  useEffect(() => {
    const el = stageBox.current, all = root.current;
    if (!el || !all || !ready) return;
    const act = (a: KeyAction): void => {
      // Un dialogue se tourne comme une page, avant toute autre chose.
      if (hud.story.talking.peek() && !hud.menu.peek() && (a.k === 'confirm' || a.k === 'alert' || a.k === 'cancel')) {
        if (a.k === 'cancel') hud.story.skip(performance.now()); else hud.story.next(performance.now());
        return;
      }
      if (hud.story.now.peek()?.hold && a.k !== 'cancel') return;
      if (session.result.peek() && !watching) return;
      switch (a.k) {
        case 'build': case 'flags': case 'heroes': case 'edicts': case 'relics': if (!session.spectating.peek() && (a.k !== 'edicts' || edictsOpen(hud.sim, hud.slot))) hud.openDrawer(a.k); return;
        case 'spell': if (!session.spectating.peek()) hud.spellByIndex(a.index); return;
        case 'alert': hud.lastAlert(); return;
        case 'confirm': if (hud.aiming.peek()) hud.confirm(); else hud.toggleChat(true); return;
        // Menu ouvert en solo, le temps est déjà arrêté : P referme le menu, il ne relance pas la partie derrière lui.
        case 'pause': if (hud.menu.peek() && session.net.peek() === 'solo') closeMenu(); else session.paused.value = !session.paused.peek(); return;
        case 'speed': if (canSpeed) session.speed.value = nextSpeed(session.speed.peek(), a.step, false); return;
        case 'cancel': if (hud.menu.peek()) closeMenu(); else if (!hud.cancel()) openMenu(); return;
      }
    };
    const undo = [bindPointer(el, hud), guardPage(all, hud), bindKeyboard(hud, act)];
    return () => { for (const u of undo) u(); };
  }, [hud, ready, canSpeed, watching]);

  // Le mot de la fin d'une mission se joue devant le décor, avant le rideau.
  const talk = hud.story.now.value, over = session.result.value !== null && !(campaign && talk);
  const spectating = session.spectating.value;
  const playing = ready && !over && !spectating;
  const aiming = hud.aiming.value;
  // Derrière le bilan, la partie ne doit plus recevoir ni la touche Tab ni le lecteur d'écran.
  const covered = over && !watching;
  return (
    <HudContext.Provider value={hud}>
      <div class={`h-root${compact ? ' h-root--compact' : ' h-root--wide'}${aiming ? ' h-root--aiming' : ''}${hud.drawer.value ? ' h-root--drawer' : ''}${hud.selection.value !== null ? ' h-root--sel' : ''}`} ref={root} data-phase={phase} data-typing={hud.typing.value && hud.touch.value ? '' : undefined}
        onPointerUp={releaseFocus} onClick={(e) => { if (e.target instanceof Element && e.target.closest('button:not(.h-act, [aria-disabled=true])')) hud.play('ui.click'); }}>
        <div class="h-stage" ref={stageBox} data-testid="stage" />
        {ready && (
          <div class="h-hud" inert={covered}>
            {!over && !spectating && <ResourceTags />}
            {!over && <ClockTags canSpeed={canSpeed} onMenu={openMenu} />}
            <Minimap />
            <div class="h-left">
              {!over && !(compact && aiming) && <Goals />}
              {playing && <Advisor />}
              <Banners desk={desk} onResults={over && watching ? () => setWatching(false) : null} onLeave={onExit} />
            </div>
            {playing && !(compact && aiming) && <ActionBar />}
            {!over && <DrawerHost />}
            {!(compact && (aiming || hud.drawer.value)) && (!over || watching) && <SelectionPanel />}
            <PlacementBar />
            {playing && <ItemReveal />}
            <Toasts />
            {playing && !talk && <Tips />}
            {talk?.hold && <div class="h-talkveil" onClick={() => hud.story.next(performance.now())} />}
            <DialogBar />
          </div>
        )}
        {phase === 'loading' && <Loading stage={stage} hud={hud} onExit={onExit} />}
        {(phase === 'viewError' || phase === 'loopError') && (
          <div class="h-fail"><div class="h-fail__sheet sheet" role="alert"><h1>{t('hud.error.title')}</h1><p>{t(phase === 'viewError' ? 'hud.error.view' : 'hud.error.loop')}</p>
            <div class="h-sel__acts"><Button onClick={onExit} icon="door">{t('hud.end.quit')}</Button>{phase === 'viewError' && <Button tone="gold" onClick={() => setAttempt(attempt + 1)} icon="refresh">{t('hud.error.retry')}</Button>}</div></div></div>
        )}
        {ready && hud.menu.value && !over && <PauseMenu canSpeed={canSpeed} onClose={closeMenu} onExit={onExit} />}
        {ready && hud.chat && <div class="h-chatlayer"><ChatPeeks box={hud.chat} /><ChatPanel box={hud.chat} /></div>}
        {ready && covered && campaign && <MissionEnd campaign={campaign} onWatch={() => { hud.menu.value = false; setWatching(true); }} />}
        {ready && covered && !campaign && <EndScreen onWatch={() => { hud.menu.value = false; setWatching(true); }} onExit={onExit} {...(onRestart ? { onRestart } : {})} />}
      </div>
    </HudContext.Provider>
  );
}

/** Un bouton cliqué garde le focus : Espace le relancerait au lieu d'aller à la dernière alerte. */
function releaseFocus(e: PointerEvent): void {
  const b = e.target instanceof Element ? e.target.closest('button') : null;
  if (b instanceof HTMLElement) setTimeout(() => { if (document.activeElement === b && !b.matches(':focus-visible')) b.blur(); }, 0);
}

function Loading({ stage, hud, onExit }: { stage: Stage; hud: HudState; onExit: () => void }): JSX.Element {
  const p = stage.progress.value;
  const race = hud.sim.player(hud.slot).race;
  const [tip] = useState(() => Math.floor(Math.random() * 97));
  const pct = Math.round(p * 100);
  // Une porte de sortie si le réseau traîne, sans la montrer aux chargements ordinaires.
  const [slow, setSlow] = useState(false);
  useEffect(() => { const id = setTimeout(() => setSlow(true), 12000); return () => clearTimeout(id); }, []);
  return (
    <div class="h-load" data-testid="loading">
      <SpriteImg id={`s/${race}`} class="h-load__scene" />
      <div class="h-load__sheet sheet" role="status">
        <h1>{t('hud.loading.title')}</h1><p>{t(p < 0.95 ? 'hud.loading.step.view' : 'hud.loading.step.ready')}</p>
        {/* Tant que le rendu n'annonce rien, la jauge va et vient au lieu d'afficher un faux pourcentage. */}
        {p > 0 ? <div class="h-load__bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><i style={{ transform: `scaleX(${Math.max(0.03, p)})` }} /></div>
          : <div class="h-load__bar h-load__bar--idle" role="progressbar"><i /></div>}
        <p class="h-load__tip">{tn('hud.loading.tip', tip)}</p>
        {slow && <Button onClick={onExit} icon="door">{t('hud.end.quit')}</Button>}
      </div>
    </div>
  );
}
export default GameScreen;
