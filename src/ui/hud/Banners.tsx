/** Bandeaux : pause, réseau, joueur remplacé par l'IA, spectateur, élimination, suivi d'un héros. */
import { signal, type Signal } from '@preact/signals';
import type { JSX } from 'preact';
import { t } from '../../i18n/index.ts';
import type { GameSession } from '../../game/contracts.ts';
import { RULES, siegeFervor } from '../../sim/content/index.ts';
import type { SimEvent } from '../../sim/types.ts';
import { Button } from '../kit/index.ts';
import { entityLabel } from './names.ts';
import { useHud, useSim } from './state.ts';

export interface News { id: number; key: string; vars: Record<string, string | number>; tone: 'night' | 'seal' | 'moss'; until: number }

/** Suit ce qui arrive aux royaumes, hors alertes du conseiller. */
export class NewsDesk {
  readonly items: Signal<readonly News[]> = signal<readonly News[]>([]);
  private away: boolean[] | null = null;
  private next = 1;
  private sudden = false;
  /** Ferveur de siège déjà connue ; null avant le premier relevé (une partie reprise ne la réannonce pas). */
  private siege: boolean | null = null;
  private readonly session: GameSession;
  constructor(session: GameSession) { this.session = session; }

  private say(key: string, tone: News['tone'], vars: News['vars'], now: number, ms = 6000): void {
    this.items.value = [...this.items.peek(), { id: this.next++, key, vars, tone, until: now + ms }].slice(-3);
  }
  events(list: readonly SimEvent[], now: number): void {
    for (const e of list) if (e.t === 'eliminated' && e.slot !== this.session.localSlot) this.say('hud.banner.eliminated', 'seal', { name: this.session.sim.player(e.slot).name }, now);
  }
  tick(now: number): void {
    const st = this.session.sim.state;
    const me = this.session.localSlot;
    const away = st.players.map((p) => p.alive && p.bot !== null && st.config.players[p.slot]?.bot === null);
    // Au premier relevé on ne fait que retenir : revenir en cours de partie ne doit pas tout annoncer.
    if (this.away) {
      away.forEach((a, slot) => {
        const p = st.players[slot]!;
        if (a === this.away![slot] || !p.alive || slot === me) return;
        this.say(a ? 'hud.banner.takenOver' : 'hud.banner.back', a ? 'night' : 'moss', { name: p.name }, now);
      });
    }
    this.away = away;
    const siege = siegeFervor(st.tick) > 1;
    if (siege && this.siege === false) this.say('hud.banner.siege', 'seal', {}, now, 12000);
    this.siege = siege;
    if (!this.sudden && st.tick >= RULES.suddenDeathTick) { this.sudden = true; this.say('hud.banner.suddenDeath', 'seal', {}, now, 12000); }
    if (this.items.peek().some((n) => n.until <= now)) this.items.value = this.items.peek().filter((n) => n.until > now);
  }
}

export function Banners({ desk, onResults, onLeave }: { desk: NewsDesk; onResults: (() => void) | null; onLeave: () => void }): JSX.Element {
  const hud = useHud();
  const { session } = hud;
  const net = session.net.value;
  const selfAway = useSim((sim, h) => { const p = sim.player(h.slot); return p.alive && p.bot !== null && sim.state.config.players[h.slot]?.bot === null; });
  const follow = hud.follow.value;
  const followed = useSim((sim) => (follow === null ? '' : entityLabel(sim, follow)), [follow]);
  // La fiche du héros suivi porte déjà le bouton « Ne plus suivre ».
  const sheet = hud.selection.value !== null;
  const over = session.result.value !== null;
  // En réseau, une pause sans auteur est automatique : on attend quelqu'un, personne ne peut « reprendre » à sa place.
  const waited = session.waitingFor?.value ?? [], pauser = session.pausedBy?.value ?? '';
  const paused = session.paused.value && !over && (net === 'solo' || pauser !== '');
  const behind = session.behind?.value ?? 0;
  const names = waited.join(', ');
  return (
    <div class="h-banners" aria-live="polite">
      {paused && !hud.menu.value && !hud.story.now.value?.hold && (
        <div class="h-banner sheet-night h-banner--pause" data-testid="paused"><strong>{t('hud.banner.paused')}</strong>{pauser && <span>{t('hud.banner.pausedBy', { name: pauser })}</span>}<Button tone="gold" size="s" icon="play" onClick={() => { session.paused.value = false; }}>{t('hud.banner.resume')}</Button></div>
      )}
      {net === 'reconnecting' && <div class="h-banner tag tag-seal"><i class="h-wait" />{t('hud.banner.reconnecting')}</div>}
      {!over && net !== 'reconnecting' && names !== '' && <div class="h-banner tag tag-night" data-testid="waiting"><i class="h-wait" /><span>{t('hud.banner.waitingFor', { names })} {hud.sim.state.tick > 0 && <small>{t('hud.banner.waitingWhy')}</small>}</span></div>}
      {!over && net === 'waiting' && names === '' && <div class="h-banner h-banner--late tag tag-night"><i class="h-wait" />{t('hud.banner.waiting')}</div>}
      {!over && behind > 0 && <div class="h-banner tag tag-night" data-testid="behind"><i class="h-wait" />{t('hud.banner.behind', { n: behind })}</div>}
      {selfAway && <div class="h-banner tag tag-night">{t('hud.banner.selfAway')}</div>}
      {over && onResults && <div class="h-banner sheet-night"><Button tone="gold" size="s" onClick={onResults}>{t('hud.end.show')}</Button></div>}
      {!over && session.spectating.value && (
        <div class="h-banner sheet-night"><span>{t('hud.banner.spectator')}</span><Button size="s" icon="door" onClick={onLeave}>{t('hud.banner.leave')}</Button></div>
      )}
      {followed && !sheet && <button type="button" class="h-banner h-banner--follow tag" onClick={() => { hud.follow.value = null; }} title={t('hud.hero.unfollow')}>{t('hud.banner.following', { name: followed })}</button>}
      {desk.items.value.map((n) => <div key={n.id} class={`h-banner tag tag-${n.tone}`}>{t(n.key, n.vars)}</div>)}
    </div>
  );
}
