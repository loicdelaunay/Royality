/**
 * Des images brutes aux fichiers du jeu : découpes propres, atlas (2048² et variante 4096²), textures répétables, contrôle.
 *   npx tsx tools/assets/process.ts [--force]
 * Lit tools/assets/work/raw, écrit public/assets et des planches de relecture dans tools/assets/work/sheets.
 * Une image absente est simplement ignorée : le jeu la dessine en code.
 */
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp, { type Sharp } from 'sharp';
import { CATALOG, SPRITES, type AtlasFile, type SpriteSpec } from '../../src/assets/catalog.ts';
import { isBlank, isLegend } from '../../src/assets/placeholder/plan.ts';
import { BIOMES, RACES } from '../../src/sim/types.ts';
import { clean, load, toSharp, type CleanMeta } from './clean.ts';
import { fileOf, isMain, OUT, parseArgs, RAW, ROOT, WORK } from './config.ts';
import { fit, type Rect } from './packer.ts';
import { crop, groundAnchor, PAPER, seam, tileable, type Img } from './pixels.ts';
import { sheet, type Cell } from './sheet.ts';

/** Corrections à la main, si besoin : { "u/human_knight_atk": { "scale": 1.08, "ax": 0.45, "ay": 0.96 } } */
type Override = { scale?: number; ax?: number; ay?: number };
const OVERRIDES = path.join(ROOT, 'tools/assets/overrides.json');
const overrides: Record<string, Override> = existsSync(OVERRIDES) ? JSON.parse(readFileSync(OVERRIDES, 'utf8')) as Record<string, Override> : {};

const GROUPS: { name: string; has: (s: SpriteSpec) => boolean }[] = [
  ...RACES.map((r) => ({ name: `race_${r}`, has: (s: SpriteSpec) => s.race === r && s.cutout && !isLegend(s) && (s.kind === 'building' || s.kind === 'unit' || s.id.startsWith('ui/emblem')) })),
  // Chargée seulement si la partie peut avoir des légendes (voir plan.ts).
  { name: 'legends', has: isLegend },
  { name: 'blank', has: (s) => s.cutout && isBlank(s) },
  { name: 'neutral', has: (s) => !s.race && !s.biome && s.cutout && !isLegend(s) && !isBlank(s) && (s.kind === 'building' || s.kind === 'unit' || s.kind === 'decor' || s.kind === 'icon') },
  ...BIOMES.map((b) => ({ name: `decor_${b}`, has: (s: SpriteSpec) => s.kind === 'decor' && s.biome === b })),
];
/** Pixels par tuile (page 2048) : maximum utile, et coup de pouce par genre (un héros est petit mais très regardé). */
const PPT_MAX = 118, PPT_MIN = 14;
const BOOST: Partial<Record<SpriteSpec['kind'], number>> = { building: 1, unit: 1.6, decor: 1.15 };
/** Un colosse est déjà grand comme une maison : à la même finesse qu'un héros, il prendrait la place de toute sa race. */
const boost = (s: SpriteSpec): number => (/_titan(_atk)?$/.test(s.id) ? 0.95 : BOOST[s.kind] ?? 1);
const FIXED = (s: SpriteSpec): number | null => (s.id.startsWith('i/item_') ? 144 : s.kind === 'icon' ? 72 : s.kind === 'ui' ? 144 : null);
const PAGES: readonly (readonly [number, number])[] = [[1024, 1024], [2048, 1024], [2048, 2048]];

export interface Framed { id: string; img: Img; ax: number; ay: number; meta: CleanMeta }

const solid = (i: Img): number => { let n = 0; for (let p = 3; p < i.data.length; p += 4) if (i.data[p]! >= 128) n++; return n; };

/**
 * Cadre un personnage. Repos et attaque partagent la même échelle et la même largeur de cadre : le rendu donne à chaque
 * image la même largeur au sol, donc un simple rognage ferait rapetisser le héros dès qu'il tend son épée.
 */
export function frameUnit(idle: Img, atk: Img | null, o: { idle?: Override; atk?: Override } = {}): { idle: Omit<Framed, 'id' | 'meta'>; atk: Omit<Framed, 'id' | 'meta'> | null } {
  const k = atk ? (o.atk?.scale ?? Math.max(0.88, Math.min(1.18, Math.sqrt((solid(idle) * 1.06) / solid(atk))))) : 1;
  const wide = atk ? Math.min(atk.w * k, idle.h * 1.36) : 0;
  const side = Math.ceil(Math.max(idle.h / 0.86, idle.w * 1.02, wide * 1.02));
  const place = (i: Img, scale: number, ov: Override | undefined): Omit<Framed, 'id' | 'meta'> => {
    const g = groundAnchor(i, 0.1), S = Math.max(Math.ceil(side / scale), i.w), cx = g.ax * i.w;
    // Le pied reste au centre si le geste le permet, sinon le cadre glisse et l'ancrage suit.
    const x = Math.round(Math.max(i.w - S, Math.min(0, cx - S / 2)));
    const img = crop(i, { x, y: 0, w: S, h: i.h });
    return { img, ax: ov?.ax ?? (cx - x) / S, ay: ov?.ay ?? g.ay };
  };
  return { idle: place(idle, 1, o.idle), atk: atk ? place(atk, k, o.atk) : null };
}
/** Bâtiments et décors : rognés au plus près, mais jamais plus étroits que prévu, sinon une tour deviendrait gratte-ciel. */
export function framePlain(i: Img, s: SpriteSpec, ov?: Override): Omit<Framed, 'id' | 'meta'> {
  const centred = s.kind === 'icon' || s.kind === 'ui', g = groundAnchor(i, s.kind === 'building' ? 0.24 : 0.14);
  const want = centred ? Math.max(i.w, i.h * s.aspect) * 1.04 : Math.max(i.w, i.h * s.aspect * 0.86, s.kind === 'building' ? (g.x1 - g.x0) / 0.94 : 0);
  const W = Math.ceil(want), H = centred ? Math.ceil(W / s.aspect) : i.h, cx = centred ? i.w / 2 : g.ax * i.w;
  const x = Math.round(centred ? (i.w - W) / 2 : Math.max(i.w - W, Math.min(0, cx - W / 2))), y = Math.round((i.h - H) / 2);
  return { img: crop(i, { x, y, w: W, h: H }), ax: ov?.ax ?? (centred ? 0.5 : (cx - x) / W), ay: ov?.ay ?? (centred ? 0.5 : g.ay) };
}

async function framed(specs: readonly SpriteSpec[]): Promise<Framed[]> {
  const out: Framed[] = [];
  for (const s of specs) {
    if (s.id.endsWith('_atk')) continue;
    const c = await clean(s);
    if (!c) continue;
    if (s.kind !== 'unit') { out.push({ id: s.id, meta: c.meta, ...framePlain(c.img, s, overrides[s.id]) }); continue; }
    const id = `${s.id}_atk`, a = SPRITES[id] ? await clean(SPRITES[id]) : null;
    const f = frameUnit(c.img, a?.img ?? null, { ...(overrides[s.id] ? { idle: overrides[s.id] } : {}), ...(overrides[id] ? { atk: overrides[id] } : {}) });
    out.push({ id: s.id, meta: c.meta, ...f.idle });
    if (f.atk && a) out.push({ id, meta: a.meta, ...f.atk });
  }
  return out;
}

/** Les pixels transparents gardent la couleur du papier : le filtrage du GPU ne crée pas de frange sombre. */
async function writePage(sprites: { img: Img; x: number; y: number; w: number; h: number }[], W: number, H: number, file: string): Promise<void> {
  const layers = await Promise.all(sprites.map(async (s) => ({ input: await toSharp(s.img).resize(s.w, s.h, { fit: 'fill', kernel: 'lanczos3' }).png({ compressionLevel: 1 }).toBuffer(), left: s.x, top: s.y })));
  const raw = await sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(layers).raw().toBuffer();
  for (let p = 0; p < raw.length; p += 4) if (raw[p + 3] === 0) { raw[p] = PAPER[0]; raw[p + 1] = PAPER[1]; raw[p + 2] = PAPER[2]; }
  await sharp(raw, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 90, alphaQuality: 95, effort: 5, exact: true }).toFile(file);
}

interface Built { atlas: AtlasFile; hi: AtlasFile['pages']; reports: { id: string; meta: CleanMeta }[] }
async function buildPages(b: Built): Promise<void> {
  for (const g of GROUPS) {
    const list = await framed(CATALOG.filter(g.has));
    if (!list.length) continue;
    const size = (k: number): Rect[] => list.map((f) => {
      const s = SPRITES[f.id]!, w = Math.max(8, Math.round(Math.min(FIXED(s) ?? s.width * k * boost(s), f.img.w / 2)));
      return { id: f.id, w, h: Math.max(8, Math.round((w * f.img.h) / f.img.w)) };
    });
    let page: readonly [number, number] = PAGES[2]!, laid = null;
    for (const p of PAGES) { page = p; laid = fit(size, p[0], p[1], PPT_MIN, PPT_MAX); if (laid && laid.k >= PPT_MAX) break; }
    if (!laid) throw new Error(`${g.name} : les images ne tiennent pas dans une page.`);
    const byId = new Map(list.map((f) => [f.id, f])), [W, H] = page, n = b.atlas.pages.length, file = `atlas/${g.name}.webp`, hi = `atlas/${g.name}@2x.webp`;
    await writePage(laid.placed.map((p) => ({ ...p, img: byId.get(p.id)!.img })), W, H, path.join(OUT, file));
    await writePage(laid.placed.map((p) => ({ img: byId.get(p.id)!.img, x: p.x * 2, y: p.y * 2, w: p.w * 2, h: p.h * 2 })), W * 2, H * 2, path.join(OUT, hi));
    b.atlas.pages.push({ file, w: W, h: H });
    b.hi.push({ file: hi, w: W * 2, h: H * 2 });
    for (const p of laid.placed) { const f = byId.get(p.id)!; b.atlas.sprites[p.id] = { page: n, x: p.x, y: p.y, w: p.w, h: p.h, ax: r3(f.ax), ay: r3(f.ay) }; }
    b.reports.push(...list.map((f) => ({ id: f.id, meta: f.meta })));
    await sheet(path.join(WORK, 'sheets', `${g.name}.png`), g.name, list.map((f): Cell => ({ id: f.id, img: f.img, ax: f.ax, ay: f.ay, warnings: f.meta.warnings, team: SPRITES[f.id]!.team })));
    console.log(`${g.name.padEnd(14)} ${String(list.length).padStart(3)} images, page ${W}×${H}, ${laid.k.toFixed(0)} px par tuile`);
  }
}
const r3 = (n: number): number => Math.round(n * 1000) / 1000;

// ───────────── Fichiers seuls ─────────────
const FILE_KINDS: Partial<Record<SpriteSpec['kind'], { dir: string; w: number; q: number }>> = {
  texture: { dir: 'tex', w: 1024, q: 84 }, scene: { dir: 'scene', w: 1344, q: 82 }, portrait: { dir: 'portrait', w: 512, q: 86 }, icon: { dir: 'icon', w: 256, q: 88 }, ui: { dir: 'ui', w: 512, q: 90 },
};
/** Personnages de l'écran titre : aussi en fichiers seuls, pour ne pas y charger quatre pages d'atlas entières. */
const TITLE_CAST = new Set(['u/human_knight', 'u/elf_archer', 'u/dwarf_breaker', 'u/undead_necromancer']);
/** Retire les grandes taches de lumière : répétées tous les 8 carreaux, elles sauteraient aux yeux. */
async function evenLight(i: Img): Promise<Img> {
  const blur = await load(await toSharp(i).blur(i.w / 7).png().toBuffer()), o: Img = { data: new Uint8ClampedArray(i.data), w: i.w, h: i.h }, mean = [0, 0, 0];
  for (let p = 0; p < i.data.length; p += 4) for (let c = 0; c < 3; c++) mean[c]! += blur.data[p + c]!;
  for (let c = 0; c < 3; c++) mean[c]! /= i.w * i.h;
  for (let p = 0; p < i.data.length; p += 4) for (let c = 0; c < 3; c++) o.data[p + c] = i.data[p + c]! - (blur.data[p + c]! - mean[c]!) * 0.85;
  return o;
}
/** Redimensionne une texture en gardant ses raccords : on la borde d'abord de sa propre répétition. */
async function resizeWrapped(i: Img, to: number): Promise<Sharp> {
  const m = Math.round(i.w / 8), big = i.w + 2 * m, o: Img = { data: new Uint8ClampedArray(big * big * 4), w: big, h: big };
  for (let y = 0; y < big; y++) for (let x = 0; x < big; x++) { const sx = (x - m + i.w) % i.w, sy = (y - m + i.h) % i.h, p = (sy * i.w + sx) * 4, q = (y * big + x) * 4; for (let c = 0; c < 4; c++) o.data[q + c] = i.data[p + c]!; }
  const scale = to / i.w, size = Math.round(big * scale), off = Math.round(m * scale);
  return sharp(await toSharp(o).resize(size, size, { fit: 'fill' }).png({ compressionLevel: 1 }).toBuffer()).extract({ left: off, top: off, width: to, height: to });
}
async function buildFiles(b: Built): Promise<void> {
  const cells: Cell[] = [], tex: Cell[] = [];
  for (const s of CATALOG) {
    const k = FILE_KINDS[s.kind] ?? (TITLE_CAST.has(s.id) ? { dir: 'cast', w: 512, q: 88 } : undefined), c = k ? await clean(s) : null;
    if (!k || !c) continue;
    const file = `${k.dir}/${s.id.split('/')[1]}.webp`, to = path.join(OUT, file);
    if (s.kind === 'texture') {
      const t = tileable(await evenLight(c.img)), edge = seam(t);
      if (edge > 2.2) c.meta.warnings.push(`raccord visible (${edge.toFixed(1)})`);
      await (await resizeWrapped(t, k.w)).removeAlpha().webp({ quality: k.q, effort: 5 }).toFile(to);
      tex.push({ id: s.id, img: t, ax: -1, ay: -1, warnings: c.meta.warnings, team: false });
    } else {
      const img = s.cutout ? framePlain(c.img, s.kind === 'portrait' || TITLE_CAST.has(s.id) ? { ...s, kind: 'icon' } : s).img : c.img, w = s.id === 'ui/logo' ? 1024 : k.w;
      const out = toSharp(img).resize({ width: Math.min(w, img.w) });
      await (s.cutout ? out : out.removeAlpha()).webp({ quality: k.q, alphaQuality: 95, effort: 5 }).toFile(to);
      if (!b.atlas.sprites[s.id]) cells.push({ id: s.id, img, ax: -1, ay: -1, warnings: c.meta.warnings, team: s.team });
    }
    b.atlas.files[s.id] = file;
    if (!b.reports.some((r) => r.id === s.id)) b.reports.push({ id: s.id, meta: c.meta });
  }
  if (cells.length) await sheet(path.join(WORK, 'sheets', 'images.png'), 'images', cells);
  if (tex.length) await sheet(path.join(WORK, 'sheets', 'textures.png'), 'textures (2 × 2)', tex, true);
  console.log(`fichiers seuls : ${Object.keys(b.atlas.files).length}`);
}

/** Les images brutes ne sont pas versionnées : sur une copie fraîche du dépôt, tout refaire effacerait les images finales. */
function guard(force: boolean): void {
  const raw = CATALOG.filter((s) => existsSync(fileOf(RAW, s.id, 'png'))).length, file = path.join(OUT, 'atlas.json');
  if (!raw) throw new Error(`Aucune image brute dans ${RAW} : rien à traiter.`);
  if (force || !existsSync(file)) return;
  const old = JSON.parse(readFileSync(file, 'utf8')) as AtlasFile, had = new Set([...Object.keys(old.sprites), ...Object.keys(old.files)]).size;
  if (raw < had) throw new Error(`${raw} images brutes seulement, contre ${had} déjà publiées : ce traitement en supprimerait. Ajoutez --force si c'est voulu.`);
}

export async function processAll(force = false): Promise<Built> {
  guard(force);
  const b: Built = { atlas: { version: Math.floor(Date.now() / 1000), pages: [], sprites: {}, files: {} }, hi: [], reports: [] };
  for (const d of ['atlas', 'cast', ...Object.values(FILE_KINDS).map((k) => k.dir)]) { await rm(path.join(OUT, d), { recursive: true, force: true }); await mkdir(path.join(OUT, d), { recursive: true }); }
  await mkdir(path.join(WORK, 'sheets'), { recursive: true });
  await buildPages(b);
  await buildFiles(b);
  await writeFile(path.join(OUT, 'atlas.json'), JSON.stringify(b.atlas));
  const hi: AtlasFile = { ...b.atlas, pages: b.hi, sprites: Object.fromEntries(Object.entries(b.atlas.sprites).map(([id, s]) => [id, { ...s, x: s.x * 2, y: s.y * 2, w: s.w * 2, h: s.h * 2 }])) };
  await writeFile(path.join(OUT, 'atlas-4096.json'), JSON.stringify(hi));
  await writeFile(path.join(WORK, 'report.json'), JSON.stringify(b.reports, null, 1));
  return b;
}
async function weight(dir: string): Promise<number> {
  let n = 0;
  for (const e of await readdir(dir, { withFileTypes: true })) n += e.isDirectory() ? await weight(path.join(dir, e.name)) : (await stat(path.join(dir, e.name))).size;
  return n;
}

async function main(): Promise<void> {
  const b = await processAll(parseArgs(process.argv.slice(2)).flag('force')), bad = b.reports.filter((r) => r.meta.warnings.length);
  for (const r of bad) console.warn(`  ${r.id} : ${r.meta.warnings.join(' ; ')}`);
  const have = new Set([...Object.keys(b.atlas.sprites), ...Object.keys(b.atlas.files)]);
  console.log(`${have.size} images sur ${CATALOG.length}, ${bad.length} à vérifier. Poids de ${path.relative(ROOT, OUT)} : ${((await weight(OUT)) / 1e6).toFixed(1)} Mo. Planches : ${path.join(WORK, 'sheets')}`);
}
if (isMain(import.meta.url)) main().catch((e: unknown) => { console.error(e); process.exitCode = 1; });
