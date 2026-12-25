/**
 * Images d'une partie : pages de l'atlas définitif quand elles existent, dessins faits en code pour tout le reste.
 * Les pages rendues sont toujours des <canvas> ou des <img>, jamais des ImageBitmap : WebGL ignore flipY et
 * premultiplyAlpha pour ces derniers, et le rendu dépendrait alors de l'origine de l'image.
 */
import type { AtlasFile } from './catalog.ts';
import { SPRITES } from './catalog.ts';
import type { LoadOptions, LoadSprites, PageImage, SpriteLibrary, SpriteRef } from './library.ts';
import type { Canvas } from './placeholder/finish.ts';
import type { ArtSheet, Job, JobResult } from './placeholder/jobs.ts';
import { pack } from './placeholder/pack.ts';
import { ANCHOR_Y, groupsFor, MAX_PAGES, missingGroups, PAGE_MAX, TEXTURE_SIZE, texturesFor } from './placeholder/plan.ts';
import { draw } from './placeholder/pool.ts';
import { fetchAtlas, fileUrl, forgetImage, loadImage } from './placeholder/remote.ts';

/** En développement les dessins changent sans cesse : pas de mémoire durable. */
const CACHE = !import.meta.env.DEV;

function asCanvas(image: Canvas | ImageBitmap): HTMLCanvasElement {
  if (image instanceof HTMLCanvasElement) return image;
  const c = document.createElement('canvas');
  c.width = image.width; c.height = image.height;
  c.getContext('2d')!.drawImage(image as CanvasImageSource, 0, 0);
  if ('close' in image) image.close();
  return c;
}
function drawnRef(page: number, s: ArtSheet<unknown>, [x, y, w, h]: readonly [number, number, number, number]): SpriteRef {
  return { page, u0: x / s.w, v0: y / s.h, u1: (x + w) / s.w, v1: (y + h) / s.h, aspect: w / h, ax: 0.5, ay: ANCHOR_Y };
}

interface Remote { pages: PageImage[]; refs: Map<string, SpriteRef>; urls: string[] }
/** Charge les pages d'atlas utiles ; au-delà de `limit`, recopie les seules images utiles dans moins de pages. */
async function remotePages(atlas: AtlasFile, ids: readonly string[], limit: (have: ReadonlySet<string>) => number, quality: LoadOptions['quality']): Promise<Remote> {
  const maxSide = PAGE_MAX[quality], direct = quality === 'low' ? 2048 : 4096; // côté accepté tel quel
  const wanted = new Map<number, string[]>();
  for (const id of ids) { const s = atlas.sprites[id]; if (s) { const l = wanted.get(s.page); if (l) l.push(id); else wanted.set(s.page, [id]); } }
  const urls: string[] = [];
  const loaded = await Promise.all([...wanted].map(async ([n, list]) => {
    const url = fileUrl(atlas, atlas.pages[n]!.file), im = await loadImage(url);
    if (im) urls.push(url);
    return im ? { n, list, im } : null;
  }));
  const ok = loaded.filter((l) => l !== null), refs = new Map<string, SpriteRef>(), have = new Set(ok.flatMap((l) => l.list));
  const max = Math.max(1, limit(have));
  if (ok.length <= max && ok.every((l) => Math.max(l.im.naturalWidth, l.im.naturalHeight) <= direct)) {
    ok.forEach(({ n, list }, i) => {
      const { w: W, h: H } = atlas.pages[n]!;
      for (const id of list) { const s = atlas.sprites[id]!; refs.set(id, { page: i, u0: s.x / W, v0: s.y / H, u1: (s.x + s.w) / W, v1: (s.y + s.h) / H, aspect: s.w / s.h, ax: s.ax, ay: s.ay }); }
    });
    return { pages: ok.map((l) => l.im), refs, urls };
  }
  // Trop de pages : on resserre, en réduisant l'échelle jusqu'à tenir.
  const from = new Map(ok.flatMap((l) => l.list.map((id) => [id, l] as const)));
  let k = 1, sheets = pack([], maxSide, maxSide);
  for (; k > 0.15; k *= 0.85) {
    const items = [...from].map(([id]) => { const s = atlas.sprites[id]!, f = Math.min(k, (maxSide - 8) / s.w, (maxSide - 8) / s.h); return { id, w: Math.max(1, Math.floor(s.w * f)), h: Math.max(1, Math.floor(s.h * f)) }; });
    sheets = pack(items, maxSide, maxSide);
    if (sheets.length <= max) break;
  }
  const pages = sheets.map((sheet, page) => {
    const c = document.createElement('canvas');
    c.width = sheet.w; c.height = sheet.h;
    const g = c.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    for (const [id, [x, y, w, h]] of Object.entries(sheet.rects)) {
      const { n, im } = from.get(id)!, s = atlas.sprites[id]!, fx = im.naturalWidth / atlas.pages[n]!.w, fy = im.naturalHeight / atlas.pages[n]!.h;
      g.drawImage(im, s.x * fx, s.y * fy, s.w * fx, s.h * fy, x, y, w, h);
      refs.set(id, { page, u0: x / sheet.w, v0: y / sheet.h, u1: (x + w) / sheet.w, v1: (y + h) / sheet.h, aspect: s.w / s.h, ax: s.ax, ay: s.ay });
    }
    return c;
  });
  for (const u of urls) forgetImage(u);
  return { pages, refs, urls: [] };
}

class Library implements SpriteLibrary {
  readonly pages: PageImage[];
  private readonly refs: Map<string, SpriteRef>;
  private readonly textures: Map<string, PageImage>;
  private readonly urls: readonly string[];
  private readonly warned = new Set<string>();

  constructor(pages: PageImage[], refs: Map<string, SpriteRef>, textures: Map<string, PageImage>, urls: readonly string[]) {
    this.pages = pages; this.refs = refs; this.textures = textures; this.urls = urls;
  }
  get(id: string): SpriteRef {
    const r = this.refs.get(id);
    if (r) return r;
    if (!this.warned.has(id)) { this.warned.add(id); console.warn(`Image hors de la partie : ${id}`); }
    // Variante d'attaque absente → pose de repos ; sinon un tas de gravats plutôt qu'un trou.
    return this.refs.get(id.replace(/_atk$/, '')) ?? this.refs.get('d/rubble') ?? { page: 0, u0: 0, v0: 0, u1: 0, v1: 0, aspect: 1, ax: 0.5, ay: ANCHOR_Y };
  }
  texture(id: string): PageImage {
    const t = this.textures.get(id) ?? this.textures.get('t/paper') ?? [...this.textures.values()][0];
    if (!t) throw new Error(`texture absente : ${id}`);
    return t;
  }
  dispose(): void {
    for (const p of [...this.pages, ...this.textures.values()]) if (p instanceof HTMLCanvasElement) p.width = p.height = 0;
    for (const u of this.urls) forgetImage(u);
    this.pages.length = 0; this.refs.clear(); this.textures.clear();
  }
}

export const loadSprites: LoadSprites = async (opts: LoadOptions): Promise<SpriteLibrary> => {
  const groups = groupsFor(opts), ids = groups.flatMap((g) => g.ids), texIds = texturesFor(opts);
  let done = 0, last = 0;
  // Poids : une image = 1, une texture = 3 (plus longue à remplir).
  const total = ids.length + texIds.length * 3 + 2;
  const advance = (n: number): void => {
    done += n;
    const p = Math.min(0.99, done / total);
    if (p > last) { last = p; opts.onProgress?.(p); }
  };
  opts.onProgress?.(0);
  const atlas = await fetchAtlas();
  advance(2);

  const remote = atlas
    ? await remotePages(atlas, ids, (have) => MAX_PAGES - missingGroups(groups, have).length, opts.quality)
    : { pages: [], refs: new Map<string, SpriteRef>(), urls: [] };
  const have = new Set(remote.refs.keys());
  advance(have.size);

  const pages: PageImage[] = [...remote.pages], refs = remote.refs, textures = new Map<string, PageImage>(), urls = [...remote.urls];
  const texLeft: string[] = [];
  await Promise.all(texIds.map(async (id) => {
    const file = atlas?.files[id], url = atlas && file ? fileUrl(atlas, file) : null, im = url ? await loadImage(url) : null;
    if (im && url) { textures.set(id, im); urls.push(url); advance(3); } else texLeft.push(id);
  }));
  texLeft.sort();

  const run = async (job: Job, weight: number): Promise<ArtSheet<Canvas | ImageBitmap>[]> => {
    const r: JobResult<Canvas | ImageBitmap> = await draw(job, (n) => advance(n * weight));
    return r.k === 'sheets' ? r.sheets : [];
  };
  const missing = missingGroups(groups, have);
  const [tex, ...sheets] = await Promise.all([
    texLeft.length ? run({ k: 'textures', ids: texLeft, size: TEXTURE_SIZE[opts.quality], quality: opts.quality, cache: CACHE }, 3) : Promise.resolve([]),
    ...missing.map((g) => run({ k: 'pages', key: g.key, ids: g.ids, quality: opts.quality, cache: CACHE }, 1)),
  ]);
  for (const s of tex) for (const id of Object.keys(s.rects)) textures.set(id, asCanvas(s.image));
  for (const s of sheets.flat()) {
    const page = pages.length;
    pages.push(asCanvas(s.image));
    for (const [id, rect] of Object.entries(s.rects)) if (SPRITES[id]) refs.set(id, drawnRef(page, s, rect));
  }
  opts.onProgress?.(1);
  return new Library(pages, refs, textures, urls);
};
