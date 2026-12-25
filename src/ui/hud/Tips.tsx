/** Aide de première partie : cinq bulles courtes, une à la fois, qui avancent quand le joueur fait la chose. */
import { signal, type Signal } from '@preact/signals';
import type { CSSProperties, JSX } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { t } from '../../i18n/index.ts';
import type { ISim } from '../../sim/api.ts';
import type { Slot } from '../../sim/types.ts';
import { readStore, writeStore } from '../store.ts';
import { Button, SpriteImg, placeNear } from '../kit/index.ts';
import { teamHex } from './names.ts';
import { useHud, useSim } from './state.ts';

const KEY = 'royality.tips';
export const TIPS = ['build', 'recruit', 'flag', 'market', 'goal'] as const;
export type TipId = (typeof TIPS)[number];

const stored = readStore(KEY);
const step: Signal<number> = signal(typeof stored === 'number' ? stored : 0);
export const tipsOff: Signal<boolean> = signal(stored === 'off');
step.subscribe((v) => { if (!tipsOff.peek()) writeStore(KEY, v); });
tipsOff.subscribe((v) => { writeStore(KEY, v ? 'off' : step.peek()); });
export function resetTips(): void { step.value = 0; tipsOff.value = false; }

const owns = (sim: ISim, slot: Slot, test: (role: string, done: boolean) => boolean): boolean =>
  sim.state.buildings.some((b) => b.owner === slot && test(sim.buildingDef(b).role, b.progress >= 1));

/** Une bulle est « faite » quand l'état du royaume montre que le joueur a compris. */
export function tipDone(id: TipId, sim: ISim, slot: Slot): boolean {
  switch (id) {
    case 'build': return owns(sim, slot, (r) => r.startsWith('guild'));
    case 'recruit': return sim.state.units.some((u) => u.owner === slot && u.hero !== null) || sim.state.buildings.some((b) => b.owner === slot && b.queue.some((q) => q.kind === 'recruit'));
    case 'flag': return sim.state.flags.some((f) => f.owner === slot) || sim.player(slot).stats.flagsPaid > 0;
    case 'market': return owns(sim, slot, (r) => r === 'market' || r === 'forge');
    case 'goal': return false;
  }
}
/** Certaines bulles attendent leur moment : inutile de parler de recrutement avant que la guilde soit debout. */
export function tipTimely(id: TipId, sim: ISim, slot: Slot): boolean {
  if (id === 'recruit') return owns(sim, slot, (r, done) => done && r.startsWith('guild'));
  if (id === 'flag' || id === 'market') return sim.state.units.some((u) => u.owner === slot && u.hero !== null);
  return true;
}
const ANCHOR: Record<TipId, string> = { build: '[data-tip="build"]', recruit: '[data-testid="selection"], [data-tip="heroes"]', flag: '[data-tip="flags"]', market: '[data-tip="build"]', goal: '[data-tip="gold"]' };

export function Tips(): JSX.Element | null {
  const hud = useHud();
  const i = step.value;
  const id = TIPS[i];
  const me = useSim((sim, h) => ({ race: sim.player(h.slot).race, hex: teamHex(sim, h.slot) }));
  const st = useSim((sim, h) => (id ? { done: tipDone(id, sim, h.slot), timely: tipTimely(id, sim, h.slot) } : { done: false, timely: false }), [id]);
  useEffect(() => { if (id && st.done) step.value = i + 1; }, [id, st.done]);
  const busy = hud.drawer.value !== null || hud.aiming.value || hud.menu.value;
  // Sur téléphone une fiche ouverte prend la place de la bulle.
  const hidden = !id || tipsOff.value || st.done || !st.timely || busy || hud.session.spectating.value || (hud.compact.value && hud.selection.value !== null);
  if (hidden || !id) return null;
  return <Bubble key={id} id={id} race={me.race} hex={me.hex} last={i === TIPS.length - 1} />;
}

function Bubble({ id, race, hex, last }: { id: TipId; race: string; hex: string; last: boolean }): JSX.Element {
  const box = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<CSSProperties>({ visibility: 'hidden' });
  useLayoutEffect(() => {
    const place = (): void => {
      const el = box.current;
      const a = document.querySelector(ANCHOR[id])?.getBoundingClientRect();
      if (!el || !a) return;
      const r = el.getBoundingClientRect();
      const p = placeNear(a, r.width, r.height, innerWidth, innerHeight, 'center');
      // Colonne du téléphone ou fiche de droite : la bulle se met à côté plutôt que dessus.
      const side = a.left > innerWidth * 0.6;
      // La mini-carte sert dès la première minute : la bulle ne la couvre pas.
      const clear = Math.min((document.querySelector('.h-map')?.getBoundingClientRect().right ?? 0) + 8, innerWidth - r.width - 8);
      setStyle(side ? { left: `${a.left - r.width - 12}px`, top: `${Math.max(8, Math.min(innerHeight - r.height - 8, a.top))}px` } : { left: `${id === 'goal' ? p.left : Math.max(p.left, clear)}px`, top: `${p.top}px` });
    };
    place();
    addEventListener('resize', place);
    return () => removeEventListener('resize', place);
  }, [id]);
  return (
    <div class={`h-tip h-tip--${id} sheet-stack`} ref={box} style={style} role="status" data-testid="tip">
      <SpriteImg id={`p/${race}_advisor`} team={hex} size={3.2} class="h-tip__who" />
      <div class="h-tip__main"><p>{t(`hud.tip.${id}`)}</p>
        <div class="h-tip__acts"><Button size="s" tone="gold" onClick={() => { step.value++; }}>{t('hud.tip.ok')}</Button>
          {!last && <Button size="s" tone="bare" onClick={() => { tipsOff.value = true; }}>{t('hud.tip.off')}</Button>}</div></div>
    </div>
  );
}
