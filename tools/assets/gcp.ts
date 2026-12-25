/**
 * Appels HTTPS à Google. On passe par curl : il respecte déjà le proxy et ses certificats, et il écrit les très gros
 * résultats directement sur disque. Le jeton voyage par l'entrée standard, jamais dans la liste des processus.
 */
import { execSync, spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { BUCKET, PROJECT } from './config.ts';

/**
 * Par défaut, un proxy remplace ce jeton factice par le vrai ; hors de ce cadre, fournir GOOGLE_ACCESS_TOKEN (1 h),
 * ou GOOGLE_TOKEN_CMD : une commande qui affiche un jeton frais, relancée avant chaque appel (lots de plusieurs heures).
 */
const token = (): string => {
  const cmd = process.env['GOOGLE_TOKEN_CMD'];
  if (cmd) return execSync(cmd, { encoding: 'utf8' }).trim();
  return process.env['GOOGLE_ACCESS_TOKEN']?.trim() || 'proxy-injected';
};

export class HttpError extends Error {
  readonly status: number;
  readonly body: string;
  constructor(status: number, url: string, body: string) {
    super(`HTTP ${status} sur ${url.split('?')[0]}\n${body.slice(0, 900)}`);
    this.status = status; this.body = body;
  }
}
interface Call { method?: 'GET' | 'POST' | 'DELETE'; url: string; json?: unknown; file?: string; type?: string; out?: string; timeout?: number }

async function once(c: Call): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'royality-'));
  try {
    const out = c.out ?? path.join(dir, 'out');
    const args = ['-K', '-', '-sS', '-X', c.method ?? 'GET', '-o', out, '-w', '%{http_code}', '--connect-timeout', '30', '--max-time', String(c.timeout ?? 300), c.url];
    if (c.json !== undefined) { const body = path.join(dir, 'body.json'); await writeFile(body, JSON.stringify(c.json)); args.push('--data-binary', `@${body}`); }
    // -T envoie le fichier sans le charger en mémoire ; -X rétablit la méthode.
    if (c.file) args.push('-T', c.file);
    const config = [`header = "Authorization: Bearer ${token()}"`, `header = "Content-Type: ${c.type ?? 'application/json; charset=utf-8'}"`].join('\n');
    const status = await new Promise<number>((ok, ko) => {
      const p = spawn('curl', args, { stdio: ['pipe', 'pipe', 'pipe'] });
      let code = '', err = '';
      p.stdout.on('data', (d: Buffer) => { code += d.toString(); });
      p.stderr.on('data', (d: Buffer) => { err += d.toString(); });
      p.on('error', ko);
      p.on('close', (exit) => { if (exit === 0) ok(Number(code.trim())); else ko(new Error(`curl a échoué (${exit}) : ${err.trim()}`)); });
      p.stdin.end(config);
    });
    const size = await stat(out).then((s) => s.size, () => 0);
    if (status < 200 || status >= 300) throw new HttpError(status, c.url, size ? await readFile(out, 'utf8') : '');
    return c.out ? '' : size ? await readFile(out, 'utf8') : '';
  } finally { await rm(dir, { recursive: true, force: true }); }
}
const pause = (ms: number): Promise<void> => new Promise((r) => { setTimeout(r, ms); });

/** Réessaie sur surcharge ou coupure. Une erreur 4xx n'est jamais facturée ni réessayée (sauf 429). */
export async function call(c: Call, tries = 5): Promise<string> {
  for (let i = 1; ; i++) {
    try { return await once(c); } catch (e) {
      const retry = e instanceof HttpError ? e.status === 429 || e.status >= 500 : !(c.method === 'POST' && c.json !== undefined);
      if (!retry || i >= tries) throw e;
      await pause(Math.min(60000, 3000 * 2 ** (i - 1)));
    }
  }
}
export const callJson = async (c: Call, tries?: number): Promise<unknown> => JSON.parse(await call(c, tries)) as unknown;

/** Lecture prudente d'un JSON inconnu : at(v, 'a', 0, 'b'). */
export function at(v: unknown, ...keys: (string | number)[]): unknown {
  let x = v;
  for (const k of keys) { if (x === null || typeof x !== 'object') return undefined; x = (x as Record<string | number, unknown>)[k]; }
  return x;
}
export const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/** Les tests remplacent Google par un faux serveur local (tests/content/assets.test.ts). */
const host = (h: string): string => { const fake = process.env['ROYALITY_FAKE_GOOGLE']; return fake ? `${fake}/${h}` : `https://${h}`; };

// ───────────── Vertex AI ─────────────
export const vertex = (version: 'v1' | 'v1beta1', rest: string): string => `${host('aiplatform.googleapis.com')}/${version}/projects/${PROJECT}/locations/global/${rest}`;
export const generateUrl = (model: string): string => vertex('v1', `publishers/google/models/${model}:generateContent`);

// ───────────── Cloud Storage ─────────────
const GCS = host('storage.googleapis.com');
export const gs = (name: string): string => `gs://${BUCKET}/${name}`;
export async function upload(file: string, name: string, type: string): Promise<string> {
  await call({ method: 'POST', url: `${GCS}/upload/storage/v1/b/${BUCKET}/o?uploadType=media&name=${encodeURIComponent(name)}`, file, type, timeout: 1800 });
  return gs(name);
}
export async function list(prefix: string): Promise<{ name: string; size: number }[]> {
  const out: { name: string; size: number }[] = [];
  let page = '';
  do {
    const r = await callJson({ url: `${GCS}/storage/v1/b/${BUCKET}/o?prefix=${encodeURIComponent(prefix)}&fields=nextPageToken,items(name,size)${page ? `&pageToken=${encodeURIComponent(page)}` : ''}` });
    const items = at(r, 'items');
    if (Array.isArray(items)) for (const i of items) out.push({ name: String(at(i, 'name')), size: Number(at(i, 'size')) });
    const next = at(r, 'nextPageToken');
    page = typeof next === 'string' ? next : '';
  } while (page);
  return out;
}
export const download = async (name: string, to: string): Promise<void> => {
  await call({ url: `${GCS}/storage/v1/b/${BUCKET}/o/${encodeURIComponent(name)}?alt=media`, out: to, timeout: 3600 });
};
