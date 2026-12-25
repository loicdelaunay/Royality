/** Outils des tests de comptes : vrai serveur sur un port libre, dossier temporaire, navigateur réduit à un pot de cookies. */
import { mkdtempSync, rmSync } from 'node:fs';
import { request, type IncomingHttpHeaders } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { startApp, type App } from '../../server/app.ts';
import { DEFAULT_TUNING, type AccountsConfig, type Tuning } from '../../server/accounts/tuning.ts';
import { loadConfig, type ServerConfig } from '../../server/config.ts';
import { OWNER_HEADER, ownerTag } from '../../src/net/accountApi.ts';

export const PASS = 'papier découpé', PASS2 = 'ciseaux et colle';
/** scrypt très léger : seuls quelques tests gardent le vrai coût. */
export const LIGHT: Partial<Tuning> = { logN: 8, p: 1 };
export const gz = (o: unknown): string => gzipSync(JSON.stringify(o)).toString('base64');
export const sleep = (ms: number): Promise<void> => new Promise((r) => { setTimeout(r, ms); });

export interface Answer { status: number; headers: IncomingHttpHeaders; body: unknown; cookies: string[] }
export interface Ask { headers?: Record<string, string>; raw?: string | Buffer; ip?: string; /** La fin du corps attend cette promesse : envoi lent. */ until?: Promise<unknown> }

export class Bench {
  readonly dir = mkdtempSync(join(tmpdir(), 'royality-comptes-'));
  app!: App;
  async start(tuning: Partial<Tuning> = {}, own: Partial<AccountsConfig> = {}, cfg: Partial<ServerConfig> = {}): Promise<App> {
    this.app = await startApp({
      ...loadConfig({}), host: '127.0.0.1', port: 0, stunPort: 0, quiet: true, distDir: '/nonexistent', trustProxy: 1,
      accounts: { dataDir: join(this.dir, 'data'), maxAccounts: 1000, dataMaxBytes: 64 * 1024 * 1024, tuning: { ...DEFAULT_TUNING, ...LIGHT, ...tuning }, ...own },
      ...cfg,
    });
    return this.app;
  }
  async end(): Promise<void> { await this.app?.close(); rmSync(this.dir, { recursive: true, force: true }); }
  device(ip = '203.0.113.1', proto: 'http' | 'https' = 'https'): Device { return new Device(() => this.app.port, ip, proto); }
}

/** Un appareil : garde ses cookies comme un navigateur, derrière un proxy qui annonce son adresse. */
export class Device {
  readonly jar = new Map<string, string>();
  /** Compte affiché par le jeu : le dernier ouvert ici, même si le cookie a changé depuis. */
  owner: string | null = null;
  readonly ip: string;
  readonly proto: 'http' | 'https';
  private readonly port: () => number;
  constructor(port: () => number, ip: string, proto: 'http' | 'https') { this.port = port; this.ip = ip; this.proto = proto; }
  ask(method: string, path: string, body?: unknown, o: Ask = {}): Promise<Answer> {
    const raw = o.raw ?? (body === undefined ? undefined : JSON.stringify(body));
    const headers: Record<string, string> = {
      host: 'jeu.exemple.fr', 'x-forwarded-for': o.ip ?? this.ip, 'x-forwarded-proto': this.proto,
      ...(method === 'GET' ? {} : { origin: `${this.proto}://jeu.exemple.fr`, 'content-type': 'application/json' }),
      ...(this.owner === null ? {} : { [OWNER_HEADER.toLowerCase()]: ownerTag(this.owner) }),
      ...(raw === undefined ? {} : { 'content-length': String(Buffer.byteLength(raw)) }),
      ...(this.jar.size ? { cookie: [...this.jar].map(([k, v]) => `${k}=${v}`).join('; ') } : {}),
      ...o.headers,
    };
    for (const k of Object.keys(headers)) if (headers[k] === '') delete headers[k];
    return new Promise((ok, ko) => {
      const req = request({ host: '127.0.0.1', port: this.port(), method, path, headers, agent: false }, (res) => {
        const parts: Buffer[] = [];
        res.on('data', (c: Buffer) => parts.push(c));
        res.on('error', ko);
        res.on('end', () => {
          const cookies = res.headers['set-cookie'] ?? [], text = Buffer.concat(parts).toString('utf8');
          for (const c of cookies) {
            const [pair = ''] = c.split(';'), i = pair.indexOf('=');
            if (/Max-Age=0(;|$)/.test(c)) this.jar.delete(pair.slice(0, i)); else this.jar.set(pair.slice(0, i), pair.slice(i + 1));
          }
          const said = text ? JSON.parse(text) as unknown : null;
          this.owner = (said as { account?: { name: string } | null } | null)?.account?.name ?? this.owner;
          ok({ status: res.statusCode ?? 0, headers: res.headers, cookies, body: said });
        });
      });
      req.on('error', ko);
      if (!o.until || raw === undefined) { req.end(raw); return; }
      req.write(raw.slice(0, 5));
      void o.until.then(() => req.end(raw.slice(5)));
    });
  }
  get(path: string, o?: Ask): Promise<Answer> { return this.ask('GET', path, undefined, o); }
  post(path: string, body: unknown = {}, o?: Ask): Promise<Answer> { return this.ask('POST', `/api/account${path}`, body, o); }
  put(box: string, base: unknown, data: unknown, o?: Ask): Promise<Answer> { return this.ask('PUT', `/api/boxes/${box}`, { base, data }, o); }
  async signUp(name: string, password = PASS): Promise<string> {
    const r = await this.post('', { name, password });
    if (r.status !== 201) throw new Error(`création refusée : ${JSON.stringify(r.body)}`);
    return (r.body as { code: string }).code;
  }
  async name(): Promise<string | null> { return ((await this.get('/api/account')).body as { account: { name: string } | null }).account?.name ?? null; }
}
