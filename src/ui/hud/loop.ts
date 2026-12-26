/** Branche une vue sur une session : chargement, boucle d'images, son, relevés de l'UI. Sans Preact, donc facile à arrêter proprement. */
import { effect, signal, untracked, type Signal } from '@preact/signals';
import type { GameSession, GameView } from '../../game/contracts.ts';
import { spriteUrl } from '../../assets/url.ts';
import { t } from '../../i18n/index.ts';
import { BUILD_MENU, HEROES_BY_RACE, RESEARCH, TITANS, buildingId } from '../../sim/content/index.ts';
import type { SimEvent } from '../../sim/types.ts';
import { expose } from '../debug.ts';
import { settings, type Quality } from '../store.ts';
import type { NewsDesk } from './Banners.tsx';
import { itemName, teamHex, unitLabel } from './names.ts';
import type { HudState } from './state.ts';

export interface ViewOptions { quality: Quality; onProgress: (p: number) => void }
export type LoadView = (container: HTMLElement, session: GameSession, opts: ViewOptions) => Promise<GameView> | GameView;
interface Audio { dispose(): void }

/** Le rendu et le son sont des morceaux séparés, chargés seulement à l'ouverture d'une partie. */
const defaultView: LoadView = async (container, session, opts) => (await import('../../render/view.ts')).createGameView(container, session, opts);
async function startAudio(hud: HudState, view: GameView): Promise<Audio | null> {
  try {
    const m = await import('../../audio/index.ts');
    // Les répliques sont affichées par le HUD : il pilote aussi la voix, pour qu'elles disent la même chose.
    m.audio.voicedByUi = true;
    const game = m.createGameAudio(hud.session, view);
    hud.audio = m.audio;
    hud.story.voice((l) => m.audio.line(l.key), () => m.audio.stopVoice());
    return { dispose: () => { hud.audio = null; hud.story.speak = hud.story.hush = null; game.dispose(); } };
  } catch (e) {
    // Le son est un plus : son échec ne doit jamais empêcher de jouer.
    console.warn('audio indisponible', e);
    return null;
  }
}

export type Phase = 'loading' | 'ready' | 'viewError' | 'loopError';

export class Stage {
  readonly phase: Signal<Phase> = signal<Phase>('loading');
  readonly progress: Signal<number> = signal(0);
  private stopped = false;
  private raf = 0;
  private readonly undo: (() => void)[] = [];
  private readonly hud: HudState;
  private readonly desk: NewsDesk;
  /** Pertes de bâtiments déjà annoncées. */
  private losses: number;
  constructor(hud: HudState, desk: NewsDesk) { this.hud = hud; this.desk = desk; this.losses = hud.sim.player(hud.slot).stats.buildingsLost; }

  async start(container: HTMLElement, load: LoadView = defaultView): Promise<void> {
    const { hud, desk } = this;
    const { session } = hud;
    this.phase.value = 'loading'; this.progress.value = 0;
    let view: GameView;
    try {
      view = await load(container, session, { quality: settings.quality.peek(), onProgress: (p) => { if (!this.stopped) this.progress.value = Math.max(this.progress.peek(), Math.min(1, p)); } });
    } catch (e) {
      console.error(e);
      if (!this.stopped) this.phase.value = 'viewError';
      return;
    }
    if (this.stopped) { view.dispose(); return; }
    this.undo.push(() => { hud.view.value = null; view.dispose(); });
    view.resize();
    hud.view.value = view;
    expose({ view });
    this.progress.value = 1;
    this.phase.value = 'ready';

    let box = container.getBoundingClientRect();
    const watch = new ResizeObserver(() => { box = container.getBoundingClientRect(); view.resize(); });
    watch.observe(container);
    this.undo.push(() => watch.disconnect());
    this.undo.push(session.onEvents((list) => { this.events(list); }));
    // Relevé de l'UI, ~5 fois par seconde. `untracked` : ce relevé lit et écrit beaucoup d'autres signaux.
    this.undo.push(effect(() => { void session.uiTick.value; untracked(() => { const now = performance.now(); hud.tick(now); desk.tick(now); }); }));
    this.undo.push(effect(() => { view.setQuality(settings.quality.value); }));
    this.undo.push(effect(() => { view.setResolution(settings.autoRes.value, settings.resolution.value); }));

    // En campagne, le dialogue d'ouverture tient lieu de mot d'accueil.
    if (session.sim.state.tick < 50 && !session.sim.state.scenario && !session.spectating.peek()) {
      const hello = window.setTimeout(() => hud.queue.push({ kind: 'welcome', x: -1, y: -1, ref: '' }, performance.now()), 1400);
      this.undo.push(() => clearTimeout(hello));
    }

    let last = performance.now();
    const frame = (now: number): void => {
      if (this.stopped) return;
      this.raf = requestAnimationFrame(frame);
      const dt = Math.max(0, now - last);
      last = now;
      try {
        const alpha = session.advance(dt);
        hud.frame(dt, alpha, box.width, box.height);
        view.frame(dt, alpha);
      } catch (e) {
        // Une exception par image gèlerait le navigateur : on s'arrête et on le dit.
        console.error(e);
        cancelAnimationFrame(this.raf);
        this.phase.value = 'loopError';
      }
    };
    this.raf = requestAnimationFrame(frame);

    void this.warmImages();
    const audio = await startAudio(hud, view);
    if (this.stopped) audio?.dispose(); else if (audio) this.undo.push(() => audio.dispose());
  }

  /** Prépare une à une les images des tiroirs, pour que la première ouverture ne montre pas des cases vides. */
  private async warmImages(): Promise<void> {
    const { sim, slot } = this.hud;
    const race = sim.player(slot).race, hex = teamHex(sim, slot);
    const ids = [...BUILD_MENU.map((role) => `b/${buildingId(race, role)}_1`), ...[...HEROES_BY_RACE[race], TITANS[race]].map((u) => `p/${u}`), ...Object.keys(RESEARCH).filter((r) => !RESEARCH[r]!.unit).map((r) => `i/research_${r}`)];
    await new Promise((r) => { setTimeout(r, 1200); });
    for (const id of ids) {
      if (this.stopped) return;
      await spriteUrl(id, hex).catch(() => '');
    }
  }

  private events(list: readonly SimEvent[]): void {
    const { hud, desk } = this;
    const me = hud.slot, now = performance.now();
    const watching = hud.session.spectating.peek();
    hud.story.events(list, now);
    if (!watching) hud.treasury.events(list, me);
    for (const e of list) {
      if (e.t === 'alert' && e.slot === me && !watching) hud.queue.push(e, now);
      else if (e.t === 'buildingDestroyed' && e.owner === me && !watching && this.isLoss()) { hud.queue.push({ kind: 'buildingLost', x: e.x, y: e.y, ref: e.type }, now); hud.play('alert.bad'); }
      else if (e.t === 'rejected' && e.slot === me) hud.toast(`hud.reject.${e.reason}`, 'bad', undefined, true); // le son est déjà joué par l'audio
      else if (e.t === 'ping' && (e.slot === me || hud.sim.isAlly(me, e.slot))) { hud.pings.push({ x: e.x, y: e.y, slot: e.slot, at: now }); hud.queue.last = { x: e.x, y: e.y }; }
      else if ((e.t === 'itemGiven' || e.t === 'itemReturned') && !watching) this.found(e);
      else if ((e.t === 'masteryReady' || e.t === 'mastered') && !watching) this.mastery(e);
      else if (e.t === 'buildingPlaced' && e.owner === me && hud.sim.building(e.id)?.progress === 0) hud.placed(e.id);
    }
    desk.events(list, now);
  }

  /** Un objet change de mains sans que le joueur l'ait demandé : ramassé par un des siens, rendu par le pigeon, ou pris sous ses yeux. */
  private found(e: Extract<SimEvent, { t: 'itemGiven' | 'itemReturned' }>): void {
    const { hud } = this, item = itemName(e.item);
    if (e.t === 'itemReturned') { if (e.slot === hud.slot) hud.toast('hud.item.back', 'good', { item }); return; }
    const u = hud.sim.unit(e.hero);
    if (e.slot === hud.slot && hud.treasury.sent === e.item) hud.treasury.sent = null;
    else if (u && e.slot === hud.slot) hud.toast('hud.item.picked', 'good', { hero: unitLabel(u), item });
    else if (u && !hud.sim.isAlly(e.slot, hud.slot) && hud.sim.isVisible(hud.team, u.x, u.y)) hud.toast('hud.item.taken', 'bad', { name: hud.sim.player(e.slot).name, item });
  }

  /** Un héros attend un choix ; ou il a fini par choisir lui-même. */
  private mastery(e: Extract<SimEvent, { t: 'masteryReady' | 'mastered' }>): void {
    const { hud } = this, u = hud.sim.unit(e.id);
    if (!u || u.owner !== hud.slot) return;
    if (e.t === 'masteryReady') hud.toast('hud.mastery.ready', 'good', { hero: unitLabel(u) });
    else hud.toast('hud.mastery.done', 'good', { hero: unitLabel(u), ability: t(`ability.${e.ability}.name`) });
  }

  /** Une démolition voulue fait le même bruit qu'une perte ; seules les pertes entrent dans les statistiques. */
  private isLoss(): boolean {
    const p = this.hud.sim.player(this.hud.slot);
    if (!p.alive || this.losses >= p.stats.buildingsLost) return false;
    this.losses++;
    return true;
  }

  stop(): void {
    this.stopped = true;
    cancelAnimationFrame(this.raf);
    // Dans l'ordre inverse : l'audio et les abonnés avant la vue qu'ils utilisent.
    for (const u of this.undo.reverse()) u();
    this.undo.length = 0;
  }
}
