/** Un serveur de comptes au plus court et des navigateurs simulés, autour des vrais modules du jeu : onglets, cookies, stockage plein, réponses perdues. */
import { vi } from 'vitest';
import { BOXES, checkName, checkPassword, nameKey, type Box, type BoxId } from '../../src/net/accountApi.ts';

export const CODE = 'ABCD-EFGH-JKMN-PQRS-TVWX', PASS = 'papier decoupe';
/** Le contrat HTTP, au plus court. `sid` : le cookie de l'appareil. */
export class Server {
  enabled = true;
  offline = false;
  accounts = new Map<string, { name: string; password: string; boxes: Record<BoxId, Box> }>();
  sessions = new Map<string, string>();
  hits: string[] = [];
  /** La prochaine requête dont le chemin commence ainsi est traitée, mais sa réponse se perd. */
  lose = '';
  private n = 0;
  answer(jar: { sid: string }, url: string, init: RequestInit = {}): Response {
    if (this.offline) throw new TypeError('hors ligne');
    const lost = this.lose !== '' && `${init.method ?? 'GET'} ${url.replace(/^\/api\//, '')}`.startsWith(this.lose);
    const r = this.reply(jar, url, init);
    if (lost) { this.lose = ''; throw new TypeError('réponse perdue'); }
    return r;
  }
  private reply(jar: { sid: string }, url: string, init: RequestInit): Response {
    const path = url.replace(/^\/api\//, ''), method = init.method ?? 'GET';
    this.hits.push(`${method} ${path}`);
    const body = (init.body ? JSON.parse(String(init.body)) : {}) as Record<string, string & number>;
    const say = (v: unknown, status = 200): Response => new Response(JSON.stringify(v), { status, headers: { 'Content-Type': 'application/json' } });
    const key = this.sessions.get(jar.sid), who = key === undefined ? undefined : this.accounts.get(key);
    const info = (a: { name: string }): { name: string; createdAt: number } => ({ name: a.name, createdAt: 0 });
    const enter = (k: string): void => { jar.sid = `s${++this.n}`; this.sessions.set(jar.sid, k); };
    const me = (k?: string): Response => say({ enabled: this.enabled, account: k ? info(this.accounts.get(k)!) : null });
    if (path === 'account' && method === 'GET') return me(who && key);
    if (path === 'account/logout') { this.sessions.delete(jar.sid); return me(); }
    if (path === 'account') {
      const bad = checkName(body.name!) ?? checkPassword(body.password!, body.name!), k = nameKey(body.name!);
      if (bad) return say({ error: bad }, 400);
      if (this.accounts.has(k)) return say({ error: 'nameTaken' }, 409);
      this.accounts.set(k, { name: body.name!, password: body.password!, boxes: Object.fromEntries(BOXES.map((b) => [b, { rev: 0, data: null }])) as Record<BoxId, Box> });
      enter(k);
      return say({ enabled: true, account: info(this.accounts.get(k)!), code: CODE }, 201);
    }
    if (path === 'account/login') {
      const k = nameKey(body.name!);
      if (this.accounts.get(k)?.password !== body.password) return say({ error: 'credentials' }, 401);
      enter(k);
      return me(k);
    }
    if (!who || key === undefined) return say({ error: 'session' }, 401);
    if (path === 'account/delete') {
      if (body.password !== who.password) return say({ error: 'credentials' }, 401);
      this.accounts.delete(key); this.sessions.delete(jar.sid);
      return me();
    }
    if (path === 'account/recover') return say({ error: 'credentials' }, 401);
    if (path === 'account/code') return body.password === who.password ? say({ code: CODE }) : say({ error: 'credentials' }, 401);
    if (path === 'account/password') { if (body.password !== who.password) return say({ error: 'credentials' }, 401); who.password = body.next!; return say({ enabled: true, account: info(who), code: CODE }); }
    if (path === 'boxes') return say(who.boxes);
    const box = who.boxes[path.slice(6) as BoxId];
    if (box.rev !== body.base) return say(box, 409);
    box.rev++; box.data = body.data as string | null;
    return say(box);
  }
}

export interface Mods {
  account: typeof import('../../src/account/account.ts'); campaign: typeof import('../../src/game/campaign.ts');
  store: typeof import('../../src/ui/store.ts'); profile: typeof import('../../src/account/profile.ts');
}
/** Un navigateur : son disque et son cookie. Un onglet : ses modules et ses écouteurs. */
export class Browser {
  /** Place du stockage, en signes ; au-delà, setItem lève comme un vrai navigateur. */
  quota = Infinity;
  disk = new Map<string, string>();
  jar = { sid: '' };
  tabs: Tab[] = [];
  constructor(readonly server: Server) {}
  async tab(): Promise<Tab> {
    const t = new Tab(this);
    this.tabs.push(t);
    t.use();
    vi.resetModules();
    t.m = {
      account: await import('../../src/account/account.ts'), campaign: await import('../../src/game/campaign.ts'),
      store: await import('../../src/ui/store.ts'), profile: await import('../../src/account/profile.ts'),
    };
    t.m.account.startAccount();
    await t.idle();
    return t;
  }
  get keys(): string[] { return [...this.disk.keys()].filter((k) => /campaign|save|\.u\./.test(k)).sort(); }
}
export class Tab {
  m!: Mods;
  private on: Record<string, ((e: unknown) => void)[]> = {};
  constructor(readonly b: Browser) {}
  use(): void {
    const { disk, server, jar } = this.b;
    const tell = (key: string): void => { for (const t of this.b.tabs) if (t !== this) t.fire('storage', { key }); };
    vi.stubGlobal('localStorage', new Proxy({
      getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => {
        if (disk.get(k) === v) return;
        if (v.length > (disk.get(k)?.length ?? 0) && [...disk].reduce((n, [a, b]) => n + (a === k ? 0 : a.length + b.length), k.length + v.length) > this.b.quota) throw new Error('plein');
        disk.set(k, v); tell(k);
      }, removeItem: (k: string) => { if (disk.delete(k)) tell(k); },
    }, { ownKeys: () => [...disk.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) }));
    vi.stubGlobal('sessionStorage', { removeItem: () => undefined });
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => server.answer(jar, url, init));
    const add = (n: string, f: (e: unknown) => void): void => { (this.on[n] ??= []).push(f); };
    vi.stubGlobal('addEventListener', add);
    vi.stubGlobal('document', { addEventListener: add, hidden: false, documentElement: { dataset: {}, style: { setProperty: () => undefined } } });
  }
  fire(name: string, e: unknown = {}): void { for (const f of this.on[name] ?? []) f(e); }
  async idle(): Promise<void> { for (let i = 0; i < 40; i++) await new Promise((r) => { setTimeout(r, 1); }); }
  async sync(): Promise<void> { this.use(); await this.m.account.syncNow(); await this.idle(); }
  win(mission: string, best = 1000): void { this.use(); this.m.campaign.addProgress(this.m.campaign.sanitizeProgress({ missions: { [mission]: { normal: { best, bonus: [] } } } })); }
  /** Partie rangée, de l'autre côté du réseau : ce que le serveur garde. */
  async cloud(kind: 'skirmish' | 'campaign' = 'skirmish', who = 'anne'): Promise<string | null> {
    const { unpack } = await import('../../src/account/zip.ts'), data = this.b.server.accounts.get(who)!.boxes[kind].data;
    return data === null ? null : (JSON.parse((await unpack(data))!) as { data: string }).data;
  }
  store(id: string, minutes: number, mission?: string, data = `${id}@${minutes}`): boolean {
    this.use();
    return this.m.store.storeSolo({ data, info: { at: Date.now(), minutes, race: 'human', map: 'oasis', players: 2, game: id, ...(mission ? { mission } : {}) } });
  }
  /** Ouvre une partie (ou la quitte, avec null), comme le fait menus/flow.ts. */
  async play(kind: 'skirmish' | 'campaign' | null): Promise<void> { this.use(); this.m.profile.inPlay.value = kind; await this.idle(); }
  get solo(): string | null { return this.m.store.soloSave.peek()?.data ?? null; }
  get asked(): string | null { const c = this.m.account.clash.peek(); return c && `${c.mine.data} / ${c.theirs.data}`; }
  get missions(): string[] { return Object.keys(this.m.campaign.progress.peek().missions); }
  get state(): string { return this.m.account.accountState.peek(); }
}
export const save = (id: string, at: number, mission?: string) => ({ data: `partie ${id}`, info: { at, minutes: 3, race: 'human', map: 'oasis', players: 2, game: id, ...(mission ? { mission } : {}) } });
