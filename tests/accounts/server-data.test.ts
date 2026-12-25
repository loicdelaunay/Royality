/** La base : redémarrages, ménage, budget de place, pannes ; et la commande d'administration, sur les fichiers construits. */
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createServer, type AddressInfo } from 'node:net';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { build } from 'esbuild';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadConfig } from '../../server/config.ts';
import { Bench, Device, gz, PASS, PASS2, sleep } from './server-kit.ts';

let b: Bench;
beforeEach(() => { b = new Bench(); });
afterEach(async () => { vi.restoreAllMocks(); await b.end(); });
const file = (name = 'royality.db'): string => join(b.dir, 'data', name);
const DAY = 86_400_000;
const mode = (p: string): number => statSync(p).mode & 0o777;

describe('base', () => {
  it('redémarrage : comptes, sessions et rangements restent ; fichiers fermés aux autres', async () => {
    await b.start();
    const d = b.device();
    await d.signUp('Anne');
    await d.put('progress', 0, '{"a":1}');
    expect([mode(join(b.dir, 'data')), ...readdirSync(join(b.dir, 'data')).map((f) => mode(file(f)))]).toEqual([0o700, 0o600, 0o600, 0o600]);
    await b.app.close();
    expect(readdirSync(join(b.dir, 'data'))).toEqual(['royality.db']); // fermeture propre : plus de journal
    await b.start();
    expect(await d.name()).toBe('Anne');
    expect((await d.get('/api/boxes')).body).toMatchObject({ progress: { rev: 1, data: '{"a":1}' } });
  });

  it('arrêt pendant des créations : rien à moitié écrit, chaque compte annoncé existe', async () => {
    await b.start({ logN: 14, p: 2 });
    const all = Array.from({ length: 12 }, (_, i) => b.device().post('', { name: `Joueur ${i}`, password: PASS }).then((r) => (r.status === 201 ? `Joueur ${i}` : null), () => null));
    await sleep(120);
    await b.app.close();
    const told = (await Promise.all(all)).filter((n) => n !== null);
    expect(told.length).toBeGreaterThan(0);
    await b.start();
    for (const name of told) expect((await b.device().post('/login', { name, password: PASS })).status).toBe(200);
    const db = new DatabaseSync(file(), { readOnly: true });
    expect(db.prepare('SELECT count(*) AS n FROM accounts WHERE id NOT IN (SELECT account FROM sessions)').get()).toEqual({ n: 0 });
    db.close();
  });

  it('ni mot de passe, ni code, ni jeton, ni adresse dans le fichier ; rien ne reste après suppression', async () => {
    await b.start();
    const d = b.device('203.0.113.77'), code = await d.signUp('Anne-Sophie'), token = [...d.jar.values()][0]!;
    await d.put('progress', 0, '{"souvenir":"perroquet"}');
    const bytes = (): string => readdirSync(join(b.dir, 'data')).map((f) => readFileSync(file(f)).toString('latin1')).join('');
    expect(bytes()).toContain('perroquet');
    for (const secret of [PASS, Buffer.from(PASS).toString('latin1'), code, code.replaceAll('-', ''), token, '203.0.113']) expect(bytes()).not.toContain(secret);
    await d.post('/delete', { password: PASS });
    for (const trace of ['perroquet', 'Anne-Sophie', 'annesophie']) expect(bytes()).not.toContain(trace);
  });

  it('ménage : sessions de plus de 180 jours, comptes sans visite depuis 24 mois', async () => {
    await b.start();
    const [anne, bob, zoe] = [b.device(), b.device(), b.device()];
    await anne.signUp('Anne'); await bob.signUp('Bob'); await zoe.signUp('Zoé');
    await zoe.put('progress', 0, '{}');
    await b.app.close();
    const db = new DatabaseSync(file()), today = Math.floor(Date.now() / DAY) * DAY;
    db.prepare("UPDATE sessions SET seen = ? WHERE account = (SELECT id FROM accounts WHERE key = 'anne')").run(today - 179 * DAY);
    db.prepare("UPDATE sessions SET seen = ? WHERE account = (SELECT id FROM accounts WHERE key = 'bob')").run(today - 180 * DAY);
    db.prepare("UPDATE accounts SET seen = ? WHERE key = 'zoe'").run(today - 730 * DAY);
    db.close();
    await b.start();
    const r = await anne.get('/api/account');
    expect(r.body).toMatchObject({ account: { name: 'Anne' } });
    expect(r.cookies[0]).toContain('Max-Age=15552000'); // durée glissante : repart pour 180 jours
    expect((await anne.get('/api/account')).cookies).toEqual([]);
    expect(await bob.name()).toBeNull();
    expect((await bob.post('/login', { name: 'Bob', password: PASS })).status).toBe(200);
    expect((await zoe.post('/login', { name: 'Zoé', password: PASS })).status).toBe(401);
    const after = new DatabaseSync(file(), { readOnly: true });
    expect(after.prepare('SELECT count(*) AS n FROM boxes').get()).toEqual({ n: 0 });
    after.close();
  });

  it('budget de place : les parties d’abord refusées, la progression passe encore, alléger reste permis', async () => {
    await b.start({ saveShare: 0.5 }, { dataMaxBytes: 900 * 1024 });
    const d = b.device(), save = `H4sI${'A'.repeat(300 * 1024)}`;
    await d.signUp('Anne');
    expect((await d.put('skirmish', 0, save)).status).toBe(200);
    expect(await d.put('campaign', 0, save)).toMatchObject({ status: 507, body: { error: 'full' } });
    expect((await d.put('progress', 0, `{"a":"${'x'.repeat(60_000)}"}`)).status).toBe(200);
    expect((await d.put('skirmish', 1, gz({}))).status).toBe(200);
    expect((await d.put('campaign', 0, save)).status).toBe(200);
  });

  it('nombre de comptes plafonné', async () => {
    await b.start({}, { maxAccounts: 2 });
    await b.device().signUp('Anne'); await b.device().signUp('Bob');
    expect(await b.device().post('', { name: 'Zoé', password: PASS })).toMatchObject({ status: 507, body: { error: 'full' } });
    expect((await b.device().post('/login', { name: 'Bob', password: PASS })).status).toBe(200);
  });

  it('réglages de scrypt durcis : l’empreinte est refaite à la connexion suivante', async () => {
    await b.start({ logN: 8 });
    await b.device().signUp('Anne');
    await b.app.close();
    await b.start({ logN: 9 });
    expect((await b.device().post('/login', { name: 'Anne', password: PASS })).status).toBe(200);
    const db = new DatabaseSync(file(), { readOnly: true });
    expect(db.prepare('SELECT pass FROM accounts').get()?.pass).toMatch(/^scrypt\$9\$/);
    db.close();
    expect((await b.device().post('/login', { name: 'Anne', password: PASS })).status).toBe(200);
  });
});

describe('sans comptes, le jeu tourne', () => {
  const dead = async (note: RegExp): Promise<void> => {
    expect(b.app.accounts.enabled).toBe(false);
    expect(b.app.accounts.note).toMatch(note);
    const d = b.device();
    expect(await d.get('/api/account')).toMatchObject({ status: 200, body: { enabled: false, account: null } });
    expect(await d.post('/login', { name: 'Anne', password: PASS })).toMatchObject({ status: 503, body: { error: 'disabled' } });
    expect(await d.get('/api/boxes')).toMatchObject({ status: 503, body: { error: 'disabled' } });
    expect((await d.get('/api/health')).body).toMatchObject({ ok: true, accounts: false });
  };
  it('ACCOUNTS=off : aucun fichier', async () => {
    for (const v of ['off', '0', 'non', ' OFF ']) expect(loadConfig({ ACCOUNTS: v }).accounts).toBeNull();
    await b.start({}, {}, { accounts: null });
    await dead(/ACCOUNTS=off/);
    expect(existsSync(join(b.dir, 'data'))).toBe(false);
  });
  it('fichier qui n’est pas une base : laissé tel quel', async () => {
    mkdirSync(join(b.dir, 'data'));
    writeFileSync(file(), 'ceci n’est pas une base '.repeat(100));
    const before = readFileSync(file());
    await b.start();
    await dead(/abîmée.*restaurez une sauvegarde/);
    expect(readFileSync(file())).toEqual(before);
  });
  it('base d’une version plus récente : intacte', async () => {
    await b.start();
    await b.device().signUp('Anne');
    await b.app.close();
    const db = new DatabaseSync(file());
    db.exec('PRAGMA user_version = 99'); db.close();
    await b.start();
    await dead(/version plus récente/);
  });
  it('dossier inutilisable', async () => {
    writeFileSync(join(b.dir, 'data'), '');
    await b.start();
    await dead(/n’est pas utilisable \(E\w+\).*DATA_DIR/);
    await b.app.close();
    await b.start({}, { dataDir: '/proc/nulle/part' });
    await dead(/n’est pas utilisable \(E\w+\).*DATA_DIR/);
  });
  it('Node trop ancien', async () => {
    vi.spyOn(process, 'getBuiltinModule').mockReturnValue(undefined as never);
    await b.start();
    await dead(/Node 22\.13/);
  });
  it('un dossier partagé ne change pas de droits', async () => {
    const shared = join(b.dir, 'data');
    mkdirSync(shared); chmodSync(shared, 0o755); writeFileSync(join(shared, 'autre.txt'), '');
    await b.start();
    expect([mode(shared), mode(file())]).toEqual([0o755, 0o600]);
  });
  it('panne en cours de route : 503, un seul message sans rien de personnel, et le serveur continue', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => { /* muet */ });
    await b.start();
    const d = b.device();
    await d.signUp('Anne');
    const db = new DatabaseSync(file());
    db.exec('PRAGMA foreign_keys = OFF; DROP TABLE boxes'); db.close();
    for (let i = 0; i < 3; i++) expect(await d.get('/api/boxes')).toMatchObject({ status: 503, body: { error: 'server' } });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]![0])).not.toMatch(/anne/i);
    expect(await d.name()).toBe('Anne');
  });
  it('réglages', () => {
    expect(loadConfig({}).accounts).toMatchObject({ dataDir: resolve('data'), maxAccounts: 5000, dataMaxBytes: 1024 ** 3 });
    expect(loadConfig({ DATA_DIR: '/data', MAX_ACCOUNTS: '10', DATA_MAX_MB: '5' }).accounts).toMatchObject({ dataDir: '/data', maxAccounts: 10, dataMaxBytes: 5 * 1024 ** 2 });
    expect(() => loadConfig({ MAX_ACCOUNTS: 'beaucoup' })).toThrow(/MAX_ACCOUNTS/);
    expect(() => loadConfig({ DATA_MAX_MB: '0' })).toThrow(/DATA_MAX_MB/);
  });
});

describe('fichiers construits', () => {
  let server: ChildProcess | null = null;
  let log = '';
  let port = 0;
  const env = (): NodeJS.ProcessEnv => ({ PATH: process.env.PATH, HOST: '127.0.0.1', PORT: String(port), STUN: 'off', TRUST_PROXY: '1', DATA_DIR: join(b.dir, 'data'), DIST_DIR: b.dir });
  const boot = async (): Promise<void> => {
    log = '';
    server = spawn(process.execPath, [join(b.dir, 'index.mjs')], { env: env(), stdio: ['ignore', 'pipe', 'pipe'] });
    for (const s of [server.stdout!, server.stderr!]) s.on('data', (c) => { log += String(c); });
    for (let i = 0; i < 100 && !log.includes('Comptes'); i++) await sleep(50);
  };
  const halt = async (): Promise<number | null> => {
    const s = server!; server = null;
    const code = new Promise<number | null>((ok) => { s.once('exit', ok); });
    s.kill('SIGTERM');
    return code;
  };
  const admin = (...args: string[]): { code: number | null; out: string; err: string; raw: Buffer } => {
    const r = spawnSync(process.execPath, [join(b.dir, 'admin.mjs'), ...args], { env: env() });
    return { code: r.status, out: r.stdout.toString(), err: r.stderr.toString(), raw: r.stdout };
  };
  beforeEach(async () => {
    port = await new Promise<number>((ok) => { const s = createServer().listen(0, '127.0.0.1', () => { const p = (s.address() as AddressInfo).port; s.close(() => ok(p)); }); });
    await build({
      entryPoints: ['server/index.ts', 'server/admin.ts'], bundle: true, platform: 'node', format: 'esm', target: 'node22', outdir: b.dir, outExtension: { '.js': '.mjs' }, logLevel: 'error',
      banner: { js: "import{createRequire}from'module';const require=createRequire(import.meta.url);" },
    });
  });
  afterEach(async () => { if (server) await halt(); });

  it('serveur réel et commande d’administration côte à côte', async () => {
    expect(admin('list')).toMatchObject({ code: 1, err: expect.stringMatching(/aucune base de comptes/) as string });
    expect(existsSync(join(b.dir, 'data'))).toBe(false);
    await boot();
    expect(log).toContain('Comptes : 0');
    expect(admin('list').out).toBe('Aucun compte.\n');
    const d = new Device(() => port, '203.0.113.5', 'https');
    await d.signUp('Loïc B'); await d.put('skirmish', 0, gz({ tick: 1 }));
    expect(admin('list').out).toMatch(/Loïc B\s+\d{4}-\d\d-\d\d\s+\d{4}-\d\d-\d\d\s+1\s+1 Ko/);
    expect(admin('stats').out).toMatch(/Comptes : 1, .*\n.*1\.\n.*\nBase saine\./);

    const copy = join(b.dir, 'copie.db');
    expect(admin('backup', copy).code).toBe(0);
    expect(mode(copy)).toBe(0o600);
    expect(admin('backup', copy)).toMatchObject({ code: 1, err: expect.stringContaining('existe déjà') as string });
    const flow = admin('backup', '-');
    writeFileSync(join(b.dir, 'flux.db'), flow.raw);
    for (const f of [copy, join(b.dir, 'flux.db')]) { const db = new DatabaseSync(f, { readOnly: true }); expect(db.prepare('SELECT name FROM accounts').all()).toEqual([{ name: 'Loïc B' }]); db.close(); }
    expect(readdirSync(join(b.dir, 'data')).filter((f) => !f.startsWith('royality.db'))).toEqual([]);

    const reset = admin('reset', 'LOIC B'), code = /: ((\w{4}-){4}\w{4})/.exec(reset.out)?.[1];
    expect(await d.name()).toBeNull();
    expect(await d.post('/recover', { name: 'Loïc B', code, password: PASS2 })).toMatchObject({ status: 200, body: { account: { name: 'Loïc B' } } });

    expect(admin('delete', 'Loïc B')).toMatchObject({ code: 1, err: expect.stringContaining('--yes') as string });
    expect(await d.name()).toBe('Loïc B');
    expect(admin('delete', 'Loïc B', '--yes').code).toBe(0);
    expect(await d.name()).toBeNull();
    for (const bad of [['reset'], ['reset', 'Personne'], ['efface'], ['delete', 'Loïc', 'B', '--yes']]) expect(admin(...bad).code).toBe(1);
    expect(admin().out).toContain('backup');

    await d.signUp('Zoé');
    expect(await halt()).toBe(0);
    await boot();
    expect(log).toContain('Comptes : 1');
    expect(await d.name()).toBe('Zoé');
    expect(log + admin('list').err).not.toMatch(/ExperimentalWarning|Zoé|203\.0/);
    expect(await halt()).toBe(0);
  });
});
