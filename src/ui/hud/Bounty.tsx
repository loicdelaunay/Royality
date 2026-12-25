/** Prime depuis une fiche : montant réglable, pose en un geste, et petites statistiques communes. */
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { t } from '../../i18n/index.ts';
import { RULES } from '../../sim/content/index.ts';
import type { FlagKind } from '../../sim/types.ts';
import { Button, Glyph, Icon } from '../kit/index.ts';
import { num } from './format.ts';
import { useHud, useSim } from './state.ts';

/** Un appui = un pas ; maintenu, il se répète de plus en plus vite (de 50 à 5000 or, il y a cent pas). */
function useHold(run: () => void): { onPointerDown: (e: PointerEvent) => void; onPointerUp: () => void; onPointerLeave: () => void; onPointerCancel: () => void } {
  const timer = useRef(0);
  const latest = useRef(run);
  latest.current = run;
  const stop = (): void => clearTimeout(timer.current);
  useEffect(() => stop, []);
  const again = (ms: number): void => { timer.current = window.setTimeout(() => { latest.current(); again(Math.max(35, ms * 0.85)); }, ms); };
  return { onPointerDown: (e) => { if (e.button === 0) { stop(); timer.current = window.setTimeout(() => { latest.current(); again(140); }, 420); } }, onPointerUp: stop, onPointerLeave: stop, onPointerCancel: stop };
}

export function GoldStepper(): JSX.Element {
  const hud = useHud();
  const v = hud.flagGold.value;
  const add = (n: number): void => hud.setFlagGold(hud.flagGold.peek() + n);
  const less = useHold(() => add(-RULES.flagStep)), more = useHold(() => add(RULES.flagStep));
  return (
    <div class="h-stepper" role="group" aria-label={t('hud.flags.amount')}>
      <button type="button" class="k-btn k-btn--s k-btn--icon" aria-label={t('hud.flags.less')} disabled={v <= RULES.flagMin} onClick={() => add(-RULES.flagStep)} {...less}><Glyph name="minus" /></button>
      <output class="h-stepper__v"><Icon name="gold" size={1.3} /><strong class="num" data-testid="flag-gold">{num(v)}</strong></output>
      <button type="button" class="k-btn k-btn--s k-btn--icon" aria-label={t('hud.flags.more')} disabled={v >= RULES.flagMax} onClick={() => add(RULES.flagStep)} {...more}><Glyph name="plus" /></button>
    </div>
  );
}

/** Poser une prime sur l'entité affichée, ou montrer celle qui existe déjà. */
export function BountyBox({ target, kind, label, flag }: { target: number; kind: FlagKind; label: string; flag: { id: number; gold: number } | null }): JSX.Element {
  const hud = useHud();
  const gold = useSim((sim, h) => Math.floor(sim.player(h.slot).gold));
  const amount = hud.flagGold.value;
  if (flag) {
    return (
      <div class="h-bounty h-bounty--on"><span>{t('hud.sel.flagged', { gold: num(flag.gold) })}</span>
        <Button size="s" onClick={() => hud.send({ t: 'flagAdd', id: flag.id, gold: RULES.flagStep })} disabled={gold < RULES.flagStep}>{t('hud.flag.add', { gold: RULES.flagStep })}</Button>
        <Button size="s" onClick={() => hud.select(flag.id)}>{t('hud.sel.seeFlag')}</Button></div>
    );
  }
  return (
    <div class="h-bounty">
      <GoldStepper />
      <button type="button" class={`k-btn k-btn--${kind === 'attack' ? 'seal' : 'moss'} h-order`} aria-disabled={gold < amount ? 'true' : undefined} onClick={() => hud.quickFlag(kind, target)} data-testid={`quick-${kind}`}>
        <Icon name={kind} size={1.6} /><span class="h-order__text">{label}</span></button>
    </div>
  );
}

export function Stats({ rows }: { rows: [string, ComponentChildren][] }): JSX.Element {
  return <dl class="h-stats">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd class="num">{v}</dd></div>)}</dl>;
}
