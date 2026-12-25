/** Les routes du contrat (src/net/accountApi.ts), une fois la requête admise par index.ts. */
import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  ACCOUNT_LIMITS as L, BOXES, checkName, checkPassword, nameKey, OWNER_HEADER, ownerTag, showCode, tidyAccountName,
  type AccountError, type BoxId, type Created, type Me,
} from '../../src/net/accountApi.ts';
import type { ServerConfig } from '../config.ts';
import { isRude } from '../names.ts';
import { transaction } from './db.ts';
import type { Gate } from './gate.ts';
import type { Guard } from './guard.ts';
import { ApiError, field, Gone, parseObject, readBody, readCookie, reply, setCookie, text, type Fields } from './http.ts';
import { codeHash, newCode, newToken, same, sha256, type Vault } from './secrets.ts';
import { DAY, infoOf, today, type Account, type Session, type Store } from './store.ts';
import type { AccountsConfig } from './tuning.ts';

export interface Kit {
  readonly cfg: ServerConfig; readonly own: AccountsConfig; readonly store: Store; readonly vault: Vault; readonly guard: Guard;
  /** Requêtes en cours : authentifications, puis rangements. */
  readonly auths: Gate; readonly loads: Gate;
}
interface Visitor { readonly account: Account; readonly session: Session }

/** Une requête en cours : qui la fait, d'où, et les en-têtes à joindre à la réponse. */
export class Call {
  readonly req: IncomingMessage;
  readonly res: ServerResponse;
  readonly net: string;
  readonly kit: Kit;
  readonly headers: Record<string, string> = {};
  /** Session ouverte sur cet appareil, ou null. */
  readonly who: Visitor | null;
  constructor(kit: Kit, req: IncomingMessage, res: ServerResponse, net: string) {
    this.kit = kit; this.req = req; this.res = res; this.net = net;
    this.who = this.identify();
  }
  private identify(): Visitor | null {
    const token = readCookie(this.req, this.kit.cfg), who = token ? this.lookup(token) : null;
    if (token && !who) this.cookie(null);
    // Durée glissante, avancée au plus une fois par jour.
    if (token && who && who.session.seen < today()) { this.kit.store.renew(who.session); this.cookie(token); }
    return who;
  }
  cookie(token: string | null): void { this.headers['Set-Cookie'] = setCookie(this.req, this.kit.cfg, token, this.kit.own.tuning.sessionDays); }
  /** Ouvre une session neuve ; celle que l'appareil avait déjà, sur ce compte ou un autre, est fermée. */
  open(account: Account): void {
    const { store, own } = this.kit, token = newToken(), before = readCookie(this.req, this.kit.cfg);
    if (before) store.closeSession(sha256(before));
    store.openSession(account.id, sha256(token), own.tuning.sessionsPerAccount);
    this.cookie(token);
  }
  /** Exige une session, et que ce soit celle du compte affiché dans l'onglet qui demande. */
  must(who = this.who): Visitor {
    if (!who) throw new ApiError('session');
    const owner = this.req.headers[OWNER_HEADER.toLowerCase()];
    if (owner === undefined) throw new ApiError('invalid');
    if (owner !== ownerTag(who.account.name)) throw new ApiError('session');
    return who;
  }
  /** Relit la session : elle a pu être fermée, ou le compte effacé, pendant un envoi ou un calcul. */
  still(): Visitor {
    const token = readCookie(this.req, this.kit.cfg);
    return this.must(token ? this.lookup(token) : null);
  }
  private lookup(token: string): Visitor | null {
    const { own, store } = this.kit, session = store.session(sha256(token), own.tuning.sessionDays), account = session && store.account(session.account);
    return session && account ? { account, session } : null;
  }
  /** Occupe une place jusqu'à la fin de la réponse. À appeler avant de lire un corps ou de charger un rangement. */
  hold(gate: Gate, weight: number): void {
    const free = gate.take(this.net, weight), late = setTimeout(() => this.res.destroy(), this.kit.own.tuning.requestMs);
    this.res.once('close', () => { clearTimeout(late); free(); });
  }
  async body(max: number, ms: number): Promise<Fields> { return parseObject(await readBody(this.req, max, ms)); }
  auth(): Promise<Fields> { this.hold(this.kit.auths, 1); return this.body(L.authBytes, this.kit.own.tuning.authBodyMs); }
  readonly gone = (): boolean => this.res.destroyed;
  send(body: unknown, status = 200): void { reply(this.res, status, body, this.headers); }
  me(account: Account | null): void { this.send({ enabled: true, account: account && infoOf(account) } satisfies Me); }
  created(account: Account, code: string, status: number): void { this.send({ enabled: true, account: infoOf(account), code: showCode(code) } satisfies Created, status); }
}
/** Pseudo visé par un essai, connu ou non ; borné, car il sert de clé en mémoire. */
const targetOf = (name: string): string => nameKey(name).slice(0, 40);
const deny = (e: AccountError | null): void => { if (e) throw new ApiError(e); };
/** Résultat d'une transaction : null = la donnée a changé pendant le calcul, on se comporte comme si l'essai était faux. */
function sure<T>(v: T | null): T { if (v === null) throw new ApiError('credentials'); return v; }

async function create(c: Call): Promise<void> {
  const { store, vault, guard, own } = c.kit, b = await c.auth();
  const name = tidyAccountName(text(b, 'name')), password = text(b, 'password');
  deny(checkName(name) ?? (isRude(name) ? 'nameRude' : checkPassword(password, name)));
  if (store.count() >= own.maxAccounts || store.usedBytes() >= own.dataMaxBytes) throw new ApiError('full');
  if (store.find(name)) { guard.probe(c.net); throw new ApiError('nameTaken'); }
  guard.work(c.net);
  const back = guard.birth(c.net);
  try {
    const pass = await vault.hash(password, c.net, c.gone), code = newCode();
    // Plus personne pour lire le code de secours : mieux vaut ne rien créer.
    if (c.gone()) throw new Gone();
    const account = transaction(store.db, () => {
      const a = store.create(name, pass, codeHash(code));
      if (a) c.open(a);
      return a;
    });
    if (!account) throw new ApiError('nameTaken');
    c.created(account, code, 201);
  } catch (e) { back(); throw e; }
}

/** Vérifie un mot de passe en comptant l'essai. Même travail et même réponse quand le compte n'existe pas. */
async function prove(c: Call, account: Account | null, target: string, password: string): Promise<Account> {
  const { vault, guard } = c.kit;
  guard.work(c.net);
  const back = guard.attempt(c.net, target);
  let ok: boolean;
  try { ok = await vault.verify(password, account?.pass ?? null, c.net, c.gone); } catch (e) { back(); throw e; }
  if (!ok || !account) throw new ApiError('credentials');
  back();
  return account;
}

async function login(c: Call): Promise<void> {
  const { store, vault } = c.kit, b = await c.auth(), name = text(b, 'name'), password = text(b, 'password');
  const account = await prove(c, store.find(name), targetOf(name), password);
  const fresh = vault.stale(account.pass) ? await vault.hash(password, c.net, c.gone) : null;
  c.me(sure(transaction(store.db, () => {
    const now = store.account(account.id);
    if (now?.pass !== account.pass) return null;
    if (fresh) store.setPass(now, fresh);
    c.open(now);
    return now;
  })));
}

async function logout(c: Call): Promise<void> {
  await c.auth();
  const token = readCookie(c.req, c.kit.cfg);
  if (token) c.kit.store.closeSession(sha256(token));
  c.cookie(null);
  c.me(null);
}

async function recover(c: Call): Promise<void> {
  const { store, vault, guard } = c.kit, b = await c.auth();
  const name = text(b, 'name'), given = codeHash(text(b, 'code')), password = text(b, 'password');
  deny(checkPassword(password, name));
  const back = guard.attempt(c.net, `code|${targetOf(name)}`), account = store.find(name);
  // Le code a 100 bits : une comparaison d'empreintes suffit, et sa durée ne dit pas si le compte existe.
  if (!same(given, account?.code ?? codeHash('')) || !account) throw new ApiError('credentials');
  back();
  guard.work(c.net);
  const pass = await vault.hash(password, c.net, c.gone), code = newCode();
  if (c.gone()) throw new Gone();
  sure(transaction(store.db, () => {
    if (!store.setCode(account, codeHash(code)) || !store.setPass(account, pass)) return null;
    store.closeOthers(account.id);
    c.open(account);
    return true;
  }));
  c.created(account, code, 200);
}

/**
 * Geste réservé au joueur connecté qui redonne son mot de passe. Session et mot de passe sont relus après l'envoi, puis au moment d'agir :
 * une requête déjà partie ne survit pas à un changement de mot de passe fait ailleurs.
 */
async function sensitive(c: Call): Promise<{ b: Fields; name: string; prove: () => Promise<void>; act: <T>(job: (now: Visitor) => T) => T }> {
  c.must();
  const b = await c.auth(), { account } = c.still();
  return {
    b, name: account.name,
    prove: async () => { await prove(c, account, account.key, text(b, 'password')); },
    act: (job) => transaction(c.kit.store.db, () => {
      const now = c.still();
      if (now.account.pass !== account.pass) throw new ApiError('credentials');
      return job(now);
    }),
  };
}

/** Le code de secours change aussi : quelqu'un qui a eu le mot de passe a pu s'en faire donner un, et reviendrait par là. */
async function password(c: Call): Promise<void> {
  const { store, vault } = c.kit, { b, name, prove: check, act } = await sensitive(c), next = text(b, 'next');
  deny(checkPassword(next, name));
  await check();
  const pass = await vault.hash(next, c.net, c.gone), fresh = newCode();
  // Plus personne pour lire le nouveau code : l'ancien doit continuer de valoir.
  if (c.gone()) throw new Gone();
  const { account } = act((now) => {
    store.setPass(now.account, pass);
    store.setCode(now.account, codeHash(fresh));
    store.closeOthers(now.account.id, now.session.id);
    return now;
  });
  c.created(account, fresh, 200);
}

async function code(c: Call): Promise<void> {
  const { prove: check, act } = await sensitive(c), fresh = newCode();
  await check();
  if (c.gone()) throw new Gone();
  act(({ account }) => c.kit.store.setCode(account, codeHash(fresh)));
  c.send({ code: showCode(fresh) });
}

async function remove(c: Call): Promise<void> {
  const { prove: check, act } = await sensitive(c);
  await check();
  act(({ account }) => c.kit.store.remove(account.id));
  c.kit.store.flush();
  c.cookie(null);
  c.me(null);
}

/** Poids d'une requête de rangement avant tout contenu. */
const SMALL = 16 * 1024;
const isoDay = (ms: number): string => new Date(ms).toISOString().slice(0, 10);
async function exported(c: Call): Promise<void> {
  const { account } = c.must(), { store, own } = c.kit;
  c.hold(c.kit.loads, SMALL + store.boxBytes(account.id));
  const { progress, skirmish, campaign } = store.boxes(account.id);
  c.headers['Content-Disposition'] = 'attachment; filename="royality.json"';
  c.send({
    game: 'Royality', exportedAt: new Date().toISOString(),
    account: { name: account.name, createdAt: isoDay(account.created), lastVisit: isoDay(account.seen) },
    sessions: store.sessionDays(account.id).map((seen) => ({ lastUse: isoDay(seen), expires: isoDay(seen + own.tuning.sessionDays * DAY) })),
    progress: { rev: progress.rev, data: progress.data === null ? null : parseObject(progress.data) },
    // Parties en cours : JSON compressé (gzip), en base64.
    skirmish, campaign,
  });
}

const GZIP = 'H4sI'; // 1f 8b 08 en base64
const BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
/** Le contenu reste opaque : on refuse seulement ce que le jeu n'a pas pu écrire, sans jamais rien décompresser. */
function checkBox(id: BoxId, data: string): void {
  if (Buffer.byteLength(data) > (id === 'progress' ? L.progressBytes : L.saveBytes)) throw new ApiError('tooBig');
  if (id === 'progress') parseObject(data);
  else if (!data.startsWith(GZIP) || !BASE64.test(data)) throw new ApiError('invalid');
}

function getBoxes(c: Call): void {
  const { store, loads } = c.kit, { account } = c.must();
  c.hold(loads, SMALL + store.boxBytes(account.id));
  c.send(store.boxes(account.id));
}

async function putBox(c: Call, id: BoxId): Promise<void> {
  const { store, guard, own, loads } = c.kit, { account } = c.must(), t = own.tuning;
  // La progression est du JSON dans du JSON : ses guillemets doublent. Le base64 passe tel quel.
  const max = (id === 'progress' ? 2 * L.progressBytes : L.saveBytes) + 1024, told = Number(c.req.headers['content-length'] ?? max);
  // La réponse rend ce qui vient d'arriver ou, en cas de conflit, ce qui est déjà là.
  c.hold(loads, SMALL + Math.max(told <= max ? told : 0, store.boxBytes(account.id, id)));
  guard.write(account.id);
  const b = await c.body(max, t.boxBodyMs);
  const base = field(b, 'base'), data = field(b, 'data');
  if (typeof base !== 'number' || !Number.isSafeInteger(base) || base < 0 || (data !== null && typeof data !== 'string')) throw new ApiError('invalid');
  if (data !== null) checkBox(id, data);
  c.still();
  const now = store.box(account.id, id);
  if (now.rev !== base) return c.send(now, 409);
  const grow = (data?.length ?? 0) - (now.data?.length ?? 0);
  if (grow > 0 && store.usedBytes() + grow > own.dataMaxBytes * (id === 'progress' ? 1 : t.saveShare)) throw new ApiError('full');
  if (!store.putBox(account.id, id, base, data)) return c.send(store.box(account.id, id), 409);
  c.send({ rev: base + 1, data });
}

export type Method = 'GET' | 'POST' | 'PUT';
export interface Route { readonly method: Method; readonly run: (c: Call) => Promise<void> }
const get = (run: (c: Call) => void): Route => ({ method: 'GET', run: async (c) => run(c) });
const post = (run: (c: Call) => Promise<void>): Route => ({ method: 'POST', run });

/** Adresse → routes. /api/account sert à la fois la lecture et la création. */
export const ROUTES: ReadonlyMap<string, readonly Route[]> = new Map<string, readonly Route[]>([
  ['/api/account', [get((c) => c.me(c.who?.account ?? null)), post(create)]],
  ['/api/account/login', [post(login)]],
  ['/api/account/logout', [post(logout)]],
  ['/api/account/recover', [post(recover)]],
  ['/api/account/password', [post(password)]],
  ['/api/account/code', [post(code)]],
  ['/api/account/delete', [post(remove)]],
  ['/api/account/export', [{ method: 'GET', run: exported }]],
  ['/api/boxes', [get(getBoxes)]],
  ...BOXES.map((id): [string, Route[]] => [`/api/boxes/${id}`, [{ method: 'PUT', run: (c) => putBox(c, id) }]]),
]);
