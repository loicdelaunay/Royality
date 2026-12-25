import { PROTOCOL_VERSION } from '../../src/net/protocol.ts';
import { connect } from 'node:net';
import { loadConfig } from '../../server/config.ts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { App } from '../../server/app.ts';
import type { Limits, ServerConfig } from '../../server/config.ts';
import { cleanCode } from '../../src/net/text.ts';
import { sleep, testServer, until } from './harness.ts';
import { Raw } from './raw.ts';

let app: App;
const open: Raw[] = [];
const boot = async (l: Partial<Limits> = {}, c: Partial<ServerConfig> = {}): Promise<void> => { app = await testServer(l, c); };
const client = async (name: string, headers: Record<string, string> = {}): Promise<Raw> => { const r = await Raw.open(app.port, name, headers); open.push(r); return r; };
const from = (ip: string): Record<string, string> => ({ 'x-forwarded-for': ip });
const summary = { map: 'oasis', maxHumans: 4, bots: 0 };
afterEach(async () => { for (const r of open.splice(0)) r.close(); await app.close(); });

describe('salons', () => {
  it('création, entrée, relais, départ', async () => {
    await boot();
    const a = await client('Anne'), b = await client('Bob'), c = await client('Cléo');
    const wa = await a.take('welcome'), wb = await b.take('welcome');
    a.send({ t: 'create', visibility: 'private', summary });
    const ja = await a.take('joined');
    expect(cleanCode(ja.code)).toBe(ja.code);
    expect(ja.host).toBe(wa.peer);
    expect(ja.joinUrl.endsWith(`/?join=${ja.code}`)).toBe(true);
    b.send({ t: 'join', code: ` ${ja.code.toLowerCase().slice(0, 2)}-${ja.code.slice(2)}` });
    expect((await b.take('joined')).peers).toEqual([{ peer: wa.peer, name: 'Anne' }]);
    expect(await a.take('peerJoined')).toMatchObject({ peer: wb.peer, name: 'Bob' });
    c.send({ t: 'join', code: ja.code });
    await c.take('joined');
    a.send({ t: 'relay', to: '*', data: 'salut' });
    expect(await b.take('relay')).toEqual({ t: 'relay', from: wa.peer, data: 'salut' });
    await c.take('relay');
    b.send({ t: 'relay', to: wa.peer, data: 'privé' });
    await a.take('relay');
    await c.ping();
    expect(c.none('relay')).toBe(true);
    b.send({ t: 'signal', to: wa.peer, data: { x: 1 } });
    expect(await a.take('signal')).toEqual({ t: 'signal', from: wb.peer, data: { x: 1 } });
    a.send({ t: 'leave' });
    expect((await a.take('left')).reason).toBe('left');
    expect(await b.take('peerLeft')).toMatchObject({ peer: wa.peer, reason: 'left' });
    expect((await b.take('newHost')).peer).toBe(wb.peer);
  });

  it('refus : code inconnu, complet, commencé, version, pseudo', async () => {
    await boot();
    const a = await client('Anne'), b = await client('Bob'), c = await client('Cléo');
    b.send({ t: 'join', code: 'ZZZZZ' });
    expect((await b.take('error')).code).toBe('noRoom');
    a.send({ t: 'create', visibility: 'private', summary: { ...summary, maxHumans: 2 } });
    const { code } = await a.take('joined');
    b.send({ t: 'join', code }); await b.take('joined');
    c.send({ t: 'join', code });
    expect((await c.take('error')).code).toBe('roomFull');
    b.send({ t: 'summary', summary: { started: true } });
    expect((await b.take('error')).code).toBe('notHost');
    a.send({ t: 'summary', summary: { started: true, maxHumans: 6 } });
    await a.ping();
    c.send({ t: 'join', code });
    expect((await c.take('error')).code).toBe('started');
    const rude = await client('  C0nn4rd  ');
    expect((await rude.take('error')).code).toBe('badName');
    const old = new Raw(app.port); open.push(old);
    await until('ouverture', () => old.ws.readyState === 1);
    old.text('{"t":"hello","v":0,"name":"Vieux"}');
    expect((await old.take('error')).code).toBe('version');
    await until('fermeture', () => old.closed === 4000);
  });

  it('reprise par jeton, puis place expirée', async () => {
    await boot({ resumeMs: 600, hostGraceMs: 5000 });
    const a = await client('Anne'), b = await client('Bob');
    a.send({ t: 'create', visibility: 'private', summary });
    const { code } = await a.take('joined');
    const wb = await b.take('welcome');
    b.send({ t: 'join', code }); await b.take('joined');
    b.close();
    expect((await a.take('peerLeft')).reason).toBe('lost');
    const thief = new Raw(app.port); open.push(thief);
    await until('ouverture', () => thief.ws.readyState === 1);
    thief.send({ t: 'hello', v: PROTOCOL_VERSION, name: 'Voleur', resume: { peer: wb.peer, token: 'x'.repeat(32) } });
    expect((await thief.take('welcome')).peer).not.toBe(wb.peer);
    const b2 = new Raw(app.port); open.push(b2);
    await until('ouverture', () => b2.ws.readyState === 1);
    b2.send({ t: 'hello', v: PROTOCOL_VERSION, name: 'Bob', resume: { peer: wb.peer, token: wb.token } });
    expect((await b2.take('welcome')).peer).toBe(wb.peer);
    expect((await b2.take('joined')).code).toBe(code);
    expect((await a.take('peerBack')).peer).toBe(wb.peer);
    b2.close();
    await a.take('peerLeft', (m) => m.reason === 'lost');
    await a.take('peerLeft', (m) => m.reason === 'left');
  });

  it('un second onglet avec le même jeton remplace le premier', async () => {
    await boot();
    const a = await client('Anne');
    const w = await a.take('welcome');
    a.send({ t: 'create', visibility: 'private', summary });
    await a.take('joined');
    const twin = new Raw(app.port); open.push(twin);
    await until('ouverture', () => twin.ws.readyState === 1);
    twin.send({ t: 'hello', v: PROTOCOL_VERSION, name: 'Anne', resume: { peer: w.peer, token: w.token } });
    await twin.take('joined');
    await until('ancien fermé', () => a.closed === 4001);
    expect(app.hub.rooms.size).toBe(1);
  });

  it('hôte coupé : délai de grâce, puis le plus ancien présent', async () => {
    await boot({ hostGraceMs: 250 });
    const a = await client('Anne'), b = await client('Bob'), c = await client('Cléo');
    a.send({ t: 'create', visibility: 'private', summary });
    const { code } = await a.take('joined');
    b.send({ t: 'join', code }); await b.take('joined');
    c.send({ t: 'join', code }); await c.take('joined');
    a.close();
    await c.take('peerLeft');
    await sleep(100);
    expect(c.none('newHost')).toBe(true);
    expect((await c.take('newHost')).peer).toBe((await b.take('welcome')).peer);
  });

  it('expulsion : le banni ne revient pas ; en public son adresse non plus', async () => {
    await boot({}, { trustProxy: 1 });
    const a = await client('Anne', from('203.0.113.1')), b = await client('Bob', from('203.0.113.2'));
    a.send({ t: 'create', visibility: 'public', summary });
    const { code } = await a.take('joined');
    const { peer } = await b.take('welcome');
    b.send({ t: 'join', code }); await b.take('joined');
    b.send({ t: 'kick', peer }); expect((await b.take('error')).code).toBe('notHost');
    a.send({ t: 'kick', peer });
    expect((await b.take('left')).reason).toBe('kicked');
    b.send({ t: 'join', code }); expect((await b.take('error')).code).toBe('kicked');
    const again = await client('Bobby', from('203.0.113.2'));
    again.send({ t: 'join', code }); expect((await again.take('error')).code).toBe('kicked');
    const other = await client('Dora', from('203.0.113.3'));
    other.send({ t: 'join', code }); await other.take('joined');
  });

  it('signalisation refusée au salon public', async () => {
    await boot();
    const a = await client('Anne'), b = await client('Bob');
    a.send({ t: 'create', visibility: 'public', summary });
    const j = await a.take('joined');
    b.send({ t: 'join', code: j.code }); await b.take('joined');
    b.send({ t: 'signal', to: j.host, data: { k: 'offer' } });
    expect((await b.take('error')).code).toBe('badMessage');
    await a.ping();
    expect(a.none('signal')).toBe(true);
  });

  it('signal piégé : refusé sans atteindre le pair ni arrêter le serveur ; un vrai signal passe', async () => {
    await boot();
    const a = await client('Anne'), b = await client('Bob');
    a.send({ t: 'create', visibility: 'private', summary });
    const { code, host } = await a.take('joined');
    b.send({ t: 'join', code }); await b.take('joined');
    // Assez de crochets pour que JSON.stringify épuise la pile, bien en dessous de la taille permise.
    for (const n of [6, 6000, 30_000]) {
      b.text(`{"t":"signal","to":"${host}","data":${'['.repeat(n)}${']'.repeat(n)}}`);
      expect((await b.take('error')).code).toBe('badMessage');
    }
    const ice = { k: 'ice', n: 1, c: { candidate: 'candidate:1 1 udp 1 192.0.2.1 5000 typ host', sdpMid: '0', sdpMLineIndex: 0 } };
    b.send({ t: 'signal', to: host, data: ice });
    expect((await a.take('signal')).data).toEqual(ice);
    expect(a.none('signal')).toBe(true);
  });

  it('erreur imprévue : seule la connexion fautive se ferme', async () => {
    await boot();
    const a = await client('Anne'), b = await client('Bob');
    await a.take('welcome'); await b.take('welcome');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(app.hub, 'handle').mockImplementationOnce(() => { throw new RangeError('piège'); });
    b.text('{}');
    await until('fautif fermé', () => b.closed === 1011);
    await a.ping();
    expect(warn).toHaveBeenCalledTimes(1);
    vi.restoreAllMocks();
  });

  it('pseudos : homonymes départagés, caractères invisibles retirés', async () => {
    await boot();
    const a = await client('Loïc'), b = await client('Lo\u200bïc\u0007');
    a.send({ t: 'create', visibility: 'private', summary });
    const { code } = await a.take('joined');
    expect((await b.take('welcome')).name).toBe('Loïc');
    b.send({ t: 'join', code }); await b.take('joined');
    expect((await a.take('peerJoined')).name).toBe('Loïc 2');
  });
});

describe('listes', () => {
  it('publique pour tous, privée pour le même réseau seulement', async () => {
    await boot({}, { trustProxy: 1 });
    const pub = await client('Pub', from('203.0.113.9')), priv = await client('Priv', from('198.51.100.7')), v6 = await client('Six', from('2001:db8:1:2::1'));
    pub.send({ t: 'create', visibility: 'public', summary }); const p = await pub.take('joined');
    priv.send({ t: 'create', visibility: 'private', summary }); const q = await priv.take('joined');
    v6.send({ t: 'create', visibility: 'private', summary }); const s = await v6.take('joined');
    const seen = async (ip: string): Promise<Record<string, boolean>> => {
      const c = await client('Curieux', from(ip));
      c.send({ t: 'list' });
      return Object.fromEntries((await c.take('rooms')).rooms.map((r) => [r.code, r.lan]));
    };
    expect(await seen('192.0.2.1')).toEqual({ [p.code]: false });
    expect(await seen('198.51.100.7')).toEqual({ [p.code]: false, [q.code]: true });
    expect(await seen('2001:db8:1:2:ffff::9')).toEqual({ [p.code]: false, [s.code]: true });
    expect(await seen('2001:db8:1:3::9')).toEqual({ [p.code]: false });
    // Un X-Forwarded-For forgé en tête de liste ne trompe pas : seule la dernière entrée vient du proxy.
    expect(await seen('198.51.100.7, 192.0.2.1')).toEqual({ [p.code]: false });
  });

  it('LAN : mêmes adresses privées /24, et la machine hôte par localhost', async () => {
    await boot({}, { trustProxy: 1 });
    const h = await client('Hôte', from('127.0.0.1'));
    h.send({ t: 'create', visibility: 'private', summary }); const { code } = await h.take('joined');
    const phone = await client('Tél', from('192.168.1.20'));
    phone.send({ t: 'create', visibility: 'private', summary }); const two = await phone.take('joined');
    const list = async (ip: string): Promise<string[]> => { const c = await client('X', from(ip)); c.send({ t: 'list' }); return (await c.take('rooms')).rooms.map((r) => r.code).sort(); };
    expect(await list('192.168.1.31')).toEqual([code, two.code].sort());
    expect(await list('192.168.7.31')).toEqual([code]);
    expect(await list('203.0.113.4')).toEqual([]);
  });

  it('en-tête ignoré sans TRUST_PROXY', async () => {
    await boot();
    const a = await client('Anne', from('203.0.113.1')), b = await client('Bob', from('198.51.100.1'));
    a.send({ t: 'create', visibility: 'private', summary }); await a.take('joined');
    b.send({ t: 'list' });
    expect((await b.take('rooms')).rooms).toHaveLength(1);
  });

  it('mises à jour poussées aux abonnés seulement', async () => {
    await boot();
    const w = await client('Voyeur'), a = await client('Anne');
    w.send({ t: 'list' });
    expect((await w.take('rooms')).rooms).toEqual([]);
    a.send({ t: 'create', visibility: 'public', summary: { ...summary, bots: 2 } });
    const { code } = await a.take('joined');
    expect((await w.take('rooms', (m) => m.rooms.length === 1)).rooms[0]).toEqual({ code, host: 'Anne', map: 'oasis', humans: 1, maxHumans: 4, bots: 2, visibility: 'public', started: false, lan: true });
    a.send({ t: 'summary', summary: { started: true, map: '<script>' } });
    expect((await w.take('rooms', (m) => m.rooms[0]?.started === true)).rooms[0]!.map).toBe('random');
    w.send({ t: 'unlist' });
    await w.ping();
    a.send({ t: 'leave' });
    await sleep(200);
    expect(w.none('rooms')).toBe(true);
  });
});

describe('limites', () => {
  it('bavard : freiné, puis coupé ; les autres ne voient rien', async () => {
    await boot({ msgRate: 20, msgBurst: 50 });
    const a = await client('Anne'), b = await client('Bob');
    await b.take('welcome');
    for (let i = 0; i < 400; i++) a.text('{"t":"list"}');
    expect((await a.take('error')).code).toBe('rate');
    await until('coupé', () => a.closed === 4008);
    await b.ping();
  });

  it('rafale modérée : ralentie sans rien perdre', async () => {
    await boot({ msgRate: 200, msgBurst: 60 });
    const a = await client('Anne'), b = await client('Bob');
    a.send({ t: 'create', visibility: 'private', summary }); const { code } = await a.take('joined');
    b.send({ t: 'join', code }); await b.take('joined');
    for (let i = 0; i < 110; i++) a.send({ t: 'relay', to: '*', data: `m${i}` });
    await until('tout est arrivé', () => b.got.filter((m) => m.t === 'relay').length === 110, 5000);
    expect(b.got.filter((m) => m.t === 'relay').map((m) => (m as { data: string }).data)).toEqual(Array.from({ length: 110 }, (_, i) => `m${i}`));
    expect(a.closed).toBeNull();
  });

  it('octets relayés comptés par destinataire', async () => {
    await boot({ relayRate: 1000, relayBurst: 60_000 });
    const a = await client('Anne'), b = await client('Bob');
    a.send({ t: 'create', visibility: 'private', summary }); const { code } = await a.take('joined');
    b.send({ t: 'join', code }); await b.take('joined');
    for (let i = 0; i < 8; i++) a.send({ t: 'relay', to: '*', data: 'x'.repeat(30_000) });
    expect((await a.take('error')).code).toBe('rate');
  });

  it('message trop gros : connexion fermée', async () => {
    await boot();
    const a = await client('Anne');
    await a.take('welcome');
    a.text(JSON.stringify({ t: 'relay', to: '*', data: 'x'.repeat(70_000) }));
    await until('fermeture', () => a.closed === 1009);
  });

  it('salons par IP et au total, créations trop rapides', async () => {
    await boot({ maxRoomsPerIp: 2, maxRooms: 3, createBurst: 3, createRate: 0.001 }, { trustProxy: 1 });
    const make = async (ip: string): Promise<string> => {
      const c = await client('Créateur', from(ip));
      c.send({ t: 'create', visibility: 'private', summary });
      await until('réponse', () => c.got.some((m) => m.t === 'joined' || m.t === 'error'));
      const m = c.got.find((x) => x.t === 'joined' || x.t === 'error')!;
      return m.t === 'error' ? m.code : m.t;
    };
    expect(await make('203.0.113.1')).toBe('joined');
    expect(await make('203.0.113.1')).toBe('joined');
    expect(await make('203.0.113.1')).toBe('tooManyRooms');
    expect(await make('203.0.113.2')).toBe('joined');
    expect(await make('203.0.113.3')).toBe('tooManyRooms');
    const c = await client('Pressé', from('203.0.113.2'));
    for (let i = 0; i < 3; i++) { c.send({ t: 'create', visibility: 'private', summary }); c.send({ t: 'leave' }); }
    expect((await c.take('error')).code).toMatch(/rate|tooManyRooms/);
  });

  it('messages illisibles : signalés, puis coupure', async () => {
    await boot();
    const a = await client('Anne');
    for (const s of ['{', '[]', 'null', '{"t":"nope"}', '{"t":"relay","to":3}', '{"t":"create","visibility":"x"}']) a.text(s);
    expect((await a.take('error')).code).toBe('badMessage');
    for (let i = 0; i < 12; i++) a.text('zut');
    await until('coupé', () => a.closed === 4008);
  });

  it('muet ou jamais présenté : fermé', async () => {
    await boot({ silentMs: 300, helloMs: 100_000 });
    const a = await client('Anne');
    await until('fermé', () => a.closed !== null, 2000);
    await app.close();
    await boot({ helloMs: 200 });
    const shy = new Raw(app.port); open.push(shy);
    await until('fermé', () => shy.closed === 4002, 2000);
  });

  it('connexions par IP', async () => {
    await boot({ maxConnectionsPerIp: 3 });
    for (let i = 0; i < 3; i++) await (await client('Ami')).take('welcome');
    const extra = new Raw(app.port); open.push(extra);
    await until('refusé', () => extra.closed !== null);
    expect(app.connections).toBe(3);
  });
});

describe('origine', () => {
  const tryOrigin = async (headers: Record<string, string>): Promise<boolean> => {
    const r = new Raw(app.port, headers); open.push(r);
    await until('issue', () => r.ws.readyState === 1 || r.closed !== null);
    return r.closed === null;
  };
  it('même hôte par défaut', async () => {
    await boot();
    expect(await tryOrigin({ origin: `http://127.0.0.1:${app.port}` })).toBe(true);
    expect(await tryOrigin({ origin: 'https://pirate.example' })).toBe(false);
    expect(await tryOrigin({ origin: 'null' })).toBe(false);
    expect(await tryOrigin({ origin: 'https://jeu.example', host: 'jeu.example' })).toBe(true);
    expect(await tryOrigin({ origin: 'https://jeu.example:8443', host: 'jeu.example' })).toBe(true);
    expect(await tryOrigin({ origin: 'https://jeu.example:8443', host: 'jeu.example:9000' })).toBe(false);
    // Sans proxy déclaré, X-Forwarded-Host ne compte pas.
    expect(await tryOrigin({ origin: 'https://pirate.example', 'x-forwarded-host': 'pirate.example' })).toBe(false);
  });
  it('Host inexploitable et sans Origin : refusé, le serveur continue', async () => {
    await boot();
    const status = (host: string): Promise<string> => new Promise((ok, ko) => {
      const s = connect(app.port, '127.0.0.1', () => s.write(`GET /ws HTTP/1.1\r\nHost: ${host}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n`));
      s.on('data', (d) => { ok(d.toString('latin1').split('\r\n')[0]!); s.destroy(); });
      s.on('error', ko);
    });
    for (const h of ['!!!', '[::::]', 'a:99999']) expect(await status(h), h).toContain('400');
    expect(await status('jeu.example')).toContain('101');
  });
  it('liste explicite', async () => {
    await boot({}, { allowedOrigins: ['https://jeu.example'] });
    expect(await tryOrigin({ origin: 'https://jeu.example' })).toBe(true);
    expect(await tryOrigin({ origin: `http://127.0.0.1:${app.port}` })).toBe(false);
  });
  it('lien d’invitation : adresse de la page, ou PUBLIC_URL', async () => {
    await boot();
    const a = await client('Anne', { origin: 'https://jeu.example', host: 'jeu.example' });
    a.send({ t: 'create', visibility: 'private', summary });
    expect((await a.take('joined')).joinUrl).toMatch(/^https:\/\/jeu\.example\/\?join=/);
    await app.close();
    await boot({}, { publicUrl: 'https://royality.example' });
    const b = await client('Bob');
    b.send({ t: 'create', visibility: 'private', summary });
    expect((await b.take('joined')).joinUrl).toMatch(/^https:\/\/royality\.example\/\?join=/);
  });
  it('dans un sous-dossier : liens d’invitation, barre finale, avec ou sans proxy qui retire le dossier', async () => {
    const own = loadConfig({ PUBLIC_URL: 'https://site.example/royality/' });
    expect(own).toMatchObject({ publicUrl: 'https://site.example', basePath: '/royality' });
    await boot({}, { publicUrl: own.publicUrl, basePath: own.basePath });
    const b = await client('Bob');
    b.send({ t: 'create', visibility: 'private', summary });
    expect((await b.take('joined')).joinUrl).toMatch(/^https:\/\/site\.example\/royality\/\?join=/);
    const at = `http://127.0.0.1:${app.port}`;
    for (const p of ['/royality/api/health', '/api/health']) expect((await fetch(at + p)).status).toBe(200);
    const bare = await fetch(`${at}/royality?join=ABCDE`, { redirect: 'manual' });
    expect([bare.status, bare.headers.get('location')]).toEqual([308, '/royality/?join=ABCDE']);
    expect((await fetch(`${at}/royality-bis/api/health`)).status).not.toBe(200);
  });
  it.each(['https://a.fr/é', 'https://a.fr/a;b', 'https://a.fr/api', 'https://a.fr/a//b'])('dossier refusé : %s', (u) => { expect(() => loadConfig({ PUBLIC_URL: u })).toThrow('PUBLIC_URL'); });
});
