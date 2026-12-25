/**
 * Synchronisation d'un compte : le jeu écrit d'abord sur l'appareil, ceci envoie ensuite et reçoit ce que les autres appareils ont fait.
 * Une seule tâche à la fois, jamais attendue par le jeu. Tout ce qui touche au monde (réseau, disque, horloge) est reçu en paramètre.
 */
import { signal, type ReadonlySignal } from '@preact/signals';
import { ACCOUNT_LIMITS, BOXES, type Box, type BoxId } from '../net/accountApi.ts';
import type { SaveKind, SoloSave } from '../ui/store.ts';
import type { Http, Reply, Trouble } from './api.ts';
import { mergeShared, printShared, type Shared } from './merge.ts';
import { isDirty, isOver, outWith, playedElsewhere, type BoxMeta, type SyncMeta } from './profile.ts';
import { decodeShared, encodeShared } from './shared.ts';

/** synced : tout est chez le serveur ; busy : ça vient ; offline : pas de réponse, on réessaie ; choice : le joueur doit choisir une partie ; expired : il faut se reconnecter. */
export type SyncState = 'synced' | 'busy' | 'offline' | 'choice' | 'expired';
/** Deux appareils ont avancé chacun de leur côté : le joueur choisit. */
export interface Clash { kind: SaveKind; mine: SoloSave; theirs: SoloSave; raw: string; rev: number; sum: string }
/** Pourquoi une partie reste sur l'appareil : trop grosse, navigateur trop ancien pour la compresser, serveur sans place. */
export type StayWhy = 'big' | 'old' | 'full';

/** Ce que l'appareil garde pour ce compte. */
export interface Deck {
  meta(): SyncMeta; setMeta(m: SyncMeta): void;
  shared(): Shared; adopt(s: Shared): void;
  save(k: SaveKind): SoloSave | null;
  /** Le texte exact de la partie rangée. */
  raw(k: SaveKind): string | null;
  /** Range une partie reçue ; null la retire. */
  put(k: SaveKind, raw: string | null): void;
  read(raw: string, k: SaveKind): SoloSave | null;
}
export interface Zip { ready: boolean; pack(text: string): Promise<string>; unpack(data: string): Promise<string | null> }
export interface World {
  http: Pick<Http, 'me' | 'boxes' | 'put'>;
  deck: Deck; zip: Zip;
  /** Ce pseudo est-il celui du profil ? */
  owns(name: string): boolean;
  /** Le cookie de session est-il encore à ce profil ? Faux dès qu'un autre onglet change de compte. */
  mine(): boolean;
  /** Partie ouverte ici : on n'échange pas son rangement sous les pieds du joueur. */
  playing(): SaveKind | 'net' | null;
  now(): number;
  later(f: () => void, ms: number): () => void;
}

const SOON_MS = 1500, SAVE_EVERY_MS = 30_000, RETRY_MIN_MS = 2000, RETRY_MAX_MS = 300_000, ROUNDS = 6;
/** Place des accolades et de la révision autour du contenu. */
const ENVELOPE = 128;
/** Empreinte d'un contenu tel que le serveur le garde (cyrb53) : de quoi le reconnaître, pas de quoi le protéger. */
export function digest(data: string | null): string {
  if (data === null) return 'null';
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < data.length; i++) { const c = data.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return `${data.length.toString(36)}.${(b >>> 0).toString(36)}.${(a >>> 0).toString(36)}`;
}
const isSaveBox = (b: BoxId): b is SaveKind => b !== 'progress';

export class Sync {
  private readonly shown = signal<SyncState>('busy');
  readonly state: ReadonlySignal<SyncState> = this.shown;
  private readonly asked = signal<Clash | null>(null);
  readonly clash: ReadonlySignal<Clash | null> = this.asked;
  /** Le joueur a remis son choix à plus tard. */
  readonly later = signal(false);
  /** Pourquoi le dernier échange a échoué. */
  readonly why = signal<Trouble | null>(null);
  /** Parties qui restent sur cet appareil. */
  readonly stays = signal<ReadonlyMap<SaveKind, StayWhy>>(new Map());
  /** Dernier accord avec le serveur (ms) ; 0 : jamais. */
  readonly at = signal(0);

  private readonly w: World;
  private stopped = false;
  private wantPull = true;
  private met = false;
  private pulledAt = 0;
  private running: Promise<void> | null = null;
  private again = false;
  private cancel = (): void => undefined;
  private dueAt = Infinity;
  private fails = 0;
  private waitUntil = 0;
  /** Attente demandée par le serveur : rien ne l'abrège. */
  private mustWait = 0;
  private readonly sentAt: Record<SaveKind, number> = { skirmish: -Infinity, campaign: -Infinity };
  private readonly rush = new Set<BoxId>();
  /** Contenu refusé par le serveur : inutile d'insister avant qu'il change. */
  private readonly refused = new Map<BoxId, number>();
  private readonly held = new Set<SaveKind>();
  private leaving = false;

  constructor(w: World) {
    this.w = w;
    this.at.value = w.deck.meta().syncedAt;
    if (!w.zip.ready) this.stays.value = new Map([['skirmish', 'old'], ['campaign', 'old']]);
  }
  start(): Promise<void> { return this.kick(); }
  /** Plus aucun envoi ni aucune écriture, même pour une réponse déjà en route. */
  stop(): void { this.stopped = true; this.cancel(); this.asked.value = null; }

  /** Une autre demande a appris que la session est fermée. */
  expire(): void { if (!this.stopped) { this.why.value = 'session'; this.shown.value = 'expired'; this.cancel(); } }

  // ───────────────────────────── Demandes ─────────────────────────────
  /** Le jeu vient d'écrire. Une partie vidée part vite ; une partie en cours, au plus toutes les 30 s. */
  touch(box: BoxId): void {
    if (isSaveBox(box) && this.w.deck.raw(box) !== null) { this.plan(Math.max(SOON_MS, this.sentAt[box] + SAVE_EVERY_MS - this.w.now())); return; }
    this.plan(SOON_MS);
  }
  /** Fin d'une partie, demande du joueur : tout part maintenant. `pull` : et l'on regarde ce que les autres ont fait, sans attendre le prochain essai prévu. */
  flush(pull = false): Promise<void> {
    for (const b of BOXES) this.rush.add(b);
    if (pull) { this.waitUntil = 0; this.refused.clear(); }
    if (pull || this.held.size > 0) this.wantPull = true;
    return this.kick();
  }
  /** Retour du réseau, de l'onglet ou du joueur. */
  wake(staleMs = 30_000): void {
    this.waitUntil = 0;
    if (this.w.now() - this.pulledAt > staleMs && this.w.playing() === null) this.wantPull = true;
    if (this.wantPull || this.pending()) void this.kick();
  }
  /** La page se ferme peut-être : la progression part dans l'instant, la partie si la compression en a le temps. */
  leave(): void {
    if (!this.pending() || this.running) return;
    this.leaving = true;
    for (const b of BOXES) this.rush.add(b);
    this.waitUntil = 0;
    void this.kick().finally(() => { this.leaving = false; });
  }
  answer(keep: 'mine' | 'theirs'): void {
    const c = this.asked.peek();
    if (!c || this.stopped) return;
    const m = this.w.deck.meta(), b = m.boxes[c.kind];
    if (keep === 'theirs') this.w.deck.put(c.kind, c.raw);
    m.boxes[c.kind] = { ...b, rev: c.rev, sum: c.sum, out: [], ...(keep === 'theirs' ? { sent: b.n, got: b.got + 1 } : { n: b.n + 1 }) };
    this.w.deck.setMeta(m);
    this.asked.value = null;
    this.later.value = false;
    this.held.delete(c.kind);
    // L'autre partie attend peut-être son tour.
    if (this.held.size) this.wantPull = true;
    this.rush.add(c.kind);
    void this.kick();
  }
  pending(): boolean { return isDirty(this.w.deck.meta()); }

  // ───────────────────────────── Cadence ─────────────────────────────
  private plan(ms: number): void {
    const at = Math.max(this.w.now() + ms, this.waitUntil, this.mustWait);
    if (this.stopped || this.shown.peek() === 'expired' || at >= this.dueAt) return;
    this.cancel();
    this.dueAt = at;
    this.cancel = this.w.later(() => { this.dueAt = Infinity; void this.kick(); }, Math.max(0, at - this.w.now()));
  }
  private kick(): Promise<void> {
    if (this.stopped) return Promise.resolve();
    // Une autre passe suivra celle-ci : c'est elle qu'attend le demandeur.
    if (this.running) { this.again = true; return this.running.then(() => this.running ?? undefined); }
    const now = this.w.now();
    if (now < Math.max(this.waitUntil, this.mustWait)) { this.plan(0); return Promise.resolve(); }
    this.cancel();
    this.dueAt = Infinity;
    this.running = this.cycle().catch((e: unknown) => { console.warn('compte', e); this.retry(); }).finally(() => {
      this.running = null;
      if (this.again) { this.again = false; void this.kick(); }
    });
    return this.running;
  }
  private retry(): void {
    const wait = Math.min(RETRY_MAX_MS, RETRY_MIN_MS * 2 ** Math.min(12, this.fails++)) * (0.75 + Math.random() * 0.5);
    this.waitUntil = this.w.now() + wait;
    if (!this.stopped && this.shown.peek() !== 'expired') this.shown.value = this.asked.peek() ? 'choice' : 'offline';
    this.plan(wait);
  }
  private failed(r: Extract<Reply<unknown>, { ok: false }>): void {
    if (this.stopped) return;
    this.why.value = r.error;
    if (r.error === 'session') { this.expire(); return; }
    if (r.error === 'slowDown') { this.mustWait = this.w.now() + Math.max(1, r.retry) * 1000; this.plan(0); return; }
    this.retry();
  }

  // ───────────────────────────── Échanges ─────────────────────────────
  private alive(): boolean { return !this.stopped && this.w.mine(); }
  private async cycle(): Promise<void> {
    if (!this.alive() || this.shown.peek() === 'expired') return;
    if (this.wantPull || this.dueBoxes().length) this.shown.value = 'busy';
    for (let round = 0; round < ROUNDS; round++) {
      if (this.wantPull && !await this.pull()) return;
      let again = false;
      for (const b of this.dueBoxes()) {
        const r = await this.push(b);
        if (r === 'stop') return;
        if (r === 'conflict') { this.wantPull = again = true; break; }
      }
      if (!again) { this.settle(); return; }
    }
    // Un autre appareil écrit sans arrêt : on lui laisse un peu d'avance.
    this.retry();
  }
  private settle(): void {
    if (this.stopped) return;
    this.fails = 0;
    this.why.value = null;
    this.rush.clear();
    const m = this.w.deck.meta(), waiting = BOXES.filter((b) => isDirty(m, b) && !this.idle(b, m));
    // Une partie retenue tant qu'on y joue n'est pas arrivée non plus.
    const behind = waiting.length > 0 || (this.w.zip.ready && [...this.held].some((k) => isDirty(m, k)));
    if (!behind) { this.at.value = m.syncedAt = this.w.now(); this.w.deck.setMeta(m); }
    this.shown.value = this.asked.peek() ? 'choice' : behind ? 'busy' : 'synced';
    for (const b of waiting) this.touch(b);
    // Un autre onglet joue : on repassera quand il aura fini.
    if (this.held.size && this.w.zip.ready && !this.asked.peek() && this.w.playing() === null) { this.wantPull = true; this.plan(45_000); }
  }
  /** Rien à faire partir de ce rangement tant que rien ne change. */
  private idle(b: BoxId, m: SyncMeta): boolean {
    return this.refused.get(b) === m.boxes[b].n || (isSaveBox(b) && (this.held.has(b) || (!this.w.zip.ready && this.w.deck.raw(b) !== null)));
  }
  private dueBoxes(): BoxId[] {
    const m = this.w.deck.meta(), now = this.w.now();
    return BOXES.filter((b) => isDirty(m, b) && !this.idle(b, m)
      && (!isSaveBox(b) || this.rush.has(b) || this.w.deck.raw(b) === null || now - this.sentAt[b] >= SAVE_EVERY_MS));
  }

  private async pull(): Promise<boolean> {
    if (!this.met) {
      const me = await this.w.http.me();
      if (!this.alive()) return false;
      if (!me.ok) { this.failed(me); return false; }
      if (!me.value.enabled) { this.retry(); return false; }
      if (!me.value.account || !this.w.owns(me.value.account.name)) { this.shown.value = 'expired'; return false; }
      this.met = true;
    }
    const r = await this.w.http.boxes();
    if (!this.alive()) return false;
    if (!r.ok) { this.failed(r); return false; }
    this.wantPull = false;
    this.pulledAt = this.w.now();
    this.held.clear();
    // La progression d'abord : elle dit quelles parties sont finies.
    this.meetProgress(r.value.progress);
    for (const k of ['skirmish', 'campaign'] as const) {
      const box = r.value[k], raw = box.data !== null && this.w.zip.ready ? await this.w.zip.unpack(box.data) : null;
      if (!this.alive()) return false;
      this.meetSave(k, box, raw);
    }
    const c = this.asked.peek();
    if (c && !this.held.has(c.kind)) { this.asked.value = null; this.later.value = false; }
    return true;
  }
  private meetProgress(box: Box): void {
    const { shared: theirs, carry } = decodeShared(box.data), mine = this.w.deck.shared(), all = mergeShared(mine, theirs);
    if (printShared(all) !== printShared(mine)) this.w.deck.adopt(all);
    const m = this.w.deck.meta(), b = m.boxes.progress, news = printShared(all) !== printShared(theirs);
    m.boxes.progress = { ...b, rev: box.rev, n: news ? b.n + 1 : b.n, sent: b.n };
    m.ended = all.ended;
    if (carry) m.carry = carry; else delete m.carry;
    this.w.deck.setMeta(m);
  }
  private meetSave(kind: SaveKind, box: Box, raw: string | null): void {
    const { deck } = this.w, m = deck.meta(), mine = deck.save(kind), sum = digest(box.data);
    let b = m.boxes[kind];
    const set = (clean: boolean, more: Partial<BoxMeta> = {}): void => {
      m.boxes[kind] = b = { ...b, rev: box.rev, sum, out: [], ...(clean ? { sent: b.n } : { n: b.n + 1 }), ...more };
      deck.setMeta(m);
    };
    // Notre propre envoi, dont la réponse s'était perdue : même en pleine partie, on reprend de là.
    const own = box.rev === b.rev ? undefined : b.out.find((o) => o.sum === sum);
    if (own) set(true, { sent: own.n });
    // Le serveur est revenu en arrière (copie de secours remise en place) : ce que l'appareil garde est à renvoyer, pas à remplacer.
    const back = box.rev < b.rev || (box.rev === b.rev && b.sum !== '' && b.sum !== sum), same = box.rev === b.rev && !back;
    const dirty = b.n !== b.sent || (back && mine !== null);
    const over = (s: SoloSave | null): boolean => s !== null && isOver(m.ended, s.info);
    // Illisible ici : navigateur sans décompression, ou contenu abîmé que seule une partie de cet appareil remplacera.
    let theirs = raw === null ? null : deck.read(raw, kind);
    if (box.data !== null && !theirs) { if (!this.w.zip.ready) this.held.add(kind); else if (!same) set(!dirty); return; }
    const stale = over(theirs);
    if (same && !stale && !over(mine)) return;
    if (this.w.playing() === kind || playedElsewhere(b, this.w.now())) { this.held.add(kind); return; }
    if (stale) theirs = null;
    if (!mine || !dirty || over(mine)) {
      deck.put(kind, theirs ? raw : null);
      // Une partie finie traîne encore là-bas : on la fait retirer.
      set(box.data === null || theirs !== null, { got: b.got + 1 });
    } else if (!theirs) set(false);
    else if (theirs.data === mine.data) set(true);
    // Un état antérieur de la même partie, revenu avec la copie de secours.
    else if (back && theirs.info.game !== undefined && theirs.info.game === mine.info.game && theirs.info.at <= mine.info.at && theirs.info.minutes <= mine.info.minutes) set(false);
    else {
      this.held.add(kind);
      // Une question à la fois.
      if ((this.asked.peek()?.kind ?? kind) === kind) this.asked.value = { kind, mine, theirs, raw: raw!, rev: box.rev, sum };
    }
  }

  private async push(box: BoxId): Promise<'ok' | 'conflict' | 'stop'> {
    const { deck, zip, http } = this.w, before = deck.meta().boxes[box], leaving = this.leaving;
    let data: string | null, sum = '';
    if (isSaveBox(box)) {
      const raw = deck.raw(box);
      data = raw === null ? null : await zip.pack(raw);
      if (!this.alive()) return 'stop';
      this.sentAt[box] = this.w.now();
      if (!zip.ready && data !== null) { this.refused.set(box, before.n); return 'ok'; }
      if (data !== null && data.length + ENVELOPE > ACCOUNT_LIMITS.saveBytes) return this.stay(box, before.n, 'big');
      sum = digest(data);
      // Noté avant de partir : si la réponse se perd, on saura reconnaître notre envoi.
      const m = deck.meta();
      m.boxes[box] = { ...m.boxes[box], out: outWith({ ...m.boxes[box], n: before.n }, sum) };
      deck.setMeta(m);
    } else data = encodeShared(deck.shared(), deck.meta().carry);
    const r = await http.put(box, Math.max(0, before.rev), data, leaving);
    if (this.stopped) return 'stop';
    if (r.ok) {
      const m = deck.meta();
      m.boxes[box] = { ...m.boxes[box], rev: r.value.rev, sent: before.n, sum, out: [] };
      deck.setMeta(m);
      if (isSaveBox(box)) this.unstay(box);
      return 'ok';
    }
    if (r.error === 'conflict') return 'conflict';
    // Refusée pour elle-même, une partie reste sur l'appareil et n'empêche pas le reste d'être à jour.
    if (isSaveBox(box) && (r.error === 'tooBig' || r.error === 'invalid' || r.error === 'full')) return this.stay(box, before.n, r.error === 'full' ? 'full' : 'big');
    if (r.error === 'tooBig' || r.error === 'invalid') { this.refused.set(box, before.n); return 'ok'; }
    this.failed(r);
    return 'stop';
  }
  /** Inutile d'insister avant que la partie change. */
  private stay(box: SaveKind, n: number, why: StayWhy): 'ok' {
    this.refused.set(box, n);
    if (this.stays.peek().get(box) !== why) this.stays.value = new Map(this.stays.peek()).set(box, why);
    return 'ok';
  }
  private unstay(box: SaveKind): void {
    if (!this.w.zip.ready || !this.stays.peek().has(box)) return;
    const s = new Map(this.stays.peek());
    s.delete(box);
    this.stays.value = s;
  }
}
