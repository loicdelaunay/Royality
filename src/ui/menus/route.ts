/** Navigation par fragment d'adresse : le bouton Retour du téléphone marche, et un lien #/join/CODE ouvre l'invitation. */
import { signal } from '@preact/signals';
import { CODE_ALPHABET, CODE_LENGTH, joinCodeFromUrl } from '../../net/text.ts';

export type Page = 'title' | 'campaign' | 'solo' | 'multi' | 'room' | 'join' | 'options' | 'help' | 'races' | 'legal' | 'account' | 'play';
export interface Route { page: Page; arg: string }
const PAGES: readonly Page[] = ['campaign', 'solo', 'multi', 'room', 'join', 'options', 'help', 'races', 'legal', 'account', 'play'];

export function parseHash(hash: string): Route {
  const [, page = '', arg = ''] = hash.split('/');
  let clean = '';
  try { clean = decodeURIComponent(arg); } catch { /* fragment abîmé par une messagerie */ }
  const p = PAGES.find((x) => x === page);
  if (!p) return { page: 'title', arg: '' };
  if (p === 'join') { const code = cleanCode(clean); return code ? { page: 'join', arg: code } : { page: 'multi', arg: '' }; }
  return { page: p, arg: clean };
}
/** Filtre la saisie d'un code au fil de la frappe : majuscules, et seulement les signes de l'alphabet du serveur. */
export const cleanCode = (s: string): string => [...s.toUpperCase()].filter((c) => CODE_ALPHABET.includes(c)).join('').slice(0, CODE_LENGTH);
export const toHash = (page: Page, arg = ''): string => (page === 'title' ? '#/' : `#/${page}${arg ? `/${encodeURIComponent(arg)}` : ''}`);

/** Les liens du serveur sont en ?join=CODE (ils survivent mieux aux messageries) ; on les ramène à notre fragment. */
function firstRoute(): Route {
  if (typeof location === 'undefined') return parseHash('');
  const code = joinCodeFromUrl();
  if (code) history.replaceState(null, '', `${location.pathname}${toHash('join', code)}`);
  const r = code ? { page: 'join' as const, arg: code } : parseHash(location.hash);
  // Une partie ou un salon ne survivent pas à un rechargement de page : on repart de l'accueil.
  return r.page === 'play' || r.page === 'room' ? { page: 'title', arg: '' } : r;
}
export const route = signal<Route>(firstRoute());
export type Guard = (to: Route) => boolean;
let guard: Guard | null = null;
/**
 * Un écran peut retenir un départ (partie en cours, salon avec des invités). Rendre false = on reste.
 * La fonction rendue lève la garde, sauf si un autre écran a posé la sienne entre-temps.
 */
export function setGuard(g: Guard): () => void {
  guard = g;
  return () => { if (guard === g) guard = null; };
}

/** `replace` : pas de retour possible sur l'écran quitté (ex. partie finie). */
export function go(page: Page, arg = '', opts: { replace?: boolean; force?: boolean } = {}): void {
  const to: Route = { page, arg };
  if (!opts.force && guard && !guard(to)) return;
  if (toHash(route.peek().page, route.peek().arg) === toHash(page, arg)) return;
  history[opts.replace ? 'replaceState' : 'pushState'](null, '', toHash(page, arg));
  route.value = to;
}
if (typeof addEventListener === 'function') {
  const sync = (): void => {
    const to = parseHash(location.hash), now = route.peek();
    if (to.page === now.page && to.arg === now.arg) return;
    if (guard && !guard(to)) { history.pushState(null, '', toHash(now.page, now.arg)); return; }
    route.value = to;
  };
  addEventListener('popstate', sync);
  addEventListener('hashchange', sync);
}
