/** Objets légendaires : l'arrivée d'un objet, le trésor, le choix du porteur, et l'objet dans une fiche. */
import type { CSSProperties, JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { t } from '../../i18n/index.ts';
import type { ItemId } from '../../sim/types.ts';
import { Button, Glyph, SpriteImg } from '../kit/index.ts';
import { ChestIcon, Portrait } from './bits.tsx';
import { ratio, wait } from './format.ts';
import { itemMood, itemName, itemPower, itemShort, teamHex } from './names.ts';
import { heroPicks, relicRows, type PowerVM, type RelicRow } from './relics.ts';
import { useHud, useSim } from './state.ts';

/** Rayons de papier derrière l'objet : dix-huit triangles, une seule forme. */
const RAYS = Array.from({ length: 18 }, (_, i) => {
  const a = (i / 18) * Math.PI * 2, p = (d: number, r: number): string => `${(50 + r * Math.cos(a + d)).toFixed(1)} ${(50 + r * Math.sin(a + d)).toFixed(1)}`;
  return `M50 50L${p(-0.075, 74)}L${p(0.075, 74)}Z`;
}).join('');

/** L'arrivée d'un objet : une feuille pliée s'ouvre au milieu de la scène. Elle attend que le joueur ait les mains libres. */
export function ItemReveal(): JSX.Element | null {
  const hud = useHud();
  const item = hud.treasury.arrivals.value[0];
  const kept = useSim((sim, h) => (item ? sim.player(h.slot).relics.includes(item) : false), [item]);
  // L'objet emporté en mission attend qu'il y ait quelqu'un à qui le confier.
  const alone = useSim((sim, h) => item !== undefined && sim.state.config.scenario?.relic === item && !sim.state.units.some((u) => u.owner === h.slot && u.hero), [item]);
  const busy = hud.aiming.value || hud.menu.value || hud.story.talking.value || hud.drawer.value === 'edicts' || (hud.compact.value && hud.drawer.value !== null);
  if (!item || busy || alone) return null;
  const close = (): void => hud.treasury.dismiss();
  return <Reveal key={item} item={item} kept={kept} onClose={close} />;
}
function Reveal({ item, kept, onClose }: { item: ItemId; kept: boolean; onClose: () => void }): JSX.Element {
  const hud = useHud();
  useEffect(() => { hud.play('ui.open'); }, []);
  // Déjà confié ou perdu entre-temps : la feuille n'a plus rien à proposer.
  useEffect(() => {
    if (kept) return;
    const timer = window.setTimeout(onClose, 2500);
    return () => clearTimeout(timer);
  }, [kept]);
  return (
    <div class="h-reveal" role="dialog" aria-label={t('hud.item.new', { name: itemName(item) })} data-testid="reveal">
      <div class="h-reveal__top"><svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d={RAYS} /></svg><SpriteImg id={`i/item_${item}`} class="h-reveal__img" /></div>
      <div class="h-reveal__flap"><div class="h-reveal__sheet">
        <h2>{itemName(item)}</h2><p class="h-reveal__power">{itemPower(item)}</p>
        <div class="h-reveal__acts">
          <Button tone="gold" onClick={() => { onClose(); hud.openRelic(item); }} class="h-reveal__go">{t('hud.item.giveTo')}</Button>
          <Button onClick={onClose}>{t('hud.item.later')}</Button></div>
      </div></div>
    </div>
  );
}

// ───────────────────────────── Trésor ─────────────────────────────
/** Étiquette du trésor : présente dès qu'un objet existe dans le royaume, avec une pastille tant que l'un d'eux attend. */
export function TreasureTag(): JSX.Element | null {
  const hud = useHud();
  const v = useSim((sim, h) => { const rows = relicRows(sim, h.slot); return { wait: rows.filter((r) => r.where === 'chest').length, all: rows.filter((r) => r.where !== 'foe').length }; });
  if (!v.all || hud.session.spectating.value) return null;
  const name = v.wait ? t('hud.item.waiting', { n: v.wait }) : t('hud.item.title');
  return (
    <button type="button" class={`h-tag h-treasure${v.wait ? ' h-treasure--wait' : ''}`} aria-label={name} title={`${name} (${t('hud.act.key', { k: 'T' })})`} aria-expanded={hud.drawer.value === 'relics'} data-testid="treasure"
      onClick={() => { hud.treasury.look(null); hud.openDrawer('relics'); }}>
      <ChestIcon size={hud.compact.value ? 1.9 : 1.7} />{!hud.compact.value && <strong class="num">{v.all}</strong>}{v.wait > 0 && <span class="h-treasure__n num" aria-hidden="true">{v.wait}</span>}
    </button>
  );
}

const PLACES = ['chest', 'ground', 'hero', 'foe'] as const;
export function RelicsDrawer(): JSX.Element {
  const hud = useHud();
  const rows = useSim((sim, h) => relicRows(sim, h.slot, h.session.spectating.value));
  const waiting = rows.filter((r) => r.where === 'chest');
  // Un seul objet attend : son choix est déjà ouvert.
  const open = hud.treasury.open.value ?? (waiting.length === 1 ? waiting[0]!.item : null);
  if (!rows.length) return <p class="h-empty">{t('hud.item.none')}</p>;
  return (
    <div class="h-relics">
      {PLACES.map((p) => {
        const list = rows.filter((r) => r.where === p);
        return list.length > 0 && (
          <section key={p}><h3>{t(`hud.item.at.${p}`)}</h3>
            <ul class="h-list">{list.map((r) => <li key={`${r.item}${r.bearer?.id ?? r.drop}`}>{p === 'chest' ? <Waiting item={r.item} open={open === r.item} /> : <Elsewhere r={r} />}</li>)}</ul></section>
        );
      })}
    </div>
  );
}

function Waiting({ item, open }: { item: ItemId; open: boolean }): JSX.Element {
  const hud = useHud();
  const box = useRef<HTMLDivElement>(null);
  // Sur téléphone, le choix du héros se déplie sous le bord : on l'amène sous les yeux.
  useEffect(() => { if (open && hud.compact.peek()) box.current?.scrollIntoView({ block: 'start' }); }, [open]);
  return (
    <div class={`h-relic${open ? ' h-relic--open' : ''}`} ref={box}>
      <button type="button" class="h-row" aria-expanded={open} onClick={() => hud.treasury.look(open ? null : item)} data-testid={`relic-${item}`}>
        <SpriteImg id={`i/item_${item}`} class="h-relic__img" /><span class="h-row__text"><strong>{itemName(item)}</strong><small>{open ? itemPower(item) : itemShort(item)}</small></span><Glyph name="caret" class={open ? 'h-turned' : ''} /></button>
      {open && <GiveList item={item} />}
    </div>
  );
}

/** « Confier à… » : le premier de la liste est le plus indiqué, un seul geste suffit pour suivre le conseil. */
function GiveList({ item }: { item: ItemId }): JSX.Element {
  const hud = useHud();
  const picks = useSim((sim, h) => heroPicks(sim, h.slot, item), [item]);
  const hex = useSim((sim, h) => teamHex(sim, h.slot));
  const chosen = picks.find((p) => p.id === hud.treasury.chosen.value) ?? picks[0];
  if (!chosen) return <p class="h-empty">{t('hud.give.nobody')}</p>;
  return (
    <div class="h-give" data-testid="give">
      <ul role="radiogroup" aria-label={t('hud.item.giveTo')}>{picks.map((p) => (
        <li key={p.id}><button type="button" role="radio" aria-checked={p.id === chosen.id} class="h-give__hero" onClick={() => { hud.treasury.chosen.value = p.id; }}>
          <Portrait type={p.type} hex={hex} level={p.level} size={2.4} />
          <span class="h-row__text"><strong>{p.name}</strong>{p.advice ? <small class="h-give__best">{t(`hud.give.${p.advice}`)}</small> : p.item ? <small>{t('hud.give.has', { name: itemName(p.item) })}</small> : null}</span>
          {p.item && <SpriteImg id={`i/item_${p.item}`} size={1.7} />}</button></li>))}</ul>
      <Button tone="gold" block onClick={() => { if (hud.give(item, chosen.id)) hud.toast('hud.give.done', 'good', { hero: chosen.name, item: itemName(item) }); }}>{t('hud.give.to', { name: chosen.name })}</Button>
    </div>
  );
}

function Elsewhere({ r }: { r: RelicRow }): JSX.Element {
  const hud = useHud();
  const go = (): void => { if (r.bearer) { if (r.where === 'hero') hud.followUnit(r.bearer.id); else hud.show(r.bearer.id); } else hud.show(r.drop); };
  return (
    <button type="button" class="h-row" onClick={go}>
      <SpriteImg id={`i/item_${r.item}`} class="h-relic__img" />
      <span class="h-row__text"><strong>{itemName(r.item)}</strong>
        <small>{r.bearer ? <>{r.where === 'foe' && <i class="h-dot" style={{ background: r.bearer.hex }} />}{r.where === 'foe' ? t('hud.item.foe', { name: r.bearer.name, owner: r.bearer.owner }) : r.bearer.name}</> : t(r.mine ? 'hud.item.pigeonMine' : 'hud.item.pigeon', { t: wait(r.left) })}</small></span>
      {r.power && <PowerDot p={r.power} />}<Glyph name="eye" /></button>
  );
}
function PowerDot({ p }: { p: PowerVM }): JSX.Element {
  return <span class="h-power" style={{ '--cool': ratio(p.left, p.total) } as CSSProperties} title={p.left ? t('hud.spells.left', { t: wait(p.left) }) : t('hud.spells.ready')} />;
}

// ───────────────────────────── Dans les fiches ─────────────────────────────
/** L'objet d'un héros : ce qu'il fait, et dans combien de temps il resservira. */
export function ItemBlock({ item, power }: { item: ItemId; power: PowerVM | null }): JSX.Element {
  return (
    <section class="h-item" data-testid="hero-item"><SpriteImg id={`i/item_${item}`} class="h-item__img" />
      <div><h3>{itemName(item)}</h3><p>{itemPower(item)}</p>
        {power && <p class={`h-item__cd${power.left ? '' : ' h-item__cd--ok'}`}><PowerDot p={power} />{power.left ? t('hud.spells.left', { t: wait(power.left) }) : t('hud.item.ready')}</p>}</div>
    </section>
  );
}
/** Un héros aux mains vides alors qu'un objet attend au trésor. */
export function GiveHint({ hero }: { hero: number }): JSX.Element | null {
  const hud = useHud();
  const items = useSim((sim, h) => [...sim.player(h.slot).relics]);
  if (!items.length) return null;
  return <Button tone="gold" size="s" onClick={() => hud.openRelic(items[0]!, hero)}>{t(items.length > 1 ? 'hud.give.any' : 'hud.give.this', { name: itemName(items[0]!) })}</Button>;
}
/** Objet à terre : ce que c'est, et ce qui va lui arriver. */
export function DropBody({ item, left, mine }: { item: ItemId; left: number; mine: boolean }): JSX.Element {
  const [mood] = useState(() => itemMood(item));
  return (
    <>
      <p class="h-item__power">{itemPower(item)}</p>
      <p class="h-activity">{t('hud.item.grab')}</p>
      <p class="h-desc">{t(mine ? 'hud.item.pigeonMine' : 'hud.item.pigeon', { t: wait(left) })}</p>
      {mood && <p class="h-decree__mood">{mood}</p>}
    </>
  );
}
