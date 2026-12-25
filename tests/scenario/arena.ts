/**
 * Banc d'essai de la campagne : réussite, durée et étoiles par mission et par niveau de joueur automatique.
 *
 *   npx tsx tests/scenario/arena.ts                              toutes les missions, joueurs Paisible à Difficile, réglage Normal
 *   npx tsx tests/scenario/arena.ts --ids m05,m09 --levels 2 --games 20 --difficulty heroic --jobs 3
 *   npx tsx tests/scenario/arena.ts --ids m02 --levels 2 --watch --seed 5     raconte une partie
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { MISSIONS } from '../../src/sim/scenario/meta.ts';
import type { BotLevel, CampaignDifficulty, ScenarioId } from '../../src/sim/types.ts';
import { play, type Report } from './play.ts';

interface Job { id: ScenarioId; level: BotLevel; seed: number; difficulty: CampaignDifficulty }
const NAMES = ['Paisible', 'Facile', 'Normal', 'Difficile', 'Tyran'];
const mins = (t: number): string => (t / 600).toFixed(1);

async function runAll(jobs: Job[], threads: number): Promise<Report[]> {
  const { build } = await import('esbuild');
  const dir = mkdtempSync(join(tmpdir(), 'royality-arena-')), file = join(dir, 'worker.mjs'), out: Report[] = [];
  await build({ entryPoints: [fileURLToPath(import.meta.url)], bundle: true, platform: 'node', format: 'esm', target: 'node22', outfile: file, external: ['esbuild'], logLevel: 'error' });
  let next = 0;
  try {
    await Promise.all(Array.from({ length: Math.min(threads, jobs.length) }, () => new Promise<void>((ok, fail) => {
      const w = new Worker(file, { workerData: 'arena' });
      const feed = (): void => { const j = jobs[next++]; if (j) w.postMessage(j); else void w.terminate().then(() => ok()); };
      w.on('message', (r: Report) => { out.push(r); feed(); });
      w.on('error', fail);
      feed();
    })));
  } finally { rmSync(dir, { recursive: true, force: true }); }
  return out;
}
function summary(rs: Report[]): string {
  const won = rs.filter((r) => r.won), t = won.map((r) => r.ticks).sort((a, b) => a - b), causes = new Map<string, number>();
  for (const r of rs) if (!r.won) causes.set(r.cause, (causes.get(r.cause) ?? 0) + 1);
  const stars = new Map<string, number>();
  for (const r of won) for (const b of r.bonus) stars.set(b, (stars.get(b) ?? 0) + 1);
  const list = (m: Map<string, number>): string => [...m].map(([k, n]) => `${k} ${n}`).join(', ');
  return `${String(Math.round((won.length * 100) / rs.length)).padStart(3)} %  ${t.length ? `${mins(t[0]!)} / ${mins(t[t.length >> 1]!)} / ${mins(t.at(-1)!)} min` : '—'}  ★ ${list(stars) || '—'}  ✗ ${list(causes) || '—'}`;
}
async function main(): Promise<void> {
  const { values: v } = parseArgs({ options: { ids: { type: 'string' }, levels: { type: 'string', default: '0,1,2,3' }, games: { type: 'string', default: '6' }, difficulty: { type: 'string', default: 'normal' }, jobs: { type: 'string', default: '3' }, seed: { type: 'string', default: '100' }, watch: { type: 'boolean', default: false } } });
  const ids = v.ids?.split(',') ?? MISSIONS.map((m) => m.id), levels = v.levels.split(',').map(Number) as BotLevel[], difficulty = v.difficulty as CampaignDifficulty, seed = Number(v.seed);
  if (v.watch) {
    for (const id of ids) for (const level of levels) { const r = play(id, level, seed, { difficulty }); console.log(`${id} ${NAMES[level]} : ${r.won ? 'gagnée' : `perdue (${r.cause})`} en ${mins(r.ticks)} min, ${(r.ms / r.ticks).toFixed(2)} ms/tick\n  ${r.log.map(([t, s]) => `${mins(t)} ${s}`).join(' | ')}`); }
    return;
  }
  const jobs = ids.flatMap((id) => levels.flatMap((level) => Array.from({ length: Number(v.games) }, (_, i): Job => ({ id, level, seed: seed + i * 7, difficulty }))));
  const rs = await runAll(jobs, Number(v.jobs));
  for (const id of ids) {
    const m = MISSIONS.find((o) => o.id === id)!;
    console.log(`\n${id}  niveau ${m.level}, visée ${m.minutes} min`);
    for (const level of levels) console.log(`  ${NAMES[level]!.padEnd(10)}${summary(rs.filter((r) => r.id === id && r.level === level))}`);
  }
}
if (isMainThread) await main();
else if (workerData === 'arena') parentPort!.on('message', (j: Job) => parentPort!.postMessage(play(j.id, j.level, j.seed, { difficulty: j.difficulty })));
