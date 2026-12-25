/** De l'image brute reçue à une découpe propre : détourage, poussières, liseré, clé magenta, avertissements. Résultat mis en cache. */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp, { type Sharp } from 'sharp';
import type { SpriteSpec } from '../../src/assets/catalog.ts';
import { fileOf, RAW, WORK } from './config.ts';
import { addPaperEdge, bounds, colors, crop, despeckle, fixKey, paperEdgeShare, removeBackground, transparency, type Img } from './pixels.ts';

const CLEAN = path.join(WORK, 'clean');
/** À augmenter quand les règles de nettoyage changent, pour refaire le cache. */
const RULES_VERSION = 4;
export interface CleanMeta { key: string; warnings: string[]; notes: string[]; magenta: number; stray: number }

export async function load(file: string | Buffer): Promise<Img> {
  const { data, info } = await sharp(file).toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8ClampedArray(data.buffer, data.byteOffset, data.length), w: info.width, h: info.height };
}
export const toSharp = (i: Img): Sharp => sharp(Buffer.from(i.data.buffer, i.data.byteOffset, i.data.length), { raw: { width: i.w, height: i.h, channels: 4 } });

export async function clean(s: SpriteSpec): Promise<{ img: Img; meta: CleanMeta } | null> {
  const raw = fileOf(RAW, s.id, 'png');
  if (!existsSync(raw)) return null;
  const bytes = await readFile(raw), key = createHash('sha256').update(bytes).update(`${RULES_VERSION}|${s.cutout}|${s.team}`).digest('hex').slice(0, 20);
  const png = fileOf(CLEAN, s.id, 'png'), json = fileOf(CLEAN, s.id, 'json');
  if (existsSync(png) && existsSync(json)) {
    const meta = JSON.parse(await readFile(json, 'utf8')) as CleanMeta;
    if (meta.key === key) return { img: await load(png), meta };
  }
  const meta: CleanMeta = { key, warnings: [], notes: [], magenta: 0, stray: 0 };
  const img = s.cutout ? cutout(await load(bytes), meta) : await load(await sharp(bytes).flatten({ background: '#f6efdf' }).png().toBuffer());
  const before = colors(img);
  meta.magenta = round(before.key); meta.stray = round(before.stray);
  if (s.team && before.key < 0.006) meta.warnings.push('presque pas de magenta : la couleur du joueur ne se verra pas');
  if (s.team && before.key > 0.45) meta.warnings.push('trop de magenta');
  if (!s.team && before.key > 0.003) meta.warnings.push('magenta inattendu, remplacé par du rouge');
  if (before.stray > 0.02) meta.warnings.push(`violet ou rose parasite (${(before.stray * 100).toFixed(1)} %)`);
  fixKey(img, s.team);
  await mkdir(path.dirname(png), { recursive: true });
  await toSharp(img).png({ compressionLevel: 6 }).toFile(png);
  await writeFile(json, JSON.stringify(meta));
  return { img, meta };
}
const round = (n: number): number => Math.round(n * 1e4) / 1e4;

function cutout(src: Img, meta: CleanMeta): Img {
  let img = src;
  if (transparency(img) < 0.03) {
    const cut = removeBackground(img);
    if (cut) { img = cut; meta.notes.push('fond retiré par détourage'); } else meta.warnings.push('fond opaque et non uni : à refaire');
  }
  const dust = despeckle(img);
  if (dust) meta.notes.push(`${dust} poussière(s) retirée(s)`);
  const b = bounds(img);
  if (!b) { meta.warnings.push('image vide'); return img; }
  if (b.x < 2 || b.y < 2 || b.x + b.w > img.w - 2 || b.y + b.h > img.h - 2) meta.warnings.push('le sujet touche le bord : sans doute coupé');
  if (b.w * b.h < img.w * img.h * 0.12) meta.warnings.push('sujet minuscule');
  img = crop(img, b);
  if (paperEdgeShare(img) < 0.55) { img = addPaperEdge(img, Math.max(img.w, img.h) * 0.02); meta.notes.push('liseré de papier ajouté'); }
  return img;
}
