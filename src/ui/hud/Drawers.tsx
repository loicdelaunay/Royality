/** Tiroirs : bâtir, sorts (téléphone), primes, héros, royaumes. Une seule feuille ouverte à la fois. */
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { t } from '../../i18n/index.ts';
import { BUILDINGS, RULES } from '../../sim/content/index.ts';
import type { FlagKind, Slot } from '../../sim/types.ts';
import { Button, Glyph, Icon, SpriteImg, Tooltip } from '../kit/index.ts';
import { SpellsDrawer } from './ActionBar.tsx';
import { GoldStepper } from './Bounty.tsx';
import { Bar, Cost, OrderButton, Portrait } from './bits.tsx';
import { BUILD_GROUPS, buildCards, deadRows, flagRows, heroRows, kingdomRows, type BuildCard, type KingdomRow } from './derive.ts';
import { EdictsDrawer } from './EdictTree.tsx';
import { num, wait } from './format.ts';
import { buildingDesc, buildingName, itemName, teamHex, unitName } from './names.ts';
import { useHud, useSim, type Drawer } from './state.ts';
import { RelicsDrawer } from './Treasure.tsx';

const TITLES: Record<Drawer, string> = { build: 'hud.build.title', spells: 'hud.spells.title', flags: 'hud.flags.title', heroes: 'hud.heroes.title', kingdoms: 'hud.kings.title', edicts: 'hud.edict.title', relics: 'hud.item.title' };

export function DrawerHost(): JSX.Element | null {
  const hud = useHud();
  const d = hud.drawer.value;
  if (!d) return null;
  if (d === 'edicts') return <EdictsDrawer key={d} />;
  return (
    <section class={`h-drawer h-drawer--${d} sheet`} aria-label={t(TITLES[d])} key={d}>
      <header class="h-drawer__head"><h2>{t(TITLES[d])}</h2>
        <Button tone="bare" iconOnly icon="close" label={t('hud.close')} onClick={() => { hud.drawer.value = null; }} /></header>
      <div class="h-drawer__body scroll">
        {d === 'build' ? <BuildDrawer /> : d === 'spells' ? <SpellsDrawer /> : d === 'flags' ? <FlagsDrawer /> : d === 'heroes' ? <HeroesDrawer /> : d === 'relics' ? <RelicsDrawer /> : <KingdomsDrawer />}
      </div>
    </section>
  );
}

// ───────────────────────────── Bâtir ─────────────────────────────
function BuildDrawer(): JSX.Element {
  const cards = useSim((sim, h) => buildCards(sim, h.slot));
  const hex = useSim((sim, h) => teamHex(sim, h.slot));
  // Sur téléphone, toucher un bâtiment verrouillé l'explique sur place au lieu de seulement le refuser.
  const [asked, setAsked] = useState('');
  return (
    <div class="h-build">
      {BUILD_GROUPS.filter((g) => cards.some((c) => c.group === g)).map((g) => (
        <section key={g} class="h-build__group"><h3>{t(`hud.build.${g}`)}</h3>
          <ul class="h-build__cards">{cards.filter((c) => c.group === g).flatMap((c) => [<li key={c.type}><BuildButton c={c} hex={hex} onAsk={(x) => setAsked(x === asked ? '' : x)} /></li>, ...(c.type === asked && c.lock ? [<Explain key="about" c={c} />] : [])])}</ul>
        </section>
      ))}
    </div>
  );
}
/** L'explication se déplie sous la rangée touchée, et se montre en entier. */
function Explain({ c }: { c: BuildCard }): JSX.Element {
  const box = useRef<HTMLLIElement>(null);
  useEffect(() => { box.current?.scrollIntoView({ block: 'nearest' }); }, [c.type]);
  return <li class="h-build__about" role="status" data-testid="build-about" ref={box}><BuildAbout c={c} /></li>;
}
function BuildAbout({ c }: { c: BuildCard }): JSX.Element {
  const def = BUILDINGS[c.type]!;
  const count = c.limit ? t('hud.build.ownedMax', { n: c.owned, max: c.limit }) : c.owned ? t('hud.build.owned', { n: c.owned }) : '';
  return (
    <div class="h-tipcard"><strong>{buildingName(c.type)}</strong><p>{buildingDesc(c.type)}</p>
      <p class="h-tipcard__row"><Cost gold={c.cost} lack={c.lock?.reason === 'gold'} /><span>{t('hud.build.time', { t: wait(c.ticks) })}</span>
        {def.recruits && <span>{t('hud.build.recruits', { name: unitName(def.recruits) })}</span>}{count && <span>{count}</span>}</p>
      {c.lock && <p class="h-lack">{c.lock.text}</p>}
    </div>
  );
}
function BuildButton({ c, hex, onAsk }: { c: BuildCard; hex: string; onAsk: (type: string) => void }): JSX.Element {
  const hud = useHud();
  const compact = hud.compact.value;
  const def = BUILDINGS[c.type]!;
  const pick = (): void => {
    if (!c.lock) hud.setTool({ k: 'build', type: c.type });
    else if (compact) { onAsk(c.type); hud.play('ui.error'); }
    else hud.refuse(c.lock);
  };
  const button = (
    <button type="button" class={`h-card${c.lock ? ` h-card--${c.lock.reason}` : ''}`} aria-disabled={c.lock ? 'true' : undefined} onClick={pick} data-testid={`build-${def.role}`}>
      <SpriteImg id={`b/${c.type}_1`} team={hex} class="h-card__img" />
      <span class="h-card__name">{buildingName(c.type)}</span>
      {c.lock && c.lock.reason !== 'gold' ? <small class="h-card__lock"><Glyph name="lock" />{c.lock.text}</small> : <Cost gold={c.cost} lack={c.lock?.reason === 'gold'} />}
      {c.owned > 0 && <span class="h-card__count num" title={t('hud.build.owned', { n: c.owned })}>{c.owned}</span>}
    </button>
  );
  if (compact) return button;
  return (
    <Tooltip tip={<BuildAbout c={c} />} clear=".h-drawer">{button}</Tooltip>
  );
}

// ───────────────────────────── Primes ─────────────────────────────
const KINDS: readonly FlagKind[] = ['attack', 'explore', 'defend'];

function FlagsDrawer(): JSX.Element {
  const hud = useHud();
  const rows = useSim((sim, h) => flagRows(sim, h.slot));
  // Carte révélée : il n'y a rien à découvrir, la sim refuserait toute exploration.
  const kinds = hud.sim.state.config.options.fog ? KINDS : KINDS.filter((k) => k !== 'explore');
  return (
    <div class="h-flags">
      <div class="h-flags__amount"><span>{t('hud.flags.amount')}</span><GoldStepper /></div>
      <ul class="h-flags__kinds">
        {kinds.map((k) => (
          <li key={k}><button type="button" class={`h-row h-kind h-kind--${k}`} onClick={() => hud.setTool({ k: 'flag', flag: k, gold: hud.flagGold.peek() })} data-testid={`flag-${k}`}>
            <Icon name={k} size={2.1} /><span class="h-row__text"><strong>{t(`hud.flags.${k}`)}</strong><small>{t(`hud.flags.${k}.desc`)}</small></span></button></li>
        ))}
      </ul>
      <section class="h-flags__active"><h3>{t('hud.flags.active')}{rows.length > 0 && <small class="num"> {t('hud.flags.count', { n: rows.length, max: RULES.flagsPerPlayer })}</small>}</h3>
        {rows.length === 0 ? <p class="h-empty">{t('hud.flags.none')}</p> : (
          <ul class="h-list">{rows.map((f) => (
            <li key={f.id}><button type="button" class="h-row" onClick={() => hud.show(f.id)}>
              <Icon name={f.kind} size={1.6} /><span class="h-row__text"><strong>{f.target || t(`hud.flags.${f.kind}`)}</strong>
                <small>{f.followers ? t('hud.flags.followers', { n: f.followers }) : t(`hud.flags.${f.lonely}`)}</small></span><Cost gold={f.gold} /></button></li>
          ))}</ul>)}
      </section>
    </div>
  );
}

// ───────────────────────────── Héros ─────────────────────────────
function HeroesDrawer(): JSX.Element {
  const hud = useHud();
  const rows = useSim((sim, h) => heroRows(sim, h.slot));
  const hex = useSim((sim, h) => teamHex(sim, h.slot));
  const fallen = useSim((sim, h) => sim.player(h.slot).dead.length > 0);
  const follow = hud.follow.value;
  if (!rows.length) {
    return (
      <><div class="h-empty h-empty--act"><p>{t(fallen ? 'hud.heroes.allDead' : 'hud.heroes.none')}</p><Button tone="gold" onClick={() => hud.openDrawer('build')}>{t('hud.heroes.build')}</Button></div><DeadList title /></>
    );
  }
  return (
    <>
      <ul class="h-list h-heroes">
        {rows.map((r) => (
          <li key={r.id}><button type="button" class="h-row" aria-pressed={follow === r.id} aria-label={`${t('hud.heroes.follow', { name: r.name })}. ${t('hud.heroes.level', { n: r.level })}. ${r.activity}`} onClick={() => hud.followUnit(r.id)}>
            <Portrait type={r.type} hex={hex} level={r.level} />
            <span class="h-row__text"><strong>{r.name}</strong><Bar value={r.hp} label={t('hud.sel.hp', { hp: `${r.hp}\u00a0%`, max: `100\u00a0%` })} /><small class={r.flag ? 'h-onflag' : ''}>{r.activity}</small></span>
            {r.offer && <span class="h-row__pick">{t('hud.mastery.pick')}</span>}
            {r.item && <span class="h-row__item" title={itemName(r.item)}><SpriteImg id={`i/item_${r.item}`} size={2} alt={itemName(r.item)} /></span>}
          </button></li>
        ))}
      </ul>
      <DeadList title />
    </>
  );
}
export function DeadList({ title, empty }: { title?: boolean; empty?: boolean }): JSX.Element | null {
  const hud = useHud();
  const dead = useSim((sim, h) => deadRows(sim, h.slot));
  const hex = useSim((sim, h) => teamHex(sim, h.slot));
  if (!dead.length) return empty ? <p class="h-empty">{t('hud.heroes.nodead')}</p> : null;
  return (
    <section class="h-dead">{title && <h3>{t('hud.heroes.dead')}</h3>}
      <ul class="h-list">{dead.map((d) => (
        <li key={d.id} class="h-dead__row"><Portrait type={d.type} hex={hex} level={d.level} />
          <span class="h-row__text"><strong>{d.name}</strong>
            {d.progress !== null ? <Bar value={d.progress} tone="night" label={t('hud.heroes.reviving', { n: d.progress })} />
              : <OrderButton label={t('hud.heroes.revive')} cost={d.cost} lock={d.lock} onClick={() => (d.lock ? hud.refuse(d.lock) : hud.send({ t: 'resurrect', hero: d.id }))} />}</span></li>
      ))}</ul>
    </section>
  );
}

// ───────────────────────────── Royaumes ─────────────────────────────
const GIFTS = [100, 250, 500] as const;

function KingdomsDrawer(): JSX.Element {
  const rows = useSim((sim, h) => kingdomRows(sim, h.slot));
  const teams = [...new Set(rows.map((r) => r.team))].sort((a, b) => a - b);
  // Chacun pour soi : pas de titres d'équipe, ils n'apprendraient rien.
  const grouped = teams.length < rows.length;
  return (
    <div class="h-kingdoms">{teams.map((team, i) => (
      <section key={team}>{grouped && <h3>{t('hud.kings.team', { n: i + 1 })}</h3>}
        <ul class="h-list">{rows.filter((r) => r.team === team).map((r) => <li key={r.slot}><KingdomCard r={r} /></li>)}</ul></section>
    ))}</div>
  );
}
function KingdomCard({ r }: { r: KingdomRow }): JSX.Element {
  const hud = useHud();
  const status = !r.alive ? t('hud.kings.dead') : r.mine ? t('hud.kings.you') : t(r.ally ? 'hud.kings.ally' : 'hud.kings.enemy');
  const bot = !r.takenOver && r.bot !== null ? t(`bot.level.${r.bot}.ai`) : '';
  return (
    <div class={`h-king${r.alive ? '' : ' h-king--dead'}`}>
      <SpriteImg id={`ui/emblem_${r.race}`} team={r.hex} size={2.4} />
      <span class="h-row__text"><strong>{r.name}</strong><small>{t(`race.${r.race}.name`)}{bot && `, ${bot}`}</small>{r.takenOver && <small>{t('hud.kings.takenOver')}</small>}
        {r.alive && (r.mine || r.ally) && <small>{t('hud.kings.stats', { palace: r.palace, heroes: r.heroes })}</small>}</span>
      <span class={`h-king__status h-king__status--${!r.alive ? 'dead' : r.mine ? 'you' : r.ally ? 'ally' : 'enemy'}`}>{status}</span>
      {r.alive && r.ally && !hud.session.spectating.value && <Gifts to={r.slot} name={r.name} />}
    </div>
  );
}
function Gifts({ to, name }: { to: Slot; name: string }): JSX.Element {
  const hud = useHud();
  const gold = useSim((sim, h) => GIFTS.map((g) => sim.player(h.slot).gold >= g));
  const give = (g: number): void => { hud.send({ t: 'gift', to, gold: g }); hud.toast('hud.kings.giftDone', 'good', { gold: num(g), name }); };
  return (
    <div class="h-gifts" role="group" aria-label={t('hud.kings.gift')}><Icon name="gift" size={1.5} />
      {GIFTS.map((g, i) => <Button key={g} size="s" disabled={!gold[i]} label={t('hud.kings.giftAmount', { gold: g, name })} onClick={() => give(g)}>{num(g)}</Button>)}</div>
  );
}
