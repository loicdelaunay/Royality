import type { ComponentChildren, JSX } from 'preact';
import { DEMO } from '../../base.ts';
import { missionIndex, summary } from '../../game/campaign.ts';
import { t } from '../../i18n/index.ts';
import { Button, Glyph, SpriteImg, toast, type GlyphName } from '../kit/index.ts';
import { settings, soloSave, type SoloSave } from '../store.ts';
import { Logo } from '../theme/Logo.tsx';
import { latestSave, resumeSaved } from './flow.ts';
import { canFullscreen, isFullscreen, toggleFullscreen } from './fullscreen.ts';
import { canInstall, install } from './pwa.ts';
import { go, type Page } from './route.ts';
import { TitleScene } from './scenery.tsx';

function Bill({ tone, icon, title, info, onClick }: { tone: 'gold' | 'paper'; icon: ComponentChildren; title: string; info: string; onClick: () => void }): JSX.Element {
  return (
    <button type="button" class={`k-btn${tone === 'gold' ? ' k-btn--gold' : ''} bill`} onClick={onClick}>
      <span class="bill__icon">{icon}</span><span class="bill__text"><b>{title}</b><small>{info}</small></span>
    </button>
  );
}
const Small = ({ icon, to, children }: { icon: GlyphName; to: Page; children: ComponentChildren }): JSX.Element =>
  <Button tone="bare" icon={icon} onClick={() => go(to)}>{children}</Button>;

/** « Humains, 12 min de règne » ou « Mission 3, 5 min ». */
export function saveInfo(save: SoloSave | null = soloSave.value): string {
  if (!save) return '';
  const { mission, race, minutes: min } = save.info;
  return mission === undefined ? t('title.resumeInfo', { race: t(`race.${race}.name`), min }) : t('title.resumeMission', { n: missionIndex(mission) + 1, min });
}
function campaignInfo(): string {
  const s = summary.value;
  return s.won === 0 ? t('title.campaignNew') : s.won < s.total ? t(s.stars === 1 ? 'title.campaignAt1' : 'title.campaignAt', { n: s.won + 1, max: s.total, stars: s.stars }) : t('title.campaignDone', { stars: s.stars, max: s.maxStars });
}
export function Title(): JSX.Element {
  const save = latestSave();
  const fr = settings.lang.value === 'fr';
  return (
    <main class="title">
      <TitleScene />
      <div class="title__front">
        <h1 class="title__logo"><Logo /></h1>
        <p class="title__tag">{t('title.tagline')}</p>
        <nav class="title__nav" aria-label={t('title.nav')}>
          <div class={`title__bills${save ? ' title__bills--save' : ''}`}>
            {save && <Bill tone="gold" icon={<SpriteImg id={`p/${save.info.race}_advisor`} />} title={t('title.resume')} info={saveInfo(save)} onClick={() => void resumeSaved(save)} />}
            <Bill tone={save ? 'paper' : 'gold'} icon={<Glyph name="map" />} title={t('title.campaign')} info={campaignInfo()} onClick={() => go('campaign')} />
            <Bill tone="paper" icon={<Glyph name="play" />} title={t('title.solo')} info={t('title.soloInfo')} onClick={() => go('solo')} />
            <Bill tone="paper" icon={<Glyph name="globe" />} title={t('title.multi')} info={t(DEMO ? 'title.multiDemo' : 'title.multiInfo')} onClick={() => (DEMO ? toast(t('title.multiDemoWhy'), { key: 'demo' }) : go('multi'))} />
          </div>
          <div class="title__more tag">
            <Small icon="help" to="help">{t('title.help')}</Small>
            <Small icon="crown" to="races">{t('title.races')}</Small>
            <Small icon="gear" to="options">{t('title.options')}</Small>
          </div>
        </nav>
      </div>
      <footer class="title__foot">
        <button type="button" class="footlink" onClick={() => go('legal')}>{t('title.legal')}</button>
        <button type="button" class="footlink" lang={fr ? 'en' : 'fr'} onClick={() => { settings.lang.value = fr ? 'en' : 'fr'; }}>{t('title.lang')}</button>
        {canInstall.value && <button type="button" class="footlink" onClick={() => void install()}>{t('menu.install')}</button>}
        {canFullscreen && <Button tone="bare" class="footlink footlink--icon" icon={isFullscreen.value ? 'shrink' : 'expand'} iconOnly label={t(isFullscreen.value ? 'menu.exitFullscreen' : 'menu.fullscreen')} onClick={() => void toggleFullscreen()} />}
      </footer>
    </main>
  );
}
