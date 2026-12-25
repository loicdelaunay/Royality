import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { t, type Lang } from '../../i18n/index.ts';
import { Button, Panel, Select, Slider, TextField, toast, Toggle } from '../kit/index.ts';
import { cleanName, resetSettings, settings, type Quality } from '../store.ts';
import { canFullscreen, isFullscreen, toggleFullscreen } from './fullscreen.ts';
import { go } from './route.ts';
import { Screen } from './Screen.tsx';

const QUALITIES: readonly Quality[] = ['auto', 'low', 'medium', 'high'];
const volume = (v: number): string => (v === 0 ? t('options.off') : t('menu.percent', { n: Math.round(v * 100) }));

export interface LiveImage { w: number; h: number; fps: number }
/** Relevé en direct, pour juger un réglage sans quitter la partie. */
function Live({ read }: { read: () => LiveImage | null }): JSX.Element | null {
  const [now, setNow] = useState(read);
  useEffect(() => { const id = setInterval(() => setNow(read()), 500); return () => clearInterval(id); }, []);
  return now && <p class="opts__live" data-testid="live-image">{t('options.live', { w: now.w, h: now.h, fps: now.fps })}</p>;
}
/** Aussi utilisable en partie (fenêtre de pause). */
export function OptionsForm({ inGame, live }: { inGame?: boolean; live?: () => LiveImage | null }): JSX.Element {
  const s = settings;
  return (
    <div class="opts">
      {!inGame && (
        <Panel tight title={t('options.player')} class="opts__card">
          <TextField label={t('options.name')} hint={t('options.nameHint')} value={s.name.value} maxLength={20} placeholder={t('options.namePlaceholder')} autoComplete="nickname" enterKeyHint="done" onInput={(v) => { s.name.value = cleanName(v); }} />
          <div class="k-field"><span class="k-field__label">{t('options.lang')}</span>
            <Select<Lang> label={t('options.lang')} value={s.lang.value} options={[{ value: 'fr', label: 'Français' }, { value: 'en', label: 'English' }]} onChange={(v) => { s.lang.value = v; }} /></div>
        </Panel>
      )}
      <Panel tight title={t('options.sound')} class="opts__card">
        <Slider label={t('options.music')} value={s.music.value} format={volume} onInput={(v) => { s.music.value = v; }} />
        <Slider label={t('options.sfx')} value={s.sfx.value} format={volume} onInput={(v) => { s.sfx.value = v; }} />
        <Slider label={t('options.voice')} value={s.voice.value} format={volume} onInput={(v) => { s.voice.value = v; }} />
      </Panel>
      <Panel tight title={t('options.image')} class={`opts__card${inGame ? '' : ' opts__card--wide'}`}>
        <div class="k-field"><span class="k-field__label">{t('options.quality')}</span>
          <Select<Quality> label={t('options.quality')} value={s.quality.value} onChange={(v) => { s.quality.value = v; }}
            options={QUALITIES.map((q) => ({ value: q, label: t(`options.quality.${q}`), ...(q === 'auto' || q === 'low' ? { hint: t(`options.quality.${q}Hint`) } : {}) }))} />
          {inGame && <p class="opts__note">{t('options.qualityNext')}</p>}</div>
        <Toggle label={t('options.autoRes')} hint={t(s.autoRes.value ? 'options.autoResOn' : 'options.autoResOff')} checked={s.autoRes.value} onChange={(v) => { s.autoRes.value = v; }} />
        {!s.autoRes.value && <Slider label={t('options.resolution')} min={0.5} max={1} step={0.05} value={s.resolution.value} onInput={(v) => { s.resolution.value = Math.round(v * 100) / 100; }} />}
        {live && <Live read={live} />}
      </Panel>
      <Panel tight title={t('options.display')} class="opts__card opts__card--wide">
        <Slider label={t('options.uiScale')} min={0.8} max={1.3} step={0.05} value={s.uiScale.value} onInput={(v) => { s.uiScale.value = Math.round(v * 100) / 100; }} />
        <Toggle label={t('options.bubbles')} hint={t('options.bubblesHint')} checked={s.bubbles.value} onChange={(v) => { s.bubbles.value = v; }} />
        <Toggle label={t('options.motion')} hint={t('options.motionHint')} checked={s.reducedMotion.value} onChange={(v) => { s.reducedMotion.value = v; }} />
        <Toggle label={t('options.edge')} hint={t('options.edgeHint')} checked={s.edgeScroll.value} onChange={(v) => { s.edgeScroll.value = v; }} />
        {canFullscreen && <Toggle label={t('menu.fullscreen')} checked={isFullscreen.value} onChange={() => void toggleFullscreen()} />}
      </Panel>
    </div>
  );
}
export function Options(): JSX.Element {
  return (
    <Screen title={t('options.title')} onBack={() => go('title')}
      tools={<Button tone="kraft" icon="refresh" onClick={() => { resetSettings(); toast(t('options.resetDone'), { key: 'reset' }); }}>{t('options.reset')}</Button>}>
      <div class="pagebody scroll"><OptionsForm /></div>
    </Screen>
  );
}
