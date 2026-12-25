/**
 * Fait fabriquer les sons par un worker, un à la fois : une ambiance prend jusqu'à une seconde de calcul sur un téléphone,
 * et l'image ne doit pas s'en apercevoir. Sans worker (vieux navigateur, politique de sécurité), le calcul se fait ici.
 */
import { synthesize, type Sound, type SoundJob } from './synthesize.ts';

interface Task { job: SoundJob; ok: (s: Sound | null) => void }
const IDLE_MS = 20_000;
const queue: Task[] = [];
let current: Task | null = null;
let worker: Worker | null = null;
let usable = typeof Worker !== 'undefined';
let sleep: ReturnType<typeof setTimeout> | undefined;

function finish(sound: Sound | null): void {
  const t = current;
  current = null;
  t?.ok(sound);
  pump();
}
function here(job: SoundJob): void {
  setTimeout(() => { let s: Sound | null = null; try { s = synthesize(job); } catch (e) { console.warn('son', e); } finish(s); }, 30);
}
function open(): Worker {
  const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  w.onmessage = (e: MessageEvent<Sound>) => { finish(e.data); };
  w.onerror = () => { usable = false; close(); if (current) here(current.job); };
  return w;
}
function close(): void { worker?.terminate(); worker = null; }
function pump(): void {
  clearTimeout(sleep);
  if (current) return;
  current = queue.shift() ?? null;
  if (!current) { sleep = setTimeout(close, IDLE_MS); return; }
  if (usable) try { worker ??= open(); worker.postMessage(current.job); return; } catch { usable = false; }
  here(current.job);
}
/** Rend le son, ou null si sa recette échoue. `urgent` : passe devant ce qui attend. */
export function bake(job: SoundJob, urgent = false): Promise<Sound | null> {
  return new Promise((ok) => {
    if (urgent) queue.unshift({ job, ok }); else queue.push({ job, ok });
    pump();
  });
}
