/**
 * Comptes joueurs : branche le contrat de src/net/accountApi.ts sur le serveur. Voir docs/COMPTES.md.
 * Une base absente, illisible ou coupée par ACCOUNTS=off n'empêche jamais le jeu de tourner.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Me } from '../../src/net/accountApi.ts';
import type { ServerConfig } from '../config.ts';
import { originAllowed, proxyProblem } from '../gateway.ts';
import { clientIp, networkOf } from '../ip.ts';
import { DbError, errcode, openDb } from './db.ts';
import { Gate } from './gate.ts';
import { Guard } from './guard.ts';
import { ApiError, Gone, isJson, refuse, reply } from './http.ts';
import { Call, ROUTES, type Kit } from './routes.ts';
import { Vault } from './secrets.ts';
import { DAY, Store } from './store.ts';

export interface Accounts {
  readonly enabled: boolean;
  /** État en une phrase, pour l'exploitant. */
  readonly note: string;
  handle(req: IncomingMessage, res: ServerResponse): void;
  /** Laisse finir les requêtes en cours, puis ferme la base. */
  close(): Promise<void>;
}

function disabled(note: string): Accounts {
  return {
    enabled: false, note,
    handle(req, res) {
      const path = (req.url ?? '').split('?')[0];
      if (path === '/api/account' && req.method === 'GET') reply(res, 200, { enabled: false, account: null } satisfies Me);
      else refuse(req, res, ROUTES.has(path!) ? new ApiError('disabled') : new ApiError('invalid', 404));
    },
    async close() { /* rien d'ouvert */ },
  };
}

export function openAccounts(cfg: ServerConfig, warn: (msg: string) => void): Accounts {
  const own = cfg.accounts;
  if (!own) return disabled('Comptes coupés (ACCOUNTS=off) : chacun garde sa progression sur son appareil.');
  const t = own.tuning;
  let store: Store;
  try {
    store = new Store(openDb(own.dataDir));
    store.sweep(t.sessionDays, t.idleDays);
  } catch (e) {
    const why = e instanceof DbError ? e.message : `la base de « ${own.dataDir} » ne répond pas (${e instanceof Error ? e.message : String(e)})`;
    return disabled(`Comptes indisponibles : ${why}. Le jeu marche, chacun garde sa progression sur son appareil.`);
  }
  const kit: Kit = { cfg, own, store, vault: new Vault(t), guard: new Guard(t), auths: new Gate(t.authRoom), loads: new Gate(t.boxRoom) };
  const running = new Set<Promise<void>>();
  const told = new Map<string, number>();
  let stopping = false, warnedProxy = false;

  /** Une même panne n'est écrite qu'une fois par minute. Les messages de SQLite citent des colonnes, jamais leur contenu. */
  function report(e: unknown): void {
    if (stopping) return;
    const msg = e instanceof Error ? e.message : String(e), now = Date.now();
    if (now - (told.get(msg) ?? 0) < 60_000) return;
    told.set(msg, now);
    warn(`Comptes : ${msg}`);
  }
  const failure = (e: unknown): ApiError => {
    if (e instanceof ApiError) return e;
    report(e);
    // 13 = SQLITE_FULL : le disque est plein.
    return new ApiError(errcode(e) === 13 ? 'full' : 'server');
  };

  async function serve(req: IncomingMessage, res: ServerResponse): Promise<void> {
    let call: Call | null = null;
    try {
      const routes = ROUTES.get((req.url ?? '').split('?')[0]!);
      if (!routes) throw new ApiError('invalid', 404);
      const route = routes.find((r) => r.method === req.method);
      if (!route) { res.setHeader('Allow', routes.map((r) => r.method).join(', ')); throw new ApiError('invalid', 405); }
      if (stopping) throw new ApiError('server', 503, 5);
      if (!warnedProxy) { const p = proxyProblem(req, cfg); if (p) { warnedProxy = true; warn(p); } }
      const net = networkOf(clientIp(req, cfg)).key;
      kit.guard.call(net);
      if (route.method !== 'GET') {
        // Deux verrous contre les autres sites : l'origine, et un type de contenu qu'un formulaire ne sait pas envoyer.
        if (!originAllowed(req, cfg)) throw new ApiError('origin');
        if (!isJson(req)) throw new ApiError('invalid');
      }
      call = new Call(kit, req, res, net);
      await route.run(call);
    } catch (e) {
      if (e instanceof Gone) res.destroy(); else refuse(req, res, failure(e), call?.headers);
    }
  }

  const minute = setInterval(() => kit.guard.sweep(), 60_000);
  const daily = setInterval(() => { try { store.sweep(t.sessionDays, t.idleDays); } catch (e) { report(e); } }, DAY);
  minute.unref(); daily.unref();

  return {
    enabled: true,
    note: `Comptes : ${store.count()} dans « ${own.dataDir} ».`,
    handle(req, res) {
      const job = serve(req, res).catch(report).finally(() => running.delete(job));
      running.add(job);
    },
    async close() {
      stopping = true;
      clearInterval(minute); clearInterval(daily);
      await Promise.race([Promise.all(running), new Promise<void>((ok) => { setTimeout(ok, 1500).unref(); })]);
      store.close();
    },
  };
}
