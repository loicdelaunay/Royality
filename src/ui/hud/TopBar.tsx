/** Étiquettes pendues au bord haut : trésor, héros, palais, chronomètre, menu. */
import type { JSX } from 'preact';
import { t } from '../../i18n/index.ts';
import { RULES, siegeFervor } from '../../sim/content/index.ts';
import { Glyph, Icon, SpriteImg, Tooltip } from '../kit/index.ts';
import { HudGlyph } from './bits.tsx';
import { ChatTag } from './Chat.tsx';
import { clock, num } from './format.ts';
import { SPEEDS } from './input.ts';
import { teamHex } from './names.ts';
import { useHud, useSim } from './state.ts';
import { TreasureTag } from './Treasure.tsx';

export function nextSpeed(cur: number, step: 1 | -1, wrap: boolean): number {
  const i = SPEEDS.findIndex((s) => s === cur);
  const at = i < 0 ? 0 : i;
  const to = at + step;
  return SPEEDS[wrap ? (to + SPEEDS.length) % SPEEDS.length : Math.min(SPEEDS.length - 1, Math.max(0, to))] ?? 1;
}

export function ResourceTags(): JSX.Element {
  const hud = useHud();
  const v = useSim((sim, h) => {
    const p = sim.player(h.slot);
    return {
      gold: Math.floor(p.gold), income: Math.round(sim.incomePerMinute(h.slot)), race: p.race, hex: teamHex(sim, h.slot),
      heroes: sim.state.units.reduce((n, u) => n + (u.owner === h.slot && u.hero ? 1 : 0), 0), dead: p.dead.length, palace: sim.palaceLevel(h.slot), palaceId: p.palace,
    };
  });
  const short = hud.toasts.value.some((x) => x.key === 'hud.reject.gold');
  return (
    <div class="h-tags">
      <Tooltip tip={t('hud.top.incomeTip')}>
        <div class={`h-tag h-tag--gold${short ? ' h-tag--short' : ''}`} tabIndex={0} role="group" aria-label={`${t('hud.top.gold', { gold: num(v.gold) })}, ${t('hud.top.income', { n: num(v.income) })}`} data-tip="gold">
          <Icon name="gold" size={1.7} /><strong class="num" data-testid="gold">{num(v.gold)}</strong><small class="num">{t('hud.top.income', { n: num(v.income) })}</small>
        </div>
      </Tooltip>
      <button type="button" class="h-tag" onClick={() => hud.openDrawer('heroes')} aria-label={t('hud.top.heroes', { n: v.heroes })} title={t('hud.top.heroes', { n: v.heroes })}>
        <Icon name="heroes" size={1.6} /><strong class="num">{v.heroes}</strong>
        {v.dead > 0 && <span class="h-tag__dead"><Icon name="skull" size={1.1} /><span class="num">{v.dead}</span></span>}
      </button>
      <button type="button" class="h-tag" onClick={() => hud.show(v.palaceId)} aria-label={`${t('hud.top.palace', { n: v.palace })}. ${t('hud.top.palaceTip')}`} title={t('hud.top.palaceTip')}>
        <SpriteImg id={`ui/emblem_${v.race}`} team={v.hex} size={1.7} /><strong>{t('hud.top.palaceShort', { n: v.palace })}</strong>
      </button>
      {!hud.compact.value && <TreasureTag />}
    </div>
  );
}

export function ClockTags({ canSpeed, onMenu }: { canSpeed: boolean; onMenu: () => void }): JSX.Element {
  const hud = useHud();
  const { session } = hud;
  const time = useSim((sim) => clock(sim.state.tick));
  const siege = useSim((sim) => Math.round((siegeFervor(sim.state.tick) - 1) * 100));
  const kings = useSim((sim) => sim.state.players.map((p) => ({ hex: teamHex(sim, p.slot), alive: p.alive })));
  const speed = session.speed.value;
  const alive = kings.filter((k) => k.alive).length;
  return (
    <div class="h-tags h-tags--right">
      {hud.chat && <ChatTag box={hud.chat} />}
      <button type="button" class="h-tag h-kings" onClick={() => hud.openDrawer('kingdoms')} aria-expanded={hud.drawer.value === 'kingdoms'}
        aria-label={`${t('hud.top.kingdoms')}. ${t('hud.top.kingdomsLeft', { n: alive, total: kings.length })}`} title={t('hud.top.kingdoms')}>
        {kings.map((k, i) => <span key={i} class={`h-pennant${k.alive ? '' : ' h-pennant--down'}`} style={{ background: k.hex }} />)}
      </button>
      {siege > 0 && (
        <Tooltip tip={t('hud.top.siegeTip', { n: siege, max: Math.round((RULES.siegeMax - 1) * 100) })}>
          <div class="h-siege tag tag-seal num" tabIndex={0} data-testid="siege">{t('hud.top.siege', { n: siege })}</div></Tooltip>
      )}
      <div class="h-tag h-clock" title={t('hud.top.clock')}><strong class="num" role="timer" aria-label={t('hud.top.clock')}>{time}</strong>
        {canSpeed ? (
          <button type="button" class="h-speed" onClick={() => { session.speed.value = nextSpeed(speed, 1, true); }} title={t('hud.top.speed', { n: speedText(speed) })} aria-label={t('hud.top.speed', { n: speedText(speed) })}>×{speedText(speed)}</button>
        ) : speed !== 1 && <span class="h-speed h-speed--fixed">×{speedText(speed)}</span>}
      </div>
      <button type="button" class="h-tag h-tag--menu" onClick={onMenu} aria-label={t('hud.top.menu')} title={t('hud.top.menu')} data-testid="menu">
        {session.paused.value ? <Glyph name="play" /> : <HudGlyph name="pause" />}
      </button>
    </div>
  );
}
/** 1,5 en français, 1.5 en anglais. */
export const speedText = (n: number): string => (Number.isInteger(n) ? String(n) : t('hud.speed.half'));
