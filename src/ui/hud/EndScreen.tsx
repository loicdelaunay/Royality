/** Rideau final : verdict, mot du conseiller, courbe et bilan de chaque royaume. */
import type { JSX } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { t, tn } from '../../i18n/index.ts';
import type { PlayerStats } from '../../sim/types.ts';
import { Button, Icon, SpriteImg, Tabs, TabPanel } from '../kit/index.ts';
import { Chart, type Series } from './Chart.tsx';
import { ChatTag } from './Chat.tsx';
import { clock, num } from './format.ts';
import { teamHex } from './names.ts';
import { useHud } from './state.ts';

const COLS: readonly [key: string, read: (s: PlayerStats) => number][] = [
  ['goldEarned', (s) => s.goldEarned], ['recruited', (s) => s.heroesRecruited], ['lost', (s) => s.heroesLost], ['kills', (s) => s.unitsKilled],
  ['razed', (s) => s.buildingsRazed], ['flags', (s) => s.flagsPaid], ['spells', (s) => s.spellsCast],
];

export function EndScreen({ onWatch, onExit, onRestart }: { onWatch: () => void; onExit: () => void; onRestart?: () => void }): JSX.Element | null {
  const hud = useHud();
  const res = hud.session.result.value;
  const [metric, setMetric] = useState<'gold' | 'power'>('gold');
  const { sim } = hud;
  const solo = hud.session.net.value === 'solo';
  const st = sim.state;
  const me = sim.player(hud.slot);
  const mood = res?.won ? 'victory' : 'defeat';
  const line = useMemo(() => st.tick, []);
  useEffect(() => {
    if (!res) return;
    // Après la fanfare. Revenir au bilan ne refait pas parler le conseiller.
    const timer = window.setTimeout(() => { if (!hud.farewell) { hud.farewell = true; hud.audio?.voice(me.race, mood, line); } }, 2600);
    return () => clearTimeout(timer);
  }, []);
  if (!res) return null;
  const draw = res.winner < 0;
  const allied = st.players.some((p) => p.slot !== me.slot && p.team === me.team);
  const lasted = clock(!res.won && me.eliminatedAt >= 0 ? me.eliminatedAt : st.tick);
  const sub = t(draw ? 'hud.end.drawSub' : res.won ? (allied ? 'hud.end.teamSub' : 'hud.end.victorySub') : 'hud.end.defeatSub', { t: lasted });
  const series: Series[] = st.players.map((p) => ({ slot: p.slot, name: p.name, hex: teamHex(sim, p.slot), points: p.stats.timeline.map((x) => x[metric === 'gold' ? 0 : 1]) }));
  const rows = [...st.players].sort((a, b) => Number(b.team === res.winner) - Number(a.team === res.winner) || a.slot - b.slot);
  const tabs = [{ id: 'gold' as const, label: t('hud.end.gold') }, { id: 'power' as const, label: t('hud.end.power') }];
  return (
    <div class={`h-end h-end--${mood}`} role="dialog" aria-modal="true" aria-label={t(draw ? 'hud.end.draw' : `hud.end.${mood}`)} data-testid="end">
      <SpriteImg id={`s/${mood}`} class="h-end__scene" />
      <div class="h-end__sheet sheet">
        <header class="h-end__head">
          <SpriteImg id={`p/${me.race}_advisor`} team={teamHex(sim, me.slot)} class="h-end__advisor" />
          <div><h1>{t(draw ? 'hud.end.draw' : `hud.end.${mood}`)}</h1><p>{sub}</p><q>{tn(`advisor.${me.race}.${mood}`, line)}</q></div>
        </header>
        <div class="h-end__body scroll">
          <section><h2>{t('hud.end.chart')}</h2>
            <Tabs tabs={tabs} value={metric} onChange={setMetric} label={t('hud.end.chart')} idBase="h-end" />
            <TabPanel idBase="h-end" value={metric}><Chart series={series} label={`${t('hud.end.chart')}\u00a0: ${t(`hud.end.${metric}`)}`} /></TabPanel></section>
          <section><h2>{t('hud.end.stats')}</h2>
            <div class="h-end__table scroll" tabIndex={0}><table>
              <thead><tr><th scope="col">{t('hud.end.kingdom')}</th>{COLS.map(([k]) => <th key={k} scope="col">{t(`hud.end.${k}`)}</th>)}</tr></thead>
              <tbody>{rows.map((p) => (
                <tr key={p.slot} class={p.slot === me.slot ? 'h-end__me' : ''}>
                  <th scope="row"><i class="h-dot" style={{ background: teamHex(sim, p.slot) }} />{p.name}{p.team === res.winner && <Icon name="star" size={1.2} alt={t('hud.end.winner')} />}</th>
                  {COLS.map(([k, read]) => <td key={k} class="num">{num(read(p.stats))}</td>)}</tr>))}</tbody></table></div></section>
        </div>
        <footer class="h-end__foot">
          <Button onClick={onWatch} icon="map">{t('hud.end.watch')}</Button>
          {hud.chat && <ChatTag box={hud.chat} label />}
          <Button onClick={onExit} icon="door" {...(solo ? {} : { tone: 'gold', size: 'l', autoFocus: true })}>{t(solo ? 'hud.end.quit' : 'hud.end.lobby')}</Button>
          {onRestart && <Button tone="gold" size="l" onClick={onRestart} icon="refresh" autoFocus>{t('hud.end.rematch')}</Button>}
        </footer>
      </div>
    </div>
  );
}
