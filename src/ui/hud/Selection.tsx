/** Fiche de ce qui est sélectionné : bâtiment, héros, monstre ou prime. */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { t } from '../../i18n/index.ts';
import { buildingArt } from '../../assets/catalog.ts';
import { RULES } from '../../sim/content/index.ts';
import { readStore, writeStore } from '../store.ts';
import { Button, Glyph, Icon, SpriteImg, Tooltip } from '../kit/index.ts';
import { Bar, Cost, Portrait } from './bits.tsx';
import { BountyBox, Stats } from './Bounty.tsx';
import { BuildingBody } from './BuildingCard.tsx';
import { selectionVM, type FlagVM, type OwnerVM, type SelectionVM, type UnitVM } from './derive.ts';
import { num, percent, wait } from './format.ts';
import { itemName, unitDesc } from './names.ts';
import { Scores } from './Goals.tsx';
import { useHud, useSim } from './state.ts';
import { DropBody, GiveHint, ItemBlock } from './Treasure.tsx';

const FOLD = 'royality.sheet.folded';

export function SelectionPanel(): JSX.Element | null {
  const hud = useHud();
  const id = hud.selection.value;
  const vm = useSim((sim, h) => selectionVM(sim, h.slot, id, h.session.spectating.value, id === null ? undefined : h.lastKnown(id)), [id]);
  const compact = hud.compact.value;
  const [folded, setFolded] = useState(() => readStore(FOLD) === true);
  if (!vm) return null;
  const fold = (): void => { setFolded(!folded); writeStore(FOLD, !folded); };
  const hidden = compact && folded;
  return (
    <aside class={`h-sel sheet${hidden ? ' h-sel--folded' : ''}`} aria-label={title(vm)} data-testid="selection" data-kind={vm.k} data-tip={vm.k === 'building' && vm.recruit ? 'guild' : undefined}>
      <header class="h-sel__head">
        <Thumb vm={vm} />
        <div class="h-sel__id"><h2>{title(vm)}</h2><SubLine vm={vm} /></div>
        <div class="h-sel__btns">
          {compact && <Button tone="bare" iconOnly icon={folded ? 'expand' : 'shrink'} label={t(folded ? 'hud.sel.unfold' : 'hud.sel.fold')} expanded={!folded} onClick={fold} />}
          <Button tone="bare" iconOnly icon="close" label={t('hud.close')} onClick={() => hud.select(null)} />
        </div>
      </header>
      {(vm.k === 'unit' || (vm.k === 'building' && vm.type !== 'quest_altar')) && <div class="h-sel__hp"><Bar value={percent(vm.hp, vm.maxHp)} label={t('hud.sel.hp', { hp: num(vm.hp), max: num(vm.maxHp) })} /><span class="num">{num(vm.hp)}</span></div>}
      {!hidden && (
        <div class="h-sel__body scroll">
          {vm.k === 'building' && vm.stale && <p class="h-note" title={t('hud.sel.lastKnownTip')} data-testid="stale"><Glyph name="eye" /><strong>{t('hud.sel.lastKnown')}</strong></p>}
          {vm.k === 'building' ? <BuildingBody b={vm} /> : vm.k === 'unit' ? <UnitBody u={vm} /> : vm.k === 'drop' ? <DropBody key={vm.id} item={vm.item} left={vm.left} mine={vm.mine} /> : <FlagBody f={vm} />}
        </div>
      )}
    </aside>
  );
}

const title = (vm: SelectionVM): string => (vm.k === 'flag' ? t(`hud.flags.${vm.kind}`) : vm.k === 'drop' ? itemName(vm.item) : vm.name);
const ownerText = (o: OwnerVM, quest: boolean): string =>
  (quest ? t('hud.quest.site') : o.neutral ? t('hud.sel.wild') : t(o.ally ? 'hud.sel.ally' : 'hud.sel.enemy', { name: o.name }));

function Thumb({ vm }: { vm: SelectionVM }): JSX.Element {
  if (vm.k === 'drop') return <span class="h-sel__thumb"><SpriteImg id={`i/item_${vm.item}`} /></span>;
  if (vm.k === 'flag') return <span class="h-sel__thumb"><Icon name={vm.kind} size={2.8} /></span>;
  if (vm.k === 'building') return <span class="h-sel__thumb"><SpriteImg id={buildingArt(vm.type, vm.level)} team={vm.owner.hex} /></span>;
  if (vm.hero) return <Portrait type={vm.type} hex={vm.owner.hex} size={3.5} level={vm.hero.level} />;
  return <span class="h-sel__thumb"><SpriteImg id={`u/${vm.type}`} team={vm.owner.hex} /></span>;
}
function SubLine({ vm }: { vm: SelectionVM }): JSX.Element {
  if (vm.k === 'drop') return <p>{t('hud.item.onGround')}</p>;
  if (vm.k === 'flag') return <p>{vm.owner.mine ? (vm.target ? t('hud.flag.on', { name: vm.target }) : t('hud.flags.ground')) : t('hud.flag.ally', { name: vm.owner.name })}</p>;
  // « Votre royaume » n'apprendrait rien : le propriétaire n'est nommé que pour les autres.
  const who = vm.owner.mine ? null : <><i class="h-dot" style={{ background: vm.owner.hex }} />{ownerText(vm.owner, vm.quest !== null)}</>;
  if (vm.k === 'building') return <p>{who}{vm.maxLevel > 1 && <span class="h-lvl">{t('hud.sel.level', { n: vm.level, max: vm.maxLevel })}</span>}</p>;
  return <p>{who}{vm.hero && <span class="h-lvl">{vm.className}</span>}</p>;
}

// ───────────────────────────── Unités ─────────────────────────────
function UnitBody({ u }: { u: UnitVM }): JSX.Element {
  const hud = useHud();
  const spectating = hud.session.spectating.value;
  const foe = !u.owner.mine && !u.owner.ally;
  const following = hud.follow.value === u.id;
  return (
    <>
      {u.activity && <p class="h-activity" data-testid="activity">{u.activity}</p>}
      {!u.hero && <p class="h-desc">{unitDesc(u.type)}</p>}
      {u.hero && <HeroBody u={u} h={u.hero} />}
      {!u.hero && u.damage && <Stats rows={[[t('hud.sel.damage'), u.damage], [t('hud.sel.armor'), String(u.armor)]]} />}
      {foe && u.bounty > 0 && <p class="h-loot"><Icon name="gold" size={1.2} />{t('hud.sel.loot', { gold: num(u.bounty) })}</p>}
      <div class="h-sel__acts">
        {(u.owner.mine || spectating) && <Button size="s" icon="eye" pressed={following} onClick={() => { if (following) hud.follow.value = null; else hud.followUnit(u.id); }}>{t(following ? 'hud.hero.unfollow' : 'hud.hero.follow')}</Button>}
        {u.hero && u.hero.home > 0 && <Button size="s" icon="home" onClick={() => hud.show(u.hero!.home)}>{t('hud.hero.guild')}</Button>}
      </div>
      {u.quest && <><p class="h-desc">{u.quest.item ? t('hud.quest.winner', { name: itemName(u.quest.item) }) : ''}</p><Scores q={u.quest} /></>}
      {!spectating && foe && <BountyBox target={u.id} kind="attack" label={t('hud.sel.bounty')} flag={u.flag} />}
      {!spectating && !foe && u.hero && <BountyBox target={u.id} kind="defend" label={t('hud.sel.defendHero')} flag={u.flag} />}
    </>
  );
}

const TRAITS = ['greed', 'courage', 'curiosity', 'loyalty'] as const;

function HeroBody({ u, h }: { u: UnitVM; h: NonNullable<UnitVM['hero']> }): JSX.Element {
  const own = u.owner.mine;
  return (
    <>
      <div class="h-xp"><Bar tone="night" value={h.xp} label={t('hud.hero.xp', { n: h.xp })} /></div>
      {h.offer && <MasteryBlock hero={u.id} offer={h.offer} left={h.offerLeft} />}
      {h.item ? <ItemBlock item={h.item} power={h.power} /> : own && <GiveHint hero={u.id} />}
      <ul class="h-gear" aria-label={t('hud.hero.gear')}>
        <Gear icon="weapon" name={t('hud.hero.weapon')} tier={h.weapon} />
        <Gear icon="armor" name={t('hud.hero.armor')} tier={h.gear} />
        <li class={h.potions ? '' : 'h-gear--none'} title={`${t('hud.hero.potions')}\u00a0: ${h.potions}`}><Icon name="potion" size={1.7} /><span class="num">{h.potions}</span></li>
        <li class={h.trinket ? '' : 'h-gear--none'} title={h.trinket ? t('hud.hero.trinket') : `${t('hud.hero.trinket')}\u00a0: ${t('hud.hero.none')}`}><Icon name="trinket" size={1.7} /></li>
      </ul>
      <dl class="h-stats">
        {own && <Tooltip tip={t('hud.hero.purseTip')}><div tabIndex={0}><dt>{t('hud.hero.purse')}</dt><dd><Cost gold={u.gold} /></dd></div></Tooltip>}
        <div><dt>{t('hud.hero.kills')}</dt><dd class="num">{h.kills}</dd></div>
        {u.damage && <div><dt>{t('hud.sel.damage')}</dt><dd class="num">{u.damage}</dd></div>}
      </dl>
      {own && (
        <section class="h-traits"><h3>{t('hud.hero.traits')}</h3>
          <dl>{TRAITS.map((k) => (
            <Tooltip key={k} tip={t(`hud.hero.${k}.tip`)}><div tabIndex={0}><dt>{t(`hud.hero.${k}`)}</dt><dd><Bar tone="gold" value={h[k]} label={`${t(`hud.hero.${k}`)}\u00a0: ${h[k]}`} /></dd></div></Tooltip>))}</dl>
        </section>
      )}
      <section class="h-abilities"><h3>{t('hud.hero.abilities')}</h3>
        <ul>{h.abilities.map((a) => {
          const locked = a.guild > 0;
          return <li key={a.id}><Tooltip tip={t(`ability.${a.id}.desc`)}><span tabIndex={0} class={locked ? 'h-off' : ''}>{t(`ability.${a.id}.name`)}{locked && <small> {t('hud.hero.abilityAt', { n: a.guild })}</small>}</span></Tooltip></li>;
        })}</ul>
      </section>
    </>
  );
}
/** Choix de la maîtrise : deux cartes, l'une ou l'autre. */
function MasteryBlock({ hero, offer, left }: { hero: number; offer: readonly [string, string]; left: number }): JSX.Element {
  const hud = useHud();
  return (
    <section class="h-mastery" data-testid="mastery"><h3>{t('hud.mastery.title')}</h3>
      <div class="h-mastery__pair">{offer.map((id) => (
        <button key={id} type="button" class="h-mastery__card" data-testid={`mastery-${id}`} onClick={() => hud.send({ t: 'mastery', hero, pick: id })}>
          <strong>{t(`ability.${id}.name`)}</strong><span>{t(`ability.${id}.desc`)}</span></button>))}</div>
      <p class="h-desc">{t('hud.mastery.wait', { t: wait(left) })}</p>
    </section>
  );
}
function Gear({ icon, name, tier }: { icon: string; name: string; tier: number }): JSX.Element {
  const label = tier ? t('hud.hero.tier', { name, n: tier }) : `${name}\u00a0: ${t('hud.hero.none')}`;
  return (
    <li class={tier ? '' : 'h-gear--none'} title={label}><Icon name={icon} size={1.7} />
      <span class="h-pips" role="img" aria-label={label}>{[1, 2, 3].map((i) => <i key={i} class={i <= tier ? 'on' : ''} />)}</span></li>
  );
}
// ───────────────────────────── Prime ─────────────────────────────
function FlagBody({ f }: { f: FlagVM }): JSX.Element {
  const hud = useHud();
  const gold = useSim((sim, h) => Math.floor(sim.player(h.slot).gold));
  const adds = [RULES.flagStep, 200] as const;
  return (
    <>
      <p class="h-flagsum"><Icon name="gold" size={2} /><strong class="num" data-testid="flag-sum">{num(f.gold)}</strong></p>
      <p class="h-desc">{t(`hud.flags.${f.kind}.desc`)}</p>
      {f.owner.mine && f.refund < f.gold && <p class="h-desc">{t('hud.flag.earned', { gold: num(f.gold - f.refund) })}</p>}
      <section><h3>{f.followers.length ? t('hud.flags.followers', { n: f.followers.length }) : t(`hud.flags.${f.lonely}`)}</h3>
        {f.followers.length > 0 && <ul class="h-crew">{f.followers.map((u) => <li key={u.id}><button type="button" title={u.name} aria-label={u.name} onClick={() => hud.show(u.id)}><Portrait type={u.type} hex={f.owner.hex} /></button></li>)}</ul>}
        {f.followers.length === 0 && f.owner.mine && f.lonely === 'nobody' && <p class="h-desc">{t('hud.flags.nobodyWhy')}</p>}
      </section>
      {f.owner.mine && (
        <div class="h-sel__acts">
          {adds.map((n) => <Button key={n} size="s" tone="gold" disabled={gold < n} onClick={() => hud.send({ t: 'flagAdd', id: f.id, gold: n })}>{t('hud.flag.add', { gold: n })}</Button>)}
          <Button size="s" onClick={() => { hud.send({ t: 'flagRemove', id: f.id }); hud.select(null); }}>{t('hud.flag.remove', { gold: num(f.refund) })}</Button>
        </div>
      )}
    </>
  );
}
