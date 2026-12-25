/**
 * Planche de contrôle des images. Paramètres d'adresse :
 *  mode=sheet (défaut) : f=<regex d'id>, h=<hauteur px>, c=<couleur|none>, bg=<fond>, labels=0, dpr=2
 *  mode=load  : pages rendues par loadSprites ; races=human,elf  biome=meadow  q=medium  legends=0  workers=0  k=<échelle d'affichage>
 *  mode=url   : images rendues par spriteUrl ; f, h, c
 *  mode=tile  : textures répétées 2 × 2 pour vérifier les raccords
 *  mode=check : mesures (clé magenta hors tissus, débords du cadre, temps par image)
 */
import { CATALOG } from '../src/assets/catalog.ts';
import { loadSprites } from '../src/assets/load.ts';
import { drawSprite } from '../src/assets/placeholder/draw.ts';
import { tintCanvas } from '../src/assets/placeholder/canvas.ts';
import { loadLogoFont } from '../src/assets/placeholder/logo.ts';
import { disableWorkers } from '../src/assets/placeholder/pool.ts';
import { spriteUrl } from '../src/assets/url.ts';
import type { BiomeId, RaceId } from '../src/sim/types.ts';

const q = new URLSearchParams(location.search);
const f = new RegExp(q.get('f') ?? '.'), h = Number(q.get('h') ?? 220), hex = q.get('c') ?? '#d1382f', dpr = Number(q.get('dpr') ?? 1);
if (q.get('bg')) document.body.style.background = q.get('bg')!;
if (q.get('workers') === '0') disableWorkers();
const sheet = document.getElementById('sheet')!, bar = document.getElementById('bar')!;
const list = CATALOG.filter((s) => f.test(s.id));

function show(el: HTMLElement, label: string): void {
  const fig = document.createElement('figure'); fig.append(el);
  if (q.get('labels') !== '0') { const cap = document.createElement('figcaption'); cap.textContent = label; fig.append(cap); }
  sheet.append(fig);
}
function render(id: string, w: number, hh: number): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = w; c.height = hh; c.style.width = `${w / dpr}px`;
  drawSprite(c.getContext('2d', { willReadFrequently: true })!, id, 0, 0, w, hh);
  return c;
}

async function sheetMode(): Promise<string> {
  await loadLogoFont();
  let total = 0;
  for (const s of list) {
    const t0 = performance.now(), c = render(s.id, Math.round(h * s.aspect * dpr), Math.round(h * dpr)), dt = performance.now() - t0; total += dt;
    if (s.team && hex !== 'none') tintCanvas(c, hex);
    show(c, `${s.id} ${dt.toFixed(0)}ms`);
  }
  return `${list.length} images, ${total.toFixed(0)} ms`;
}
async function loadMode(): Promise<string> {
  const races = (q.get('races') ?? 'human,elf,dwarf,undead').split(',') as RaceId[], steps: number[] = [];
  let worst = 0, last = performance.now(), run = true;
  const watch = (): void => { const n = performance.now(); worst = Math.max(worst, n - last); last = n; if (run) requestAnimationFrame(watch); };
  requestAnimationFrame(watch);
  const t0 = performance.now(), lib = await loadSprites({ races, biome: (q.get('biome') ?? 'meadow') as BiomeId, quality: (q.get('q') ?? 'medium') as 'medium', legends: q.get('legends') !== '0', onProgress: (p) => steps.push(p) }), dt = performance.now() - t0;
  run = false;
  const k = Number(q.get('k') ?? 0.4);
  lib.pages.forEach((p, i) => { p.style.width = `${p.width * k}px`; show(p, `page ${i} : ${p.width} × ${p.height}`); });
  for (const id of ['t/paper', 't/parchment']) show(lib.texture(id) as HTMLCanvasElement, id);
  const mono = steps.every((s, i) => i === 0 || s >= steps[i - 1]!), px = lib.pages.reduce((a, p) => a + p.width * p.height, 0);
  return `${dt.toFixed(0)} ms, ${lib.pages.length} pages, ${(px / 1e6).toFixed(1)} Mpx, progression ${steps.length} pas ${mono ? 'croissante' : 'NON CROISSANTE'} → ${steps.at(-1)}, pire image ${worst.toFixed(0)} ms, chevalier ${JSON.stringify(lib.get('u/human_knight'))}`;
}
async function urlMode(): Promise<string> {
  const t0 = performance.now();
  await Promise.all(list.map(async (s) => { const im = new Image(); im.src = await spriteUrl(s.id, hex); im.style.height = `${h}px`; await im.decode(); show(im, s.id); }));
  return `${list.length} adresses, ${(performance.now() - t0).toFixed(0)} ms`;
}
function tileMode(): string {
  for (const s of list.filter((x) => x.kind === 'texture')) {
    const c = render(s.id, h, h), d = document.createElement('div');
    d.style.cssText = `width:${h * 2}px;height:${h * 2}px;background:url(${c.toDataURL()})`; show(d, s.id);
  }
  return 'raccords';
}
/** Mesures automatiques lues par le script de vérification. */
function checkMode(): string {
  const bad: string[] = [];
  for (const s of list) {
    const hh = s.kind === 'scene' ? 180 : 200, w = Math.round(hh * s.aspect), c = render(s.id, w, hh), d = c.getContext('2d')!.getImageData(0, 0, w, hh).data;
    let key = 0, opaque = 0, edge = 0;
    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3]!; if (a < 200) continue; opaque++;
      if (Math.min(d[i]!, d[i + 2]!) - d[i + 1]! > 14) key++;
      const x = (i / 4) % w, y = Math.floor(i / 4 / w); if (x < 1 || x >= w - 1 || y < 1) edge++;
    }
    if (!opaque) bad.push(`${s.id} vide`);
    if (!s.team && key) bad.push(`${s.id} magenta ${key}`);
    if (s.team && key / opaque < 0.02) bad.push(`${s.id} peu de couleur ${(key / opaque * 100).toFixed(1)} %`);
    if (s.cutout && edge > 3) bad.push(`${s.id} touche le bord ${edge}`);
  }
  const pre = document.createElement('pre'); pre.textContent = bad.join('\n'); sheet.append(pre);
  return `${list.length} images vérifiées, ${bad.length} remarques`;
}

const MODES: Record<string, () => string | Promise<string>> = { sheet: sheetMode, load: loadMode, url: urlMode, tile: tileMode, check: checkMode };
void Promise.resolve(MODES[q.get('mode') ?? 'sheet']!()).then((t) => { bar.textContent = t; }, (e: unknown) => { bar.textContent = `ÉCHEC : ${String(e)}`; }).finally(() => { document.body.dataset.done = '1'; });
