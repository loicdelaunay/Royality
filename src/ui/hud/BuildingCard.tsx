/** Corps de la fiche d'un bâtiment : file, recrutement, amélioration, recherches, pensionnaires, démolition. */
import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { t } from '../../i18n/index.ts';
import { RESEARCH } from '../../sim/content/index.ts';
import { Button, Glyph, Icon, SpriteImg, Tooltip } from '../kit/index.ts';
import { Bar, Cost, HudGlyph, OrderButton, Portrait } from './bits.tsx';
import type { BuildingVM, Lock, QueueVM } from './derive.ts';
import { BountyBox, GoldStepper, Stats } from './Bounty.tsx';
import { DeadList } from './Drawers.tsx';
import { PalaceEdict } from './EdictTree.tsx';
import { num, wait } from './format.ts';
import { QuestActs, Scores } from './Goals.tsx';
import { buildingDesc, itemName, researchDesc, researchName, unitName } from './names.ts';
import { useHud } from './state.ts';

export function BuildingBody({ b }: { b: BuildingVM }): JSX.Element {
  const hud = useHud();
  const orders = b.owner.mine && !hud.session.spectating.value;
  const foe = !b.owner.mine && !b.owner.ally;
  const tryOrder = (l: Lock | null, run: () => void): void => { if (l) hud.refuse(l); else run(); };

  if (b.site !== null) {
    return (
      <>
        <p class="h-activity">{t('hud.sel.site', { n: b.site })}</p>
        <Bar tone="night" value={b.site} label={t('hud.sel.site', { n: b.site })} />
        <p class="h-desc">{buildingDesc(b.type)}</p>
        {orders && <Demolish b={b} />}
        {foe && !hud.session.spectating.value && <BountyBox target={b.id} kind="attack" label={t('hud.sel.bountyBuilding')} flag={b.flag} />}
      </>
    );
  }
  if (b.role === 'quest') {
    return (
      <>
        <p class="h-desc">{buildingDesc(b.type)}</p>
        {b.quest ? <>{b.quest.item && <p class="h-activity">{t('hud.quest.winner', { name: itemName(b.quest.item) })}</p>}<Scores q={b.quest} />
          {!hud.session.spectating.value && <><GoldStepper /><QuestActs q={b.quest} here /></>}</> : null}
      </>
    );
  }
  const facts: [string, JSX.Element | string][] = [];
  if (b.attack) facts.push([t('hud.sel.damage'), b.attack]);
  // Une fiche basse grandit vers le haut, celle du téléphone vers le bas : la file se range du côté qui bouge,
  // pour que le bouton Recruter reste sous le doigt quand on appuie deux fois.
  const compact = hud.compact.value;
  const queue = orders && b.queue.length > 0 ? <Queue b={b} /> : null;
  const recruit = orders && b.recruit ? (
    <OrderButton id="recruit" tone="gold" label={t('hud.sel.recruitOne', { name: unitName(b.recruit.unit) })} icon={<Icon name="heroes" size={1.5} />} cost={b.recruit.cost} lock={b.recruit.lock}
      onClick={() => tryOrder(b.recruit!.lock, () => hud.send({ t: 'recruit', id: b.id }))} />
  ) : null;
  const upgrade = orders && b.upgrade ? (
    <div class="h-up"><OrderButton id="upgrade" label={t('hud.sel.upgradeTo', { n: b.level + 1 })} icon={<HudGlyph name="up" />} cost={b.upgrade.cost} lock={b.upgrade.lock} onClick={() => tryOrder(b.upgrade!.lock, () => hud.send({ t: 'upgrade', id: b.id }))} />
      <p class="h-gain" data-testid="gains">{b.upgrade.gains} {t('hud.gain.time', { t: wait(b.upgrade.ticks) })}.</p></div>
  ) : null;
  const roster = orders && b.roster ? <Roster r={b.roster} hex={b.owner.hex} /> : null;
  const research = orders && b.research.length > 0 ? <Research b={b} tryOrder={tryOrder} /> : null;
  return (
    <>
      {compact ? <>{recruit}{queue}{roster}</> : <>{queue}{recruit}{roster}</>}
      {orders && b.noStock && <p class="h-note h-note--warn" data-testid="nostock"><Glyph name="warn" /><span>{t(b.role.startsWith('guild') ? 'hud.sel.noLesson' : 'hud.sel.noStock')}</span></p>}
      {b.noStock ? <>{research}{upgrade}</> : <>{upgrade}{research}</>}
      {orders && b.role === 'palace' && <PalaceEdict />}
      {/* Au palais, la liste des morts cacherait l'amélioration : une ligne suffit, elle mène au tiroir des héros. */}
      {orders && b.fallen > 0 && <button type="button" class="h-row h-fallen" onClick={() => { if (hud.drawer.peek() !== 'heroes') hud.openDrawer('heroes'); }} data-testid="fallen"><Icon name="skull" size={1.5} /><span class="h-row__text"><strong>{t('hud.sel.fallen', { n: b.fallen })}</strong></span><span class="h-fallen__see">{t('hud.sel.seeFlag')}</span></button>}
      {orders && b.role === 'graveyard' && <DeadList empty />}
      {orders && b.income > 0 && b.role !== 'palace' && (
        <Tooltip tip={t('hud.sel.till.tip')}><p class="h-note" tabIndex={0}><Icon name="gold" size={1.2} /><span>{t('hud.sel.till', { gold: num(b.gold) })}</span><span class="h-note__side num">{t('hud.sel.rate', { n: b.income })}</span></p></Tooltip>
      )}
      {facts.length > 0 && <Stats rows={facts} />}
      {b.repairing && orders && <p class="h-note"><HudGlyph name="hammer" />{t('hud.sel.repair')}</p>}
      <p class="h-desc">{buildingDesc(b.type)}</p>
      {!hud.session.spectating.value && (foe
        ? <BountyBox target={b.id} kind="attack" label={t(b.role === 'lair' ? 'hud.sel.bounty' : 'hud.sel.bountyBuilding')} flag={b.flag} />
        : <BountyBox target={b.id} kind="defend" label={t('hud.sel.defend')} flag={b.flag} />)}
      {orders && b.demolish && <Demolish b={b} />}
    </>
  );
}

function Roster({ r, hex }: { r: NonNullable<BuildingVM['roster']>; hex: string }): JSX.Element {
  const hud = useHud();
  return (
    <section class="h-roster"><h3>{t('hud.sel.roster', { n: r.heroes.length + r.queued, max: r.capacity })}</h3>
      <ul class="h-crew">
        {r.heroes.map((h) => <li key={h.id}><button type="button" title={h.name} aria-label={h.name} onClick={() => hud.followUnit(h.id)}>
          <Portrait type={h.type} hex={hex} level={h.level} /><Bar value={h.hp} label={t('hud.sel.hp', { hp: `${h.hp}\u00a0%`, max: '100\u00a0%' })} /></button></li>)}
        {Array.from({ length: Math.max(0, r.capacity - r.heroes.length) }, (_, i) => <li key={`v${i}`} class={`h-crew__free${i < r.queued ? ' h-crew__free--soon' : ''}`} title={t('hud.sel.rosterFree')} />)}
      </ul>
      {r.dead > 0 && <p class="h-note"><Icon name="skull" size={1.1} />{t('hud.sel.rosterDead', { n: r.dead })}</p>}
    </section>
  );
}

/** Une leçon montre sa classe à l'œuvre, une recherche son icône. */
const StudyIcon = ({ id, size, hex }: { id: string; size: number; hex?: string }): JSX.Element => {
  const unit = RESEARCH[id]?.unit;
  return unit ? <SpriteImg id={`u/${unit}_atk`} size={size} {...(hex ? { team: hex } : {})} /> : <SpriteImg id={`i/research_${id}`} size={size} />;
};
const queueIcon = (q: QueueVM): JSX.Element =>
  (q.kind === 'recruit' ? <SpriteImg id={`p/${q.what}`} size={2.1} /> : q.kind === 'research' ? <StudyIcon id={q.what} size={2.1} /> : q.kind === 'upgrade' ? <HudGlyph name="up" /> : <Icon name="skull" size={1.8} />);

function Queue({ b }: { b: BuildingVM }): JSX.Element {
  const hud = useHud();
  return (
    <section class="h-queue"><h3>{t('hud.sel.queue')}</h3>
      <ol>{b.queue.map((q, i) => (
        <li key={`${q.kind}${q.what}${i}`}>
          <span class="h-queue__icon">{queueIcon(q)}</span>
          <span class="h-row__text"><strong>{q.label}</strong>{i === 0 ? <Bar tone="gold" value={q.done} label={wait(q.left)} /> : null}</span>
          <small class="num">{wait(q.left)}</small>
          <Button tone="bare" iconOnly icon="close" label={t('hud.sel.queueCancel', { name: q.label, gold: q.paid })} onClick={() => hud.send({ t: 'cancel', id: b.id, index: i })} />
        </li>
      ))}</ol>
    </section>
  );
}

function Research({ b, tryOrder }: { b: BuildingVM; tryOrder: (l: Lock | null, run: () => void) => void }): JSX.Element {
  const hud = useHud();
  const compact = hud.compact.value;
  return (
    <section class="h-research"><h3>{t(b.role.startsWith('guild') ? 'hud.sel.lessons' : 'hud.sel.research')}</h3>
      <ul>{b.research.map((r) => (
        <li key={r.id}>
          <Tooltip tip={<div class="h-tipcard"><strong>{researchName(r.id)}</strong><p>{researchDesc(r.id)}</p>{!r.done && r.lock && <p class="h-lack">{r.lock.text}</p>}</div>}>
            <button type="button" class={`h-tech${r.done ? ' h-tech--done' : r.active ? ' h-tech--active' : r.lock ? ' h-tech--locked' : ''}`} aria-disabled={r.done || r.active || r.lock ? 'true' : undefined} data-testid={`research-${r.id}`}
              onClick={() => { if (!r.done && !r.active) tryOrder(r.lock, () => hud.send({ t: 'research', id: b.id, what: r.id })); }}>
              <StudyIcon id={r.id} size={2.2} hex={b.owner.hex} />
              <span class="h-tech__name">{researchName(r.id)}</span>
              {/* Au doigt, rien ne survole : l'effet s'écrit dans la fiche. */}
              {compact && <span class="h-tech__desc">{researchDesc(r.id)}</span>}
              {r.done ? <span class="h-tech__done"><Glyph name="check" /><span class="sr-only">{t('hud.sel.researchDone')}</span></span> : r.lock && r.lock.reason !== 'gold' && !r.active ? <small>{r.lock.text}</small> : <Cost gold={r.cost} lack={r.lock?.reason === 'gold' && !r.active} />}
            </button>
          </Tooltip>
        </li>
      ))}</ul>
    </section>
  );
}

/** Deux temps : la question remplace le bouton, et se retire seule si on ne répond pas. */
function Demolish({ b }: { b: BuildingVM }): JSX.Element {
  const hud = useHud();
  const [ask, setAsk] = useState(false);
  useEffect(() => { setAsk(false); }, [b.id]);
  useEffect(() => {
    if (!ask) return;
    const timer = window.setTimeout(() => setAsk(false), 6000);
    return () => clearTimeout(timer);
  }, [ask]);
  const site = b.site !== null;
  if (!ask) return <button type="button" class="h-demolish" onClick={() => setAsk(true)} data-testid="demolish"><HudGlyph name="trash" />{t(site ? 'hud.sel.demolishSite' : 'hud.sel.demolish')}</button>;
  return (
    <div class="h-ask" role="group" aria-label={t('hud.sel.demolish')}><p>{t(site ? 'hud.sel.demolishSiteAsk' : 'hud.sel.demolishAsk', { gold: num(b.refund) })}</p>
      <Button size="s" tone="seal" onClick={() => { hud.send({ t: 'demolish', id: b.id }); hud.select(null); }} class="h-ask__yes">{t(site ? 'hud.sel.demolishSite' : 'hud.sel.demolish')}</Button>
      <Button size="s" autoFocus onClick={() => setAsk(false)}>{t('hud.sel.keep')}</Button></div>
  );
}
