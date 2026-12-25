/**
 * Images d'une partie : pages de l'atlas définitif quand elles existent, dessins faits en code pour tout le reste.
 * Les pages rendues sont toujours des <canvas> ou des <img>, jamais des ImageBitmap : WebGL ignore flipY et
 * premultiplyAlpha pour ces derniers, et le rendu dépendrait alors de l'origine de l'image.
 */
import type { AtlasFile } from './catalog.ts';
import { SPRITES } from './catalog.ts';
import type { LoadOptions, LoadSprites, PageImage, SpriteLibrary, SpriteRef } from './library.ts';
import type { Canvas } from './placeholder/canvas.ts';
import type { ArtSheet, Job, JobResult } from './placeholder/jobs.ts';
import { pack } from './placeholder/pack.ts';
import { ANCHOR_Y, groupsFor, MAX_PAGES, missingGroups, PAGE_MAX, pagesFor, standIn, TEXTURE_SIZE, texturesFor } from './placeholder/plan.ts';
import { draw } from './placeholder/pool.ts';
import { confirmAtlas, fetchAtlas, fetchFinePages, fileUrl, forgetImage, loadImage } from './placeholder/remote.ts';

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

/** Pages fines (@2x) : au plus l'équivalent de quatre pages de 4096², soit environ 360 Mo de mémoire vidéo. */
const FINE_SIDE = 4096, FINE_PIXELS = 4 * FINE_SIDE * FINE_SIDE;
/** Ordinateur capable d'afficher les pages fines : ni téléphone, ni petite mémoire, ni rendu logiciel, et textures assez grandes. */
function canUseFine(): boolean {
  if (matchMedia('(pointer: coarse)').matches || ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) < 4) return false;
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return false;
  const info = gl.getExtension('WEBGL_debug_renderer_info'), name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  const side = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return side >= FINE_SIDE && !/swiftshader|llvmpipe|software|basic render/i.test(name);
}

interface Remote { pages: PageImage[]; refs: Map<string, SpriteRef>; urls: string[] }
const NOTHING: Remote = { pages: [], refs: new Map(), urls: [] };
/** Suit un téléchargement (0..1) et rend à `advance` ce qui s'est ajouté, en parts de `weight`. */
function follow(advance: (n: number) => void, weight: number): (part: number) => void {
  let seen = 0;
  return (part) => { if (part > seen) { advance((part - seen) * weight); seen = part; } };
}
/**
 * Charge les pages d'atlas utiles ; au-delà de `max`, recopie les seules images utiles dans moins de pages.
 * Rend un atlas s'il a changé pendant le chargement : ces pages ne lui correspondent plus.
 */
async function remotePages(atlas: AtlasFile, ids: readonly string[], max: number, quality: LoadOptions['quality'], advance: (n: number) => void): Promise<Remote | AtlasFile> {
  const maxSide = PAGE_MAX[quality], direct = quality === 'low' ? 2048 : 4096; // côté accepté tel quel
  const wanted = new Map<number, string[]>();
  for (const id of ids) { const s = atlas.sprites[id]; if (s) { const l = wanted.get(s.page); if (l) l.push(id); else wanted.set(s.page, [id]); } }
  const fine = quality === 'high' && wanted.size <= max && canUseFine() ? await fetchFinePages(atlas) : null;
  const urls: string[] = [];
  let budget = FINE_PIXELS;
  const loaded = await Promise.all([...wanted].map(async ([n, list]) => {
    // Les races d'abord (ordre des groupes) ; une page fine illisible ou hors budget laisse la place à la page de base.
    const hi = fine?.[n], sharp = hi && hi.w * hi.h <= budget ? fileUrl(atlas, hi.file) : null;
    if (hi && sharp) budget -= hi.w * hi.h;
    const part = follow(advance, list.length);
    let url = sharp ?? '', im = sharp ? await loadImage(sharp, part) : null;
    if (!im) { url = fileUrl(atlas, atlas.pages[n]!.file); im = await loadImage(url, part); }
    if (im) part(1);
    if (im) urls.push(url);
    return im ? { n, list, im } : null;
  }));
  const ok = loaded.filter((l) => l !== null), refs = new Map<string, SpriteRef>();
  const current = await confirmAtlas(atlas, ok.map((l) => l.im));
  if (current !== atlas) { for (const u of urls) forgetImage(u); return current; }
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
  let atlas = await fetchAtlas();
  advance(2);

  // Chaque image vient de l'atlas, directement ou par une proche parente ; le reste sera dessiné.
  const source = new Map<string, string>(), has = (id: string): boolean => atlas !== null && Object.hasOwn(atlas.sprites, id);
  let remote = NOTHING, counted = 0;
  const count = (n: number): void => { counted += n; advance(n); };
  // Une mise à jour du jeu pendant le chargement change l'atlas : on recommence avec le nouveau.
  for (let tries = 0; atlas && tries < 3; tries++) {
    source.clear();
    for (const id of ids) { const s = standIn(id, has); if (s) source.set(id, s); }
    if (!source.size) break;
    const room = Math.max(1, MAX_PAGES - pagesFor(missingGroups(groups, new Set(source.keys())), opts.quality));
    const got = await remotePages(atlas, [...new Set(source.values())], room, opts.quality, count);
    if ('refs' in got) { remote = got; break; }
    atlas = got;
  }
  const refs = new Map<string, SpriteRef>();
  for (const [id, s] of source) { const r = remote.refs.get(s); if (r) refs.set(id, r); }
  const have = new Set(refs.keys());
  advance(Math.max(0, have.size - counted));

  const pages: PageImage[] = [...remote.pages], textures = new Map<string, PageImage>(), urls = [...remote.urls];
  const texLeft: string[] = [];
  await Promise.all(texIds.map(async (id) => {
    const file = atlas?.files[id], url = atlas && file ? fileUrl(atlas, file) : null, part = follow(advance, 3), im = url ? await loadImage(url, part) : null;
    if (im && url) { textures.set(id, im); urls.push(url); part(1); } else texLeft.push(id);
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
