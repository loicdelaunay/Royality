/**
 * Répartit les travaux de dessin entre quelques workers ; sans worker, dessine dans la page par tranches de 10 ms.
 * Les dessins ne sont téléchargés qu'au premier travail : ici, que des imports de types.
 */
import type { Canvas } from './canvas.ts';
import type { Job, JobResult } from './jobs.ts';
import type { FromWorker, ToWorker } from './worker.ts';

type Result = JobResult<Canvas | ImageBitmap>;
interface Task { n: number; job: Job; step: (count: number) => void; ok: (r: Result) => void; ko: (e: Error) => void; urgent: boolean }
interface Lane { worker: Worker; task: Task | null; busy: boolean; idleAt: number; /** Des dessins attendent d'être rangés dans le cache. */ dirty: boolean }

const LIMIT = typeof navigator === 'undefined' ? 1 : Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
const IDLE_MS = 15000;
let usable = typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined';
let seq = 0;
const queue: Task[] = [];
const lanes: Lane[] = [];

const nextTurn = (): Promise<void> => new Promise((ok) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(); }; c.port2.postMessage(0); });
let localChain: Promise<void> = Promise.resolve();
/** Repli dans la page : un travail à la fois, main rendue au navigateur toutes les 10 ms. */
function runHere(t: Task): void {
  localChain = localChain.then(async () => {
    let t0 = performance.now();
    const breathe = async (): Promise<void> => { if (performance.now() - t0 > 10) { await nextTurn(); t0 = performance.now(); } };
    try {
      const { runJob } = await import('./jobs.ts');
      await breathe();
      const run = await runJob(t.job, breathe, t.step);
      t.ok(run.result);
      if (run.later) { const later = run.later; setTimeout(() => { void later().catch(() => undefined); }, 3000); }
    } catch (e) { t.ko(e instanceof Error ? e : new Error(String(e))); }
  });
}

function open(): Lane {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  const lane: Lane = { worker, task: null, busy: false, idleAt: 0, dirty: false };
  worker.onmessage = (e: MessageEvent<FromWorker>) => {
    const m = e.data, t = lane.task;
    if (m.t === 'idle') { release(lane); return; }
    if (!t || m.n !== t.n) return;
    if (m.t === 'step') t.step(m.count);
    else if (m.t === 'done') { lane.dirty ||= t.job.cache; t.ok(m.result); free(lane); }
    else { t.ko(new Error(m.message)); free(lane); }
  };
  // Worker bloqué (politique de sécurité, vieux navigateur) : tout repasse dans la page.
  worker.onerror = () => {
    usable = false;
    const t = lane.task;
    close(lane);
    if (t) runHere(t);
    pump();
  };
  lanes.push(lane);
  return lane;
}
function close(l: Lane): void {
  l.worker.terminate(); l.task = null;
  const i = lanes.indexOf(l);
  if (i >= 0) lanes.splice(i, 1);
}
/** Fin d'un travail : on enchaîne, et l'encodage du cache n'a lieu qu'une fois la file vide pour ne retarder personne. */
function free(l: Lane): void {
  l.task = null;
  if (l.dirty && !queue.length) { l.dirty = false; l.worker.postMessage({ n: 0, job: null } satisfies ToWorker); return; }
  release(l);
}
function release(l: Lane): void {
  l.busy = false; l.idleAt = performance.now();
  setTimeout(() => { if (!l.busy && performance.now() - l.idleAt >= IDLE_MS - 50) close(l); }, IDLE_MS);
  pump();
}
function pump(): void {
  while (queue.length) {
    if (!usable) { runHere(queue.shift()!); continue; }
    let lane = lanes.find((l) => !l.busy);
    if (!lane) {
      if (lanes.length >= LIMIT) return;
      try { lane = open(); } catch { usable = false; continue; }
    }
    const t = queue.shift()!;
    lane.task = t; lane.busy = true;
    lane.worker.postMessage({ n: t.n, job: t.job } satisfies ToWorker);
  }
}

/** Lance un travail. Les images d'interface (`urgent`) passent devant les pages d'atlas. */
export function draw(job: Job, step: (count: number) => void = () => undefined, urgent = false): Promise<Result> {
  return new Promise((ok, ko) => {
    const t: Task = { n: ++seq, job, step, ok, ko, urgent };
    const at = urgent ? queue.findIndex((q) => !q.urgent) : -1;
    if (at >= 0) queue.splice(at, 0, t); else queue.push(t);
    pump();
  });
}
/** Force le dessin dans la page (tests et planche de contrôle). */
export function disableWorkers(): void { usable = false; for (const l of [...lanes]) close(l); }
