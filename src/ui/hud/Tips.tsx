/** Aide de première partie : quelques bulles courtes, une à la fois, qui avancent quand le joueur fait la chose. */
import { signal, type Signal } from '@preact/signals';
import type { CSSProperties, JSX, Ref } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { t } from '../../i18n/index.ts';
import type { ISim } from '../../sim/api.ts';
import type { Slot } from '../../sim/types.ts';
import { readStore, writeStore } from '../store.ts';
import { Button, SpriteImg, placeNear } from '../kit/index.ts';
import { teamHex } from './names.ts';
import { useHud, useSim } from './state.ts';

const KEY = 'royality.tips';
export const TIPS = ['build', 'recruit', 'flag', 'market', 'research', 'goal'] as const;
export type TipId = (typeof TIPS)[number];

const stored = readStore(KEY);
const step: Signal<number> = signal(typeof stored === 'number' ? stored : 0);
export const tipsOff: Signal<boolean> = signal(stored === 'off');
step.subscribe((v) => { if (!tipsOff.peek()) writeStore(KEY, v); });
tipsOff.subscribe((v) => { writeStore(KEY, v ? 'off' : step.peek()); });
/** Conseil replié en pastille : il a eu le temps d'être lu, et la carte doit rester visible. */
const folded: Signal<TipId | null> = signal<TipId | null>(null);
export function resetTips(): void { step.value = 0; folded.value = null; tipsOff.value = false; }

const owns = (sim: ISim, slot: Slot, test: (role: string, done: boolean) => boolean): boolean =>
  sim.state.buildings.some((b) => b.owner === slot && test(sim.buildingDef(b).role, b.progress >= 1));

/** Une bulle est « faite » quand l'état du royaume montre que le joueur a compris. */
export function tipDone(id: TipId, sim: ISim, slot: Slot): boolean {
  switch (id) {
    case 'build': return owns(sim, slot, (r) => r.startsWith('guild'));
    case 'recruit': return sim.state.units.some((u) => u.owner === slot && u.hero !== null) || sim.state.buildings.some((b) => b.owner === slot && b.queue.some((q) => q.kind === 'recruit'));
    case 'flag': return sim.state.flags.some((f) => f.owner === slot) || sim.player(slot).stats.flagsPaid > 0;
    case 'market': return owns(sim, slot, (r) => r === 'market' || r === 'forge');
    case 'research': return sim.player(slot).research.length > 0 || sim.state.buildings.some((b) => b.owner === slot && b.queue.some((q) => q.kind === 'research'));
    case 'goal': return false;
  }
}
/** Certaines bulles attendent leur moment : inutile de parler de recrutement avant que la guilde soit debout. */
export function tipTimely(id: TipId, sim: ISim, slot: Slot): boolean {
  if (id === 'recruit') return owns(sim, slot, (r, done) => done && r.startsWith('guild'));
  if (id === 'research') return owns(sim, slot, (r, done) => done && (r === 'market' || r === 'forge'));
  if (id === 'flag' || id === 'market') return sim.state.units.some((u) => u.owner === slot && u.hero !== null);
  return true;
}
/** Ce que chaque bulle désigne, par ordre de préférence : la fiche de la guilde si elle est ouverte, sinon le bouton. */
const ANCHOR: Record<TipId, readonly string[]> = {
  build: ['[data-tip="build"]'], recruit: ['[data-tip="guild"]', '[data-tip="heroes"]'], flag: ['[data-tip="flags"]'], market: ['[data-tip="build"]'],
  research: ['.h-sel:has(.h-research)', '[data-tip="build"]'], goal: ['[data-tip="gold"]'],
};
const anchorOf = (id: TipId): Element | null => { for (const q of ANCHOR[id]) { const el = document.querySelector(q); if (el) return el; } return null; };
/** Temps de lecture avant que la bulle se replie. Le téléphone a moins de place à lui prêter. */
const FOLD_MS = { compact: 20_000, wide: 45_000 };

/** Bâtiment dont parle la bulle, pour ouvrir sa fiche d'un geste. */
function subjectOf(id: TipId, sim: ISim, slot: Slot): number {
  const test = id === 'recruit' ? (r: string): boolean => r.startsWith('guild') : id === 'research' ? (r: string): boolean => r === 'market' || r === 'forge' : null;
  return test ? sim.state.buildings.find((b) => b.owner === slot && b.progress >= 1 && test(sim.buildingDef(b).role))?.id ?? 0 : 0;
}

export function Tips(): JSX.Element | null {
  const hud = useHud();
  const i = step.value;
  const id = TIPS[i];
  const me = useSim((sim, h) => ({ race: sim.player(h.slot).race, hex: teamHex(sim, h.slot) }));
  const st = useSim((sim, h) => (id ? { done: tipDone(id, sim, h.slot), timely: tipTimely(id, sim, h.slot) } : { done: false, timely: false }), [id]);
  useEffect(() => { if (id && st.done) step.value = i + 1; }, [id, st.done]);
  const busy = hud.drawer.value !== null || hud.aiming.value || hud.menu.value || hud.chat?.open.value === true;
  // Sur téléphone une fiche ouverte prend la place de la bulle.
  const hidden = !id || tipsOff.value || st.done || !st.timely || busy || hud.session.spectating.value || (hud.compact.value && hud.selection.value !== null);
  if (hidden || !id) return null;
  return <Bubble key={id} id={id} race={me.race} hex={me.hex} last={i === TIPS.length - 1} />;
}

function Bubble({ id, race, hex, last }: { id: TipId; race: string; hex: string; last: boolean }): JSX.Element {
  const hud = useHud();
  const compact = hud.compact.value, selected = hud.selection.value;
  const small = folded.value === id;
  const box = useRef<HTMLElement>(null);
  const [style, setStyle] = useState<CSSProperties>({ visibility: 'hidden' });
  useEffect(() => {
    if (small) return;
    const timer = window.setTimeout(() => { folded.value = id; }, compact ? FOLD_MS.compact : FOLD_MS.wide);
    return () => clearTimeout(timer);
  }, [id, small, compact]);
  useLayoutEffect(() => {
    const place = (): void => {
      const el = box.current, target = anchorOf(id), a = target?.getBoundingClientRect();
      if (!el || !target || !a) return;
      const r = el.getBoundingClientRect();
      const p = placeNear(a, r.width, r.height, innerWidth, innerHeight, 'center');
      // Une fiche ou la colonne du téléphone : la bulle se met à côté. La barre du bas : au-dessus, sans couvrir les sorts.
      const side = compact || target.matches('.h-sel');
      // La mini-carte sert dès la première minute : la bulle ne la couvre pas.
      const clear = Math.min((document.querySelector('.h-map')?.getBoundingClientRect().right ?? 0) + 8, innerWidth - r.width - 8);
      setStyle(side ? { left: `${a.left - r.width - 12}px`, top: `${Math.max(8, Math.min(innerHeight - r.height - 8, a.top))}px` } : { left: `${id === 'goal' ? p.left : Math.max(p.left, clear)}px`, top: `${p.top}px` });
    };
    place();
    // La fiche glisse en place à son ouverture : on se recale quand elle est posée.
    const settle = window.setTimeout(place, 300);
    addEventListener('resize', place);
    return () => { clearTimeout(settle); removeEventListener('resize', place); };
  }, [id, small, compact, selected]);
  const who = <SpriteImg id={`p/${race}_advisor`} team={hex} size={small ? 2.3 : 3.2} class={small ? '' : 'h-tip__who'} />;
  if (small) {
    return <button type="button" class={`h-tip h-tip--${id} h-tip--chip tag`} ref={box as Ref<HTMLButtonElement>} style={style} aria-label={t('hud.tip.unfold')} title={t('hud.tip.unfold')} onClick={() => { folded.value = null; }} data-testid="tip-chip">{who}</button>;
  }
  const subject = subjectOf(id, hud.sim, hud.slot);
  const see = subject > 0 && !anchorOf(id)?.matches('.h-sel');
  return (
    <div class={`h-tip h-tip--${id} sheet-stack`} ref={box as Ref<HTMLDivElement>} style={style} role="status" data-testid="tip">
      {who}
      <div class="h-tip__main"><p>{t(`hud.tip.${id}`)}</p>
        <div class="h-tip__acts">
          {see ? <Button size="s" tone="gold" onClick={() => hud.show(subject)}>{t(`hud.tip.${id}.go`)}</Button> : <Button size="s" tone="gold" onClick={() => { step.value++; }}>{t('hud.tip.ok')}</Button>}
          {!last && <Button size="s" tone="bare" onClick={() => { tipsOff.value = true; }}>{t('hud.tip.off')}</Button>}</div></div>
    </div>
  );
}
