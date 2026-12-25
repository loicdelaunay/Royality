/** Images définitives servies par nous : /assets/atlas.json et ses fichiers. Tout échec rend null, jamais d'exception. */
import type { AtlasFile } from '../catalog.ts';

const ROOT = '/assets/';
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Ne garde que les entrées saines : un atlas incomplet ou abîmé sert encore pour le reste. */
export function cleanAtlas(raw: unknown): AtlasFile | null {
  if (!isObj(raw)) return null;
  const pages: AtlasFile['pages'] = [], sprites: AtlasFile['sprites'] = {}, files: Record<string, string> = {};
  for (const p of Array.isArray(raw.pages) ? raw.pages : []) {
    // Une page illisible garde sa place pour ne pas décaler les index.
    pages.push(isObj(p) && typeof p.file === 'string' && num(p.w) && num(p.h) && p.w > 0 && p.h > 0 ? { file: p.file, w: p.w, h: p.h } : { file: '', w: 0, h: 0 });
  }
  if (isObj(raw.sprites)) for (const [id, s] of Object.entries(raw.sprites)) {
    if (!isObj(s) || !num(s.page) || !num(s.x) || !num(s.y) || !num(s.w) || !num(s.h) || s.w <= 0 || s.h <= 0) continue;
    const pg = pages[s.page];
    if (!pg?.file || s.x < 0 || s.y < 0 || s.x + s.w > pg.w || s.y + s.h > pg.h) continue;
    sprites[id] = { page: s.page, x: s.x, y: s.y, w: s.w, h: s.h, ax: num(s.ax) ? s.ax : 0.5, ay: num(s.ay) ? s.ay : 0.95 };
  }
  if (isObj(raw.files)) for (const [id, f] of Object.entries(raw.files)) if (typeof f === 'string' && f) files[id] = f;
  if (!Object.keys(sprites).length && !Object.keys(files).length) return null;
  return { version: num(raw.version) ? raw.version : 0, pages, sprites, files };
}

let atlas: Promise<AtlasFile | null> | null = null;
export function fetchAtlas(): Promise<AtlasFile | null> {
  atlas ??= (async () => {
    try {
      const r = await fetch(`${ROOT}atlas.json`, { cache: 'no-cache' });
      // Certains serveurs répondent la page d'accueil à toute adresse inconnue.
      if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) return null;
      return cleanAtlas(await r.json());
    } catch {
      atlas = null; // coupure réseau : on retentera à la prochaine demande
      return null;
    }
  })();
  return atlas;
}
export const fileUrl = (a: AtlasFile, file: string): string => `${ROOT}${file}${file.includes('?') ? '&' : '?'}v=${a.version}`;

const images = new Map<string, Promise<HTMLImageElement | null>>();
/** Image chargée et décodée, ou null. Les succès sont partagés tant que quelqu'un les garde en vie. */
export function loadImage(url: string): Promise<HTMLImageElement | null> {
  let p = images.get(url);
  if (!p) {
    p = (async () => {
      const im = new Image();
      im.decoding = 'async'; im.src = url;
      try { await im.decode(); return im.naturalWidth > 0 ? im : null; } catch { images.delete(url); return null; }
    })();
    images.set(url, p);
  }
  return p;
}
export function forgetImage(url: string): void { images.delete(url); }
