/**
 * Suivi des objectifs, sous les étiquettes du haut : objectif disputé et quête personnelle en escarmouche, feuille de
 * mission en campagne. Sur téléphone, de petites pastilles qui s'ouvrent une à la fois.
 */
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { t } from '../../i18n/index.ts';
import { RULES } from '../../sim/content/index.ts';
import type { ScenarioId } from '../../sim/types.ts';
import { Button, Glyph, Icon, SpriteImg } from '../kit/index.ts';
import { Bar, Cost } from './bits.tsx';
import { clock, num } from './format.ts';
import { HURRY, objectiveRows, questVM, rivalRows, royalVM, trackedQuest, type ObjectiveVM, type QuestVM, type RoyalVM } from './goals.ts';
import { itemName, missionName, objectiveText, questTitle } from './names.ts';
import { useHud, useSim } from './state.ts';
import { TreasureTag } from './Treasure.tsx';

type Slip = 'quest' | 'royal' | 'mission';

export function Goals(): JSX.Element | null {
  const hud = useHud();
  const compact = hud.compact.value;
  const quest = useSim((sim, h) => { const q = trackedQuest(sim); return q ? questVM(sim, h.slot, q) : null; });
  const royal = useSim((sim, h) => royalVM(sim, h.slot));
  const mission = useSim((sim) => sim.state.scenario?.id ?? null);
  // Grand écran : tout est ouvert (la quête personnelle repliée si l'écran est bas), on replie ce qui gêne. Téléphone : tout est replié, on ouvre une feuille à la fois.
  const [open, setOpen] = useState<Slip | null>(null);
  const [folded, setFolded] = useState<readonly Slip[]>(() => (innerHeight < 820 ? ['royal'] : []));
  useEffect(() => { if (!quest) setOpen((o) => (o === 'quest' ? null : o)); }, [quest?.id]);
  const shown = (s: Slip): boolean => (compact ? open === s : !folded.includes(s));
  const toggle = (s: Slip): void => {
    hud.play(shown(s) ? 'ui.close' : 'ui.open');
    if (compact) setOpen(open === s ? null : s); else setFolded(folded.includes(s) ? folded.filter((x) => x !== s) : [...folded, s]);
  };
  const slip = (s: Slip, head: ComponentChildren, label: string, body: ComponentChildren, tone = ''): JSX.Element => (
    <section class={`h-goal h-goal--${s}${shown(s) ? ' h-goal--open sheet' : ` tag${tone}`}`} aria-label={label} data-testid={`goal-${s}`} key={s}>
      <button type="button" class="h-goal__head" aria-expanded={shown(s)} title={shown(s) ? t('hud.goal.fold') : label} onClick={() => toggle(s)}>{head}<Glyph name="caret" class={shown(s) ? 'h-turned' : ''} /></button>
      {shown(s) && body}
    </section>
  );
  if (!mission && !quest && !royal && !compact) return null;
  return (
    <div class="h-goals" data-tip="goals">
      {compact && <TreasureTag />}
      {mission && <Mission id={mission} slip={slip} open={shown('mission')} />}
      {quest && slip('quest', <QuestHead q={quest} open={shown('quest')} />, questTitle(hud.sim, quest), <QuestBody q={quest} onSee={() => { if (compact) setOpen(null); }} />, late(quest.left) ? ' tag-seal' : '')}
      {royal && slip('royal', <RoyalHead r={royal} open={shown('royal')} />, t(`royal.${royal.kind}`, { need: num(royal.need) }), <p class="h-goal__prize">{t('hud.quest.prize', { name: itemName(royal.item) })}</p>)}
    </div>
  );
}
const late = (left: number | null): boolean => left !== null && left < HURRY;
type SlipFn = (s: Slip, head: ComponentChildren, label: string, body: ComponentChildren, tone?: string) => JSX.Element;

// ───────────────────────────── Objectif disputé ─────────────────────────────
function QuestHead({ q, open }: { q: QuestVM; open: boolean }): JSX.Element {
  const hud = useHud();
  const lead = q.scores[0];
  return (
    <><SpriteImg id={q.item ? `i/item_${q.item}` : `b/quest_${q.kind === 'chest' ? 'chest' : 'altar'}_1`} class="h-goal__img" />
      <span class="h-goal__title"><strong>{questTitle(hud.sim, q)}</strong>{open ? q.item && <small>{t('hud.quest.prize', { name: itemName(q.item) })}</small> : lead && <i class="h-dot" style={{ background: lead.hex }} />}</span>
      {q.left !== null && <span class={`h-goal__time num${late(q.left) ? ' h-goal__time--late' : ''}`} role="timer">{clock(q.left)}</span>}</>
  );
}
function QuestBody({ q, onSee }: { q: QuestVM; onSee: () => void }): JSX.Element {
  return (
    <div class="h-goal__body">
      <Scores q={q} />
      <QuestActs q={q} onSee={onSee} />
    </div>
  );
}
/** Où en est chaque royaume. */
export function Scores({ q }: { q: QuestVM }): JSX.Element {
  return (
    <div class="h-scores">
      {q.life !== null && <div class="h-scores__life"><span>{t(`hud.quest.life.${q.kind}`)}</span><Bar tone="moss" value={q.life} label={`${q.life}\u00a0%`} /><b class="num">{`${q.life}\u00a0%`}</b></div>}
      {q.scores.length === 0 ? <p class="h-desc">{t(`hud.quest.how.${q.kind}`, { n: Math.round(RULES.altarTicks / 10) })}</p> : (
        <ul>{q.scores.map((s) => (
          <li key={s.slot} class={s.mine ? 'h-scores__me' : ''}><span class="h-scores__name">{s.mine ? t('hud.kings.you') : s.name}</span>
            <span class="h-scores__bar"><i style={{ width: `${Math.max(3, s.done)}%`, background: s.hex }} /></span><b class="num">{s.text}</b></li>))}</ul>
      )}
    </div>
  );
}
/** Aller voir, et payer : la bonne prime au bon endroit, d'un seul geste. */
export function QuestActs({ q, here, onSee }: { q: QuestVM; here?: boolean; onSee?: () => void }): JSX.Element | null {
  const hud = useHud();
  const gold = hud.flagGold.value;
  const order = useSim((sim, h) => { const real = sim.state.quests.find((x) => x.id === q.id); return real ? { kind: h.questOrder(real).kind, poor: sim.player(h.slot).gold < h.flagGold.value } : null; }, [q.id, gold]);
  if (!order) return null;
  const see = (): void => { onSee?.(); hud.center(q.x, q.y); if (hud.sim.building(q.target) || q.life !== null) hud.select(q.target); };
  return (
    <div class="h-goal__acts">
      {!here && <Button size="s" icon="eye" title={t('hud.quest.away', { n: q.away })} onClick={see}>{t('hud.sel.seeFlag')}</Button>}
      {hud.session.spectating.value ? null : q.placed ? (
        <button type="button" class="k-btn k-btn--s h-goal__flag" disabled={order.poor} onClick={() => hud.send({ t: 'flagAdd', id: q.placed!.id, gold: RULES.flagStep })} title={t('hud.sel.flagged', { gold: num(q.placed.gold) })}>
          <Icon name={q.flag} size={1.3} /><span class="num">{num(q.placed.gold)}</span><b>{t('hud.flag.add', { gold: RULES.flagStep })}</b></button>
      ) : (
        <button type="button" class={`k-btn k-btn--s h-goal__flag k-btn--${order.kind === 'attack' ? 'seal' : 'moss'}`} aria-disabled={order.poor ? 'true' : undefined} data-testid="quest-flag"
          onClick={() => { const real = hud.sim.state.quests.find((x) => x.id === q.id); if (real) hud.flagQuest(real); }}>
          <Icon name={order.kind} size={1.4} /><span>{t(`hud.quest.pay.${order.kind}`)}</span><Cost gold={gold} /></button>
      )}
    </div>
  );
}

// ───────────────────────────── Quête personnelle ─────────────────────────────
function RoyalHead({ r, open }: { r: RoyalVM; open: boolean }): JSX.Element {
  const done = Math.round((r.have / Math.max(1, r.need)) * 100), count = `${num(r.have)}\u202f/\u202f${num(r.need)}`;
  return (
    <><SpriteImg id={`i/item_${r.item}`} class="h-goal__img" />
      <span class="h-goal__title"><strong>{t(`royal.${r.kind}`, { need: num(r.need) })}</strong>{open && <Bar tone="gold" value={done} label={count} />}</span>
      <span class="h-goal__time num">{count}</span></>
  );
}

// ───────────────────────────── Campagne ─────────────────────────────
const MARK = { done: 'check', failed: 'close', active: null, hidden: null } as const;
function Mission({ id, slip, open }: { id: ScenarioId; slip: SlipFn; open: boolean }): JSX.Element {
  const hud = useHud();
  const rows = useSim((sim) => objectiveRows(sim)), rivals = useSim((sim) => rivalRows(sim));
  const main = rows.filter((r) => r.main), done = main.filter((r) => r.status === 'done').length;
  const soon = Math.min(...rows.filter((r) => r.left !== null && r.main).map((r) => r.left!), Infinity);
  useNews(rows, id);
  const list = (some: readonly ObjectiveVM[]): JSX.Element => (
    <ul>{some.map((o) => (
      <li key={o.id} class={`h-obj h-obj--${o.status}`} data-testid={`obj-${o.id}`}>
        <button type="button" disabled={!o.spot} onClick={() => { if (o.spot) hud.center(o.spot.x, o.spot.y); }} title={o.spot ? t('hud.alert.go') : undefined}>
          <span class="h-obj__box" aria-hidden="true">{MARK[o.status] ? <Glyph name={MARK[o.status]!} /> : !o.main && <Icon name="star" size={0.95} />}</span>
          <span class="h-obj__text">{objectiveText(id, o.id)}{o.status === 'done' && <span class="sr-only"> {t('hud.edict.done')}</span>}</span>
          {(o.need > 1 || o.left !== null) && o.status === 'active' && <span class="h-obj__nums">{o.need > 1 && <b class={`num${o.floor && o.have <= o.need ? ' h-goal__time--late' : ''}`}>{`${num(o.have)}\u202f${o.floor ? '≥' : '/'}\u202f${num(o.need)}`}</b>}
            {o.left !== null && <b class={`h-goal__time num${o.left < HURRY ? ' h-goal__time--late' : ''}`} role="timer">{clock(o.left)}</b>}</span>}
        </button>
        {rivals.some((r) => r.goal === o.id) && <div class="h-scores h-obj__race"><ul>{rivals.filter((r) => r.goal === o.id).map((r) => (
          <li key={r.slot}><span class="h-scores__name">{r.name}</span><span class="h-scores__bar"><i style={{ width: `${Math.max(3, r.done)}%`, background: r.hex }} /></span><b class="num">{r.text}</b></li>))}</ul></div>}
      </li>))}</ul>
  );
  const extra = rows.filter((r) => !r.main);
  return slip('mission',
    <><Icon name="star" size={1.4} class="h-goal__img h-goal__img--s" /><span class="h-goal__title"><strong>{missionName(id)}</strong></span>
      {!open && <span class="h-goal__time num">{`${done}\u202f/\u202f${main.length}`}{soon < Infinity && <span class={soon < HURRY ? 'h-goal__time--late' : ''}> {clock(soon)}</span>}</span>}</>,
    t('hud.goal.mission', { name: missionName(id) }),
    <div class="h-goal__body h-goal__body--mission scroll">{list(main)}{extra.length > 0 && <><h3>{t('hud.goal.extra')}</h3>{list(extra)}</>}</div>, soon < HURRY ? ' tag-seal' : '');
}
/** Un objectif gagné, perdu ou nouveau se dit : sur téléphone la feuille est repliée. */
function useNews(rows: readonly ObjectiveVM[], id: ScenarioId): void {
  const hud = useHud();
  const before = useRef<Map<string, string> | null>(null);
  useEffect(() => {
    const now = new Map(rows.map((r) => [r.id, r.status] as const)), old = before.current;
    before.current = now;
    if (!old || hud.session.result.peek()) return;
    for (const [k, s] of now) {
      if (old.get(k) === s) continue;
      if (s === 'done') { hud.play('flag.done'); hud.toast('hud.goal.done', 'good', { name: objectiveText(id, k) }); }
      else if (s === 'failed') hud.toast('hud.goal.failed', 'bad', { name: objectiveText(id, k) });
      else if (!old.has(k) && hud.compact.peek()) hud.toast('hud.goal.new', 'info', { name: objectiveText(id, k) });
    }
  }, [rows]);
}
