/** Aide de première partie : quelques bulles courtes, une à la fois, qui avancent quand le joueur fait la chose. */
import { signal, type Signal } from '@preact/signals';
import type { CSSProperties, JSX, Ref } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { t } from '../../i18n/index.ts';
import type { ISim } from '../../sim/api.ts';
import { buildingId, RESEARCH } from '../../sim/content/index.ts';
import type { Slot } from '../../sim/types.ts';
import { readStore, writeStore } from '../store.ts';
import { Button, SpriteImg, placeNear } from '../kit/index.ts';
import { edictsOpen, edictsReady } from './edicts.ts';
import { questVM } from './goals.ts';
import { teamHex } from './names.ts';
import { useHud, useSim } from './state.ts';

const KEY = 'royality.tips';
export const TIPS = ['build', 'recruit', 'flag', 'market', 'research', 'goal'] as const;
/** Conseils de passage : une seule fois, quand leur moment vient, sans attendre leur tour derrière les autres. */
export const LATE_TIPS = ['lesson', 'quest', 'edict'] as const;
type LateTip = (typeof LATE_TIPS)[number];
export type TipId = (typeof TIPS)[number] | LateTip;

const stored = readStore(KEY);
const step: Signal<number> = signal(typeof stored === 'number' ? stored : 0);
export const tipsOff: Signal<boolean> = signal(stored === 'off');
step.subscribe((v) => { if (!tipsOff.peek()) writeStore(KEY, v); });
tipsOff.subscribe((v) => { writeStore(KEY, v ? 'off' : step.peek()); });
const LATE_KEY = 'royality.tips.late', kept = readStore(LATE_KEY);
const seen: Signal<readonly string[]> = signal(Array.isArray(kept) ? kept.filter((x): x is string => typeof x === 'string') : []);
seen.subscribe((v) => { writeStore(LATE_KEY, v); });
/** Conseil replié en pastille : il a eu le temps d'être lu, et la carte doit rester visible. */
const folded: Signal<TipId | null> = signal<TipId | null>(null);
export function resetTips(): void { step.value = 0; seen.value = []; folded.value = null; tipsOff.value = false; }

const owns = (sim: ISim, slot: Slot, test: (role: string, done: boolean) => boolean): boolean =>
  sim.state.buildings.some((b) => b.owner === slot && test(sim.buildingDef(b).role, b.progress >= 1));

/** Une recherche faite ou en cours : leçon de guilde, ou article d'échoppe. */
const studied = (sim: ISim, slot: Slot, lesson: boolean): boolean => {
  const ok = (id: string): boolean => (RESEARCH[id]?.unit !== undefined) === lesson;
  return sim.player(slot).research.some(ok) || sim.state.buildings.some((b) => b.owner === slot && b.queue.some((q) => q.kind === 'research' && ok(q.what)));
};

/** Une bulle est « faite » quand l'état du royaume montre que le joueur a compris. */
export function tipDone(id: TipId, sim: ISim, slot: Slot): boolean {
  switch (id) {
    case 'build': return owns(sim, slot, (r) => r.startsWith('guild'));
    case 'recruit': return sim.state.units.some((u) => u.owner === slot && u.hero !== null) || sim.state.buildings.some((b) => b.owner === slot && b.queue.some((q) => q.kind === 'recruit'));
    case 'flag': return sim.state.flags.some((f) => f.owner === slot) || sim.player(slot).stats.flagsPaid > 0;
    case 'market': return owns(sim, slot, (r) => r === 'market' || r === 'forge');
    case 'research': return studied(sim, slot, false);
    case 'lesson': return studied(sim, slot, true);
    case 'goal': return false;
    case 'edict': return sim.player(slot).edict !== null || sim.player(slot).doctrines.length > 0;
    case 'quest': return sim.state.quests.some((q) => q.score[slot]! > 0 || questVM(sim, slot, q).placed !== null);
  }
}
/** Certaines bulles attendent leur moment : inutile de parler de recrutement avant que la guilde soit debout. */
export function tipTimely(id: TipId, sim: ISim, slot: Slot): boolean {
  if (id === 'recruit') return owns(sim, slot, (r, done) => done && r.startsWith('guild'));
  if (id === 'research') return owns(sim, slot, (r, done) => done && (r === 'market' || r === 'forge'));
  // En mission, le but est celui de la feuille d'objectifs, et la boutique n'est pas toujours permise.
  if (id === 'goal') return !sim.state.scenario;
  if (id === 'edict') return edictsOpen(sim, slot) && edictsReady(sim, slot) > 0 && sim.state.units.some((u) => u.owner === slot && u.hero !== null);
  if (id === 'quest') return sim.state.quests.length > 0 && !sim.state.scenario;
  if (id === 'market') { const v = sim.canBuild(slot, buildingId(sim.player(slot).race, 'market')); if (!v.ok && v.detail === 'banned') return false; }
  if (id === 'flag' || id === 'market' || id === 'lesson') return sim.state.units.some((u) => u.owner === slot && u.hero !== null);
  return true;
}
/** Ce que chaque bulle désigne, par ordre de préférence : la fiche de la guilde si elle est ouverte, sinon le bouton. */
const ANCHOR: Record<TipId, readonly string[]> = {
  build: ['[data-tip="build"]'], recruit: ['[data-tip="guild"]', '[data-tip="heroes"]'], flag: ['[data-tip="flags"]'], market: ['[data-tip="build"]'],
  research: ['.h-sel:has(.h-research)', '[data-tip="build"]'], goal: ['[data-tip="gold"]'],
  edict: ['[data-tip="edicts"]'], lesson: ['.h-sel:has(.h-research)', '[data-tip="heroes"]'], quest: ['[data-testid="goal-quest"]'],
};
const anchorOf = (id: TipId): Element | null => { for (const q of ANCHOR[id]) { const el = document.querySelector(q); if (el) return el; } return null; };
/** Temps de lecture avant que la bulle se replie. Le téléphone a moins de place à lui prêter. */
const FOLD_MS = { compact: 20_000, wide: 45_000 };

/** Bâtiment dont parle la bulle, pour ouvrir sa fiche d'un geste. */
function subjectOf(id: TipId, sim: ISim, slot: Slot): number {
  const test = id === 'recruit' || id === 'lesson' ? (r: string): boolean => r.startsWith('guild') : id === 'research' ? (r: string): boolean => r === 'market' || r === 'forge' : null;
  return test ? sim.state.buildings.find((b) => b.owner === slot && b.progress >= 1 && test(sim.buildingDef(b).role))?.id ?? 0 : 0;
}

export function Tips(): JSX.Element | null {
  const hud = useHud();
  const i = step.value;
  const turn = TIPS[i];
  // Le conseil du moment passe devant celui de la liste s'il est replié ou n'a pas encore de sens.
  const late = useSim((sim, h) => LATE_TIPS.find((k) => !seen.value.includes(k) && tipTimely(k, sim, h.slot) && !tipDone(k, sim, h.slot)) ?? null, [seen.value]);
  const idle = useSim((sim, h) => !turn || !tipTimely(turn, sim, h.slot), [turn]);
  const id: TipId | undefined = late && (late === 'lesson' || idle || folded.value === turn) ? late : turn;
  const me = useSim((sim, h) => ({ race: sim.player(h.slot).race, hex: teamHex(sim, h.slot) }));
  const st = useSim((sim, h) => (id ? { done: tipDone(id, sim, h.slot), timely: tipTimely(id, sim, h.slot) } : { done: false, timely: false }), [id]);
  useEffect(() => { if (id && id === turn && st.done) step.value = i + 1; }, [id, st.done]);
  const busy = hud.drawer.value !== null || hud.aiming.value || hud.menu.value || hud.chat?.open.value === true;
  // Sur téléphone une fiche ouverte prend la place de la bulle.
  const hidden = !id || tipsOff.value || st.done || !st.timely || busy || hud.session.spectating.value || (hud.compact.value && hud.selection.value !== null);
  if (hidden || !id) return null;
  const next = id === late ? (): void => { seen.value = [...seen.peek(), id]; } : (): void => { step.value++; };
  return <Bubble key={id} id={id} race={me.race} hex={me.hex} last={id !== turn || i === TIPS.length - 1} next={next} fold={id === late ? next : () => { folded.value = id; }} />;
}

function Bubble({ id, race, hex, last, next, fold }: { id: TipId; race: string; hex: string; last: boolean; next: () => void; fold: () => void }): JSX.Element {
  const hud = useHud();
  const compact = hud.compact.value, selected = hud.selection.value;
  const small = folded.value === id;
  const box = useRef<HTMLElement>(null);
  const [style, setStyle] = useState<CSSProperties>({ visibility: 'hidden' });
  useEffect(() => {
    if (small) return;
    const timer = window.setTimeout(fold, compact ? FOLD_MS.compact : FOLD_MS.wide);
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
      // Le suivi des objectifs est à gauche de l'écran : la bulle se met à sa droite.
      if (id === 'quest' && !compact) { setStyle({ left: `${a.right + 14}px`, top: `${a.top}px` }); return; }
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
          {see ? <Button size="s" tone="gold" onClick={() => hud.show(subject)}>{t(`hud.tip.${id}.go`)}</Button> : <Button size="s" tone="gold" onClick={next}>{t('hud.tip.ok')}</Button>}
          {!last && <Button size="s" tone="bare" onClick={() => { tipsOff.value = true; }}>{t('hud.tip.off')}</Button>}</div></div>
    </div>
  );
}
