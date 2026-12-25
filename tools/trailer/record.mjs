/**
 * Tourne la bande-annonce image par image.
 *   node tools/trailer/record.mjs --out <dossier> [--shots a,b] [--at 1.5,3] [--jobs 3] [--built]
 * --at : seulement ces instants (images de contrôle). --built : réutilise la dernière construction.
 */
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = fileURLToPath(new URL('../../', import.meta.url));
const { values: o } = parseArgs({ options: { out: { type: 'string' }, shots: { type: 'string' }, at: { type: 'string' }, jobs: { type: 'string', default: '3' }, built: { type: 'boolean', default: false } } });
if (!o.out) throw new Error('--out est obligatoire');
const site = path.join(o.out, 'site'), cut = JSON.parse(readFileSync(path.join(root, 'dev/trailer/cut.json'), 'utf8'));
const want = o.shots?.split(','), shots = cut.shots.filter((s) => !want || want.includes(s.id));

if (!o.built || !existsSync(site)) {
  const { build } = await import('vite');
  await build({ root, logLevel: 'error', configFile: path.join(root, 'vite.config.ts'), build: { outDir: site, emptyOutDir: true, rollupOptions: { input: path.join(root, 'dev/trailer/index.html') } } });
}
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = createServer((q, r) => {
  const f = path.join(site, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (!f.startsWith(site) || !existsSync(f) || !statSync(f).isFile()) { r.writeHead(404).end(); return; }
  r.writeHead(200, { 'content-type': MIME[path.extname(f)] ?? 'application/octet-stream' }); createReadStream(f).pipe(r);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${server.address().port}/dev/trailer/index.html`;

const { chromium } = createRequire(import.meta.url)('playwright');
/** Un plan est découpé en tranches : la partie étant déterministe, chaque tranche rejoue le début sans l'enregistrer. */
const jobs = shots.flatMap((s) => {
  const n = Math.round(s.dur * cut.fps), all = o.at ? o.at.split(',').map((t) => Math.round(Number(t) * cut.fps)).filter((f) => f < n) : Array.from({ length: n }, (_, i) => i);
  return [{ shot: s.id, frames: all }];
}).sort((a, b) => b.frames.length - a.frames.length);
async function worker() {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--force-color-profile=srgb'] });
  for (let j = jobs.shift(); j; j = jobs.shift()) {
    const t0 = Date.now(), page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    page.on('pageerror', (e) => console.error(`${j.shot} :`, e.message));
    await page.goto(`${base}?shot=${j.shot}`);
    await page.waitForFunction(() => document.documentElement.dataset.ready ?? document.documentElement.dataset.error, null, { timeout: 90000 });
    const bad = await page.evaluate(() => document.documentElement.dataset.error);
    if (bad) { console.error(`${j.shot} : ${bad}`); await page.close(); continue; }
    const dir = path.join(o.out, o.at ? 'stills' : `frames/${j.shot}`); mkdirSync(dir, { recursive: true });
    for (const f of j.frames) {
      await page.evaluate((t) => window.film.frame(t), f / cut.fps);
      await page.screenshot({ path: path.join(dir, o.at ? `${j.shot}_${String(f).padStart(4, '0')}.jpg` : `${String(f).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 93, timeout: 120000 });
    }
    console.log(`${j.shot} : ${j.frames.length} images en ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    await page.close();
  }
  await browser.close();
}
await Promise.all(Array.from({ length: Math.min(Number(o.jobs), jobs.length) }, worker));
server.close();
