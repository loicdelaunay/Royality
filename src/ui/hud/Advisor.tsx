/** Le conseiller : une marionnette qui surgit au bout de sa baguette quand il a quelque chose à dire. */
import type { JSX } from 'preact';
import { has, t, tn } from '../../i18n/index.ts';
import { Glyph, SpriteImg } from '../kit/index.ts';
import type { Alert } from './alerts.ts';
import { alertDetail } from './alertText.ts';
import { teamHex } from './names.ts';
import { useHud, useSim } from './state.ts';

export function Advisor(): JSX.Element {
  const hud = useHud();
  const me = useSim((sim, h) => ({ race: sim.player(h.slot).race, hex: teamHex(sim, h.slot) }));
  const list = hud.alerts.value;
  const text = (a: Alert): string => {
    const key = `advisor.${me.race}.${a.kind}`;
    return has(key) ? tn(key, a.variant) : t(`hud.alert.${a.kind}`);
  };
  const words = (a: Alert): JSX.Element => {
    const who = alertDetail(hud.sim, hud.slot, a);
    return <span>{text(a)}{a.count > 1 && <b class="num"> {t('hud.alert.times', { n: a.count })}</b>}{who && <small class="h-line__who">{who}</small>}</span>;
  };
  const go = (a: Alert): void => { hud.center(a.x, a.y); dismiss(a); };
  const dismiss = (a: Alert): void => { hud.queue.dismiss(a.id); hud.alerts.value = hud.queue.shown; };
  return (
    <div class={`h-advisor${list.length ? ' h-advisor--up' : ''}`}>
      <div class="h-advisor__puppet" aria-hidden="true"><SpriteImg id={`p/${me.race}_advisor`} team={me.hex} /></div>
      <ul class="h-advisor__lines" aria-live="polite">
        {list.map((a) => (
          <li key={a.id} class={`h-line${a.urgent ? ' h-line--urgent' : ''}`} data-kind={a.kind}>
            {/* Une annonce sans lieu (trésor vide) n'est pas cliquable. */}
            {a.x > 0 || a.y > 0
              ? <button type="button" class="h-line__go" onClick={() => go(a)} title={t('hud.alert.go')}>{words(a)}</button>
              : <span class="h-line__go">{words(a)}</span>}
            <button type="button" class="h-line__x" onClick={() => dismiss(a)} aria-label={t('hud.alert.dismiss')}><Glyph name="close" /></button>
          </li>
        ))}
      </ul>
    </div>
  );
}
