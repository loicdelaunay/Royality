/**
 * Arbre des édits : trois rubans qui partent de la gauche, se séparent en un choix « l'un ou l'autre », et se rejoignent
 * sur la bande de nuit où un seul sommet sera scellé. La fiche de droite explique l'édit touché et le proclame.
 */
import type { CSSProperties, JSX } from 'preact';
import { useState } from 'preact/hooks';
import { t } from '../../i18n/index.ts';
import { BRANCHES, DOCTRINES, TITANS, buildingId } from '../../sim/content/index.ts';
import type { DoctrineBranch, DoctrineId } from '../../sim/types.ts';
import { Button, Glyph, SpriteImg } from '../kit/index.ts';
import { Bar, Cost, EdictIcon } from './bits.tsx';
import { edictNow, edictTree, edictsOpen, edictsReady, firstEdict, type EdictCard, type EdictTreeVM } from './edicts.ts';
import { wait } from './format.ts';
import { buildingName, edictDesc, edictMood, edictName, unitName } from './names.ts';
import { useHud, useSim } from './state.ts';

const ROWS = [1, 2, 3] as const;

export function EdictsDrawer(): JSX.Element {
  const hud = useHud();
  const vm = useSim((sim, h) => edictTree(sim, h.slot));
  const [picked, setPicked] = useState<DoctrineId>(() => firstEdict(vm));
  const card = vm.cards.find((c) => c.id === picked) ?? vm.cards[0]!;
  const gold = useSim((sim, h) => Math.floor(sim.player(h.slot).gold)), { race } = hud.sim.player(hud.slot);
  return (
    <section class="h-drawer h-drawer--edicts sheet" aria-label={t('hud.edict.title')} data-testid="edicts">
      <div class="h-tree">
        <header class="h-tree__head"><h2>{t(hud.compact.value ? 'hud.act.edicts' : `edict.tree.${race}`)}</h2><Cost gold={gold} /></header>
        <div class="h-tree__grid scroll">
          <div class="h-tree__ranks" aria-hidden="true">
            {ROWS.map((r) => <span key={r} class={`h-tree__rank h-tree__rank--${r}${vm.palace >= r ? ' h-tree__rank--ok' : ''}`}><Glyph name={vm.palace >= r ? 'check' : 'lock'} />{t('hud.edict.rank', { n: r })}</span>)}
          </div>
          <p class="h-tree__one">{t('hud.edict.onlyOne')}</p>
          {BRANCHES.map((b) => <Branch key={b} b={b} name={t(`edict.branch.${race}.${b}`)} vm={vm} picked={card.id} onPick={setPicked} />)}
        </div>
      </div>
      <aside class="h-decree">
        <Button tone="bare" iconOnly icon="close" label={t('hud.close')} class="h-decree__x" onClick={() => { hud.drawer.value = null; }} />
        <Decree c={card} vm={vm} />
      </aside>
    </section>
  );
}

function Branch({ b, name, vm, picked, onPick }: { b: DoctrineBranch; name: string; vm: EdictTreeVM; picked: DoctrineId; onPick: (id: DoctrineId) => void }): JSX.Element {
  const of = (row: number, alt: string | null): EdictCard => vm.cards.find((c) => c.branch === b && c.row === row && c.alt === alt)!;
  const root = of(1, null), a = of(2, 'a'), z = of(2, 'b'), top = of(3, null);
  const node = (c: EdictCard): JSX.Element => <Node c={c} on={picked === c.id} onPick={onPick} />;
  return (
    <div class={`h-branch h-branch--${b}`} role="group" aria-label={`${name}, ${t(`hud.edict.${b}`)}`}>
      <h3>{name}<small>{t(`hud.edict.${b}`)}</small></h3>
      <div class="h-branch__root">{node(root)}</div>
      <Ribbon from={[root]} to={[a, z]} />
      <span class={`h-branch__or${a.state === 'barred' || z.state === 'barred' ? ' h-branch__or--over' : ''}`} aria-hidden="true">{t('hud.edict.or')}</span>
      <div class="h-branch__pair" role="group" aria-label={t('hud.edict.eitherOr')}>{node(a)}{node(z)}</div>
      <Ribbon from={[a, z]} to={[top]} />
      <div class="h-branch__top">{node(top)}</div>
    </div>
  );
}

const lit = (c: EdictCard): boolean => c.state === 'done' || c.state === 'active';
/** Bandes de papier entre deux rangs : claires tant que rien n'y passe, à la couleur de la branche une fois l'édit pris. */
function Ribbon({ from, to }: { from: readonly EdictCard[]; to: readonly EdictCard[] }): JSX.Element {
  const y = (list: readonly EdictCard[], i: number): number => (list.length === 1 ? 50 : i ? 77 : 23);
  const bands = from.flatMap((f, i) => to.map((g, j) => ({ d: `M-4 ${y(from, i)} H18 L34 ${y(to, j)} H56`, on: lit(f) && f.state === 'done' && lit(g), off: f.state === 'barred' || g.state === 'barred' }))).filter((b) => !b.off).sort((a, b) => Number(a.on) - Number(b.on));
  return (
    <svg class="h-ribbon" viewBox="0 0 52 100" preserveAspectRatio="none" aria-hidden="true">
      {bands.map((b) => <path key={`s${b.d}`} class="h-ribbon__cast" d={b.d} />)}
      {bands.map((b) => <path key={b.d} class={b.on ? 'h-ribbon__on' : 'h-ribbon__off'} d={b.d} />)}
    </svg>
  );
}

function Node({ c, on, onPick }: { c: EdictCard; on: boolean; onPick: (id: DoctrineId) => void }): JSX.Element {
  const now = useSim((sim, h) => (c.state === 'active' ? edictNow(sim, h.slot) : null), [c.state]);
  const note = c.state === 'done' ? t('hud.edict.done') : c.state === 'active' ? wait(now?.left ?? 0) : c.state === 'barred' ? t('hud.edict.barred') : '';
  return (
    <button type="button" class={`h-node h-node--${c.state}`} aria-pressed={on} onClick={() => onPick(c.id)} data-testid={`edict-${c.id}`} data-state={c.state}
      aria-label={`${edictName(c.id)}. ${note || t('hud.build.cost', { gold: c.cost })}${c.why ? `. ${c.why}` : ''}`}>
      <span class="h-node__medal" style={{ '--cool': (now?.done ?? 0) / 100 } as CSSProperties}>
        <SpriteImg id={`i/edict_${c.id}`} class="h-node__img" />
        {c.state === 'done' && <span class="h-node__mark h-node__mark--ok"><Glyph name="check" /></span>}
        {c.state === 'locked' && <span class="h-node__mark"><Glyph name="lock" /></span>}
      </span>
      <span class="h-node__text"><strong>{edictName(c.id)}</strong>{note ? <small>{note}</small> : <Cost gold={c.cost} lack={c.state === 'poor'} />}</span>
    </button>
  );
}

function Decree({ c, vm }: { c: EdictCard; vm: EdictTreeVM }): JSX.Element {
  const hud = useHud();
  const now = vm.now?.id === c.id ? vm.now : null;
  const race = DOCTRINES[c.id]!.race;
  const mood = edictMood(c.id), open = c.state === 'ready' || c.state === 'poor' || c.state === 'busy' || c.state === 'locked';
  const run = (): void => {
    if (c.state !== 'ready') { hud.toast('hud.locked', 'bad', { why: c.why }); return; }
    hud.send({ t: 'edict', id: c.id });
    hud.play('ui.stamp');
  };
  return (
    <div class={`h-decree__body scroll h-branch--${c.branch}`} data-testid="decree">
      <header><SpriteImg id={`i/edict_${c.id}`} class="h-decree__img" /><div><h3>{edictName(c.id)}</h3><p>{t('hud.edict.place', { branch: t(`hud.edict.${c.branch}`), n: c.row })}</p></div></header>
      <p class="h-decree__what">{edictDesc(c.id)}</p>
      {mood && <p class="h-decree__mood">{mood}</p>}
      {c.state === 'done' && <p class="h-decree__state h-decree__state--ok"><Glyph name="check" />{t('hud.edict.inForce')}</p>}
      {(c.state === 'barred' || c.state === 'locked' || c.state === 'busy') && <p class="h-decree__state"><Glyph name={c.state === 'barred' ? 'close' : 'lock'} />{c.why}</p>}
      {c.row === 3 && c.state !== 'barred' && <p class="h-decree__closes">{t('hud.edict.opens', { name: buildingName(buildingId(race, 'wonder')), titan: unitName(TITANS[race]) })}</p>}
      {open && c.closes.length > 0 && <p class="h-decree__closes">{c.row === 3 ? t('hud.edict.closes.summit') : t('hud.edict.closes.pair', { name: edictName(c.closes[0]!) })}</p>}
      {now && (
        <div class="h-decree__now"><Bar tone="gold" value={now.done} label={t('hud.edict.left', { t: wait(now.left) })} /><span class="num">{wait(now.left)}</span>
          <Button size="s" onClick={() => hud.send({ t: 'edictCancel' })}>{t('hud.edict.cancel', { gold: now.paid })}</Button></div>
      )}
      {open && (
        <button type="button" class={`k-btn h-order${c.state === 'ready' ? ' k-btn--gold' : ''}`} aria-disabled={c.state === 'ready' ? undefined : 'true'} onClick={run} data-testid="proclaim">
          <span class="h-order__text"><span>{t('hud.edict.proclaim')}</span><small>{t('hud.gain.time', { t: wait(c.ticks) })}</small></span><Cost gold={c.cost} lack={c.state === 'poor'} /></button>
      )}
    </div>
  );
}

/** Bouton de la barre d'ordres : l'anneau tourne pendant la préparation, un point d'or dit qu'un édit est à portée. */
export function EdictTab({ k }: { k: string }): JSX.Element | null {
  const hud = useHud();
  const v = useSim((sim, h) => ({ open: edictsOpen(sim, h.slot), now: edictNow(sim, h.slot), ready: edictsReady(sim, h.slot) > 0 }));
  if (!v.open) return null;
  const on = hud.drawer.value === 'edicts', label = t('hud.act.edicts');
  const state = v.now ? `. ${t('hud.edict.preparing', { name: edictName(v.now.id) })}, ${wait(v.now.left)}` : v.ready ? `. ${t('hud.edict.some')}` : '';
  return (
    <button type="button" class="k-btn h-act" aria-expanded={on} aria-pressed={on} data-tip="edicts" data-testid="act-edicts" aria-label={`${label}${state}`}
      title={`${label} (${t('hud.act.key', { k })})`} onClick={() => hud.openDrawer('edicts')}>
      <span class={`h-act__edict${v.now ? ' h-act__edict--on' : ''}`} style={{ '--cool': (v.now?.done ?? 0) / 100 } as CSSProperties}><EdictIcon size={v.now ? 1.45 : 1.9} /></span>
      <span class="h-act__label num">{v.now ? wait(v.now.left) : label}</span>
      {v.ready && !v.now && <i class="h-act__dot" aria-hidden="true" />}
    </button>
  );
}

/** Dans la fiche du palais : l'édit en préparation, ou l'entrée de l'arbre. */
export function PalaceEdict(): JSX.Element | null {
  const hud = useHud();
  const v = useSim((sim, h) => ({ open: edictsOpen(sim, h.slot), now: edictNow(sim, h.slot), ready: edictsReady(sim, h.slot), done: sim.player(h.slot).doctrines.length }));
  if (!v.open) return null;
  const show = (): void => { if (hud.drawer.peek() !== 'edicts') hud.openDrawer('edicts'); };
  return (
    <div class="h-paledict" data-testid="palace-edict">
      <button type="button" class="k-btn h-order" onClick={show}>
        <EdictIcon size={1.8} />
        <span class="h-order__text"><span>{v.now ? edictName(v.now.id) : t('hud.edict.title')}</span><small>{v.now ? t('hud.edict.left', { t: wait(v.now.left) }) : v.ready ? t('hud.edict.count', { n: v.ready }) : t('hud.edict.see')}</small></span></button>
      {v.now && <Bar tone="gold" value={v.now.done} label={t('hud.edict.left', { t: wait(v.now.left) })} />}
      {v.now && <Button tone="bare" iconOnly icon="close" label={t('hud.edict.cancel', { gold: v.now.paid })} onClick={() => hud.send({ t: 'edictCancel' })} />}
    </div>
  );
}
