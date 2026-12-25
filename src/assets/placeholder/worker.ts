/** Dessin hors du fil principal : la page reste fluide et les races se dessinent en parallèle. */
import { runJob, type Job, type JobResult } from './jobs.ts';

/** `job: null` : plus rien à dessiner, on peut ranger les dessins récents dans le cache. */
export type ToWorker = { n: number; job: Job | null };
export type FromWorker =
  | { t: 'step'; n: number; count: number }
  | { t: 'done'; n: number; result: JobResult<ImageBitmap> }
  | { t: 'idle'; n: number }
  | { t: 'fail'; n: number; message: string };

const post = (m: FromWorker, transfer: Transferable[] = []): void => { self.postMessage(m, { transfer }); };

const later: (() => Promise<void>)[] = [];

self.onmessage = async (e: MessageEvent<ToWorker>): Promise<void> => {
  const { n, job } = e.data;
  try {
    if (!job) {
      for (const save of later.splice(0)) await save().catch(() => undefined);
      post({ t: 'idle', n });
      return;
    }
    const run = await runJob(job, () => Promise.resolve(), (count) => post({ t: 'step', n, count }));
    const r = run.result;
    if (r.k === 'blob') post({ t: 'done', n, result: r });
    else {
      const sheets = await Promise.all(r.sheets.map(async (s) => ({ ...s, image: s.image instanceof ImageBitmap ? s.image : await createImageBitmap(s.image) })));
      post({ t: 'done', n, result: { k: 'sheets', sheets } }, sheets.map((s) => s.image));
    }
    if (run.later) later.push(run.later);
  } catch (err) {
    post({ t: 'fail', n, message: err instanceof Error ? err.message : String(err) });
  }
};
