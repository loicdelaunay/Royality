/** Barre d'ordres : bâtir, primes, sorts, héros. En bas sur grand écran, en colonne à droite sur téléphone. */
import type { CSSProperties, JSX } from 'preact';
import { t } from '../../i18n/index.ts';
import { Icon, SpriteImg, Tooltip } from '../kit/index.ts';
import { Cost } from './bits.tsx';
import { spellCards, type SpellCard } from './derive.ts';
import { EdictTab } from './EdictTree.tsx';
import { ratio, wait } from './format.ts';
import { spellDesc, spellName } from './names.ts';
import { useHud, useSim, type Drawer } from './state.ts';

function Tab({ id, icon, label, k, tone }: { id: Drawer; icon: string; label: string; k?: string; tone?: 'gold' }): JSX.Element {
  const hud = useHud();
  const on = hud.drawer.value === id;
  const waiting = useSim((sim, h) => id === 'heroes' && !h.session.spectating.value && sim.state.units.some((u) => u.owner === h.slot && sim.masteryOffer(u.id) !== null));
  return (
    <button type="button" class={`k-btn h-act${tone ? ` k-btn--${tone}` : ''}`} aria-expanded={on} aria-pressed={on} data-tip={id} data-testid={`act-${id}`}
      title={k ? `${label} (${t('hud.act.key', { k })})` : label} onClick={() => hud.openDrawer(id)}>
      <Icon name={icon} size={1.9} /><span class="h-act__label">{label}</span>
      {waiting && <i class="h-act__dot" role="img" aria-label={t('hud.mastery.pick')} />}
    </button>
  );
}

export function ActionBar(): JSX.Element {
  const hud = useHud();
  const compact = hud.compact.value;
  return (
    <nav class="h-actions sheet-night" aria-label={t('hud.act.label')}>
      <Tab id="build" icon="build" label={t('hud.act.build')} k="B" tone="gold" />
      <Tab id="flags" icon="attack" label={t('hud.act.flags')} k="F" />
      {compact ? <Tab id="spells" icon="spells" label={t('hud.act.spells')} /> : <SpellRow />}
      <Tab id="heroes" icon="heroes" label={t('hud.act.heroes')} k="H" />
      <EdictTab k="R" />
    </nav>
  );
}

/** Médaillon de sort : cire quand il est prêt, éteint sinon, un quartier d'ombre tourne pendant la recharge. */
export function SpellMedal({ s, index }: { s: SpellCard; index: number }): JSX.Element {
  const hud = useHud();
  const tool = hud.tool.value;
  const on = tool.k === 'spell' && tool.spell === s.id;
  const cooling = s.left > 0;
  const state = s.lock === null ? 'ready' : s.lock.reason;
  return (
    <button type="button" class={`h-medal h-medal--${state}`} aria-pressed={on} aria-disabled={s.lock ? 'true' : undefined} data-testid={`spell-${index}`}
      aria-label={`${spellName(s.id)}. ${s.lock?.text ?? t('hud.spells.ready')}`} onClick={() => hud.spellByIndex(index)} style={{ '--cool': ratio(s.left, s.cooldown) } as CSSProperties}>
      <SpriteImg id={`i/spell_${s.id}`} class="h-medal__img" />
      {cooling && <span class="h-medal__shade" aria-hidden="true" />}
      {cooling && <span class="h-medal__left num" aria-hidden="true">{Math.ceil(s.left / 10)}</span>}
      {state === 'requirement' && <span class="h-medal__need" aria-hidden="true"><Icon name="spells" size={0.95} />{s.sanctum}</span>}
    </button>
  );
}

function SpellRow(): JSX.Element {
  const cards = useSim((sim, h) => spellCards(sim, h.slot));
  return (
    <div class="h-medals" data-tip="spells">
      {cards.map((s, i) => (
        <div class="h-medals__cell" key={s.id}>
          <Tooltip tip={<SpellTip s={s} />}><SpellMedal s={s} index={i} /></Tooltip>
          <span class={`h-medals__cost num${s.lock?.reason === 'gold' ? ' h-medals__cost--lack' : ''}`} aria-hidden="true">{s.cost}</span>
          <kbd class="h-medals__key" aria-hidden="true">{i + 1}</kbd>
        </div>
      ))}
    </div>
  );
}
function SpellTip({ s }: { s: SpellCard }): JSX.Element {
  return (
    <div class="h-tipcard">
      <strong>{spellName(s.id)}</strong><p>{spellDesc(s.id)}</p>
      <p class="h-tipcard__row"><Cost gold={s.cost} lack={s.lock?.reason === 'gold'} /><span>{t('hud.spells.cooldown', { t: wait(s.cooldown) })}</span></p>
      {s.lock && <p class="h-lack">{s.left > 0 ? t('hud.spells.left', { t: wait(s.left) }) : s.lock.text}</p>}
    </div>
  );
}

export function SpellsDrawer(): JSX.Element {
  const hud = useHud();
  const cards = useSim((sim, h) => spellCards(sim, h.slot));
  return (
    <ul class="h-list">
      {cards.map((s, i) => (
        <li key={s.id}>
          <button type="button" class="h-row" aria-disabled={s.lock ? 'true' : undefined} onClick={() => hud.spellByIndex(i)} data-testid={`spellrow-${i}`}>
            <span class={`h-medal h-medal--s h-medal--${s.lock === null ? 'ready' : s.lock.reason}`} style={{ '--cool': ratio(s.left, s.cooldown) } as CSSProperties}>
              <SpriteImg id={`i/spell_${s.id}`} class="h-medal__img" />
              {s.left > 0 && <span class="h-medal__shade" />}
            </span>
            <span class="h-row__text"><strong>{spellName(s.id)}</strong>
              {s.lock && s.lock.reason !== 'gold' && <small class="h-lack">{s.left > 0 ? t('hud.spells.left', { t: wait(s.left) }) : s.lock.text}</small>}
              <small class="h-spelldesc">{spellDesc(s.id)}</small></span>
            <Cost gold={s.cost} lack={s.lock?.reason === 'gold'} />
          </button>
        </li>
      ))}
    </ul>
  );
}
