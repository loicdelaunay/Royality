/** Images pour l'interface : adresse utilisable dans <img>, teintée à la couleur du royaume, mise en mémoire. */
import { SPRITES } from './catalog.ts';
import type { SpriteUrl } from './library.ts';
import { context, makeCanvas } from './placeholder/finish.ts';
import { tintCanvas, toBlob } from './placeholder/jobs.ts';
import { draw } from './placeholder/pool.ts';
import { fetchAtlas, fileUrl, loadImage } from './placeholder/remote.ts';

const CACHE = !import.meta.env.DEV;
const cache = new Map<string, Promise<string>>();

async function make(id: string, team: string | null): Promise<string> {
  const atlas = await fetchAtlas();
  if (atlas) {
    const file = atlas.files[id], s = atlas.sprites[id];
    const url = file ? fileUrl(atlas, file) : s ? fileUrl(atlas, atlas.pages[s.page]!.file) : null;
    const im = url ? await loadImage(url) : null;
    if (im && url) {
      if (file && !team) return url;
      const pg = s && !file ? atlas.pages[s.page]! : null, fx = pg ? im.naturalWidth / pg.w : 1, fy = pg ? im.naturalHeight / pg.h : 1;
      const [x, y, w, h] = s && pg ? [s.x * fx, s.y * fy, s.w * fx, s.h * fy] : [0, 0, im.naturalWidth, im.naturalHeight];
      const c = makeCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
      context(c).drawImage(im, x, y, w, h, 0, 0, c.width, c.height);
      if (team) tintCanvas(c, team);
      return URL.createObjectURL(await toBlob(c));
    }
  }
  const r = await draw({ k: 'url', id, team, cache: CACHE }, undefined, true);
  if (r.k !== 'blob') throw new Error(`image indisponible : ${id}`);
  return URL.createObjectURL(r.blob);
}

export const spriteUrl: SpriteUrl = (id, teamHex) => {
  // Sans couleur demandée, une image à teinter prend le rouge sceau : le magenta brut ne doit jamais s'afficher.
  const team = !SPRITES[id]?.team ? null : teamHex && /^#[0-9a-f]{6}$/i.test(teamHex) ? teamHex.toLowerCase() : '#b3372b';
  const key = `${id}|${team ?? ''}`;
  let p = cache.get(key);
  if (!p) {
    p = make(id, team);
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return p;
};
