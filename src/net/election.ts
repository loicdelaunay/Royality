/**
 * Passage de témoin : le nouvel hôte demande à chacun son dernier tour, se met à jour auprès du plus avancé, puis
 * reprend la numérotation juste après. Tous les journaux viennent du même ancien hôte : ce sont des préfixes d'une même suite.
 */
import type { PeerId } from './protocol.ts';
import type { Mesh } from './mesh.ts';
import type { NetTimings } from './timings.ts';
import type { TurnLog } from './turnlog.ts';
import type { SnapshotFetcher } from './snapshot.ts';

export interface HostTurn { last: number; epoch: number; at: number }
export interface ElectionCtx {
  readonly matchId: string; readonly mesh: Mesh; readonly tm: NetTimings; readonly log: TurnLog; readonly fetcher: SnapshotFetcher;
  /** Joueurs dont on attend une réponse. */
  others(): PeerId[];
  readonly epoch: number;
  /** Notre propre état n'est pas fiable : celui de n'importe quel autre vaut mieux. */
  readonly suspect: boolean;
}
/** Au-delà, un instantané coûte moins cher que rejouer. */
export const MAX_REPLAY = 600;

export class Election {
  readonly replies = new Map<PeerId, HostTurn>();
  /** Pair auprès de qui on se met à jour. */
  source: PeerId | null = null;
  private readonly skipped = new Set<PeerId>();
  private readonly deadline: number;
  private fetchUntil = 0;
  private readonly ctx: ElectionCtx;

  constructor(ctx: ElectionCtx, now: number, early: ReadonlyMap<PeerId, HostTurn>) {
    this.ctx = ctx;
    this.deadline = now + ctx.tm.electMs;
    for (const [p, r] of early) if (now - r.at < 10_000) this.replies.set(p, r);
    ctx.mesh.sendAll({ t: 'claim', m: ctx.matchId, epoch: ctx.epoch + 1, last: ctx.log.last });
  }
  onReply(from: PeerId, r: HostTurn): void { this.replies.set(from, r); }
  get topEpoch(): number { return Math.max(this.ctx.epoch, ...[...this.replies.values()].map((r) => r.epoch)); }

  /** Rend true quand on peut reprendre la numérotation. */
  tick(now: number): boolean {
    const { log, mesh, fetcher, matchId } = this.ctx, epoch = this.ctx.suspect ? -1 : this.ctx.epoch;
    if (this.source) {
      const r = this.replies.get(this.source)!;
      if (!fetcher.active && log.last >= r.last) this.source = null;
      else if (now < this.fetchUntil && mesh.up(this.source)) return false;
      else { this.skipped.add(this.source); fetcher.cancel(); this.source = null; }
    }
    if (now < this.deadline && !this.ctx.others().every((p) => this.replies.has(p))) return false;
    let best: PeerId | null = null;
    for (const [p, r] of this.replies) {
      if (this.skipped.has(p) || !mesh.up(p)) continue;
      const b = best ? this.replies.get(best)! : { epoch, last: log.last };
      if (r.epoch > b.epoch || (r.epoch === b.epoch && r.last > b.last)) best = p;
    }
    if (!best) return true;
    const r = this.replies.get(best)!;
    this.source = best;
    this.fetchUntil = now + (r.epoch > epoch ? 12_000 : 3000);
    // Époque dépassée : notre propre journal peut avoir divergé, seul un état complet est sûr.
    if (r.epoch > epoch || r.last - log.last > MAX_REPLAY) { this.fetchUntil = now + 12_000; fetcher.want(); } else mesh.send(best, { t: 'need', from: log.last + 1, m: matchId });
    return false;
  }
}
