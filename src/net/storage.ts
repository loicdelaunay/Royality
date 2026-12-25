/**
 * Billet de reprise : retrouver sa place après une coupure ou un rechargement de page.
 * sessionStorage suffit pour un rechargement ; la copie en localStorage couvre l'onglet fermé par le téléphone. Elle n'est
 * reprise par un nouvel onglet que si l'ancien ne donne plus signe de vie, sinon deux onglets se voleraient la place.
 */
import type { PeerId } from './protocol.ts';
import { isObj } from './validate.ts';

export interface Ticket {
  peer: PeerId; token: string; name: string; code: string;
  /** Partie en cours, '' au salon. */
  matchId: string; slot: number;
  at: number;
  /** Réglages du salon, chez l'hôte seulement : un rechargement ne doit pas tout remettre à zéro. */
  lobby?: unknown;
}
export type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export interface Stores { session: Store | null; local: Store | null }

const KEY = 'royality.net.v1';
/** Durée de garde des places par le serveur, partie en cours puis salon (server/config.ts). */
const MATCH_TTL = 20 * 60_000;
const LOBBY_TTL = 90_000;
const DEAD_TAB_MS = 7000;

export function browserStores(): Stores {
  const get = (f: () => Storage): Store | null => { try { return f(); } catch { return null; } };
  return typeof window === 'undefined' ? { session: null, local: null } : { session: get(() => window.sessionStorage), local: get(() => window.localStorage) };
}
function parse(raw: string | null, now: number): Ticket | null {
  if (!raw) return null;
  try {
    const v: unknown = JSON.parse(raw);
    if (!isObj(v) || typeof v.peer !== 'string' || typeof v.token !== 'string' || typeof v.at !== 'number' || typeof v.matchId !== 'string') return null;
    if (now - v.at > (v.matchId ? MATCH_TTL : LOBBY_TTL)) return null;
    return { peer: v.peer, token: v.token, at: v.at, matchId: v.matchId, name: String(v.name ?? ''), code: String(v.code ?? ''), slot: typeof v.slot === 'number' ? v.slot : -1, lobby: v.lobby };
  } catch { return null; }
}
export function loadTicket(s: Stores, now = Date.now()): Ticket | null {
  try {
    const own = parse(s.session?.getItem(KEY) ?? null, now);
    if (own) return own;
    const other = parse(s.local?.getItem(KEY) ?? null, now);
    return other && now - other.at > DEAD_TAB_MS ? other : null;
  } catch { return null; }
}
export function saveTicket(s: Stores, t: Ticket): void {
  const raw = JSON.stringify(t);
  try { s.session?.setItem(KEY, raw); } catch { /* stockage plein ou interdit */ }
  try { s.local?.setItem(KEY, raw); } catch { /* idem */ }
}
/** `sessionOnly` : un autre onglet a repris la place, la copie partagée est désormais la sienne. */
export function clearTicket(s: Stores, peer?: PeerId, sessionOnly = false): void {
  try { s.session?.removeItem(KEY); } catch { /* sans effet */ }
  if (sessionOnly) return;
  try {
    // Ne pas effacer la place d'un autre onglet.
    const cur = parse(s.local?.getItem(KEY) ?? null, Date.now());
    if (!cur || !peer || cur.peer === peer) s.local?.removeItem(KEY);
  } catch { /* sans effet */ }
}
