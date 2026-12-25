/** Rôle d'hôte pendant une partie : ferme les tours sans jamais attendre, valide les ordres, surveille les absents. */
import type { BotConfig, Command, PlayerCommand, Slot, Turn } from '../sim/types.ts';
import type { PeerId, PeerMsg, RoomVisibility } from './protocol.ts';
import type { Mesh } from './mesh.ts';
import type { NetTimings } from './timings.ts';
import type { TurnLog } from './turnlog.ts';

/** Ce que les rôles (hôte, élection) voient de la partie. Implémenté par MatchNet. */
export interface MatchCore {
  readonly matchId: string;
  readonly peers: readonly (PeerId | null)[];
  readonly names: readonly string[];
  readonly me: PeerId;
  readonly mesh: Mesh;
  readonly tm: NetTimings;
  readonly log: TurnLog;
  readonly visibility: RoomVisibility;
  /** Royaumes humains actuellement confiés à l'IA. */
  readonly botted: ReadonlySet<Slot>;
  /** Joueurs partis pour de bon. */
  readonly left: ReadonlySet<PeerId>;
  /** acks[slot] = dernier ordre pris en compte. */
  readonly acks: number[];
  readonly finishedAt: number;
  readonly ready: boolean;
  readonly executed: number;
  alive(slot: Slot): boolean;
  hidden(): boolean;
  hashAt(tick: number): number | undefined;
  readonly lastHashTick: number;
  append(turn: Turn): void;
  /** Vitesse et pause décidées ici, à afficher localement. */
  show(s: Extract<PeerMsg, { t: 'speed' }>): void;
  resync(peer: PeerId): void;
}

export const SUBSTITUTE: BotConfig = { level: 2, temperament: 'balanced' };
const MAX_CMDS_PER_TURN = 200;
/** Ordres par joueur : réserve et recharge par seconde. */
const CMD_BURST = 60, CMD_RATE = 25;
const PUBLIC_PAUSES = 2, PUBLIC_PAUSE_MS = 30_000;
const AUTO_PAUSES = 3, AUTO_PAUSE_BUDGET_MS = 40_000;
/** Une fois la partie gagnée, on laisse tourner le temps du spectacle. */
const EPILOGUE_MS = 15_000;
const SPEEDS = [1, 1.5, 2, 3];

interface Seat {
  slot: Slot; peer: PeerId; name: string;
  turn: number; hidden: boolean; ready: boolean;
  statusAt: number;
  absentAt: number;              // 0 = présent
  /** Doit être joué par l'IA ; l'ordre setBot part au prochain tour. */
  away: boolean;
  autoPauses: number; autoPauseMs: number;
  pauses: number; asks: number; askedAt: number;
  tokens: number; tokensAt: number;
  /** Empreinte en avance sur notre propre sim, comparée plus tard. */
  hash: [number, number] | null;
  hashFloor: number;
}

export class HostRole {
  private readonly core: MatchCore;
  private readonly seats: Seat[];
  private pending: PlayerCommand[] = [];
  private acc = 0;
  private at: number;
  private readonly bornAt: number;
  private open: boolean;
  private isolatedAt = 0;
  private speed: number;
  private pause: { by: string; at: number; slot: Slot } | null;
  private readonly auto = new Map<Slot, number>();
  private shown = '';

  constructor(core: MatchCore, now: number, from: { fresh: boolean; speed: number; pausedBy: string | null; aloneSince: number }) {
    this.core = core;
    this.at = this.bornAt = now;
    this.open = !from.fresh;
    this.speed = from.speed;
    this.isolatedAt = from.aloneSince;
    this.pause = from.pausedBy === null ? null : { by: from.pausedBy, at: now, slot: -1 };
    // Après une relève, l'ancien hôte manque déjà depuis un moment : on ne lui recompte pas tout le délai.
    const heard = (p: PeerId): number => (p === core.me ? now : Math.min(now, Math.max(core.mesh.heardAt(p), now - core.tm.takeoverMs * 0.75)));
    this.seats = core.peers.flatMap((peer, slot): Seat[] => (peer === null ? [] : [{
      slot, peer, name: core.names[slot] ?? '', turn: -1, hidden: false, ready: !from.fresh, statusAt: from.fresh ? now : heard(peer), absentAt: 0, away: core.botted.has(slot),
      autoPauses: 0, autoPauseMs: 0, pauses: 0, asks: 5, askedAt: now, tokens: CMD_BURST, tokensAt: now, hash: null, hashFloor: -1,
    }]));
    this.publish(true);
  }

  private seatOf(peer: PeerId): Seat | undefined { return this.seats.find((s) => s.peer === peer); }
  get isolated(): boolean { return this.isolatedAt > 0; }
  get waiting(): boolean { return !this.open || this.auto.size > 0; }

  // ───────────────────────────── Cadence ─────────────────────────────
  tick(now: number): void {
    // Un minuteur gelé ne doit pas provoquer une rafale de tours au réveil.
    const dt = Math.min(1000, Math.max(0, now - this.at));
    this.at = now;
    const c = this.core;
    if (c.finishedAt) {
      if (this.auto.size) { this.auto.clear(); this.publish(); }
      if (now - c.finishedAt > EPILOGUE_MS) return;
    } else {
      if (this.checkIsolation(now)) { this.publish(); return; }
      this.watch(now, dt);
    }
    if (!this.open && (now - this.bornAt > c.tm.readyMs || this.seats.every((s) => (s.peer === c.me ? c.ready : s.ready) || s.away || c.left.has(s.peer)))) this.open = true;
    if (this.pause && c.visibility === 'public' && now - this.pause.at > PUBLIC_PAUSE_MS) this.pause = null;
    this.publish();
    if (!this.open || this.pause || this.auto.size) { this.acc = 0; return; }
    const step = c.tm.turnMs / this.speed;
    this.acc = Math.min(this.acc + dt, step * 6);
    while (this.acc >= step) { this.acc -= step; this.closeTurn(); }
  }

  private closeTurn(): void {
    const c = this.core;
    const cmds: PlayerCommand[] = [];
    for (const s of this.seats) {
      if (s.away !== c.botted.has(s.slot) && c.alive(s.slot)) cmds.push({ slot: s.slot, cmd: { t: 'setBot', bot: s.away ? { ...SUBSTITUTE } : null } });
    }
    cmds.push(...this.pending.splice(0, MAX_CMDS_PER_TURN));
    const turn: Turn = { n: c.log.last + 1, cmds };
    c.append(turn);
    c.mesh.broadcast({ t: 'turns', turns: [turn], m: c.matchId, ...(cmds.length || turn.n % 10 === 0 ? { acks: [...c.acks] } : {}) });
  }

  // ───────────────────────────── Ordres ─────────────────────────────
  /** L'emplacement vient de l'identité de l'expéditeur, jamais du message. */
  onCmd(from: PeerId, id: number, cmd: Command): void {
    const s = this.seatOf(from), c = this.core;
    if (!s || id <= (c.acks[s.slot] ?? 0)) return;
    c.acks[s.slot] = id;
    const now = Date.now();
    s.tokens = Math.min(CMD_BURST, s.tokens + (now - s.tokensAt) / 1000 * CMD_RATE);
    s.tokensAt = now;
    if (cmd.t === 'setBot' || s.tokens < 1) return;
    s.tokens--;
    this.pending.push({ slot: s.slot, cmd });
  }

  // ───────────────────────────── Présence ─────────────────────────────
  onStatus(from: PeerId, m: Extract<PeerMsg, { t: 'status' }>): void {
    const s = this.seatOf(from);
    if (!s) return;
    s.statusAt = Date.now();
    s.turn = m.turn; s.hidden = m.hidden;
    if (m.ready) s.ready = true;
    if (m.hash) s.hash = m.hash;
    this.compare(s);
  }
  private compare(s: Seat): void {
    const c = this.core;
    if (!s.hash) return;
    const [tick, hash] = s.hash;
    if (tick <= s.hashFloor) { s.hash = null; return; }
    const mine = c.hashAt(tick);
    if (mine === undefined) { if (tick < c.lastHashTick) s.hash = null; return; }
    s.hash = null;
    if (mine !== hash) c.resync(s.peer);
  }
  /** Notre propre empreinte vient d'être calculée : comparer celles qui l'attendaient. */
  hashed(): void { for (const s of this.seats) this.compare(s); }
  /** Un instantané part vers ce joueur : ses empreintes antérieures ne comptent plus. */
  snapshotSent(peer: PeerId, tick: number): void {
    const s = this.seatOf(peer);
    if (s) { s.hash = null; s.hashFloor = tick; this.publish(true, peer); }
  }

  /** Coupé de tous ET du serveur : c'est sans doute nous le problème, on attend avant de jouer contre des IA. */
  private checkIsolation(now: number): boolean {
    const c = this.core;
    const others = this.seats.filter((s) => s.peer !== c.me && !c.left.has(s.peer) && !s.away);
    const alone = others.length > 0 && (!c.mesh.serverUp || c.mesh.orphan) && !others.some((s) => c.mesh.up(s.peer));
    if (!alone) {
      if (this.isolatedAt) { this.isolatedAt = 0; for (const s of this.seats) { s.statusAt = now; s.absentAt = 0; } }
      return false;
    }
    this.isolatedAt ||= now;
    if (now - this.isolatedAt < (c.mesh.orphan ? c.tm.hostLostMs : c.tm.isolatedMs)) return true;
    for (const s of others) s.away = true;
    this.isolatedAt = 0;
    return false;
  }

  private watch(now: number, dt: number): void {
    const c = this.core;
    for (const s of this.seats) {
      const mine = s.peer === c.me, gone = c.left.has(s.peer);
      if (!c.alive(s.slot)) { this.auto.delete(s.slot); s.absentAt = 0; continue; }
      const mute = !mine && now - s.statusAt > c.tm.muteMs;
      const cut = !mine && !c.mesh.up(s.peer);
      const absent = gone || (mine ? c.hidden() : s.hidden || mute || cut);
      if (!absent) {
        s.absentAt = 0;
        this.auto.delete(s.slot);
        // On ne rend la main qu'à un joueur revenu au présent, sinon il commanderait un passé révolu.
        if (s.away && (mine ? c.executed : s.turn) >= c.log.last - 60) s.away = false;
        continue;
      }
      s.absentAt ||= mute || cut ? s.statusAt : now;
      const since = now - s.absentAt;
      if (s.away) continue;
      if (gone || since >= c.tm.takeoverMs) { s.away = true; this.auto.delete(s.slot); continue; }
      if (this.auto.has(s.slot)) {
        s.autoPauseMs += dt;
        if (s.autoPauseMs > AUTO_PAUSE_BUDGET_MS) this.auto.delete(s.slot);
      } else if (since >= c.tm.autoPauseMs && this.open && s.autoPauses < AUTO_PAUSES && s.autoPauseMs < AUTO_PAUSE_BUDGET_MS) {
        s.autoPauses++;
        this.auto.set(s.slot, now);
      }
    }
  }
  /** Joueurs que la partie attend en ce moment. */
  private awaited(): string[] {
    const c = this.core;
    if (!this.open) return this.seats.filter((s) => !(s.peer === c.me ? c.ready : s.ready) && !s.away && !c.left.has(s.peer)).map((s) => s.name);
    return this.seats.filter((s) => this.auto.has(s.slot)).map((s) => s.name);
  }

  // ───────────────────────────── Vitesse et pause ─────────────────────────────
  setSpeed(v: number): void {
    if (SPEEDS.includes(v)) { this.speed = v; this.publish(); }
  }
  setPaused(on: boolean, slot: Slot): void {
    const s = this.seats.find((o) => o.slot === slot);
    if (!s || on === (this.pause !== null)) return;
    if (on) {
      if (this.core.visibility === 'public' && s.pauses >= PUBLIC_PAUSES) return;
      s.pauses++;
      this.pause = { by: s.name, at: Date.now(), slot };
    } else this.pause = null;
    this.publish();
  }
  onAskPause(from: PeerId, on: boolean): void {
    const s = this.seatOf(from);
    const now = Date.now();
    if (!s || !this.core.alive(s.slot)) return;
    // Au plus cinq bascules d'affilée, puis une par seconde.
    s.asks = Math.min(5, s.asks + (now - s.askedAt) / 1000);
    s.askedAt = now;
    if (s.asks < 1) return;
    s.asks--;
    this.setPaused(on, s.slot);
  }
  /** Annonce vitesse et pause si elles ont changé (ou à un joueur précis, qui revient). */
  publish(force = false, to?: PeerId): void {
    const msg: Extract<PeerMsg, { t: 'speed' }> = {
      t: 'speed', speed: this.speed, paused: this.pause !== null || this.auto.size > 0, by: this.pause?.by ?? '', wait: this.awaited(),
    };
    if (to) { this.core.mesh.send(to, msg); return; }
    const key = JSON.stringify(msg);
    if (!force && key === this.shown) return;
    this.shown = key;
    this.core.show(msg);
    this.core.mesh.sendAll(msg);
  }
}
