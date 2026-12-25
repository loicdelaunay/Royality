/** Rideau d'une mission : étoiles posées une à une, objectifs tenus, objet gagné, et la suite. */
import type { CSSProperties, JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import { t, tn } from '../../i18n/index.ts';
import type { CampaignContext } from '../../game/campaign.ts';
import { Button, Glyph, Icon, SpriteImg } from '../kit/index.ts';
import { faceOf } from './Dialog.tsx';
import { clock } from './format.ts';
import { objectiveRows } from './goals.ts';
import { itemName, itemPower, missionName, objectiveText, teamHex } from './names.ts';
import { useHud } from './state.ts';

export function MissionEnd({ campaign, onWatch }: { campaign: CampaignContext; onWatch: () => void }): JSX.Element | null {
  const hud = useHud();
  const out = campaign.outcome.value, res = hud.session.result.value;
  // La victoire a déjà eu son mot de la fin ; la défaite, non. Le conseiller s'en charge, une seule fois.
  useEffect(() => {
    if (!res || res.won) return;
    const timer = window.setTimeout(() => { if (!hud.farewell) { hud.farewell = true; hud.audio?.voice(campaign.mission.race, 'defeat', hud.sim.state.tick); } }, 2600);
    return () => clearTimeout(timer);
  }, []);
  if (!res) return null;
  const { sim } = hud, { mission } = campaign, won = out?.won ?? res.won, mood = won ? 'victory' : 'defeat';
  const rows = objectiveRows(sim), all = 1 + mission.objectives.filter((o) => !o.main).length, stars = out?.stars ?? 0;
  const lost = rows.find((r) => r.main && r.status === 'failed');
  return (
    <div class={`h-end h-end--${mood} h-mend`} role="dialog" aria-modal="true" aria-label={t(`hud.mend.${mood}`)} data-testid="mission-end">
      <SpriteImg id={`s/${mission.id}`} class="h-end__scene" />
      <div class="h-end__sheet sheet">
        <header class="h-mend__head"><SpriteImg id={faceOf(mission.race)} team={teamHex(sim, hud.slot)} class="h-end__advisor" />
          <div><p class="h-mend__name">{missionName(mission.id)}</p><h1>{t(`hud.mend.${mood}`)}</h1></div>
          {won && <div class="h-stars" role="img" aria-label={t('hud.mend.stars', { n: stars, max: all })}>{Array.from({ length: all }, (_, i) => <span key={i} class={i < stars ? 'on' : ''} style={{ '--i': i } as CSSProperties}><Icon name="star" size={3.2} /></span>)}</div>}
        </header>
        <div class="h-end__body scroll h-mend__body">
          <ul class="h-mend__goals">{rows.map((o) => {
            const ok = o.status === 'done' || (won && o.main);
            return (
              <li key={o.id} class={`h-obj h-obj--${ok ? 'done' : 'failed'}`}><span class="h-obj__box" aria-hidden="true"><Glyph name={ok ? 'check' : 'close'} /></span><span class="h-obj__text">{objectiveText(mission.id, o.id)}</span>
                {!o.main && <Icon name="star" size={1.2} class={ok ? '' : 'h-off'} />}</li>
            );
          })}</ul>
          <div class="h-mend__side">
            <p class="h-mend__time"><Icon name="clock" size={1.5} /><strong class="num">{clock(out?.ticks ?? sim.state.tick)}</strong>{out?.record && <span class="tag tag-moss">{t('hud.mend.record')}</span>}</p>
            {out?.reward && <section class="h-item h-mend__prize" data-testid="mission-reward"><SpriteImg id={`i/item_${out.reward}`} class="h-item__img" /><div><h3>{itemName(out.reward)}</h3><p>{itemPower(out.reward)}</p><p class="h-item__cd h-item__cd--ok">{t('hud.mend.reward')}</p></div></section>}
            {!won && <q class="h-decree__mood">{tn(`advisor.${mission.race}.defeat`, sim.state.tick)}</q>}
            {!won && <p class="h-desc">{lost ? t('hud.mend.why', { name: objectiveText(mission.id, lost.id) }) : t('hud.mend.fallen')}</p>}
            {won && !out?.reward && stars < all && <p class="h-desc">{t('hud.mend.more')}</p>}
          </div>
        </div>
        <footer class="h-end__foot">
          <Button onClick={onWatch} icon="eye" iconOnly label={t('hud.mend.watch')} />
          <Button onClick={campaign.onMap} icon="back">{t('hud.mend.map')}</Button>
          <Button onClick={campaign.onRetry} icon="refresh" {...(won ? {} : { tone: 'gold', size: 'l', autoFocus: true })}>{t('hud.mend.retry')}</Button>
          {won && campaign.next && <Button tone="gold" size="l" icon="play" onClick={campaign.onNext} autoFocus>{t('hud.mend.next')}</Button>}
        </footer>
      </div>
    </div>
  );
}
