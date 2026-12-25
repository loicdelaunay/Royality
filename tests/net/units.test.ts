import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createSocket } from 'node:dgram';
import { request, type IncomingHttpHeaders, type IncomingMessage } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { App } from '../../server/app.ts';
import { loadConfig } from '../../server/config.ts';
import { proxyProblem } from '../../server/gateway.ts';
import { clientIp, ipv6Groups, networkOf, normalizeIp, sameNetwork } from '../../server/ip.ts';
import { acceptName, isRude } from '../../server/names.ts';
import { inlineHashes, isHashedAsset } from '../../server/static.ts';
import { startStun, stunReply } from '../../server/stun.ts';
import { cleanCode, cleanText, joinCodeFromUrl } from '../../src/net/text.ts';
import { pack, SnapshotFetcher, unpack } from '../../src/net/snapshot.ts';
import { TurnLog } from '../../src/net/turnlog.ts';
import { createLobby } from '../../src/game/lobby.ts';
import { parseCommand, parseConfig, parseLobby, parseOptions, parsePeerMsg } from '../../src/net/validate.ts';
import { buildMap, FIXED_MAPS } from '../../src/sim/map/index.ts';
import type { MapSpec, MatchConfig } from '../../src/sim/types.ts';
import { loadTicket, saveTicket } from '../../src/net/storage.ts';
import { memoryStores, sleep, testServer } from './harness.ts';

describe('adresses', () => {
  it('normalise et regroupe', () => {
    expect(normalizeIp('::ffff:192.168.1.4')).toBe('192.168.1.4');
    expect(normalizeIp('fe80::1%eth0')).toBe('fe80::1');
    expect(normalizeIp('n’importe quoi')).toBe('');
    expect(ipv6Groups('2001:db8::7')).toEqual([0x2001, 0xdb8, 0, 0, 0, 0, 0, 7]);
    expect(networkOf('2001:db8:1:2:aaaa::1').key).toBe(networkOf('2001:db8:1:2::9').key);
    expect(networkOf('100.64.3.2').kind).toBe('public');
    expect(networkOf('fd00::1').kind).toBe('private');
    const same = (a: string, b: string): boolean => sameNetwork(networkOf(a), networkOf(b));
    expect(same('192.168.1.2', '192.168.1.200')).toBe(true);
    expect(same('192.168.1.2', '192.168.2.2')).toBe(false);
    expect(same('::1', '10.0.0.3')).toBe(true);
    expect(same('127.0.0.1', '8.8.8.8')).toBe(false);
    expect(same('', '')).toBe(false);
  });
  it('X-Forwarded-For : seules comptent les entrées de nos proxys, et un mauvais TRUST_PROXY se signale', () => {
    const req = (from: string, chain?: string): IncomingMessage => ({ socket: { remoteAddress: from }, headers: chain === undefined ? {} : { 'x-forwarded-for': chain } }) as unknown as IncomingMessage;
    const cfg = (trustProxy: number, trustedProxies: string[] = []) => ({ ...loadConfig({}), trustProxy, trustedProxies });
    expect(clientIp(req('127.0.0.1', '6.6.6.6, 203.0.113.1'), cfg(1))).toBe('203.0.113.1');
    expect(clientIp(req('172.18.0.2', '6.6.6.6, 203.0.113.1, 198.51.100.4'), cfg(2))).toBe('203.0.113.1');
    expect(clientIp(req('8.8.8.8', '203.0.113.1'), cfg(1))).toBe('8.8.8.8');
    expect(clientIp(req('8.8.8.8', '203.0.113.1'), cfg(1, ['8.8.8.8']))).toBe('203.0.113.1');
    // TRUST_PROXY trop grand : mieux vaut la seule adresse connue que celle du proxy, la même pour tous.
    expect(clientIp(req('127.0.0.1', '203.0.113.1'), cfg(2))).toBe('203.0.113.1');
    expect(clientIp(req('127.0.0.1'), cfg(1))).toBe('127.0.0.1');
    expect(proxyProblem(req('127.0.0.1', '203.0.113.1'), cfg(0))).toMatch(/TRUST_PROXY=1/);
    expect(proxyProblem(req('127.0.0.1', '203.0.113.1'), cfg(2))).toMatch(/TRUST_PROXY vaut 2/);
    expect(proxyProblem(req('127.0.0.1'), cfg(1))).toMatch(/0 adresse/);
    for (const [r, n] of [[req('127.0.0.1', '6.6.6.6, 203.0.113.1'), 1], [req('127.0.0.1', '203.0.113.1'), 1], [req('8.8.8.8'), 1], [req('192.168.1.4'), 0]] as const) expect(proxyProblem(r, cfg(n))).toBeNull();
  });
});

describe('textes', () => {
  it('nettoie sans couper un emoji', () => {
    expect(cleanText('  a\n\nb\u202e  c ', 50)).toBe('a b c');
    expect(cleanText('é'.normalize('NFD'), 5)).toBe('é');
    expect(cleanText('🏰🏰🏰', 5)).toBe('🏰🏰');
    expect(cleanText('Z' + '\u0335'.repeat(40), 50).length).toBeLessThan(5);
    expect(cleanText({ a: 1 }, 5)).toBe('');
  });
  it('pseudos', () => {
    for (const good of ['Loïc', 'Nazim', 'Thérapiste', 'Constance', 'Ignazio', 'Élodie_92', '日本', 'Montenegro', 'Scunthorpe', '⚔️']) expect(acceptName(good), good).not.toBeNull();
    for (const bad of ['', '   ', '\u200b', 'connard', 'P.u.t.a.i.n', 'fuuuuck', 'N1gger', 'p u t e', 'Le Con']) expect(acceptName(bad), bad).toBeNull();
    expect(isRude('Concorde')).toBe(false);
  });
  it('codes et liens', () => {
    expect(cleanCode('ab-c d9')).toBe('ABCD9');
    expect(cleanCode('ABCD0')).toBeNull();
    expect(joinCodeFromUrl('?x=1&join=abcde')).toBe('ABCDE');
    expect(joinCodeFromUrl('?join=<script>')).toBeNull();
  });
});

describe('configuration', () => {
  it('valeurs et erreurs lisibles', () => {
    expect(loadConfig({}).trustProxy).toBe(0);
    expect(loadConfig({ TRUST_PROXY: '2', STUN_PORT: 'off', ALLOWED_ORIGINS: 'https://a.fr/, http://b.fr:81' })).toMatchObject({ trustProxy: 2, stunPort: 0, allowedOrigins: ['https://a.fr', 'http://b.fr:81'] });
    expect(() => loadConfig({ PORT: 'abc' })).toThrow(/PORT/);
    expect(() => loadConfig({ PUBLIC_URL: 'jeu.fr' })).toThrow(/PUBLIC_URL/);
    expect(() => loadConfig({ TRUST_PROXY: 'peut-être' })).toThrow(/TRUST_PROXY/);
  });
});

describe('STUN', () => {
  const req = Buffer.from('000100002112a442' + '0102030405060708090a0b0c', 'hex');
  it('réponse conforme (vecteurs IPv4 et IPv6)', () => {
    const r = stunReply(req, '::ffff:192.0.2.1', 32853)!;
    expect(r.toString('hex')).toBe('0101000c2112a4420102030405060708090a0b0c' + '002000080001a147e112a643');
    const v6 = stunReply(req, '2001:db8:1234:5678:11:2233:4455:6677', 32853)!;
    expect(v6.length).toBe(44);
    expect(Buffer.from(v6.subarray(28).map((b, i) => b ^ req[4 + i]!)).toString('hex')).toBe('20010db8123456780011223344556677');
    expect(stunReply(Buffer.from('salut'), '1.2.3.4', 1)).toBeNull();
    expect(stunReply(Buffer.concat([req, Buffer.alloc(4)]), '1.2.3.4', 1)).toBeNull();
  });
  it('répond en UDP réel et limite le débit', async () => {
    const s = await startStun(0);
    const c = createSocket('udp4');
    let n = 0;
    const first = new Promise<Buffer>((ok) => { c.on('message', (m) => { n++; ok(m); }); });
    c.bind(0, '127.0.0.1');
    c.send(req, s.port, '127.0.0.1');
    const r = await first;
    expect(r.readUInt16BE(26) ^ 0x2112).toBe(c.address().port);
    for (let i = 0; i < 300; i++) c.send(req, s.port, '127.0.0.1');
    await new Promise((ok) => setTimeout(ok, 300));
    expect(n).toBeGreaterThan(20);
    expect(n).toBeLessThan(80);
    c.close();
    await s.close();
  });
});

describe('fichiers statiques', () => {
  const dir = mkdtempSync(join(tmpdir(), 'royality-'));
  let app: App;
  const js = `console.log(${JSON.stringify('x'.repeat(5000))})`;
  beforeAll(async () => {
    mkdirSync(join(dir, 'assets/music'), { recursive: true });
    writeFileSync(join(dir, 'index.html'), '<!doctype html><script>boot()</script><script type="module" src="/assets/index-Ab3_x-9Z.js"></script><style>b{}</style>');
    writeFileSync(join(dir, 'assets/index-Ab3_x-9Z.js'), js);
    writeFileSync(join(dir, 'assets/page-portrait.webp'), 'img');
    writeFileSync(join(dir, 'assets/music/menu.mp3'), Buffer.from(Array.from({ length: 1000 }, (_, i) => i % 256)));
    writeFileSync(join(dir, '.secret'), 'non');
    writeFileSync(join(dir, '..', 'royality-dehors.txt'), 'non');
    app = await testServer({}, { distDir: dir });
  });
  afterAll(async () => { await app.close(); rmSync(dir, { recursive: true }); rmSync(join(dir, '..', 'royality-dehors.txt')); });
  const get = (path: string, headers: Record<string, string> = {}, method = 'GET'): Promise<{ status: number; headers: IncomingHttpHeaders; body: Buffer }> => new Promise((ok, ko) => {
    const r = request({ host: '127.0.0.1', port: app.port, path, headers, method }, (res) => {
      const parts: Buffer[] = [];
      res.on('data', (d: Buffer) => parts.push(d));
      res.on('end', () => ok({ status: res.statusCode ?? 0, headers: res.headers, body: Buffer.concat(parts) }));
    });
    r.on('error', ko); r.end();
  });

  it('cache, types, repli SPA', async () => {
    const html = await get('/');
    expect(html.status).toBe(200);
    expect(html.headers['cache-control']).toBe('no-cache');
    expect(html.headers['content-type']).toMatch(/text\/html/);
    expect((await get('/salon')).body.toString()).toContain('<!doctype html>');
    // Plus profond, la page ne trouverait pas ses fichiers : retour à l'accueil, où que soit le jeu.
    const deep = await get('/salon/ABCDE');
    expect([deep.status, deep.headers.location]).toEqual([302, '../']);
    const asset = await get('/assets/index-Ab3_x-9Z.js');
    expect(asset.headers['cache-control']).toContain('immutable');
    expect((await get('/assets/page-portrait.webp')).headers['cache-control']).toBe('no-cache');
    expect((await get('/assets/absent.js')).status).toBe(404);
    expect((await get('/', {}, 'POST')).status).toBe(405);
    const again = await get('/', { 'if-none-match': String(html.headers.etag) });
    expect(again.status).toBe(304);
    expect(isHashedAsset('/assets/atlas-spring01.webp')).toBe(false);
  });
  it('compression négociée', async () => {
    const br = await get('/assets/index-Ab3_x-9Z.js', { 'accept-encoding': 'gzip, deflate, br' });
    expect(br.headers['content-encoding']).toBe('br');
    expect(brotliDecompressSync(br.body).toString()).toBe(js);
    const gz = await get('/assets/index-Ab3_x-9Z.js', { 'accept-encoding': 'gzip;q=1.0, br;q=0' });
    expect(gz.headers['content-encoding']).toBe('gzip');
    expect(gunzipSync(gz.body).toString()).toBe(js);
    expect((await get('/assets/index-Ab3_x-9Z.js')).headers['content-encoding']).toBeUndefined();
  });
  it('plages d’octets', async () => {
    const r = await get('/assets/music/menu.mp3', { range: 'bytes=10-19' });
    expect(r.status).toBe(206);
    expect(r.headers['content-range']).toBe('bytes 10-19/1000');
    expect([...r.body]).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
    expect((await get('/assets/music/menu.mp3', { range: 'bytes=-5' })).body).toHaveLength(5);
    expect((await get('/assets/music/menu.mp3', { range: 'bytes=5000-' })).status).toBe(416);
  });
  it('rien hors du dossier ni caché', async () => {
    for (const p of ['/../royality-dehors.txt', '/%2e%2e/royality-dehors.txt', '/.secret', '/assets/..%2f..%2froyality-dehors.txt', '/%00', '/%zz']) {
      const r = await get(p);
      expect(r.body.toString(), p).not.toBe('non');
      expect(r.status, p).toBeGreaterThanOrEqual(400);
    }
  });
  it('politique de sécurité', async () => {
    const h = (await get('/', { host: 'jeu.example' })).headers;
    const csp = String(h['content-security-policy']);
    expect(csp).toContain(`script-src 'self' ${inlineHashes('<script>boot()</script>').scripts[0]}`);
    expect(csp).toContain(`style-src 'self' ${inlineHashes('<style>b{}</style>').styles[0]};`);
    expect(csp).not.toContain('unsafe');
    expect(csp).toContain('wss://jeu.example');
    expect(csp).not.toMatch(/script-src[^;]*unsafe/);
    expect(h['x-content-type-options']).toBe('nosniff');
    // Un en-tête Host piégé ne s'injecte pas dans la politique.
    expect(String((await get('/', { host: "a.fr; script-src *" })).headers['content-security-policy'])).not.toContain('script-src *');
  });
  it('santé', async () => {
    const r = await get('/api/health');
    expect(JSON.parse(r.body.toString())).toMatchObject({ ok: true, rooms: 0, players: 0 });
  });
});

describe('contrôle des messages', () => {
  it('ordres : champs inconnus retirés, valeurs absurdes refusées', () => {
    expect(parseCommand({ t: 'build', type: 'human_market', x: 3, y: 4, slot: 2, evil: {} }, false)).toEqual({ t: 'build', type: 'human_market', x: 3, y: 4 });
    expect(Object.is((parseCommand({ t: 'ping', x: -0, y: 1 }, false) as { x: number }).x, 0)).toBe(true);
    for (const bad of [null, 3, [], {}, { t: 'build', type: 'a b', x: 1, y: 1 }, { t: 'build', type: 'x', x: 1.5, y: 1 }, { t: 'build', type: 'x', x: 1e9, y: 1 }, { t: 'gift', to: 9, gold: 5 },
      { t: 'gift', to: 1, gold: -5 }, { t: 'gift', to: 1, gold: 0.5 }, { t: 'flag', kind: 'party', x: 1, y: 1, target: 0, gold: 50 }, { t: 'cancel', id: 1 }, { t: '__proto__' }]) expect(parseCommand(bad, true)).toBeNull();
    expect(parseCommand({ t: 'setBot', bot: null }, false)).toBeNull();
    expect(parseCommand({ t: 'setBot', bot: { level: 9, temperament: 'balanced' } }, true)).toBeNull();
  });
  it('édits et objets légendaires', () => {
    expect(parseCommand({ t: 'edict', id: 'human_war2a', x: 1 }, false)).toEqual({ t: 'edict', id: 'human_war2a' });
    expect(parseCommand({ t: 'edictCancel', id: 4 }, false)).toEqual({ t: 'edictCancel' });
    expect(parseCommand({ t: 'giveItem', item: 'dragon_egg', hero: 12, to: 3 }, false)).toEqual({ t: 'giveItem', item: 'dragon_egg', hero: 12 });
    expect(parseCommand({ t: 'mastery', hero: 4, pick: 'encore', x: 1 }, false)).toEqual({ t: 'mastery', hero: 4, pick: 'encore' });
    for (const bad of [{ t: 'mastery', hero: 4 }, { t: 'mastery', hero: -1, pick: 'encore' }, { t: 'edict', id: 4 }, { t: 'edict', id: 'a b' }, { t: 'edict' }, { t: 'giveItem', item: 'dragon_egg' }, { t: 'giveItem', item: {}, hero: 1 }, { t: 'giveItem', item: 'x', hero: -1 }, { t: 'giveItem', item: 'x', hero: 1.5 }]) expect(parseCommand(bad, true)).toBeNull();
  });
  it('option des légendes conservée, campagne écartée du réseau', () => {
    const base = { startGold: 1500, monsters: 'normal', fog: true };
    expect(parseOptions(base)).toEqual(base); expect(parseOptions({ ...base, legends: false })).toEqual({ ...base, legends: false }); expect(parseOptions({ ...base, legends: 'oui' })).toBeNull();
    const players = [0, 1].map((slot) => ({ slot, name: `J${slot}`, race: 'elf', color: slot, team: slot, start: slot, bot: null }));
    const config = { seed: 1, map: { kind: 'fixed', id: 'two_fords' }, options: base, players, scenario: { id: 'm01', difficulty: 'normal', relic: null } };
    expect(parseConfig(config)).toEqual({ seed: 1, map: config.map, options: base, players });
    expect(parseConfig({ ...config, map: { kind: 'scenario', id: 'm01' } })).toBeNull();
  });
  it('un tour contenant un ordre illisible est refusé en entier', () => {
    expect(parsePeerMsg({ t: 'turns', turns: [{ n: 1, cmds: [{ slot: 0, cmd: { t: 'zut' } }] }] })).toBeNull();
    expect(parsePeerMsg({ t: 'turns', turns: [{ n: 1, cmds: [{ slot: 0, cmd: { t: 'surrender' } }] }], m: 'abc' })).toMatchObject({ m: 'abc' });
  });
});

describe('départs annoncés par un hôte', () => {
  const config = (map: MapSpec, starts: readonly number[]): MatchConfig => ({
    seed: 1, map, options: { startGold: 1500, monsters: 'normal', fog: true },
    players: starts.map((start, slot) => ({ slot, name: `J${slot}`, race: 'human', color: slot, team: slot, start, bot: null })),
  });
  const passes = (map: MapSpec, starts: readonly number[]): boolean => parsePeerMsg({ t: 'start', config: config(map, starts), peers: starts.map(() => null), matchId: 'abc' }) !== null;
  it('jamais hors de la carte, qu’elle soit fixe ou tirée au hasard', () => {
    const maps: MapSpec[] = FIXED_MAPS.map((m) => ({ kind: 'fixed', id: m.id }));
    for (const players of [2, 3, 6]) maps.push({ kind: 'random', seed: 40 + players, biome: 'meadow', size: 'medium', players });
    for (const map of maps) {
      const n = buildMap(map).starts.length, name = JSON.stringify(map);
      expect(passes(map, [n - 1, 0]), name).toBe(true);
      expect(passes(map, [0, n]), name).toBe(false);
      expect(passes(map, Array.from({ length: n + 1 }, (_, i) => i)), name).toBe(false);
    }
    expect(passes({ kind: 'fixed', id: 'two_fords' }, [1, 1])).toBe(false);
  });
  it('ni dans l’état du salon', () => {
    const l = createLobby('Anne', 'p1', { kind: 'fixed', id: 'two_fords' }, false);
    const bad = (start: number[]): unknown => ({ ...l, slots: l.slots.map((s, i) => ({ ...s, start: start[i] ?? -1 })) });
    expect(parseLobby(l)).toEqual(l);
    expect(parseLobby(bad([1, 0]))).not.toBeNull();
    expect(parseLobby(bad([5]))).toBeNull();
    expect(parseLobby(bad([1, 1]))).toBeNull();
  });
});

describe('instantané', () => {
  it('état sans rapport avec son en-tête, ou refusé par la session : le pair suivant est sollicité', async () => {
    const config: MatchConfig = { seed: 1, map: { kind: 'fixed', id: 'two_fords' }, options: { startGold: 1500, monsters: 'normal', fog: true }, players: [0, 1].map((slot) => ({ slot, name: 'x', race: 'elf', color: slot, team: slot, start: slot, bot: null })) };
    const asked: string[] = [], kept: string[] = [];
    const f = new SnapshotFetcher({ ask: (p) => asked.push(p), candidates: () => ['a', 'b', 'c'], retryMs: 0, done: (s) => { kept.push(s.from); return !s.json.includes('piège'); } });
    const give = async (from: string, json: string): Promise<void> => {
      const { bytes, chunks } = await pack(json);
      f.receive(from, { t: 'snapBegin', turn: 9, bytes, chunks: chunks.length, config, peers: ['a', 'b'], matchId: 'm' }, false);
      chunks.forEach((data, i) => f.receive(from, { t: 'snapChunk', i, data }, false));
      await sleep(30);
    };
    f.want();
    f.tick(Date.now());
    for (const bad of ['{', 'null', '{"tick":20}', '{"tick":19,"players":[{},{}]}', '{"tick":20,"players":[{}]}', '{"tick":20,"players":[{},null]}']) await give('a', bad);
    expect(kept).toEqual([]);
    f.tick(Date.now());
    await give('b', '{"tick":20,"players":[{},{}],"x":"piège"}');
    expect([kept, f.active]).toEqual([['b'], true]);
    f.tick(Date.now());
    await give('c', '{"tick":20,"players":[{},{}]}');
    expect([asked, kept, f.active]).toEqual([['a', 'b', 'c'], ['b', 'c'], false]);
  });
  it('aller-retour, morceaux de 12 Ko au plus', async () => {
    const json = JSON.stringify(Array.from({ length: 30_000 }, (_, i) => ({ id: i, x: Math.sin(i), nom: 'é🏰' })));
    const p = await pack(json);
    expect(Math.max(...p.chunks.map((c) => c.length))).toBeLessThanOrEqual(12_288);
    expect(await unpack(p)).toBe(json);
    await expect(unpack({ bytes: p.bytes, chunks: p.chunks.slice(1) })).rejects.toThrow();
  });
});

describe('journal des tours', () => {
  it('remet en ordre, ignore les doublons, tient une avance selon la gigue', () => {
    const log = new TurnLog(0, 200);
    expect(log.push({ n: 1, cmds: [] })).toEqual([]);
    expect(log.gap).toBe(true);
    expect(log.push({ n: 0, cmds: [] }).map((t) => t.n)).toEqual([0, 1]);
    expect(log.push({ n: 0, cmds: [{ slot: 0, cmd: { t: 'surrender' } }] })).toEqual([]);
    expect(log.next(0, false)?.n).toBe(0);
    expect(log.next(0, false)?.n).toBe(1);
    expect(log.next(1000, false)).toBeNull();
    log.arrival(1000, 200); log.arrival(1700, 200);
    expect(log.target).toBe(3);
    log.push({ n: 2, cmds: [] });
    expect(log.next(1710, false)).toBeNull();
    expect(log.next(1710, true)?.n).toBe(2);
    expect(log.slice(0, 10)).toHaveLength(3);
    log.reset(50);
    expect(log.slice(0, 10)).toBeNull();
    expect(log.last).toBe(49);
  });
});

describe('billet de reprise', () => {
  it('un autre onglet ne vole pas une place encore tenue', () => {
    const a = memoryStores(), t = { peer: 'p', token: 't', name: 'n', code: 'ABCDE', matchId: 'm', slot: 1, at: 1000 };
    saveTicket(a, t);
    const tab2 = { session: memoryStores().session, local: a.local };
    expect(loadTicket(a, 2000)?.peer).toBe('p');
    expect(loadTicket(tab2, 2000)).toBeNull();
    expect(loadTicket(tab2, 20_000)?.peer).toBe('p');
    expect(loadTicket(tab2, 3_600_000)).toBeNull();
  });
});
