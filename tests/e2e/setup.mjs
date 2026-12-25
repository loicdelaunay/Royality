/** Construit le jeu et le serveur dans un dossier temporaire, puis lance le serveur. E2E_URL vise au contraire un serveur déjà lancé. */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { build as esbuild } from 'esbuild';
import { build as vite } from 'vite';

const root = resolve(import.meta.dirname, '../..');
const freePort = () => new Promise((ok, ko) => { const s = createServer(); s.once('error', ko); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); });

export default async function setup() {
  if (process.env.E2E_URL) return undefined;
  const dir = mkdtempSync(join(tmpdir(), 'royality-e2e-'));
  await vite({ root, logLevel: 'error', build: { outDir: join(dir, 'dist'), emptyOutDir: true } });
  await esbuild({
    entryPoints: [join(root, 'server/index.ts')], bundle: true, platform: 'node', format: 'esm', target: 'node22', outfile: join(dir, 'server.mjs'), logLevel: 'error',
    banner: { js: "import{createRequire}from'module';const require=createRequire(import.meta.url);" },
  });
  const port = await freePort(), stun = await freePort();
  const env = { ...process.env, PORT: String(port), STUN_PORT: String(stun), DIST_DIR: join(dir, 'dist'), DATA_DIR: join(dir, 'data'), HOST: '127.0.0.1' };
  delete env.PUBLIC_URL; delete env.TRUST_PROXY;
  const server = spawn(process.execPath, [join(dir, 'server.mjs')], { env, stdio: ['ignore', 'ignore', 'inherit'] });
  const url = `http://localhost:${port}`;
  let up = false;
  for (let i = 0; i < 100 && !up; i++) {
    up = await fetch(`http://127.0.0.1:${port}/api/health`).then((r) => r.ok, () => false);
    if (!up) await new Promise((r) => setTimeout(r, 100));
  }
  if (!up) { server.kill(); throw new Error('le serveur du jeu ne démarre pas'); }
  process.env.E2E_URL = url;
  return async () => {
    if (server.exitCode === null) await new Promise((r) => { server.once('exit', r); server.kill('SIGTERM'); });
    rmSync(dir, { recursive: true, force: true });
  };
}
