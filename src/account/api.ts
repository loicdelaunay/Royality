/** Client HTTP des comptes (contrat : src/net/accountApi.ts). Ne lève jamais : une panne est une réponse comme une autre. */
import { at } from '../base.ts';
import type { AccountError, AccountInfo, Box, BoxId, Created, Me } from '../net/accountApi.ts';
import { BOXES, OWNER_HEADER, ownerTag } from '../net/accountApi.ts';
import { profile } from './profile.ts';

/** « offline » : pas de réponse, ou une réponse qui n'est pas celle du jeu. « conflict » : 409 d'un rangement. */
export type Trouble = AccountError | 'offline' | 'conflict';
export type Reply<T> = { ok: true; value: T } | { ok: false; error: Trouble; /** Secondes à attendre. */ retry: number };

const ERRORS: readonly AccountError[] = ['invalid', 'name', 'nameTaken', 'nameRude', 'password', 'passwordWeak', 'credentials', 'session', 'origin', 'tooBig', 'full', 'slowDown', 'disabled', 'server'];
const BY_STATUS: Record<number, AccountError> = { 400: 'invalid', 401: 'session', 403: 'origin', 404: 'disabled', 405: 'disabled', 413: 'tooBig', 429: 'slowDown', 507: 'full' };
const isObj = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

const readAccount = (v: unknown): AccountInfo | null => (isObj(v) && typeof v.name === 'string' ? { name: v.name, createdAt: typeof v.createdAt === 'number' ? v.createdAt : 0 } : null);
const readMe = (v: unknown): Me | null => (isObj(v) && typeof v.enabled === 'boolean' ? { enabled: v.enabled, account: readAccount(v.account) } : null);
const readCreated = (v: unknown): Created | null => {
  const account = isObj(v) ? readAccount(v.account) : null;
  return account && isObj(v) && typeof v.code === 'string' ? { enabled: true, account, code: v.code } : null;
};
const readCode = (v: unknown): { code: string } | null => (isObj(v) && typeof v.code === 'string' ? { code: v.code } : null);
const readBox = (v: unknown): Box | null => (isObj(v) && typeof v.rev === 'number' && (v.data === null || typeof v.data === 'string') ? { rev: v.rev, data: v.data } : null);
const readBoxes = (v: unknown): Record<BoxId, Box> | null => {
  const all = isObj(v) ? BOXES.map((b) => [b, readBox(v[b])] as const) : [];
  return all.length && all.every(([, b]) => b) ? Object.fromEntries(all) as Record<BoxId, Box> : null;
};

/** Sous cette taille, le navigateur accepte de finir un envoi après la fermeture de la page. */
const KEEPALIVE_MAX = 60_000;
interface Call { method?: 'GET' | 'POST' | 'PUT'; body?: unknown; /** La page s'en va. */ leaving?: boolean; ms?: number }

async function send(path: string, { method = 'GET', body, leaving, ms = 20_000 }: Call): Promise<Response | null> {
  const text = body === undefined ? undefined : JSON.stringify(body), owner = profile.peek().account?.name;
  try {
    return await fetch(at(`api/${path}`), {
      method, credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(ms),
      headers: { ...(owner === undefined ? {} : { [OWNER_HEADER]: ownerTag(owner) }), ...(text === undefined ? {} : { 'Content-Type': 'application/json' }) },
      ...(text === undefined ? {} : { body: text, keepalive: leaving === true && text.length < KEEPALIVE_MAX }),
    });
  } catch { return null; }
}
async function trouble(res: Response, body: unknown): Promise<{ ok: false; error: Trouble; retry: number }> {
  const said = isObj(body) ? ERRORS.find((e) => e === body.error) : undefined;
  // Une page d'erreur du proxy (502, 403...) n'est pas un refus du jeu : on réessaiera.
  const error = said ?? (isObj(body) || [404, 405, 413, 429].includes(res.status) ? BY_STATUS[res.status] ?? 'server' : 'offline');
  return { ok: false, error, retry: isObj(body) && typeof body.retry === 'number' && body.retry > 0 ? Math.min(3600, Math.ceil(body.retry)) : 0 };
}
async function call<T>(path: string, read: (v: unknown) => T | null, opts: Call = {}): Promise<Reply<T>> {
  const res = await send(path, opts);
  if (!res) return { ok: false, error: 'offline', retry: 0 };
  let body: unknown = null;
  try { body = await res.json(); } catch {
    // La réponse du jeu, coupée en route : on ne sait pas ce qui a été fait. Autre chose que du JSON : ce serveur n'a pas de comptes.
    if (res.ok && /json/.test(res.headers.get('Content-Type') ?? '')) return { ok: false, error: 'offline', retry: 0 };
  }
  if (res.status === 409 && readBox(body)) return { ok: false, error: 'conflict', retry: 0 };
  if (!res.ok) return trouble(res, body);
  const value = read(body);
  return value ? { ok: true, value } : { ok: false, error: 'disabled', retry: 0 };
}
const post = <T>(path: string, body: unknown, read: (v: unknown) => T | null): Promise<Reply<T>> => call(path, read, { method: 'POST', body });

export const http = {
  me: () => call('account', readMe, { ms: 10_000 }),
  create: (name: string, password: string) => post('account', { name, password }, readCreated),
  login: (name: string, password: string) => post('account/login', { name, password }, readMe),
  logout: () => call('account/logout', readMe, { method: 'POST', body: {}, ms: 6000 }),
  recover: (name: string, code: string, password: string) => post('account/recover', { name, code, password }, readCreated),
  password: (password: string, next: string) => post('account/password', { password, next }, readCreated),
  code: (password: string) => post('account/code', { password }, readCode),
  remove: (password: string) => post('account/delete', { password }, readMe),
  boxes: () => call('boxes', readBoxes, { ms: 30_000 }),
  put: (box: BoxId, base: number, data: string | null, leaving = false) => call(`boxes/${box}`, readBox, { method: 'PUT', body: { base, data }, leaving, ms: 30_000 }),
  async export(): Promise<Reply<Blob>> {
    const res = await send('account/export', { ms: 30_000 });
    if (!res) return { ok: false, error: 'offline', retry: 0 };
    if (res.ok) return { ok: true, value: await res.blob() };
    let body: unknown = null;
    try { body = await res.json(); } catch { /* pas du JSON */ }
    return trouble(res, body);
  },
};
export type Http = typeof http;
