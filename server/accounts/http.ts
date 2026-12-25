/** Briques HTTP des comptes : corps borné, JSON strict, cookie de session, réponses jamais mises en cache. */
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { AccountError, Failure } from '../../src/net/accountApi.ts';
import type { ServerConfig } from '../config.ts';
import { requestOrigin } from '../ip.ts';

const STATUS: Record<AccountError, number> = {
  invalid: 400, name: 400, nameTaken: 409, nameRude: 400, password: 400, passwordWeak: 400, credentials: 401, session: 401,
  origin: 403, tooBig: 413, full: 507, slowDown: 429, disabled: 503, server: 503,
};
/** Refus prévu par le contrat. */
export class ApiError extends Error {
  readonly error: AccountError;
  readonly status: number;
  /** Secondes à attendre. */
  readonly retry: number | undefined;
  constructor(error: AccountError, status = STATUS[error], retry?: number) { super(error); this.error = error; this.status = status; this.retry = retry; }
}
/** Le demandeur a raccroché : il n'y a plus personne à qui répondre. */
export class Gone extends Error {}

type Headers = Record<string, string | string[]>;
function begin(res: ServerResponse, status: number, body: unknown, headers: Headers): Buffer {
  const raw = Buffer.from(JSON.stringify(body));
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8', 'Content-Length': raw.length, 'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin', 'Cross-Origin-Resource-Policy': 'same-origin',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'", ...headers,
  });
  return raw;
}
export function reply(res: ServerResponse, status: number, body: unknown, headers: Headers = {}): void {
  if (!res.headersSent && !res.destroyed) res.end(begin(res, status, body, headers));
}
/** Un corps en miettes ne vient pas d'un navigateur : chaque morceau, même d'un octet, nous coûte du calcul. */
const crumbs = (pieces: number, bytes: number): boolean => pieces > 256 + bytes / 16;
/** Ce que l'on accepte de jeter après un refus. */
const WASTE = 1024 * 1024;
export function refuse(req: IncomingMessage, res: ServerResponse, e: ApiError, headers: Headers = {}): void {
  if (res.headersSent || res.destroyed) return;
  const body: Failure = e.retry === undefined ? { error: e.error } : { error: e.error, retry: e.retry };
  if (e.retry !== undefined) headers['Retry-After'] = String(e.retry);
  if (req.complete || req.method === 'GET') return reply(res, e.status, body, headers);
  // Corps pas entièrement reçu : on répond d'abord, puis on jette la suite un instant. Couper net ferait perdre la réponse au client.
  res.write(begin(res, e.status, body, { ...headers, Connection: 'close' }));
  const bye = setTimeout(() => res.end(), 1000);
  res.once('close', () => clearTimeout(bye));
  req.once('end', () => res.end());
  req.on('error', () => { /* coupure attendue */ });
  let seen = 0, pieces = 0;
  req.on('data', (c: Buffer) => { seen += c.length; if (seen > WASTE || crumbs(++pieces, seen)) res.destroy(); });
  req.resume();
}

/** Lit au plus `max` octets en `ms` millisecondes : ni un corps énorme ni un corps au compte-gouttes n'occupent le serveur. */
export function readBody(req: IncomingMessage, max: number, ms: number): Promise<Buffer> {
  if (Number(req.headers['content-length'] ?? 0) > max) return Promise.reject(new ApiError('tooBig'));
  return new Promise((ok, ko) => {
    // Recopié dans un seul tampon : gardés un à un, des morceaux d'un octet pèseraient des centaines de fois leur contenu.
    let body = Buffer.alloc(0), size = 0, pieces = 0, over = false;
    const stop = (e: Error | null): void => {
      clearTimeout(timer);
      // Jamais de pause : Node garderait en mémoire tout ce qui arrive encore. La suite tombe dans le vide.
      over = true;
      req.off('end', end); req.off('close', lost);
      if (e) ko(e); else ok(body.subarray(0, size));
    };
    const data = (c: Buffer): void => {
      if (over) return;
      const need = size + c.length;
      if (need > max) return stop(new ApiError('tooBig'));
      if (crumbs(++pieces, need)) return stop(new Gone());
      if (need > body.length) {
        const wider = Buffer.allocUnsafeSlow(Math.min(max, Math.max(need, body.length * 2, 512)));
        body.copy(wider, 0, 0, size);
        body = wider;
      }
      c.copy(body, size);
      size = need;
    };
    const end = (): void => stop(null);
    const lost = (): void => stop(new Gone());
    const timer = setTimeout(() => stop(new ApiError('invalid')), ms);
    req.on('data', data); req.on('end', end); req.on('close', lost); req.on('error', () => { /* 'close' suit */ });
  });
}

export type Fields = Record<string, unknown>;
const utf8 = new TextDecoder('utf-8', { fatal: true });
export function parseObject(raw: Buffer | string): Fields {
  try {
    const v: unknown = JSON.parse(typeof raw === 'string' ? raw : utf8.decode(raw));
    if (typeof v === 'object' && v !== null && !Array.isArray(v)) return v as Fields;
  } catch { /* même réponse */ }
  throw new ApiError('invalid');
}
/** Champ propre à l'objet : rien ne vient du prototype, et une clé que nous ne lisons pas reste sans effet. */
export const field = (o: Fields, key: string): unknown => (Object.hasOwn(o, key) ? o[key] : undefined);
export function text(o: Fields, key: string): string {
  const v = field(o, key);
  if (typeof v !== 'string') throw new ApiError('invalid');
  return v;
}
export const isJson = (req: IncomingMessage): boolean => /^application\/json\s*(;|$)/i.test(req.headers['content-type'] ?? '');

/** En https, « __Host- » interdit à un sous-domaine ou à une page http de poser ce cookie à notre place. */
const PLAIN = 'royality';
/** Dans un sous-dossier, le cookie n'est envoyé qu'au jeu, pas au reste du site ; « __Host- » exigerait la racine. */
const safeName = (cfg: ServerConfig): string => (cfg.basePath ? '__Secure-royality' : '__Host-royality');
/** La page est-elle en https ? L'Origin du navigateur le dit mieux que tout ; sinon le proxy, sinon PUBLIC_URL. */
export function isHttps(req: IncomingMessage, cfg: ServerConfig): boolean {
  if (req.headers.origin) return req.headers.origin.startsWith('https:');
  const seen = requestOrigin(req, cfg);
  return seen.proto === 'https' || cfg.publicUrl === `https://${seen.host}`;
}
export function readCookie(req: IncomingMessage, cfg: ServerConfig): string | null {
  const jar = new Map((req.headers.cookie ?? '').split(';').map((c) => { const i = c.indexOf('='); return [c.slice(0, i).trim(), c.slice(i + 1).trim()] as const; }));
  // Seul un navigateur en https renvoie le premier. Le second, posé en http, ne vaut rien sur une page https.
  const token = jar.get(safeName(cfg)) ?? (isHttps(req, cfg) ? undefined : jar.get(PLAIN));
  return token && /^[\w-]{43}$/.test(token) ? token : null;
}
/** `token` null = effacer. */
export function setCookie(req: IncomingMessage, cfg: ServerConfig, token: string | null, days: number): string {
  const https = isHttps(req, cfg) || (req.headers.cookie ?? '').includes(`${safeName(cfg)}=`);
  return `${https ? safeName(cfg) : PLAIN}=${token ?? ''}; Path=${cfg.basePath || '/'}; Max-Age=${token ? days * 86_400 : 0}; HttpOnly; SameSite=Strict${https ? '; Secure' : ''}`;
}
