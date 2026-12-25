/** Ce qui protège les comptes : cookies, autres sites, corps abusifs, robots, créations simultanées. */
import { EventEmitter } from 'node:events';
import type { IncomingMessage } from 'node:http';
import { connect } from 'node:net';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Gone, readBody } from '../../server/accounts/http.ts';
import { Vault } from '../../server/accounts/secrets.ts';
import { DEFAULT_TUNING } from '../../server/accounts/tuning.ts';
import { ACCOUNT_LIMITS, OWNER_HEADER } from '../../src/net/accountApi.ts';
import { Bench, gz, PASS, PASS2, sleep, type Answer, type Device } from './server-kit.ts';

let b: Bench;
beforeEach(() => { b = new Bench(); });
afterEach(async () => { vi.restoreAllMocks(); await b.end(); });
const error = (r: Answer): string => (r.body as { error: string }).error;
const burst = (n: number, f: (i: number) => Promise<Answer>): Promise<Answer[]> => Promise.all(Array.from({ length: n }, (_, i) => f(i)));

describe('cookies', () => {
  it('https derrière un proxy : __Host-, Secure, et le cookie simple n’y vaut rien', async () => {
    await b.start();
    const d = b.device(), r = await d.post('', { name: 'Anne', password: PASS });
    expect(r.cookies).toHaveLength(1);
    expect(r.cookies[0]).toMatch(/^__Host-royality=[\w-]{43}; Path=\/; Max-Age=15552000; HttpOnly; SameSite=Strict; Secure$/);
    const token = d.jar.get('__Host-royality')!, posed = b.device();
    posed.jar.set('royality', token);
    expect(await posed.name()).toBeNull();
  });
  it('dans un sous-dossier : le cookie ne part que vers le jeu', async () => {
    await b.start({}, {}, { publicUrl: 'https://jeu.test', basePath: '/royality' });
    const d = b.device(), r = await d.post('', { name: 'Anne', password: PASS });
    expect(r.cookies[0]).toMatch(/^__Secure-royality=[\w-]{43}; Path=\/royality; Max-Age=15552000; HttpOnly; SameSite=Strict; Secure$/);
    expect(await d.name()).toBe('Anne');
  });
  it('http sur le réseau de la maison : cookie simple', async () => {
    await b.start({}, {}, { trustProxy: 0 });
    const d = b.device('', 'http'), r = await d.post('', { name: 'Anne', password: PASS });
    expect(r.cookies[0]).toMatch(/^royality=[\w-]{43}; Path=\/; Max-Age=15552000; HttpOnly; SameSite=Strict$/);
    expect(await d.name()).toBe('Anne');
    expect((await d.post('/logout')).cookies[0]).toMatch(/^royality=; Path=\/; Max-Age=0; HttpOnly; SameSite=Strict$/);
  });
  it('proxy qui n’annonce pas https : l’Origin de la page suffit', async () => {
    await b.start();
    const d = b.device(), silent = { headers: { 'x-forwarded-proto': '' } };
    expect((await d.post('', { name: 'Anne', password: PASS }, silent)).cookies[0]).toContain('__Host-');
    expect((await d.get('/api/account', silent)).body).toMatchObject({ account: { name: 'Anne' } });
  });
  it('se connecter renouvelle le jeton et ferme l’ancien', async () => {
    await b.start();
    const d = b.device(), old = b.device();
    await d.signUp('Anne');
    for (const [k, v] of d.jar) old.jar.set(k, v);
    await d.post('/login', { name: 'Anne', password: PASS });
    expect(d.jar.get('__Host-royality')).not.toBe(old.jar.get('__Host-royality'));
    expect([await d.name(), await old.name()]).toEqual(['Anne', null]);
  });
  it('vingt sessions par compte : la plus ancienne cède sa place', async () => {
    await b.start({ sessionsPerAccount: 3 });
    const all: Device[] = [b.device()];
    await all[0]!.signUp('Anne');
    for (let i = 0; i < 3; i++) { const d = b.device(); await d.post('/login', { name: 'Anne', password: PASS }); all.push(d); }
    expect(await Promise.all(all.map((d) => d.name()))).toEqual([null, 'Anne', 'Anne', 'Anne']);
    expect(DEFAULT_TUNING.sessionsPerAccount).toBe(20);
  });
});

describe('requêtes hostiles', () => {
  it('Origin étrangère ou type de contenu d’un formulaire : refusé sur toute écriture', async () => {
    await b.start();
    const d = b.device();
    await d.signUp('Anne');
    for (const origin of ['https://pirate.fr', 'null', 'https://jeu.exemple.fr.pirate.fr', 'chrome-extension://abc']) {
      for (const p of ['/logout', '/delete', '/login', '']) expect(await d.post(p, { password: PASS }, { headers: { origin } })).toMatchObject({ status: 403, body: { error: 'origin' } });
      expect((await d.put('progress', 0, '{}', { headers: { origin } })).status).toBe(403);
    }
    for (const type of ['text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data', 'application/jsonp', '']) expect(await d.post('/logout', {}, { headers: { 'content-type': type } })).toMatchObject({ status: 400, body: { error: 'invalid' } });
    expect((await d.ask('OPTIONS', '/api/account/login', undefined, { headers: { origin: 'https://pirate.fr' } })).headers['access-control-allow-origin']).toBeUndefined();
    expect(await d.name()).toBe('Anne');
    expect((await d.post('/logout', {}, { headers: { 'content-type': 'Application/JSON; charset=utf-8', origin: '' } })).status).toBe(200);
  });

  it('JSON tordu : jamais interprété', async () => {
    await b.start();
    const d = b.device();
    const raws = ['', 'null', '[]', '"a"', '{"name":"Anne"', `{"__proto__":{"name":"Anne","password":"${PASS}"}}`, `{"constructor":{"name":"Anne"},"password":"${PASS}"}`, '['.repeat(4000), Buffer.from([0x7b, 0xff, 0x7d])];
    for (const raw of raws) expect(await d.post('', null, { raw })).toMatchObject({ status: 400, body: { error: 'invalid' } });
    // Une clé inconnue reste sans effet.
    expect((await d.post('', { name: 'Anne', password: PASS, id: 7, created: 1, __proto__: { admin: true } })).status).toBe(201);
    for (const p of ['/api/boxes/__proto__', '/api/boxes/constructor', '/api/__proto__', '/api/account/', '/api/boxes/progress/..']) expect((await d.ask('PUT', p, { base: 0, data: '{}' })).status).toBe(404);
  });

  it('corps énorme : réponse 413 lisible, sans tout avaler', async () => {
    await b.start();
    const d = b.device(), raw = `{"name":"${'a'.repeat(3 * 1024 * 1024)}"}`;
    expect(await d.post('/login', null, { raw: `{"name":"${'a'.repeat(ACCOUNT_LIMITS.authBytes)}"}` })).toMatchObject({ status: 413, body: { error: 'tooBig' } });
    expect(await d.post('/login', null, { raw, headers: { 'content-length': '', 'transfer-encoding': 'chunked' } }).catch(() => 'coupé')).toSatisfy((r: Answer | string) => r === 'coupé' || (r as Answer).status === 413);
    expect((await d.get('/api/account')).status).toBe(200);
  });

  it('corps au compte-gouttes : coupé après le délai', async () => {
    await b.start({ authBodyMs: 250 });
    const s = connect(b.app.port, '127.0.0.1'), t = Date.now();
    let got = '';
    s.on('data', (c) => { got += String(c); });
    s.on('error', () => { /* coupure attendue */ });
    s.write('POST /api/account/login HTTP/1.1\r\nHost: x\r\nContent-Type: application/json\r\nContent-Length: 4000\r\n\r\n{');
    const drip = setInterval(() => s.write(' '), 50);
    await new Promise<void>((ok) => { s.once('close', () => ok()); });
    clearInterval(drip);
    expect(got).toMatch(/^HTTP\/1\.1 400 /);
    expect(Date.now() - t).toBeLessThan(3000);
  });
});

describe('requêtes qui durent', () => {
  /** Envoie des en-têtes et le début d'un corps, puis se tait. */
  const hang = async (n: number, ip: string, path: string, extra = ''): Promise<{ heard: string[]; drop: () => void }> => {
    const heard: string[] = [], all = Array.from({ length: n }, (_, i) => {
      const s = connect(b.app.port, '127.0.0.1');
      heard[i] = '';
      s.on('data', (c) => { heard[i] += String(c); });
      s.on('error', () => { /* coupure attendue */ });
      s.write(`${path} HTTP/1.1\r\nHost: x\r\nX-Forwarded-For: ${ip}\r\nContent-Type: application/json\r\n${extra}Transfer-Encoding: chunked\r\n\r\n1\r\n{\r\n`);
      return s;
    });
    await sleep(300);
    return { heard, drop: () => { for (const s of all) s.destroy(); } };
  };
  const refused = (heard: string[]): string[] => heard.filter((h) => /^HTTP\/1\.1 (429|503) [^]*"slowDown","retry":\d+/.test(h));

  it('corps reçu en petits morceaux : ne pèse que son contenu ; en miettes, coupé', async () => {
    setFlagsFromString('--expose-gc');
    const gc = runInNewContext('gc') as () => void, weigh = (): number => { gc(); const m = process.memoryUsage(); return (m.heapUsed + m.external) / 1024 / 1024; };
    const n = 24_000, before = weigh();
    const read = (): { req: EventEmitter; body: Promise<Buffer> } => {
      const req = Object.assign(new EventEmitter(), { headers: {}, pause: () => { /* rien */ } });
      return { req, body: readBody(req as unknown as IncomingMessage, n * 16, 60_000) };
    };
    const calm = read();
    for (let i = 0; i < n; i++) calm.req.emit('data', Buffer.alloc(16, 97 + i % 26));
    expect(weigh() - before).toBeLessThan(2);
    calm.req.emit('end');
    const got = await calm.body;
    expect([got.length, got.subarray(0, 18).toString(), got.at(-1)]).toEqual([n * 16, `${'a'.repeat(16)}bb`, 97 + (n - 1) % 26]);
    const crumbs = read();
    for (let i = 0; i < 400; i++) crumbs.req.emit('data', Buffer.from('a'));
    await expect(crumbs.body).rejects.toBeInstanceOf(Gone);
  });

  it('connexions au compte-gouttes : un réseau n’occupe que sa part, les autres entrent, tout se libère', async () => {
    await b.start({ authRoom: { perNet: 20, total: 30 } });
    await b.device('192.0.2.1').signUp('Anne');
    const a = await hang(50, '198.51.100.1', 'POST /api/account/login'), c = await hang(50, '198.51.100.2', 'POST /api/account/login');
    expect([refused(a.heard).length, refused(c.heard).length]).toEqual([30, 40]);
    // Plus de place en tout, mais un réseau qui n'occupait rien passe encore.
    expect((await b.device('192.0.2.2').post('/login', { name: 'Anne', password: PASS })).status).toBe(200);
    expect(await b.device('198.51.100.1').post('/login', { name: 'Anne', password: PASS })).toMatchObject({ status: 429, body: { error: 'slowDown', retry: 3 } });
    expect((await b.device('198.51.100.1').get('/api/health')).status).toBe(200);
    a.drop(); c.drop();
    await sleep(200);
    expect((await burst(20, () => b.device('198.51.100.1').post('/login', { name: 'Anne', password: 'faux mais poli' }))).filter((r) => r.status === 503)).toEqual([]);
    expect((await b.device('198.51.100.1').post('/logout')).status).toBe(200);
  });

  it('rangements au compte-gouttes : comptés en octets, annoncés ou non', async () => {
    await b.start({ boxRoom: { perNet: 1024 * 1024, total: 4 * 1024 * 1024 } });
    const d = b.device();
    await d.signUp('Anne');
    const cookie = `Cookie: ${[...d.jar].map(([k, v]) => `${k}=${v}`).join('; ')}\r\n${OWNER_HEADER}: anne\r\n`;
    const a = await hang(6, d.ip, 'PUT /api/boxes/skirmish', cookie);
    expect(refused(a.heard)).toHaveLength(4);
    // Une petite progression passe encore à côté ; une grosse partie attend.
    expect((await d.put('progress', 0, '{"a":1}')).status).toBe(200);
    expect(await d.put('campaign', 0, `H4sI${'A'.repeat(300 * 1024)}`)).toMatchObject({ status: 429, body: { error: 'slowDown' } });
    a.drop();
    await sleep(200);
    expect((await d.put('campaign', 0, `H4sI${'A'.repeat(300 * 1024)}`)).status).toBe(200);
    // Les lectures pèsent ce qu'elles rendent : dix d'un coup ne tiennent pas, une si.
    const reads = await burst(10, () => d.get('/api/boxes'));
    expect(reads.filter((r) => r.status === 200).length).toBeGreaterThan(0);
    for (const r of reads.filter((x) => x.status !== 200)) expect(r.body).toMatchObject({ error: 'slowDown' });
    expect((await d.get('/api/boxes')).status).toBe(200);
  });

  it('requête qui n’en finit pas : coupée', async () => {
    await b.start({ requestMs: 300 });
    const s = connect(b.app.port, '127.0.0.1'), t = Date.now();
    s.on('error', () => { /* coupure attendue */ });
    s.resume();
    s.write('POST /api/account/login HTTP/1.1\r\nHost: x\r\nContent-Type: application/json\r\nContent-Length: 4000\r\n\r\n{');
    await new Promise<void>((ok) => { s.once('close', () => ok()); });
    expect(Date.now() - t).toBeLessThan(2000);
  });

  it('une classe enregistre ses parties en même temps, derrière la même box', async () => {
    await b.start();
    const all = Array.from({ length: 35 }, () => b.device()), save = `H4sI${'A'.repeat(200 * 1024)}`;
    for (const [i, d] of all.entries()) await d.signUp(`Élève ${i}`);
    expect((await Promise.all(all.map((d) => d.put('skirmish', 0, save)))).map((r) => r.status)).toEqual(Array(35).fill(200));
    expect((await Promise.all(all.map((d) => d.get('/api/boxes')))).map((r) => r.status)).toEqual(Array(35).fill(200));
  });
});

describe('robots', () => {
  it('forçage : le réseau de l’attaquant est freiné, jamais le vrai joueur', async () => {
    await b.start();
    const anne = b.device('203.0.113.1');
    await anne.signUp('Anne');
    const robot = b.device('198.51.100.66'), tries = await burst(30, (i) => robot.post('/login', { name: 'Anne', password: `essai ${i}` }));
    expect(tries.filter((r) => r.status === 401)).toHaveLength(DEFAULT_TUNING.pair.burst);
    const no = tries.find((r) => r.status === 429)!;
    expect(no.body).toMatchObject({ error: 'slowDown', retry: expect.any(Number) as number });
    expect(no.headers['retry-after']).toBe(String((no.body as { retry: number }).retry));
    // Même le bon mot de passe ne passe plus de là : deviner ne sert à rien.
    expect((await robot.post('/login', { name: 'Anne', password: PASS })).status).toBe(429);
    expect((await b.device('203.0.113.1').post('/login', { name: 'anne', password: PASS })).status).toBe(200);
    expect((await b.device('192.0.2.50').post('/login', { name: 'anne', password: PASS })).status).toBe(200);
  });

  it('attaque depuis cent réseaux : chacun a moins d’essais, le joueur entre toujours, même d’ailleurs', async () => {
    await b.start({ hashQueue: 5000 });
    await b.device().signUp('Anne');
    const wrong = (ip: string, n: number): Promise<Answer[]> => burst(n, () => b.device(ip).post('/login', { name: 'Anne', password: 'au hasard' }));
    for (let i = 0; i < 8; i++) await wrong(`198.51.100.${i}`, 12);
    const late = await wrong('198.51.101.1', 12);
    expect(late.filter((r) => r.status === 401)).toHaveLength(DEFAULT_TUNING.pairHot.burst);
    const away = b.device('192.0.2.9');
    expect((await away.post('/login', { name: 'Anne', password: 'faute de frappe' })).status).toBe(401);
    expect((await away.post('/login', { name: 'Anne', password: PASS })).status).toBe(200);
  });

  it('même mot de passe essayé sur mille pseudos : freiné par réseau, IPv6 comptée par /64', async () => {
    await b.start({ work: { rate: 1, burst: 1000 }, hashQueue: 5000, hashQueuePerNet: 5000 });
    const all = await burst(100, (i) => b.device(`2001:db8:1:2::${i}`).post('/login', { name: `Joueur ${i}`, password: 'soleil 1234' }));
    expect(all.filter((r) => r.status === 401)).toHaveLength(DEFAULT_TUNING.fails.burst);
    expect((await b.device('2001:db8:1:3::1').post('/login', { name: 'Joueur 1', password: 'soleil 1234' })).status).toBe(401);
  });

  it('une classe derrière la même box : 35 comptes, puis 35 connexions avec une faute chacun', async () => {
    await b.start();
    const made = await burst(35, (i) => b.device().post('', { name: `Élève ${i}`, password: PASS }));
    expect(made.map((r) => r.status)).toEqual(Array(35).fill(201));
    expect((await burst(35, (i) => b.device().post('/login', { name: `eleve ${i}`, password: i % 2 ? PASS : 'papier decoupe' }))).filter((r) => r.status === 200)).toHaveLength(17);
    const more = await burst(20, (i) => b.device().post('', { name: `Robot ${i}`, password: PASS }));
    expect(more.filter((r) => r.status === 201)).toHaveLength(DEFAULT_TUNING.births.burst - 35);
    expect(more.filter((r) => error(r) === 'slowDown').length).toBe(20 - (DEFAULT_TUNING.births.burst - 35));
    expect((await b.device('192.0.2.1').post('', { name: 'Voisin', password: PASS })).status).toBe(201);
  });

  it('file de calculs pleine : 503 slowDown, et les autres réseaux passent avant la fin de la file', async () => {
    await b.start({ logN: 14, p: 3, hashQueuePerNet: 12 });
    const order: string[] = [];
    const crowd = burst(30, (i) => b.device('198.51.100.1').post('/login', { name: `Foule ${i}`, password: PASS }).then((r) => { if (r.status === 401) order.push('foule'); return r; }));
    await sleep(60);
    const other = await b.device('192.0.2.1').post('/login', { name: 'Anne', password: PASS });
    order.push('autre');
    expect(other.status).toBe(401);
    const full = (await crowd).filter((r) => r.status === 503);
    expect(full.length).toBeGreaterThan(0);
    expect(full[0]!.body).toEqual({ error: 'slowDown', retry: 5 });
    expect(order.indexOf('autre')).toBeLessThan(order.length - 4);
  });

  it('pseudo connu ou non : même réponse, durées comparables avec le vrai scrypt', async () => {
    await b.start({ logN: DEFAULT_TUNING.logN, p: DEFAULT_TUNING.p, pair: { rate: 1, burst: 100 }, aimed: { rate: 1, burst: 100 } });
    await b.device().signUp('Anne');
    const time = async (path: string, name: string, body: object): Promise<number> => {
      const spans: number[] = [];
      for (let i = 0; i < 5; i++) {
        const t = performance.now(), r = await b.device().post(path, { name, ...body });
        spans.push(performance.now() - t);
        expect(r).toMatchObject({ status: 401, body: { error: 'credentials' } });
        expect(r.cookies).toEqual([]);
      }
      return spans.sort((x, y) => x - y)[2]!;
    };
    const known = await time('/login', 'Anne', { password: 'au hasard' }), unknown = await time('/login', 'Personne', { password: 'au hasard' });
    expect(known).toBeGreaterThan(40);
    expect(Math.abs(known - unknown)).toBeLessThan(Math.max(known, unknown) * 0.5);
    const code = { code: 'A'.repeat(20), password: PASS };
    expect(Math.abs(await time('/recover', 'Anne', code) - await time('/recover', 'Personne', code))).toBeLessThan(20);
  });
});

describe('concurrence', () => {
  it('deux créations simultanées du même pseudo : une seule gagne', async () => {
    await b.start({ hashAtOnce: 4 });
    const names = ['Loïc', 'loic', 'LOÏC', 'Lo-ïc', 'l.o.i.c', 'Loic'];
    const all = await burst(names.length, (i) => b.device(`203.0.113.${i}`).post('', { name: names[i], password: PASS }));
    expect(all.filter((r) => r.status === 201)).toHaveLength(1);
    expect(all.filter((r) => r.status === 409 && error(r) === 'nameTaken')).toHaveLength(names.length - 1);
  });
  it('deux secours simultanés avec le même code : un seul passe', async () => {
    await b.start({ hashAtOnce: 4 });
    const code = await b.device().signUp('Anne');
    const all = await burst(4, (i) => b.device(`203.0.113.${i}`).post('/recover', { name: 'Anne', code, password: `nouveau secret ${i}` }));
    expect(all.map((r) => r.status).sort()).toEqual([200, 401, 401, 401]);
  });
  it('mot de passe changé ailleurs : une requête déjà partie de l’intrus n’aboutit pas', async () => {
    await b.start({ hashAtOnce: 4 });
    const anne = b.device(), code = await anne.signUp('Anne');
    let pass = PASS;
    const ways: [string, (d: Device, until: Promise<unknown>) => Promise<Answer>][] = [
      ['suppression', (d, until) => d.post('/delete', { password: pass }, { until })],
      ['code', (d, until) => d.post('/code', { password: pass }, { until })],
      ['mot de passe', (d, until) => d.post('/password', { password: pass, next: 'à moi maintenant' }, { until })],
      ['partie', (d, until) => d.put('skirmish', 0, gz({ vol: 1 }), { until })],
    ];
    for (const [what, go] of ways) {
      const thief = b.device('198.51.100.66');
      expect((await thief.post('/login', { name: 'Anne', password: pass })).status).toBe(200);
      let send = (): void => { /* posé juste après */ };
      const late = go(thief, new Promise<void>((ok) => { send = ok; }));
      await sleep(50);
      const next = pass === PASS ? PASS2 : PASS;
      expect((await anne.post('/password', { password: pass, next })).status).toBe(200);
      send();
      expect(await late, what).toMatchObject({ status: 401, body: { error: 'session' } });
      pass = next;
    }
    expect((await anne.get('/api/boxes')).body).toMatchObject({ skirmish: { rev: 0 } });
    expect((await b.device().post('/login', { name: 'Anne', password: pass })).status).toBe(200);
    expect((await b.device().post('/recover', { name: 'Anne', code, password: PASS })).status).toBe(401);
  });
  it('mot de passe changé pendant le calcul d’une suppression : le compte reste', async () => {
    await b.start({ hashAtOnce: 4 });
    const anne = b.device(), thief = b.device('198.51.100.66');
    await anne.signUp('Anne');
    await thief.post('/login', { name: 'Anne', password: PASS });
    // Le calcul de l'intrus réussit, mais ne se termine qu'une fois le mot de passe changé.
    const verify = Vault.prototype.verify;
    let finish = (): void => { /* posé juste après */ };
    const until = new Promise<void>((ok) => { finish = ok; });
    vi.spyOn(Vault.prototype, 'verify').mockImplementation(async function (this: Vault, ...a) {
      const ok = await verify.apply(this, a);
      if (a[2].includes('198.51.100.66')) await until;
      return ok;
    });
    const drops = [thief.post('/delete', { password: PASS }), thief.post('/code', { password: PASS })];
    await sleep(100);
    expect((await anne.post('/password', { password: PASS, next: PASS2 })).status).toBe(200);
    finish();
    for (const r of await Promise.all(drops)) expect(r).toMatchObject({ status: 401, body: { error: 'session' } });
    expect(await anne.name()).toBe('Anne');
  });
  it('mot de passe changé pendant une connexion avec l’ancien : pas de session ouverte', async () => {
    await b.start({ logN: 14, p: 2 });
    const d = b.device(), thief = b.device();
    await d.signUp('Anne');
    const change = d.post('/password', { password: PASS, next: 'tout neuf 42' });
    await sleep(80);
    const late = await Promise.all([change, thief.post('/login', { name: 'Anne', password: PASS })]);
    expect(late[0].status).toBe(200);
    expect(await d.name()).toBe('Anne');
    expect(await thief.name()).toBeNull();
  });
});
