/**
 * Profils de cet appareil : la progression « locale » garde les clés d'origine du jeu, chaque compte a les siennes.
 * Le profil en service est noté sur le disque, donc commun à tous les onglets : c'est aussi ce qui dit à qui appartient le cookie de session.
 */
import { effect, signal, type ReadonlySignal } from '@preact/signals';
import { BOXES, nameKey, type AccountInfo, type BoxId } from '../net/accountApi.ts';
import { disk, readJson, writeJson } from './disk.ts';

export const LOCAL = 'local';
/** `account` manque sur le profil local. */
export interface Profile { id: string; account?: AccountInfo }
const SHELVES = ['campaign', 'save', 'save.campaign', 'name', 'sync', 'left', 'code'] as const;
/** `left` : progression sans compte que le joueur a laissée à part ; `code` : code de secours jamais noté. */
export type Shelf = (typeof SHELVES)[number];
type SaveBox = Exclude<BoxId, 'progress'>;
export const shelfOf = (k: SaveBox): Shelf => (k === 'skirmish' ? 'save' : 'save.campaign');
/** Préfixe interdit aux pseudos : un compte appelé « local » ne se confond pas avec le profil local. */
export const idOf = (name: string): string => `@${nameKey(name)}`;
const current = (): string => profile.peek().id;
export const keyOf = (shelf: Shelf, id = current()): string => (id === LOCAL ? `royality.${shelf}.v1` : `royality.u.${id.slice(1)}.${shelf}.v1`);
export function dropProfile(id: string): void {
  if (id !== LOCAL) for (const s of SHELVES) disk.drop(keyOf(s, id));
}

// ───────────────────────────── Profil en service ─────────────────────────────
const RECORD = 'royality.profile.v1';
const TAB = Math.random().toString(36).slice(2, 10);
/** `hold` : un onglet change de compte ; d'ici là, les autres n'envoient rien. */
interface Entry extends Profile { hold?: number; tab?: string }
const isObj = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

function readEntry(): Entry | null {
  const r = readJson(RECORD);
  if (!isObj(r) || typeof r.id !== 'string') return null;
  const hold = typeof r.hold === 'number' ? { hold: r.hold, tab: String(r.tab) } : {}, a = r.account;
  if (r.id === LOCAL) return { id: LOCAL, ...hold };
  if (!isObj(a) || typeof a.name !== 'string' || idOf(a.name) !== r.id) return null;
  return { id: r.id, account: { name: a.name, createdAt: typeof a.createdAt === 'number' ? a.createdAt : 0 }, ...hold };
}
const start = readEntry();
const now = signal<Profile>(start ? { id: start.id, ...(start.account ? { account: start.account } : {}) } : { id: LOCAL });
export const profile: ReadonlySignal<Profile> = now;
const picked = signal(start !== null);
/** Le joueur a répondu une fois à la question du premier lancement. */
export const chosen: ReadonlySignal<boolean> = picked;

/** Tous les signaux du jeu (progression, parties, nom) suivent `profile` : préparer les clés avant d'appeler ceci. */
export function switchTo(p: Profile): void {
  writeJson(RECORD, p);
  picked.value = true;
  now.value = p;
}
/** Avant de changer de compte : les autres onglets se taisent, sinon ils enverraient leur partie avec le nouveau cookie. */
export const holdTabs = (): void => { if (picked.peek()) writeJson(RECORD, { ...now.peek(), hold: Date.now() + 30_000, tab: TAB }); };
export const releaseTabs = (): void => { if (picked.peek()) writeJson(RECORD, now.peek()); };
/** Le cookie de session est-il bien celui du profil affiché dans cet onglet ? */
export function isCurrent(id: string): boolean {
  const r = readEntry();
  return r !== null && r.id === id && now.peek().id === id && !(r.hold !== undefined && r.tab !== TAB && r.hold > Date.now());
}

/** Partie ouverte dans cet onglet, ou en train de s'ouvrir : on ne touche pas à son rangement tant qu'elle dure. */
export const inPlay = signal<SaveBox | 'net' | null>(null);
/** Un autre onglet a changé de profil : on suit, mais pas au milieu d'une partie. */
const behind = signal(false);
if (typeof addEventListener === 'function') addEventListener('storage', (e) => { if (e.key === RECORD || e.key === null) behind.value = true; });
effect(() => {
  if (!behind.value || inPlay.value !== null) return;
  behind.value = false;
  const r = readEntry();
  if (r?.hold !== undefined) return;
  picked.value = r !== null;
  // Même compte, session rouverte : on repart quand même, l'ancienne avait peut-être expiré.
  if (r?.account || now.peek().id !== LOCAL) now.value = r?.account ? { id: r.id, account: r.account } : { id: LOCAL };
});

// ───────────────────────────── Ce qui reste à envoyer ─────────────────────────────
/** `n` compte les changements de l'appareil, `sent` le dernier que le serveur a reçu : différents = à envoyer. `rev` : révision vue sur le serveur, -1 si inconnue. */
export interface BoxMeta {
  rev: number; n: number; sent: number; at: number; tab: string;
  /** Empreinte du contenu à cette révision : même numéro mais autre contenu, c'est que le serveur a été remis en arrière. */
  sum: string;
  /** Envois restés sans réponse : si le serveur porte l'un d'eux, c'est le nôtre. */
  out: { sum: string; n: number }[];
  /** Parties reçues du compte dans ce rangement : l'onglet qui joue voit ainsi que l'on a écrit par-dessus la sienne. */
  got: number;
}
/** Où en était une partie finie ou remplacée : date de sa dernière sauvegarde (ou de sa fin) et minutes de jeu. */
export interface Mark { at: number; min: number }
export interface SyncMeta {
  boxes: Record<BoxId, BoxMeta>;
  /** Parties finies ou remplacées : leurs copies plus anciennes ne reviennent d'aucun appareil. */
  ended: Record<string, Mark>;
  /** Dernier accord complet avec le serveur. */
  syncedAt: number;
  /** Ce qu'une version plus récente du jeu a rangé : inconnu ici, rendu tel quel. */
  carry?: Record<string, unknown>;
}
const num = (v: unknown, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const OUT_MAX = 24;
const readOut = (v: unknown): BoxMeta['out'] => (Array.isArray(v) ? v : []).flatMap((o) => (isObj(o) && typeof o.sum === 'string' && typeof o.n === 'number' ? [{ sum: o.sum, n: o.n }] : []));
/** Un contenu de plus parti sans réponse pour l'instant. */
export const outWith = (b: BoxMeta, sum: string): BoxMeta['out'] => [...b.out.filter((o) => o.sum !== sum), { sum, n: b.n }].slice(-OUT_MAX);

/**
 * Stockage plein : la partie ne vit que dans cette page, alors que la fiche, petite, s'écrit encore. La révision reste donc en mémoire
 * avec elle ; sur le disque elle est inconnue, et la page suivante redemandera la bonne partie au serveur.
 */
const live = new Map<string, Pick<BoxMeta, 'rev' | 'out'>>();
export function readMeta(id: string): SyncMeta {
  const r = readJson(keyOf('sync', id)), o = isObj(r) ? r : {}, b = isObj(o.boxes) ? o.boxes : {};
  const box = (k: BoxId): BoxMeta => {
    const x = isObj(b[k]) ? b[k] : {}, key = k === 'progress' ? '' : keyOf(shelfOf(k), id);
    return {
      rev: num(x.rev, -1), n: num(x.n, 0), sent: num(x.sent, 0), at: num(x.at, 0), tab: String(x.tab ?? ''), sum: String(x.sum ?? ''), out: readOut(x.out), got: num(x.got, 0),
      ...(key && disk.fleeting(key) ? live.get(key) : {}),
    };
  };
  return {
    boxes: Object.fromEntries(BOXES.map((k) => [k, box(k)])) as SyncMeta['boxes'], ended: cleanEnded(o.ended), syncedAt: num(o.syncedAt, 0),
    ...(isObj(o.carry) ? { carry: o.carry } : {}),
  };
}
export function writeMeta(id: string, m: SyncMeta): boolean {
  const boxes = { ...m.boxes };
  for (const k of ['skirmish', 'campaign'] as const) {
    const key = keyOf(shelfOf(k), id), { rev, out } = boxes[k];
    if (!disk.fleeting(key)) { live.delete(key); continue; }
    live.set(key, { rev, out });
    boxes[k] = { ...boxes[k], rev: -1, out: [] };
  }
  return writeJson(keyOf('sync', id), { ...m, boxes });
}
export const isDirty = (m: SyncMeta, k?: BoxId): boolean => (k ? [k] : BOXES).some((b) => m.boxes[b].n !== m.boxes[b].sent);

const ENDED_MAX = 40;
/** La même règle partout, dans n'importe quel ordre : la plus récente l'emporte. */
export const laterMark = (a: Mark | undefined, b: Mark): Mark => (a && (a.at > b.at || (a.at === b.at && a.min >= b.min)) ? a : b);
/** Garde les plus récentes. La même règle partout, pour que deux appareils arrivent à la même liste. */
export function cleanEnded(v: unknown): Record<string, Mark> {
  const all = (isObj(v) ? Object.entries(v) : []).flatMap(([id, m]): [string, Mark][] =>
    (/^[\w-]{1,40}$/.test(id) && isObj(m) && Number.isFinite(m.at) && Number.isFinite(m.min) ? [[id, { at: m.at as number, min: m.min as number }]] : []));
  return Object.fromEntries(all.sort((a, b) => b[1].at - a[1].at || (a[0] < b[0] ? -1 : 1)).slice(0, ENDED_MAX));
}
/** Cette copie s'arrête-t-elle avant la fin (ou le remplacement) de sa partie ? Une suite jouée après, ou plus loin, n'est jamais écartée. */
export function isOver(ended: SyncMeta['ended'], s: { game?: string | undefined; at: number; minutes: number }): boolean {
  const m = s.game !== undefined && Object.hasOwn(ended, s.game) ? ended[s.game] : undefined;
  return m !== undefined && s.at <= m.at && s.minutes <= m.min;
}

const listeners = new Set<(box: BoxId) => void>();
export function onChange(f: (box: BoxId) => void): () => void {
  listeners.add(f);
  return () => { listeners.delete(f); };
}
/** Parties déjà reçues du compte au moment où celle-ci s'est ouverte ; null : rien d'ouvert. */
let opened: number | null = null;
effect(() => { const k = inPlay.value; opened = k === null || k === 'net' ? null : readMeta(current()).boxes[k].got; });
/** À appeler après chaque écriture du jeu, jamais après une écriture venue du serveur. */
export function noteChange(box: BoxId): void {
  const id = current();
  if (id === LOCAL) return;
  const m = readMeta(id), b = m.boxes[box], mine = inPlay.peek() === box, next: BoxMeta = { ...b, n: b.n + 1, at: Date.now(), tab: mine ? TAB : '' };
  if (mine && opened !== null && b.got !== opened) {
    // Un autre onglet a rangé ici une partie venue du compte : sa révision n'est pas celle de la nôtre. Inconnue, elle mènera à la question.
    next.rev = -1;
    opened = b.got;
  }
  m.boxes[box] = next;
  writeMeta(id, m);
  for (const f of listeners) f(box);
}
/** Partie finie ou remplacée, telle que le joueur l'a laissée. */
export function noteEnded(game: string, mark: Mark): void {
  const id = current();
  if (id === LOCAL) return;
  const m = readMeta(id);
  writeMeta(id, { ...m, ended: cleanEnded({ ...m.ended, [game]: laterMark(m.ended[game], mark) }) });
  noteChange('progress');
}
/** Partie quittée : les autres onglets peuvent de nouveau toucher à son rangement. */
export function endPlay(): void {
  const id = current();
  if (id === LOCAL) return;
  const m = readMeta(id), mine = BOXES.filter((k) => m.boxes[k].tab === TAB);
  if (!mine.length) return;
  for (const k of mine) m.boxes[k] = { ...m.boxes[k], tab: '' };
  writeMeta(id, m);
}
/**
 * Un autre onglet a enregistré cette partie il y a peu : il y joue sans doute encore. S'il était seulement en pause, rien n'est perdu :
 * il verra que son rangement a changé (`got`). Des deux côtés de l'heure : une horloge corrigée ne bloque pas le rangement pour des jours.
 */
export const playedElsewhere = (m: BoxMeta, at = Date.now()): boolean => m.tab !== '' && m.tab !== TAB && Math.abs(at - m.at) < 45_000;
