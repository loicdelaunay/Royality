/** Chaque route du contrat (src/net/accountApi.ts), sur le vrai serveur. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ACCOUNT_LIMITS, CODE_SIGNS, OWNER_HEADER, tidyCode } from '../../src/net/accountApi.ts';
import { Bench, gz, PASS, PASS2, type Device } from './server-kit.ts';

let b: Bench;
let phone: Device;
beforeEach(async () => { b = new Bench(); await b.start(); phone = b.device(); });
afterEach(() => b.end());
const none = { enabled: true, account: null };

describe('compte', () => {
  it('création : connecte, rend un code, refuse les doublons qui se lisent pareil', async () => {
    expect(await phone.get('/api/account')).toMatchObject({ status: 200, body: none });
    const r = await phone.post('', { name: '  Loïc   Le Grand ', password: PASS });
    expect(r.status).toBe(201);
    const { code, account } = r.body as { code: string; account: { name: string; createdAt: number } };
    expect(account.name).toBe('Loïc Le Grand');
    expect(account.createdAt % 86_400_000).toBe(0);
    expect(code).toMatch(/^(\w{4}-){4}\w{4}$/);
    expect([...tidyCode(code)].every((c) => CODE_SIGNS.includes(c))).toBe(true);
    expect((await phone.get('/api/account')).body).toEqual({ enabled: true, account });
    for (const name of ['Loïc Le Grand', 'LOICLEGRAND', 'loïc.le-grand']) expect(await b.device().post('', { name, password: PASS })).toMatchObject({ status: 409, body: { error: 'nameTaken' } });
  });

  it('création : pseudos et mots de passe refusés', async () => {
    const tries: [unknown, unknown, string][] = [
      ['ab', PASS, 'name'], ['x'.repeat(21), PASS, 'name'], ['<b>gras</b>', PASS, 'name'], ['C0nn4rd', PASS, 'nameRude'], ['Anne', 'court', 'password'], ['Anne', 'x9'.repeat(65), 'password'],
      ['Anne', 'motdepasse', 'passwordWeak'], ['Anne Marie', 'annemarie', 'passwordWeak'], ['Anne', 'aaaaaaaaaa', 'passwordWeak'], [12, PASS, 'invalid'], ['Anne', null, 'invalid'], ['Anne', ['papier découpé'], 'invalid'],
    ];
    for (const [name, password, error] of tries) expect(await phone.post('', { name, password })).toMatchObject({ status: 400, body: { error } });
    expect((await phone.get('/api/account')).body).toEqual(none);
  });

  it('connexion depuis un autre appareil, même pseudo écrit autrement et accents composés', async () => {
    await phone.signUp('Zoé', 'éléphant rose');
    const pc = b.device('198.51.100.7');
    expect(await pc.post('/login', { name: 'Zoé', password: 'faux mot de passe' })).toMatchObject({ status: 401, body: { error: 'credentials' } });
    const r = await pc.post('/login', { name: 'ZOE', password: 'éléphant rose'.normalize('NFD') });
    expect(r).toMatchObject({ status: 200, body: { enabled: true, account: { name: 'Zoé' } } });
    expect(await phone.name()).toBe('Zoé');
  });

  it('déconnexion : cette session seulement, et sans session aussi', async () => {
    await phone.signUp('Anne');
    const pc = b.device(), stolen = new Map(phone.jar);
    await pc.post('/login', { name: 'Anne', password: PASS });
    expect(await phone.post('/logout')).toMatchObject({ status: 200, body: none });
    expect(phone.jar.size).toBe(0);
    for (const [k, v] of stolen) phone.jar.set(k, v);
    expect(await phone.name()).toBeNull(); // le jeton ne vaut plus rien côté serveur, et le cookie périmé est retiré
    expect(phone.jar.size).toBe(0);
    expect(await pc.name()).toBe('Anne');
    expect(await b.device().post('/logout')).toMatchObject({ status: 200, body: none });
  });

  it('secours : nouveau mot de passe, nouveau code, tous les autres appareils déconnectés', async () => {
    const code = await phone.signUp('Anne'), pc = b.device();
    expect(await pc.post('/recover', { name: 'Anne', code: 'AAAA-AAAA-AAAA-AAAA-AAAA', password: PASS2 })).toMatchObject({ status: 401, body: { error: 'credentials' } });
    expect(await pc.post('/recover', { name: 'Inconnue', code, password: PASS2 })).toMatchObject({ status: 401, body: { error: 'credentials' } });
    expect(await pc.post('/recover', { name: 'Anne', code, password: 'court' })).toMatchObject({ status: 400, body: { error: 'password' } });
    const r = await pc.post('/recover', { name: 'anne', code: ` ${code.toLowerCase().replaceAll('-', ' ')} `, password: PASS2 });
    expect(r).toMatchObject({ status: 200, body: { enabled: true, account: { name: 'Anne' } } });
    const next = (r.body as { code: string }).code;
    expect(next).not.toBe(code);
    expect(await pc.name()).toBe('Anne');
    expect(await phone.name()).toBeNull();
    expect((await phone.post('/login', { name: 'Anne', password: PASS })).status).toBe(401);
    expect((await phone.post('/recover', { name: 'Anne', code, password: PASS })).status).toBe(401);
    expect((await phone.post('/recover', { name: 'Anne', code: next, password: PASS })).status).toBe(200);
  });

  it('changement de mot de passe : l’ancien est exigé, les autres sessions sont fermées', async () => {
    await phone.signUp('Anne');
    const pc = b.device();
    await pc.post('/login', { name: 'Anne', password: PASS });
    expect(await phone.post('/password', { password: 'pas le bon', next: PASS2 })).toMatchObject({ status: 401, body: { error: 'credentials' } });
    expect(await phone.post('/password', { password: PASS, next: '12345678' })).toMatchObject({ status: 400, body: { error: 'passwordWeak' } });
    expect(await phone.post('/password', { password: PASS, next: PASS2 })).toMatchObject({ status: 200, body: { account: { name: 'Anne' } } });
    expect(await phone.name()).toBe('Anne');
    expect(await pc.name()).toBeNull();
    expect((await pc.post('/login', { name: 'Anne', password: PASS })).status).toBe(401);
    expect((await pc.post('/login', { name: 'Anne', password: PASS2 })).status).toBe(200);
  });

  it('changement de mot de passe : le code de secours change aussi, celui qu’un intrus s’est fait donner ne rouvre rien', async () => {
    await phone.signUp('Anne');
    const thief = b.device('198.51.100.66');
    await thief.post('/login', { name: 'Anne', password: PASS });
    const stolen = ((await thief.post('/code', { password: PASS })).body as { code: string }).code;
    const r = await phone.post('/password', { password: PASS, next: PASS2 }), { code } = r.body as { code: string };
    expect(code).toMatch(/^(\w{4}-){4}\w{4}$/);
    expect(await thief.post('/recover', { name: 'Anne', code: stolen, password: 'je reviens 99' })).toMatchObject({ status: 401, body: { error: 'credentials' } });
    expect(await phone.name()).toBe('Anne');
    expect((await b.device().post('/recover', { name: 'Anne', code, password: PASS })).status).toBe(200);
  });

  it('cookie passé à un autre compte : l’onglet resté sur le premier ne lit, n’écrit ni n’efface rien', async () => {
    await phone.signUp('Anne');
    const tab = b.device();
    await tab.signUp('Bob');
    await tab.put('progress', 0, '{"bob":1}');
    // Le cookie est à Bob, l'onglet affiche Anne ; leurs mots de passe sont les mêmes.
    tab.owner = 'Anne';
    const all = (): Promise<unknown[]> => Promise.all([
      tab.get('/api/boxes'), tab.get('/api/account/export'), tab.put('progress', 1, '{"anne":1}'),
      tab.post('/password', { password: PASS, next: PASS2 }), tab.post('/code', { password: PASS }), tab.post('/delete', { password: PASS }),
    ]);
    for (const r of await all()) expect(r).toMatchObject({ status: 401, body: { error: 'session' }, cookies: [] });
    tab.owner = null;
    for (const r of await all()) expect(r).toMatchObject({ status: 400, body: { error: 'invalid' } });
    expect((await tab.get('/api/boxes', { headers: { [OWNER_HEADER]: 'BOB' } })).status).toBe(401);
    tab.owner = 'BÔB';
    expect((await tab.get('/api/boxes')).body).toMatchObject({ progress: { rev: 1, data: '{"bob":1}' } });
    const zoe = b.device();
    await zoe.signUp('Éloïse 王');
    expect((await zoe.put('progress', 0, '{}')).status).toBe(200);
  });

  it('nouveau code : l’ancien ne vaut plus rien', async () => {
    const old = await phone.signUp('Anne');
    expect((await phone.post('/code', { password: 'pas le bon' })).status).toBe(401);
    const r = await phone.post('/code', { password: PASS }), { code } = r.body as { code: string };
    expect(Object.keys(r.body as object)).toEqual(['code']);
    expect((await b.device().post('/recover', { name: 'Anne', code: old, password: PASS2 })).status).toBe(401);
    expect((await b.device().post('/recover', { name: 'Anne', code, password: PASS2 })).status).toBe(200);
  });

  it('suppression : tout disparaît et le pseudo redevient libre', async () => {
    await phone.signUp('Anne');
    await phone.put('progress', 0, '{"etoiles":3}');
    expect((await phone.post('/delete', { password: 'pas le bon' })).status).toBe(401);
    expect(await phone.post('/delete', { password: PASS })).toMatchObject({ status: 200, body: none });
    expect(phone.jar.size).toBe(0);
    expect((await phone.post('/login', { name: 'Anne', password: PASS })).status).toBe(401);
    await phone.signUp('Anne');
    expect((await phone.get('/api/boxes')).body).toMatchObject({ progress: { rev: 0, data: null } });
  });

  it('export : tout ce que le serveur sait, rien de secret', async () => {
    const code = await phone.signUp('Anne'), save = gz({ tick: 12 });
    await phone.put('progress', 0, '{"etoiles":3}');
    await phone.put('skirmish', 0, save);
    const r = await phone.get('/api/account/export');
    expect(r.headers['content-disposition']).toContain('attachment');
    expect(r.body).toMatchObject({ account: { name: 'Anne' }, sessions: [{}], progress: { rev: 1, data: { etoiles: 3 } }, skirmish: { rev: 1, data: save }, campaign: { rev: 0, data: null } });
    const raw = JSON.stringify(r.body);
    for (const secret of [code, tidyCode(code), 'scrypt', ...phone.jar.values()]) expect(raw).not.toContain(secret);
  });

  it('sans session : 401 partout où il en faut une', async () => {
    const all = [phone.get('/api/boxes'), phone.get('/api/account/export'), phone.put('progress', 0, '{}'), phone.post('/password', { password: PASS, next: PASS2 }), phone.post('/code', { password: PASS }), phone.post('/delete', { password: PASS })];
    for (const r of await Promise.all(all)) expect(r).toMatchObject({ status: 401, body: { error: 'session' } });
  });

  it('adresses et méthodes inconnues, en-têtes de l’API', async () => {
    expect(await phone.get('/api/rien')).toMatchObject({ status: 404, body: { error: 'invalid' } });
    expect((await phone.put('autre', 0, null)).status).toBe(404);
    expect((await phone.get('/api/account/login')).headers.allow).toBe('POST');
    expect((await phone.ask('DELETE', '/api/account', {})).status).toBe(405);
    const { headers } = await phone.get('/api/account');
    expect(headers).toMatchObject({ 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'cross-origin-resource-policy': 'same-origin' });
    expect(headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('rangements', () => {
  it('révisions : écriture, conflit, vidage, partage entre appareils', async () => {
    await phone.signUp('Anne');
    expect((await phone.get('/api/boxes')).body).toEqual({ progress: { rev: 0, data: null }, skirmish: { rev: 0, data: null }, campaign: { rev: 0, data: null } });
    expect(await phone.put('progress', 0, '{"a":1}')).toMatchObject({ status: 200, body: { rev: 1, data: '{"a":1}' } });
    const pc = b.device();
    await pc.post('/login', { name: 'Anne', password: PASS });
    expect(await pc.put('progress', 0, '{"b":1}')).toMatchObject({ status: 409, body: { rev: 1, data: '{"a":1}' } });
    expect(await pc.put('progress', 1, '{"a":1,"b":1}')).toMatchObject({ status: 200, body: { rev: 2 } });
    expect(await phone.put('progress', 1, '{"a":2}')).toMatchObject({ status: 409, body: { rev: 2, data: '{"a":1,"b":1}' } });
    expect((await phone.put('progress', 7, '{}')).status).toBe(409);
    const save = gz({ tick: 1 });
    expect((await phone.put('campaign', 3, save)).body).toEqual({ rev: 0, data: null });
    await phone.put('campaign', 0, save);
    expect(await phone.put('campaign', 1, null)).toMatchObject({ status: 200, body: { rev: 2, data: null } });
    expect((await pc.get('/api/boxes')).body).toEqual({ progress: { rev: 2, data: '{"a":1,"b":1}' }, skirmish: { rev: 0, data: null }, campaign: { rev: 2, data: null } });
  });

  it('vingt écritures simultanées sur la même révision : une seule passe', async () => {
    await phone.signUp('Anne');
    const all = await Promise.all(Array.from({ length: 20 }, (_, i) => phone.put('progress', 0, `{"i":${i}}`)));
    const won = all.filter((r) => r.status === 200);
    expect(won).toHaveLength(1);
    for (const r of all) expect(r.body).toEqual(won[0]!.body);
  });

  it('contenus refusés', async () => {
    await phone.signUp('Anne');
    const bad: [string, unknown, unknown][] = [
      ['progress', 0, '[1]'], ['progress', 0, 'null'], ['progress', 0, '{"a":'], ['progress', 0, { a: 1 }], ['progress', -1, '{}'], ['progress', 0.5, '{}'], ['progress', '0', '{}'], ['progress', 0, undefined],
      ['skirmish', 0, '{}'], ['skirmish', 0, Buffer.from('PK pas du gzip').toString('base64')], ['skirmish', 0, `${gz({})}*`], ['skirmish', 0, `${gz({ a: 1 }).replace(/=*$/, '')}=====`],
    ];
    for (const [box, base, data] of bad) expect(await phone.put(box, base, data)).toMatchObject({ status: 400, body: { error: 'invalid' } });
    expect((await phone.get('/api/boxes')).body).toMatchObject({ progress: { rev: 0 }, skirmish: { rev: 0 } });
  });

  it('tailles : au plus juste, puis un octet de trop', async () => {
    await phone.signUp('Anne');
    const json = (n: number): string => `{"a":"${'é'.repeat((n - 8) / 2)}"}`;
    expect(Buffer.byteLength(json(ACCOUNT_LIMITS.progressBytes))).toBe(ACCOUNT_LIMITS.progressBytes);
    expect((await phone.put('progress', 0, json(ACCOUNT_LIMITS.progressBytes))).status).toBe(200);
    expect(await phone.put('progress', 1, `${json(ACCOUNT_LIMITS.progressBytes)} `)).toMatchObject({ status: 413, body: { error: 'tooBig' } });
    const quotes = JSON.stringify({ q: '"'.repeat((ACCOUNT_LIMITS.progressBytes - 8) / 2) });
    expect((await phone.put('progress', 1, quotes)).status).toBe(200);
    const save = `H4sI${'A'.repeat(ACCOUNT_LIMITS.saveBytes - 4)}`;
    expect((await phone.put('skirmish', 0, save)).status).toBe(200);
    expect(await phone.put('skirmish', 1, `${save}AAAA`)).toMatchObject({ status: 413, body: { error: 'tooBig' } });
  });
});
