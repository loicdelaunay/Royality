/** Images définitives servies par nous : /assets/atlas.json et ses fichiers. Tout échec rend null, jamais d'exception. */
import { at } from '../../base.ts';
import type { AtlasFile } from '../catalog.ts';

const ROOT = at('assets/');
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

/** Au-delà, on fait sans l'atlas : le jeu sait tout dessiner lui-même. */
const ATLAS_MS = 10_000;
/** Lit un fichier d'atlas. Lève une erreur si le réseau est coupé, rend null si le fichier n'existe pas ou ne vaut rien. */
async function readAtlas(name: string): Promise<AtlasFile | null> {
  const stop = new AbortController(), late = setTimeout(() => stop.abort(), ATLAS_MS);
  try {
    const r = await fetch(`${ROOT}${name}`, { cache: 'no-cache', signal: stop.signal });
    // Certains serveurs répondent la page d'accueil à toute adresse inconnue.
    if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) return null;
    return cleanAtlas(await r.json());
  } finally { clearTimeout(late); }
}
let atlas: Promise<AtlasFile | null> | null = null;
export function fetchAtlas(): Promise<AtlasFile | null> {
  atlas ??= readAtlas('atlas.json').catch(() => { atlas = null; return null; }); // coupure réseau : on retentera à la prochaine demande
  return atlas;
}

type Pages = AtlasFile['pages'];
/**
 * Pages fines (@2x) : mêmes images aux mêmes places, deux fois plus grandes, donc mêmes repères en fractions de page.
 * Rend null si elles viennent d'une autre génération que l'atlas de base.
 */
export function finePages(base: AtlasFile, fine: AtlasFile | null): Pages | null {
  if (!fine || fine.version !== base.version || fine.pages.length !== base.pages.length) return null;
  return fine.pages.every((p, i) => p.file !== '' && p.w === base.pages[i]!.w * 2 && p.h === base.pages[i]!.h * 2) ? fine.pages : null;
}
let fine: Promise<Pages | null> | null = null;
export function fetchFinePages(base: AtlasFile): Promise<Pages | null> {
  fine ??= readAtlas('atlas-4096.json').then((f) => finePages(base, f)).catch(() => { fine = null; return null; });
  return fine;
}
/** Adresse d'une page pour l'interface : la page fine si la partie l'a déjà chargée, sinon la page de base. */
export async function pageUrl(a: AtlasFile, n: number): Promise<string> {
  const hi = (await fine)?.[n], url = hi ? fileUrl(a, hi.file) : '';
  return url && images.has(url) ? url : fileUrl(a, a.pages[n]!.file);
}
export const fileUrl = (a: AtlasFile, file: string): string => `${ROOT}${file}${file.includes('?') ? '&' : '?'}v=${a.version}`;

/** Silence du réseau, en secondes, après lequel un téléchargement est abandonné. */
const SILENCE_S = 10;
const running = new Set<AbortController>();
let silence = 0, clock: ReturnType<typeof setInterval> | undefined;
/**
 * Veille commune : un fichier peut attendre son tour tant que les autres avancent. On compte des secondes éveillées, pour
 * qu'un téléphone sorti de veille ne perde pas son chargement.
 */
function watch(c: AbortController): () => void {
  running.add(c); silence = 0;
  clock ??= setInterval(() => { if (++silence >= SILENCE_S) for (const r of running) r.abort(); }, 1000);
  return () => { running.delete(c); if (!running.size) { clearInterval(clock); clock = undefined; } };
}
/** Une tentative. Null si le fichier n'existe pas ; lève une erreur si le réseau lâche ou se tait. */
async function attempt(url: string, onPart: (part: number) => void): Promise<Blob | null> {
  const stop = new AbortController(), done = watch(stop);
  try {
    const r = await fetch(url, { signal: stop.signal }), type = r.headers.get('content-type') ?? '';
    if (!r.ok || !r.body || !type.startsWith('image/')) { void r.body?.cancel(); return null; }
    const size = Number(r.headers.get('content-length')) || 0, reader = r.body.getReader(), parts: BlobPart[] = [];
    for (let got = 0; ;) {
      const { done: end, value } = await reader.read();
      silence = 0;
      if (end) return new Blob(parts, { type });
      parts.push(value); got += value.length;
      if (size) onPart(Math.min(1, got / size));
    }
  } finally { done(); }
}
/** Télécharge une image en suivant sa progression (0..1). Un second essai rattrape une antenne changée en route ; ensuite, null. */
export async function download(url: string, onPart: (part: number) => void): Promise<Blob | null> {
  for (let tries = 0; tries < 2; tries++) try { return await attempt(url, onPart); } catch { /* coupure ou silence */ }
  return null;
}

const images = new Map<string, Promise<HTMLImageElement | null>>();
/**
 * Image chargée et décodée, ou null. Les succès sont partagés tant que quelqu'un les garde en vie.
 * Avec `onPart` (chargement d'une partie), la progression est suivie et l'attente bornée.
 */
export function loadImage(url: string, onPart?: (part: number) => void): Promise<HTMLImageElement | null> {
  let p = images.get(url);
  if (!p) {
    p = (async () => {
      const blob = onPart ? await download(url, onPart) : null;
      if (onPart && !blob) { images.delete(url); return null; }
      const im = new Image(), src = blob ? URL.createObjectURL(blob) : url;
      im.decoding = 'async'; im.src = src;
      try { await im.decode(); return im.naturalWidth > 0 ? im : null; } catch { images.delete(url); return null; } finally { if (blob) URL.revokeObjectURL(src); }
    })();
    images.set(url, p);
  }
  return p;
}
export function forgetImage(url: string): void { images.delete(url); }

/** Pages dont la génération a été vérifiée, avec l'atlas à utiliser. */
const checked = new WeakMap<HTMLImageElement, Promise<AtlasFile>>();
/**
 * Le serveur ignore ?v= et rend toujours sa version du jour : une page demandée avec un ancien atlas (onglet resté ouvert
 * pendant une mise à jour) aurait ses images à d'autres places. À appeler une fois les pages reçues : rend l'atlas en
 * vigueur, `a` lui-même s'il l'est encore ; sinon tout est à redemander avec le nouveau.
 */
export async function confirmAtlas(a: AtlasFile, pages: readonly HTMLImageElement[]): Promise<AtlasFile> {
  const known = pages.map((im) => checked.get(im));
  if (known.every((k) => k !== undefined)) return (await Promise.all(known)).find((k) => k !== a) ?? a;
  const p = readAtlas('atlas.json').catch(() => null).then((now) => {
    if (!now || now.version === a.version) return a;
    atlas = Promise.resolve(now); fine = null;
    return now;
  });
  for (const im of pages) checked.set(im, p);
  return p;
}
