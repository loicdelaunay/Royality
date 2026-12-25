/** Une partie en cours : relie la simulation, la source de tours (solo ou réseau) et les abonnés (rendu, UI, audio). */
import { computed, signal, type Signal } from '@preact/signals';
import type { ISim } from '../sim/api.ts';
import { createSim, createSimFromSnapshot } from '../sim/sim.ts';
import { TICKS_PER_SECOND, TICKS_PER_TURN, type Command, type MatchConfig, type SimEvent, type Slot, type Turn } from '../sim/types.ts';
import type { MatchStart, NetTurnSource } from '../net/api.ts';
import { createTicker, type Ticker } from '../net/ticker.ts';
import type { GameSession, NetStatus, TurnSource } from './contracts.ts';

const TICK_MS = 1000 / TICKS_PER_SECOND;
const UI_EVERY_MS = 200;
/** Temps de calcul accordé à chaque image : assez court pour que l'écran reste fluide pendant un rattrapage, sans affamer un appareil lent. */
const frameBudget = (dt: number): number => Math.max(24, Math.min(90, dt * 0.35));
/** Onglet caché : cadence du minuteur, et temps de calcul par battement (personne ne regarde). */
const HIDDEN_EVERY_MS = 100, HIDDEN_BUDGET_MS = 200;
/** Tours de retard au-delà desquels on rattrape à fond. */
const FAR = 30;

/** Solo : un tour est toujours prêt, avec les ordres émis depuis le précédent. */
class LocalTurns implements TurnSource {
  readonly selfPaced = true;
  private n: number;
  private pending: Command[] = [];
  private readonly slot: Slot;
  constructor(slot: Slot, first: number) { this.slot = slot; this.n = first; }
  submit(cmd: Command): void { this.pending.push(cmd); }
  next(): Turn {
    const cmds = this.pending.map((cmd) => ({ slot: this.slot, cmd }));
    this.pending = [];
    return { n: this.n++, cmds };
  }
  backlog(): number { return 0; }
  dispose(): void { this.pending = []; }
}

class Session implements GameSession {
  sim: ISim;
  readonly localSlot: Slot;
  readonly speed: Signal<number> = signal(1);
  readonly paused: Signal<boolean> = signal(false);
  readonly uiTick = signal(0);
  readonly result = signal<null | { winner: number; won: boolean }>(null);
  readonly spectating;
  readonly net;
  readonly waitingFor?: NetTurnSource['waitingFor'];
  readonly pausedBy?: NetTurnSource['pausedBy'];
  readonly behind = signal(0);
  private readonly alive = signal(true);
  private readonly source: TurnSource;
  private readonly netSource: NetTurnSource | null;
  private readonly subs = new Set<(e: readonly SimEvent[]) => void>();
  private acc = 0;
  private uiAcc = 0;
  /** Ticks restants à jouer du tour courant. */
  private left = 0;
  private turn: Turn | null = null;
  private fresh = false;
  private readonly undo: (() => void)[] = [];

  constructor(sim: ISim, localSlot: Slot, source: TurnSource, netSource: NetTurnSource | null) {
    this.sim = sim;
    this.localSlot = localSlot;
    this.source = source;
    this.netSource = netSource;
    this.spectating = computed(() => !this.alive.value);
    this.net = computed<NetStatus>(() => netSource?.net.value ?? 'solo');
    this.alive.value = sim.player(localSlot).alive;
    if (netSource) {
      if (netSource.waitingFor) this.waitingFor = netSource.waitingFor;
      if (netSource.pausedBy) this.pausedBy = netSource.pausedBy;
      // En réseau, vitesse et pause sont décidées par l'hôte : les signaux locaux reflètent la source et lui transmettent les demandes.
      let echo = false;
      this.undo.push(netSource.speed.subscribe((v) => { echo = true; this.speed.value = v; echo = false; }));
      this.undo.push(netSource.paused.subscribe((v) => { echo = true; this.paused.value = v; echo = false; }));
      this.undo.push(this.speed.subscribe((v) => { if (!echo && v !== netSource.speed.peek()) netSource.setSpeed(v); }));
      this.undo.push(this.paused.subscribe((v) => { if (!echo && v !== netSource.paused.peek()) netSource.setPaused(v); }));
      netSource.onResync((snap) => {
        this.sim = createSimFromSnapshot(snap);
        this.left = 0; this.turn = null; this.acc = 0;
        this.judge();
        this.uiTick.value++;
      });
    }
    this.undo.push(this.watchVisibility());
  }

  /**
   * Onglet caché : le navigateur ne dessine plus et personne n'appelle `advance`. En réseau, un minuteur prend le relais,
   * pour revenir au présent et parce que l'hôte doit rester à jour ; en solo, la partie se met en pause et y reste au retour.
   */
  private watchVisibility(): () => void {
    if (typeof document === 'undefined') return () => undefined;
    let ticker: Ticker | null = null;
    const stop = (): void => { ticker?.stop(); ticker = null; };
    const change = (): void => {
      if (!document.hidden) { stop(); return; }
      if (this.source.selfPaced) { if (!this.result.peek()) this.paused.value = true; return; }
      let at = performance.now();
      ticker ??= createTicker(() => {
        const now = performance.now();
        try { this.catchUp(now - at); } catch (e) { console.error(e); stop(); }
        at = now;
      }, HIDDEN_EVERY_MS);
    };
    document.addEventListener('visibilitychange', change);
    change();
    return () => { document.removeEventListener('visibilitychange', change); stop(); };
  }
  /** Avance d'un battement, puis tant qu'il reste du retard et du temps : un minuteur bridé par le navigateur ne suffit pas à suivre. */
  private catchUp(dtMs: number): void {
    const end = performance.now() + HIDDEN_BUDGET_MS;
    let before = -1;
    this.advance(dtMs);
    while (this.source.backlog() > 3 && this.sim.state.tick !== before && performance.now() < end) { before = this.sim.state.tick; this.advance(250); }
  }

  send(cmd: Command): void {
    if (this.result.peek() || (!this.alive.peek() && cmd.t !== 'ping')) return;
    this.source.submit(cmd);
  }
  onEvents(cb: (events: readonly SimEvent[]) => void): () => void {
    this.subs.add(cb);
    return () => { this.subs.delete(cb); };
  }

  advance(dtMs: number): number {
    const dt = Math.min(dtMs, 250);
    this.uiAcc += dt;
    if (this.uiAcc >= UI_EVERY_MS) { this.uiAcc = 0; this.measure(); this.uiTick.value++; }
    if (this.paused.peek() && this.source.selfPaced) return this.acc / TICK_MS;
    let rate = this.speed.peek();
    if (!this.source.selfPaced) {
      // Retard sur l'hôte : on accélère progressivement ; très en retard (retour d'onglet), on rattrape à fond.
      const late = this.source.backlog();
      if (late > FAR) rate = 40; else if (late > 3) rate *= 1.5; else if (late > 1) rate *= 1.1;
    }
    this.acc += dt * rate;
    const t0 = performance.now(), budget = frameBudget(dt);
    while (this.acc >= TICK_MS) {
      if (!this.runTick()) { this.acc = TICK_MS; break; }
      this.acc -= TICK_MS;
      if (performance.now() - t0 > budget) { this.acc = Math.min(this.acc, TICK_MS); break; }
    }
    return Math.min(1, this.acc / TICK_MS);
  }

  private measure(): void {
    if (this.source.selfPaced) return;
    const late = this.source.backlog();
    // On ne l'annonce que pour un vrai retard, et jusqu'à ce qu'il soit vraiment comblé.
    this.behind.value = late > FAR || (this.behind.peek() > 0 && late > 3) ? Math.max(1, Math.round(late * TICKS_PER_TURN / TICKS_PER_SECOND)) : 0;
  }

  private runTick(): boolean {
    if (this.left === 0) {
      const turn = this.source.next();
      if (!turn) return false;
      this.turn = turn; this.left = TICKS_PER_TURN; this.fresh = true;
    }
    this.sim.step(this.fresh && this.turn ? this.turn.cmds : []);
    this.fresh = false;
    this.left--;
    const events = this.sim.drainEvents();
    if (events.length) for (const cb of [...this.subs]) cb(events);
    if (this.left === 0 && this.turn) this.source.onTurnDone?.(this.turn, this.sim);
    this.judge();
    return true;
  }
  /** Vivant, éliminé, partie finie : la sim fait foi, même quand une resynchronisation dément ce que l'appareil avait cru voir. */
  private judge(): void {
    const { winner, players } = this.sim.state, me = players[this.localSlot]!, shown = this.result.peek();
    this.alive.value = me.alive;
    if ((shown?.winner ?? -1) === winner) return;
    this.result.value = winner === -1 ? null : { winner, won: winner === me.team };
    this.uiTick.value++;
  }

  save(): string {
    return JSON.stringify({ v: 1, slot: this.localSlot, sim: this.sim.snapshot() });
  }
  dispose(): void {
    this.subs.clear();
    for (const u of this.undo) u();
    this.source.dispose();
    this.netSource?.dispose();
  }
}

export function startSolo(config: MatchConfig, localSlot: Slot): GameSession {
  return new Session(createSim(config), localSlot, new LocalTurns(localSlot, 0), null);
}
export function resumeSolo(save: string): GameSession {
  const data = JSON.parse(save) as { v: number; slot: Slot; sim: string };
  if (data.v !== 1) throw new Error('sauvegarde incompatible');
  const sim = createSimFromSnapshot(data.sim);
  return new Session(sim, data.slot, new LocalTurns(data.slot, Math.floor(sim.state.tick / TICKS_PER_TURN)), null);
}
export function startNet(m: MatchStart): GameSession {
  const sim = m.snapshot ? createSimFromSnapshot(m.snapshot) : createSim(m.config);
  return new Session(sim, m.localSlot, m.source, m.source);
}
