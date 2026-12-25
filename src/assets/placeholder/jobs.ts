/**
 * Travaux de dessin, exécutés dans un worker quand c'est possible, sinon dans la page par petites tranches.
 * Ce module entraîne tous les dessins : ne l'importer que depuis le worker, ou à la demande.
 */
import { SPRITES } from '../catalog.ts';
import { context, makeCanvas, tintCanvas, toBlob, type Canvas } from './canvas.ts';
import { drawSprite } from './draw.ts';
import { freeScratch } from './finish.ts';
import { loadLogoFont } from './logo.ts';
import { pack, type Rect } from './pack.ts';
import { PAGE_MAX, sizeOf, urlSize, type Quality } from './plan.ts';
import { readArt, writeArt } from './store.ts';

export type Job =
  | { k: 'pages'; key: string; ids: string[]; quality: Quality; cache: boolean }
  | { k: 'textures'; ids: string[]; size: number; quality: Quality; cache: boolean }
  | { k: 'url'; id: string; team: string | null; cache: boolean };
export interface ArtSheet<I> { image: I; w: number; h: number; rects: Record<string, Rect> }
export type JobResult<I> = { k: 'sheets'; sheets: ArtSheet<I>[] } | { k: 'blob'; blob: Blob };
/** `later` : rangement dans le cache, à lancer une fois le résultat livré (l'encodage est lent). */
export interface JobRun { result: JobResult<Canvas | ImageBitmap>; later: (() => Promise<void>) | null }

async function drawPages(ids: readonly string[], quality: Quality, breathe: () => Promise<void>, step: (n: number) => void): Promise<ArtSheet<Canvas>[]> {
  const max = PAGE_MAX[quality], out: ArtSheet<Canvas>[] = [];
  for (const page of pack(ids.map((id) => sizeOf(id, quality)), max, max)) {
    const image = makeCanvas(page.w, page.h), g = context(image);
    // Voile presque invisible : les pixels vides gardent un ton clair, donc pas de frange noire dans les mipmaps.
    g.fillStyle = 'rgba(255,255,255,0.004)'; g.fillRect(0, 0, page.w, page.h);
    for (const [id, [x, y, w, h]] of Object.entries(page.rects)) {
      drawSprite(g, id, x, y, w, h);
      step(1);
      await breathe();
    }
    out.push({ image, w: page.w, h: page.h, rects: page.rects });
  }
  return out;
}
async function drawTextures(ids: readonly string[], size: number, breathe: () => Promise<void>, step: (n: number) => void): Promise<ArtSheet<Canvas>[]> {
  const out: ArtSheet<Canvas>[] = [];
  for (const id of ids) {
    const image = makeCanvas(size, size);
    drawSprite(context(image), id, 0, 0, size, size);
    out.push({ image, w: size, h: size, rects: { [id]: [0, 0, size, size] } });
    step(1);
    await breathe();
  }
  return out;
}

const hash = (ids: readonly string[]): string => { let h = 7; for (const id of ids) for (let i = 0; i < id.length; i++) h = (Math.imul(h, 31) + id.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };

/** Exécute un travail. `breathe` rend la main si besoin ; `step(n)` compte les images terminées. */
export async function runJob(job: Job, breathe: () => Promise<void>, step: (n: number) => void): Promise<JobRun> {
  if (job.k === 'url') {
    const key = `url/${job.id}/${job.team ?? ''}`, spec = SPRITES[job.id], heavy = job.cache && spec?.kind === 'scene';
    if (heavy) { const hit = await readArt(key); if (hit?.[0]) return { result: { k: 'blob', blob: hit[0].blob }, later: null }; }
    const { w, h } = spec ? urlSize(spec) : { w: 128, h: 128 };
    if (job.id === 'ui/logo') await loadLogoFont();
    const c = makeCanvas(w, h);
    drawSprite(context(c), job.id, 0, 0, w, h, true);
    freeScratch();
    if (job.team && spec?.team) tintCanvas(c, job.team);
    const blob = await toBlob(c);
    return { result: { k: 'blob', blob }, later: heavy ? () => writeArt(key, [{ blob, w, h, rects: {} }]) : null };
  }
  const key = job.k === 'pages' ? `pages/${job.quality}/${job.key}/${hash(job.ids)}` : `textures/${job.size}/${hash(job.ids)}`;
  if (job.cache) {
    const hit = await readArt(key);
    if (hit) {
      try {
        const sheets = await Promise.all(hit.map(async (s) => ({ image: await createImageBitmap(s.blob), w: s.w, h: s.h, rects: s.rects })));
        step(job.ids.length);
        return { result: { k: 'sheets', sheets }, later: null };
      } catch { /* cache abîmé : on redessine */ }
    }
  }
  const sheets = job.k === 'pages' ? await drawPages(job.ids, job.quality, breathe, step) : await drawTextures(job.ids, job.size, breathe, step);
  const later = async (): Promise<void> => {
    await writeArt(key, await Promise.all(sheets.map(async (s) => ({ blob: await toBlob(s.image), w: s.w, h: s.h, rects: s.rects }))));
  };
  return { result: { k: 'sheets', sheets }, later: job.cache ? later : null };
}
