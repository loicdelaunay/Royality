/** Fichiers du jeu : types MIME, cache, compression, plages d'octets (audio sur iPhone), repli SPA, en-têtes de sécurité. */
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, readdir, stat } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress, constants, gzip } from 'node:zlib';

const brotliP = promisify(brotliCompress), gzipP = promisify(gzip);

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.map': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.svg': 'image/svg+xml', '.wasm': 'application/wasm',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.wav': 'audio/wav', '.webm': 'video/webm', '.mp4': 'video/mp4',
};
const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.map', '.webmanifest', '.txt', '.xml', '.svg', '.wasm', '.ttf']);
/**
 * Fichier nommé par Vite d'après son contenu (« index-DxK3b_9a.js »). On exige une majuscule dans l'empreinte pour ne
 * pas confondre avec « page-portrait.webp » : dans le doute le fichier est seulement revalidé, jamais figé à tort.
 */
const HASHED = /^\/assets\/(?:.*\/)?[^/]*-(?=[A-Za-z0-9_-]{8}\.[a-z0-9]+$)(?=[^.]*[A-Z])[A-Za-z0-9_-]{8}\.[a-z0-9]+$/;
export const isHashedAsset = (path: string): boolean => HASHED.test(path);

type Encoding = 'br' | 'gzip';
interface Entry {
  file: string; size: number; mtimeMs: number; type: string; etag: string;
  /** Contenu gardé en mémoire pour les seuls fichiers compressibles. */
  body: Buffer | null;
  packed: Partial<Record<Encoding, Buffer>>;
}

export interface StaticSite {
  handle(req: IncomingMessage, res: ServerResponse, host: string): Promise<void>;
  /** Compresse d'avance ce que le premier visiteur demandera. */
  warm(): Promise<void>;
}

const hashOf = (s: string): string => `'sha256-${createHash('sha256').update(s).digest('base64')}'`;
export interface Inline { scripts: string[]; styles: string[] }
/** Empreintes CSP des scripts et styles en ligne de index.html : ils restent permis sans ouvrir 'unsafe-inline'. */
export function inlineHashes(html: string): Inline {
  const out: Inline = { scripts: [], styles: [] };
  for (const m of html.matchAll(/<(script|style)(\s[^>]*)?>([\s\S]*?)<\/\1>/gi)) {
    if (m[3] && !/\ssrc\s*=/i.test(m[2] ?? '')) out[m[1]!.toLowerCase() === 'style' ? 'styles' : 'scripts'].push(hashOf(m[3]));
  }
  return out;
}

export function contentSecurityPolicy(host: string, inline: Inline): string {
  const hashes = (list: readonly string[]): string => list.map((h) => ` ${h}`).join('');
  // Safari ancien ne range pas ws(s): sous 'self' : l'hôte est donc nommé.
  const ws = host ? ` ws://${host} wss://${host}` : '';
  return [
    "default-src 'self'",
    `script-src 'self'${hashes(inline.scripts)}`,
    "worker-src 'self' blob:",
    "child-src 'self' blob:", // Safari < 15.5 ignore worker-src
    // Le jeu ne pose de styles que par ses feuilles et par l'API (element.style), que la CSP laisse passer.
    `style-src 'self'${hashes(inline.styles)}`,
    "img-src 'self' blob: data:",
    "media-src 'self' blob: data:",
    "font-src 'self' data:",
    `connect-src 'self' blob: data:${ws}`,
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

export function createStaticSite(distDir: string): StaticSite {
  const root = resolve(distDir);
  const cache = new Map<string, Entry>();
  let policy: Inline & { etag: string } = { etag: '', scripts: [], styles: [] };

  async function entry(path: string): Promise<Entry | null> {
    const file = resolve(join(root, path));
    if (file !== root && !file.startsWith(root + sep)) return null;
    const st = await stat(file).catch(() => null);
    if (!st?.isFile()) return null;
    const known = cache.get(file);
    if (known && known.size === st.size && known.mtimeMs === st.mtimeMs) return known;
    const ext = extname(file).toLowerCase();
    const keep = COMPRESSIBLE.has(ext) && st.size < 16 * 1024 * 1024;
    const h = createHash('sha1');
    let body: Buffer | null = null;
    if (keep) { body = await readFile(file); h.update(body); } else for await (const chunk of createReadStream(file)) h.update(chunk as Buffer);
    const e: Entry = { file, size: st.size, mtimeMs: st.mtimeMs, type: MIME[ext] ?? 'application/octet-stream', etag: h.digest('base64url').slice(0, 16), body, packed: {} };
    cache.set(file, e);
    return e;
  }

  async function pack(e: Entry, enc: Encoding, best: boolean): Promise<Buffer> {
    const body = e.body!;
    const out = enc === 'br'
      ? await brotliP(body, { params: { [constants.BROTLI_PARAM_QUALITY]: best ? 10 : 5, [constants.BROTLI_PARAM_SIZE_HINT]: body.length } })
      : await gzipP(body, { level: best ? 9 : 6 });
    e.packed[enc] = out;
    return out;
  }
  const accepted = (req: IncomingMessage): Encoding | null => {
    const h = String(req.headers['accept-encoding'] ?? '').toLowerCase();
    const has = (n: string): boolean => new RegExp(`(?:^|,)\\s*${n}\\s*(?:;(?!\\s*q=0(?:\\.0*)?\\s*(?:,|$))[^,]*)?(?:,|$)`).test(h);
    return has('br') ? 'br' : has('gzip') ? 'gzip' : null;
  };

  function security(res: ServerResponse, host: string): void {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    // Le code du salon est dans l'adresse : elle ne doit jamais partir vers un autre site.
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('Content-Security-Policy', contentSecurityPolicy(host, policy));
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  }
  function fail(res: ServerResponse, code: number, text: string): void {
    res.statusCode = code;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(text);
  }

  async function handle(req: IncomingMessage, res: ServerResponse, host: string): Promise<void> {
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.setHeader('Allow', 'GET, HEAD'); return fail(res, 405, 'Method Not Allowed'); }
    let path: string;
    try { path = decodeURIComponent((req.url ?? '/').split(/[?#]/)[0]!); } catch { return fail(res, 400, 'Bad Request'); }
    if (path.includes('\0') || path.split('/').some((p) => p.startsWith('.') && p !== '.well-known')) return fail(res, 404, 'Not Found');
    if (path.endsWith('/')) path += 'index.html';
    let e = await entry(path);
    if (!e) {
      // Une route de l'application n'a pas d'extension ; un fichier absent doit rester une vraie erreur 404.
      if (extname(path) && path !== '/index.html') { security(res, host); return fail(res, 404, 'Not Found'); }
      // La page cherche ses fichiers à côté d'elle : depuis un faux sous-dossier, elle ne les trouverait pas.
      if (path.lastIndexOf('/') > 0 && path !== '/index.html') { res.statusCode = 302; res.setHeader('Location', '../'.repeat(path.split('/').length - 2)); res.setHeader('Cache-Control', 'no-store'); res.end(); return; }
      path = '/index.html';
      e = await entry(path);
      if (!e) return fail(res, 503, 'Jeu non construit : lancez « npm run build ». / Game not built: run "npm run build".');
    }
    if (path === '/index.html' && policy.etag !== e.etag && e.body) {
      policy = { etag: e.etag, ...inlineHashes(e.body.toString('utf8')) };
    }
    security(res, host);
    res.setHeader('Content-Type', e.type);
    res.setHeader('Cache-Control', isHashedAsset(path) ? 'public, max-age=31536000, immutable' : 'no-cache');
    const enc = e.body && e.size > 1024 ? accepted(req) : null;
    if (e.body && e.size > 1024) res.setHeader('Vary', 'Accept-Encoding');
    const tag = `"${e.etag}${enc ? `-${enc}` : ''}"`;
    res.setHeader('ETag', tag);
    const match = String(req.headers['if-none-match'] ?? '');
    if (match && match.split(',').some((t) => t.trim().replace(/^W\//, '') === tag)) { res.statusCode = 304; res.end(); return; }

    if (e.body) {
      const body = enc ? e.packed[enc] ?? await pack(e, enc, false) : e.body;
      if (enc) res.setHeader('Content-Encoding', enc);
      res.setHeader('Content-Length', body.length);
      res.end(req.method === 'HEAD' ? undefined : body);
      return;
    }
    res.setHeader('Accept-Ranges', 'bytes');
    let start = 0, end = e.size - 1;
    const range = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range ?? ''));
    const ifRange = req.headers['if-range'];
    if (range && (range[1] || range[2]) && (ifRange === undefined || ifRange === tag)) {
      if (range[1]) { start = Number(range[1]); if (range[2]) end = Math.min(end, Number(range[2])); } else start = Math.max(0, e.size - Number(range[2]));
      if (start > end) { res.setHeader('Content-Range', `bytes */${e.size}`); return fail(res, 416, 'Range Not Satisfiable'); }
      res.statusCode = 206;
      res.setHeader('Content-Range', `bytes ${start}-${end}/${e.size}`);
    }
    res.setHeader('Content-Length', Math.max(0, end - start + 1));
    if (req.method === 'HEAD' || e.size === 0) { res.end(); return; }
    const stream = createReadStream(e.file, { start, end });
    stream.on('error', () => res.destroy());
    res.on('close', () => stream.destroy());
    stream.pipe(res);
  }

  async function warm(): Promise<void> {
    const files = await readdir(root, { recursive: true }).catch(() => [] as string[]);
    for (const f of files) {
      if (!COMPRESSIBLE.has(extname(f).toLowerCase()) || f.endsWith('.map')) continue;
      const e = await entry(`/${f.split(sep).join('/')}`).catch(() => null);
      if (!e?.body || e.size <= 1024) continue;
      // L'un après l'autre, hors du fil principal : le serveur répond déjà pendant ce temps.
      await pack(e, 'br', true); await pack(e, 'gzip', true);
    }
  }
  return { handle, warm };
}
