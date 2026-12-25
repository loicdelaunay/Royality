/** Un serveur de comptes en mémoire, une horloge à la main et des appareils : la vraie synchronisation, sans réseau ni navigateur. */
import type { Http, Reply, Trouble } from '../../src/account/api.ts';
import { mergeShared, type Shared } from '../../src/account/merge.ts';
import { cleanEnded, isDirty, readMeta, type Mark, type SyncMeta } from '../../src/account/profile.ts';
import { Sync } from '../../src/account/sync.ts';
import { sanitizeProgress } from '../../src/game/campaign.ts';
import { BOXES, type Box, type BoxId } from '../../src/net/accountApi.ts';
import { readSave, type SaveKind, type SoloSave } from '../../src/ui/store.ts';

export class Clock {
  t = 1_000_000;
  private jobs: { at: number; f: () => void }[] = [];
  now = (): number => this.t;
  later = (f: () => void, ms: number): (() => void) => {
    const job = { at: this.t + ms, f };
    this.jobs.push(job);
    return () => { this.jobs = this.jobs.filter((j) => j !== job); };
  };
  async run(ms: number): Promise<void> {
    const end = this.t + ms;
    await settle();
    for (;;) {
      const next = this.jobs.filter((j) => j.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      this.jobs = this.jobs.filter((j) => j !== next);
      this.t = Math.max(this.t, next.at);
      next.f();
      await settle();
    }
    this.t = end;
  }
}
/** Laisse finir toutes les promesses en cours. */
export async function settle(): Promise<void> { for (let i = 0; i < 60; i++) await Promise.resolve(); }

export class FakeServer {
  boxes: Record<BoxId, Box> = { progress: { rev: 0, data: null }, skirmish: { rev: 0, data: null }, campaign: { rev: 0, data: null } };
  account: string | null = 'Anne';
  /** Panne à servir, dans l'ordre ; ensuite tout va bien. */
  faults: { error: Trouble; retry?: number }[] = [];
  offline = false;
  log: string[] = [];
  /** Appelé avant chaque écriture : de quoi glisser celle d'un autre appareil. */
  before: ((b: BoxId) => void) | null = null;
  private answer<T>(what: string, f: () => Reply<T>): Promise<Reply<T>> {
    this.log.push(what);
    const fault = this.offline ? { error: 'offline' as const } : this.faults.shift();
    if (fault) return Promise.resolve({ ok: false, error: fault.error, retry: (fault as { retry?: number }).retry ?? 0 });
    if (!this.account && what !== 'me') return Promise.resolve({ ok: false, error: 'session', retry: 0 });
    return Promise.resolve(f());
  }
  http: Pick<Http, 'me' | 'boxes' | 'put'> = {
    me: () => this.answer('me', () => ({ ok: true, value: { enabled: true, account: this.account ? { name: this.account, createdAt: 0 } : null } })),
    boxes: () => this.answer('boxes', () => ({ ok: true, value: structuredClone(this.boxes) })),
    put: (b, base, data, leaving) => this.answer(`${leaving ? 'leave' : 'put'} ${b}${data === null ? ' null' : ''}`, () => {
      this.before?.(b);
      if (base !== this.boxes[b].rev) return { ok: false, error: 'conflict', retry: 0 };
      this.boxes[b] = { rev: base + 1, data };
      return { ok: true, value: this.boxes[b] };
    }),
  };
  puts(b: BoxId): number { return this.log.filter((l) => l.startsWith(`put ${b}`) || l.startsWith(`leave ${b}`)).length; }
  save(k: SaveKind): SoloSave | null { return readSave(this.boxes[k].data?.replace(/^zip:/, '') ?? null, k); }
}

export const game = (id: string, minutes: number, over: Partial<SoloSave['info']> = {}): SoloSave =>
  ({ data: `${id}@${minutes}`, info: { at: minutes, minutes, race: 'human', map: 'oasis', players: 2, game: id, ...over } });

/** Un appareil : son disque, et la vraie classe Sync par-dessus. */
export class Device {
  meta: SyncMeta = readMeta('@personne');
  shared: Shared = { campaign: sanitizeProgress(null), name: { value: 'Anne', at: 0 }, ended: {} };
  saves: Record<SaveKind, SoloSave | null> = { skirmish: null, campaign: null };
  playing: SaveKind | 'net' | null = null;
  mine = true;
  sync: Sync;
  constructor(readonly server: FakeServer, readonly clock: Clock, readonly zipReady = true) { this.sync = this.open(); }
  /** Recharge la page : la mémoire s'en va, le disque reste. */
  reload(): Promise<void> { this.sync.stop(); this.sync = this.open(); return this.go(); }
  private open(): Sync {
    return new Sync({
      http: this.server.http, now: this.clock.now, later: this.clock.later, owns: (n) => n === 'Anne', mine: () => this.mine, playing: () => this.playing,
      zip: { ready: this.zipReady, pack: (s) => Promise.resolve(`zip:${s}`), unpack: (s) => Promise.resolve(s.startsWith('zip:') ? s.slice(4) : null) },
      deck: {
        meta: () => structuredClone({ ...this.meta, ended: this.shared.ended }), setMeta: (m) => { this.meta = structuredClone(m); this.shared = { ...this.shared, ended: m.ended }; },
        shared: () => this.shared, adopt: (s) => { this.shared = s; },
        save: (k) => this.saves[k], raw: (k) => (this.saves[k] ? JSON.stringify(this.saves[k]) : null),
        put: (k, raw) => { this.saves[k] = readSave(raw, k); }, read: readSave,
      },
    });
  }
  async go(): Promise<void> { await this.sync.start(); await settle(); }
  private touch(b: BoxId): void { const x = this.meta.boxes[b]; this.meta.boxes[b] = { ...x, n: x.n + 1, at: this.clock.t }; }
  win(mission: string, best = 1000, bonus: string[] = [], tell = true): void {
    this.shared = mergeShared(this.shared, { ...this.shared, campaign: sanitizeProgress({ missions: { [mission]: { normal: { best, bonus } } } }) });
    this.touch('progress');
    if (tell) this.sync.touch('progress');
  }
  /** Sauvegarde automatique. */
  store(k: SaveKind, s: SoloSave): void { this.saves[k] = s; this.touch(k); this.sync.touch(k); }
  /** Partie finie ; `mark` : seulement remplacée, dans cet état-là. */
  clear(k: SaveKind, mark?: Mark): void {
    const old = this.saves[k]?.info, id = old?.game;
    this.saves[k] = null;
    this.touch(k);
    if (id) { this.shared = { ...this.shared, ended: cleanEnded({ ...this.shared.ended, [id]: mark ?? { at: this.clock.t, min: old!.minutes } }) }; this.touch('progress'); }
    this.sync.touch(k);
  }
  get missions(): string[] { return Object.keys(this.shared.campaign.missions); }
  get dirty(): boolean { return isDirty(this.meta); }
}
export { BOXES };
