/**
 * Images pour l'interface : adresse utilisable dans <img>, teintée à la couleur du royaume, mise en mémoire.
 * Chargé dès l'accueil : les dessins de repli restent dehors et n'arrivent que si l'atlas ne fournit pas l'image.
 */
import { SPRITES, type AtlasFile } from './catalog.ts';
import type { SpriteUrl } from './library.ts';
import { context, makeCanvas, tintCanvas, toBlob } from './placeholder/canvas.ts';
import { standIn } from './placeholder/plan.ts';
import { draw } from './placeholder/pool.ts';
import { confirmAtlas, fetchAtlas, fileUrl, loadImage, pageUrl } from './placeholder/remote.ts';

const CACHE = !import.meta.env.DEV;
const cache = new Map<string, Promise<string>>();

/** Image définitive : fichier seul s'il existe, sinon découpée dans sa page. Null si l'atlas ne l'a pas. */
async function fromAtlas(atlas: AtlasFile, wanted: string, team: string | null): Promise<string | null> {
  const id = standIn(wanted, (i) => Object.hasOwn(atlas.files, i) || Object.hasOwn(atlas.sprites, i));
  if (!id) return null;
  const file = atlas.files[id], s = atlas.sprites[id];
  // Une page sert aussi à la partie, qui n'attend pas sans fin : même chargement surveillé.
  const url = file ? fileUrl(atlas, file) : s ? await pageUrl(atlas, s.page) : null, im = url ? await loadImage(url, file ? undefined : () => undefined) : null;
  if (!url || !im) return null;
  if (!file) {
    const current = await confirmAtlas(atlas, [im]);
    if (current !== atlas) return fromAtlas(current, wanted, team);
  }
  if (file && !team) return url;
  const pg = s && !file ? atlas.pages[s.page]! : null, fx = pg ? im.naturalWidth / pg.w : 1, fy = pg ? im.naturalHeight / pg.h : 1;
  const [x, y, w, h] = s && pg ? [s.x * fx, s.y * fy, s.w * fx, s.h * fy] : [0, 0, im.naturalWidth, im.naturalHeight];
  const c = makeCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  context(c).drawImage(im, x, y, w, h, 0, 0, c.width, c.height);
  if (team) tintCanvas(c, team);
  return URL.createObjectURL(await toBlob(c));
}
async function make(id: string, team: string | null): Promise<string> {
  const atlas = await fetchAtlas(), ready = atlas ? await fromAtlas(atlas, id, team) : null;
  if (ready) return ready;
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

/**
 * Hors ligne, une race jamais rencontrée se dessine en code : l'atelier est demandé une fois la page au repos, et le service
 * worker le garde.
 */
if (!import.meta.env.DEV && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.ready.then(() => setTimeout(() => { void import('./placeholder/jobs.ts').catch(() => undefined); }, 8000));
}
