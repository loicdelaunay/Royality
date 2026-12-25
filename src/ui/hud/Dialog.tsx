/** Dialogue de campagne : la marionnette qui parle monte de derrière une bande de papier, sa réplique à côté. */
import type { JSX } from 'preact';
import { t } from '../../i18n/index.ts';
import { RACES } from '../../sim/types.ts';
import { Button, SpriteImg } from '../kit/index.ts';
import { teamHex } from './names.ts';
import type { Line } from './story.ts';
import { useHud } from './state.ts';

const isRace = (who: Line['who']): boolean => (RACES as readonly string[]).includes(who);
export const faceOf = (who: Line['who']): string => (isRace(who) ? `p/${who}_advisor` : `p/${who}`);

export function DialogBar(): JSX.Element | null {
  const hud = useHud();
  const line = hud.story.now.value;
  if (!line || hud.menu.value) return null;
  const rest = hud.story.lines.value.length, more = line.hold ? rest > 1 : line.at < line.of - 1;
  const next = (): void => hud.story.next(performance.now());
  return (
    <div class={`h-talk h-talk--${line.who}${line.hold ? ' h-talk--hold' : ''}`} role={line.hold ? 'dialog' : 'status'} aria-label={speakerName(line.who)} data-testid="dialog" data-key={line.key}>
      <div class="h-talk__stage" key={line.who} aria-hidden="true"><SpriteImg id={faceOf(line.who)} team={teamHex(hud.sim, hud.slot)} class="h-talk__face" /></div>
      <div class="h-talk__strip sheet-stack" onClick={next}>
        <p class="h-talk__who">{speakerName(line.who)}</p>
        <p class="h-talk__text" key={line.key} aria-live="polite">{t(line.key)}</p>
      </div>
      <div class="h-talk__acts">
        <Button tone="gold" icon={more ? 'play' : 'check'} onClick={next} autoFocus={line.hold}>{t(more ? 'hud.talk.next' : !line.hold ? 'hud.tip.ok' : line.last ? 'hud.talk.end' : 'hud.talk.go')}</Button>
        {line.hold && more && <Button tone="kraft" size="s" onClick={() => hud.story.skip(performance.now())}>{t('hud.talk.skip')}</Button>}
      </div>
    </div>
  );
}
const speakerName = (who: Line['who']): string => (isRace(who) ? t(`advisor.${who}.name`) : t(`campaign.speaker.${who}`));
