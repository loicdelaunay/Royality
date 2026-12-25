/** Entracte : vitesse, sauvegarde, options, abandon, sortie. */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { t } from '../../i18n/index.ts';
import { TICKS_PER_SECOND } from '../../sim/types.ts';
import { storeSolo } from '../store.ts';
import { Button, Modal, Toggle } from '../kit/index.ts';
import { HelpPanels } from '../menus/Help.tsx';
import { OptionsForm } from '../menus/Options.tsx';
import { HudGlyph } from './bits.tsx';
import { clock } from './format.ts';
import { SPEEDS } from './input.ts';
import { useHud } from './state.ts';
import { speedText } from './TopBar.tsx';
import { resetTips, tipsOff } from './Tips.tsx';

type Page = 'main' | 'options' | 'help' | 'surrender' | 'quit';

export function PauseMenu({ canSpeed, onClose, onExit }: { canSpeed: boolean; onClose: () => void; onExit: () => void }): JSX.Element {
  const hud = useHud();
  const { session } = hud;
  const [page, setPage] = useState<Page>('main');
  const [savedTick, setSavedTick] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const solo = session.net.value === 'solo';
  const over = session.result.value !== null || session.spectating.value;

  const save = (): boolean => {
    const { config, tick: at } = hud.sim.state;
    const ok = storeSolo({
      data: session.save(),
      info: { at: Date.now(), minutes: Math.floor(at / TICKS_PER_SECOND / 60), race: hud.sim.player(hud.slot).race, map: config.map.kind === 'fixed' ? config.map.id : 'random', players: config.players.length },
    });
    setFailed(!ok);
    if (ok) setSavedTick(at);
    return ok;
  };
  /** En solo on sort toujours sauvegardé ; on ne pose la question que si l'appareil refuse d'écrire. */
  const quit = (): void => { if (over || (solo && save())) onExit(); else setPage('quit'); };

  if (page === 'options') return <Modal title={t('hud.menu.options')} size="l" onClose={() => setPage('main')} actions={<Button tone="gold" onClick={() => setPage('main')}>{t('hud.menu.back')}</Button>}><OptionsForm inGame /><Toggle label={t('hud.opt.tips')} checked={!tipsOff.value} onChange={(v) => { if (v) resetTips(); else tipsOff.value = true; }} /></Modal>;
  if (page === 'help') return <Modal title={t('hud.menu.help')} size="l" onClose={() => setPage('main')}><HelpPanels /></Modal>;
  if (page === 'surrender') {
    return (
      <Modal title={t('hud.menu.surrender')} size="s" onClose={() => setPage('main')} actions={<>
        <Button onClick={() => setPage('main')}>{t('hud.menu.back')}</Button>
        <Button tone="seal" onClick={() => { session.send({ t: 'surrender' }); session.paused.value = false; hud.menu.value = false; }}>{t('hud.menu.surrender')}</Button></>}>
        <p>{t('hud.menu.surrenderAsk')}</p></Modal>
    );
  }
  if (page === 'quit') {
    return (
      <Modal title={t(solo ? 'hud.menu.quit' : 'hud.menu.quitNetTitle')} size="s" onClose={() => setPage('main')} actions={<>
        <Button onClick={() => setPage('main')}>{t('hud.menu.back')}</Button>
        <Button tone="seal" icon="door" onClick={onExit}>{t(solo ? 'hud.menu.quit' : 'hud.menu.leaveNet')}</Button></>}>
        <p>{t(solo ? 'hud.menu.quitAsk' : 'hud.menu.quitNet')}{!solo && canSpeed && ` ${t('hud.menu.quitHost')}`}</p></Modal>
    );
  }
  const speed = session.speed.value;
  return (
    <Modal title={t('hud.menu.title')} onClose={onClose} actions={<Button tone="gold" size="l" icon="play" onClick={onClose} autoFocus>{t('hud.menu.resume')}</Button>}>
      <div class="h-menu" data-testid="pause-menu">
        {canSpeed ? (
          <div class="h-menu__speed" role="radiogroup" aria-label={t('hud.menu.speed')}><span>{t('hud.menu.speed')}</span>
            <div>{SPEEDS.map((s) => <button key={s} type="button" role="radio" aria-checked={speed === s} aria-pressed={speed === s} class="k-btn k-btn--s" onClick={() => { session.speed.value = s; }}>×{speedText(s)}</button>)}</div></div>
        ) : <p class="h-desc">{t('hud.menu.speedHost', { n: speedText(speed) })}</p>}
        {!solo && !over && (
          <div><Button block onClick={() => { session.paused.value = !session.paused.peek(); }}>{t(session.paused.value ? 'hud.menu.resumeNet' : 'hud.menu.pauseNet')}</Button>
            {hud.chat && !hud.chat.port.free && <p class="h-desc">{t('hud.menu.pausePublic')}</p>}</div>
        )}
        <div class="h-menu__pair"><Button icon="gear" onClick={() => setPage('options')}>{t('hud.menu.options')}</Button><Button icon="help" onClick={() => setPage('help')}>{t('hud.menu.help')}</Button></div>
        {solo && !over && (
          <div><button type="button" class="k-btn k-btn--block" onClick={save} data-testid="save"><HudGlyph name="save" />{t('hud.menu.save')}</button>
            <p class="h-menu__note" role="status">{failed ? t('hud.menu.saveFailed') : savedTick !== null ? t('hud.menu.savedAt', { t: clock(savedTick) }) : ''}</p></div>
        )}
        <div class="h-menu__pair">
          {!over && <Button onClick={() => setPage('surrender')}>{t('hud.menu.surrender')}</Button>}
          <Button icon="door" onClick={quit}>{t(solo && !over ? 'hud.menu.saveQuit' : solo ? 'hud.menu.quit' : 'hud.menu.leaveNet')}</Button>
        </div>
        {!hud.compact.value && <Keys chat={hud.chat !== null} />}
      </div>
    </Modal>
  );
}

function Keys({ chat }: { chat: boolean }): JSX.Element {
  const rows: [string, string][] = [
    [t('hud.menu.keys.panKeys'), t('hud.menu.keys.pan')], ['B', t('hud.act.build')], ['F', t('hud.act.flags')], ['H', t('hud.act.heroes')], ['1\u20136', t('hud.menu.keys.spells')],
    [t('hud.menu.keys.space'), t('hud.menu.keys.alert')], ['+  \u2212', t('hud.menu.keys.speed')], ['P', t('hud.menu.keys.pause')], [t('hud.menu.keys.escape'), t('hud.menu.keys.cancel')],
    ...(chat ? [[t('hud.menu.keys.enter'), t('hud.menu.keys.chat')] as [string, string]] : []),
  ];
  return <section class="h-keys"><h3>{t('hud.menu.keys')}</h3><dl>{rows.map(([k, v]) => <div key={v}><dt><kbd>{k}</kbd></dt><dd>{v}</dd></div>)}</dl></section>;
}
