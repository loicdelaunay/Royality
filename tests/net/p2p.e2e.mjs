/**
 * Preuve dans un vrai navigateur : un DataChannel s'établit entre deux pages et les tours y passent.
 * Lancer avec « node tests/net/p2p.e2e.mjs » (Playwright installé globalement, ports 8801 et 8802).
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const root = resolve(import.meta.dirname, '../..');
const { chromium } = require('playwright');
const { build } = require('esbuild');
const PORT = Number(process.env.E2E_PORT ?? 8801), STUN = PORT + 1;
const dir = mkdtempSync(join(tmpdir(), 'royality-e2e-'));
const check = (ok, what) => { if (!ok) throw new Error(`ÉCHEC : ${what}`); console.log(`  ok  ${what}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

await build({ entryPoints: [join(root, 'tests/net/page.ts')], bundle: true, format: 'esm', target: 'es2022', outfile: join(dir, 'page.js'), logLevel: 'error' });
writeFileSync(join(dir, 'index.html'), '<!doctype html><meta charset="utf-8"><title>essai</title><script type="module" src="/page.js"></script>');
await build({ entryPoints: [join(root, 'server/index.ts')], bundle: true, platform: 'node', format: 'esm', target: 'node22', outfile: join(dir, 'server.mjs'), logLevel: 'error', banner: { js: "import{createRequire}from'module';const require=createRequire(import.meta.url);" } });

let server;
const boot = async () => {
  server = spawn(process.execPath, [join(dir, 'server.mjs')], { env: { ...process.env, PORT: String(PORT), STUN_PORT: String(STUN), DIST_DIR: dir, ACCOUNTS: 'off' }, stdio: 'inherit' });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/api/health`)).ok) return; } catch { /* pas encore */ } await wait(100); }
  throw new Error('serveur muet');
};
const halt = () => new Promise((r) => { server.once('exit', r); server.kill('SIGTERM'); });

const browser = await chromium.launch();
let failed = false;
try {
  await boot();
  const problems = [];
  const open = async (search) => {
    const page = await (await browser.newContext()).newPage();
    page.on('console', (m) => { if (m.type() === 'error' && !/WebSocket|ERR_CONNECTION/.test(m.text())) problems.push(m.text()); });
    page.on('pageerror', (e) => problems.push(String(e)));
    await page.goto(`http://localhost:${PORT}/${search}`);
    return page;
  };
  const rep = (p) => p.evaluate(() => window.royality.report());
  const until = async (p, what, f, ms = 20000) => {
    const end = Date.now() + ms;
    for (;;) { const r = await rep(p); if (f(r)) return r; if (Date.now() > end) throw new Error(`délai dépassé : ${what}\n${JSON.stringify({ ...r, hashes: undefined }, null, 1)}`); await wait(100); }
  };
  const a = await open('');
  check(await a.evaluate(() => window.royality.net.connect('Anne')), 'connexion au serveur');
  check(a.workers().length === 1, 'minuteur dans un Worker (l’hôte cadence même onglet caché)');
  check(await a.evaluate(() => window.royality.net.create('private')), 'salon privé créé');
  const { room } = await rep(a);
  const b = await open(new URL(room.joinUrl).search);
  check(await b.evaluate(async () => { const r = window.royality; return (await r.net.connect('Bob')) && r.net.join(r.code); }), `entrée par le lien ${room.joinUrl}`);
  await b.evaluate(() => window.royality.net.want({ ready: true }));
  await until(a, 'Bob prêt', (r) => r.lobby[1] === 'human+');
  const linkOf = (r) => Object.values(r.room.links)[0]?.link;
  await until(a, 'lien direct', (r) => linkOf(r) === 'direct');
  await until(b, 'lien direct', (r) => linkOf(r) === 'direct');
  check(true, 'DataChannel ouvert des deux côtés');
  check((await a.evaluate(() => window.royality.net.start())).ok, 'départ');
  const r1 = await until(b, 'tours joués', (r) => r.turn > 25);
  check(r1.turnsViaChannel > 20, `${r1.turnsViaChannel} messages de tours reçus par Bob sur le canal`);
  check(r1.netState === 'direct', 'état « direct » en partie');
  await b.evaluate(() => window.royality.ping(7));

  // Serveur arrêté : si les tours passaient par lui, la partie se figerait.
  await halt();
  const t = (await rep(b)).turn;
  const r2 = await until(b, 'suite sans serveur', (r) => r.turn > t + 25);
  check(true, `serveur arrêté, la partie continue (tours ${t} → ${r2.turn})`);
  const [ha, hb] = [(await rep(a)).hashes, (await rep(b)).hashes];
  const common = Object.keys(ha).filter((n) => n in hb);
  check(common.length > 50 && common.every((n) => ha[n] === hb[n]), `${common.length} empreintes identiques`);

  // Le serveur revient sans aucun souvenir du salon : la partie ne doit pas s'en apercevoir.
  await boot();
  await a.waitForTimeout(3000);
  check((await rep(a)).turn > r2.turn, 'serveur redémarré, la partie n’a pas bougé');
  await a.close(); await b.close();

  console.log('Salon public :');
  const c = await open(''), d = await open('');
  await c.evaluate(async () => { const { net } = window.royality; await net.connect('Chloé'); await net.create('public'); });
  await d.evaluate(async () => { const { net } = window.royality; await net.connect('Dan'); net.watchRooms(true); });
  for (let i = 0; i < 50 && !(await d.evaluate(() => window.royality.net.rooms.peek().length)); i++) await wait(100);
  check(await d.evaluate(() => { const { net } = window.royality; return net.join(net.rooms.peek()[0].code); }), 'trouvé dans la liste publique et rejoint');
  await d.evaluate(() => window.royality.net.want({ ready: true }));
  await until(c, 'Dan prêt', (r) => r.lobby[1] === 'human+');
  check((await c.evaluate(() => window.royality.net.start())).ok, 'départ');
  const r3 = await until(d, 'tours par le relais', (r) => r.turn > 15);
  check(r3.netState === 'relay' && r3.connections === 0, 'tours reçus par le relais, aucune connexion directe tentée');
  await d.reload();
  check((await rep(d)).resumable?.inMatch === true, 'page rechargée : reprise proposée');
  await d.evaluate(() => window.royality.net.connect('Dan'));
  const r4 = await until(d, 'partie retrouvée', (r) => r.turn > r3.turn + 15);
  const [hc, hd] = [(await rep(c)).hashes, r4.hashes];
  const again = Object.keys(hd).filter((n) => n in hc);
  check(again.length > 5 && again.every((n) => hc[n] === hd[n]), `partie retrouvée au tour ${Math.min(...again.map(Number))}, ${again.length} empreintes identiques`);
  check(problems.length === 0, `aucune erreur de page ni violation CSP${problems.length ? ` : ${problems.join(' | ')}` : ''}`);
} catch (e) {
  failed = true;
  console.error(e instanceof Error ? e.message : e);
} finally {
  await browser.close();
  if (server.exitCode === null) await halt();
  rmSync(dir, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
