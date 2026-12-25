/** Le service worker (public/sw.js), exécuté tel quel dans un faux navigateur : cache en mémoire, réseau simulé. */
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { beforeEach, describe, expect, it } from 'vitest';

const CODE = readFileSync('public/sw.js', 'utf8'), HOST = 'https://jeu.test';
type Listener = (e: unknown) => void;
type Net = (url: string) => Response | Promise<Response>;

/** Un `Request` de Node ne connaît ni les adresses relatives ni le mode « navigate ». */
interface Req { url: string; method: string; mode: string; cache: string; headers: Headers }
const keyOf = (r: Req | string): string => new URL(typeof r === 'string' ? r : r.url, HOST).href;

class Disk {
  full = false;
  readonly boxes = new Map<string, Map<string, Response>>();
  open = async (name: string): Promise<object> => {
    if (!this.boxes.has(name)) this.boxes.set(name, new Map());
    const box = this.boxes.get(name)!;
    return {
      put: async (k: Req | string, r: Response) => { if (this.full) throw new DOMException('plein', 'QuotaExceededError'); box.set(keyOf(k), r); },
      match: async (k: Req | string) => box.get(keyOf(k))?.clone(),
      keys: async () => [...box.keys()].map((url) => ({ url })),
      delete: async (k: Req | string) => box.delete(keyOf(k)),
      add: async () => undefined,
    };
  };
  match = async (k: Req | string): Promise<Response | undefined> => { for (const b of this.boxes.values()) { const r = b.get(keyOf(k)); if (r) return r.clone(); } return undefined; };
  keys = async (): Promise<string[]> => [...this.boxes.keys()];
  delete = async (name: string): Promise<boolean> => this.boxes.delete(name);
  has(url: string): boolean { return [...this.boxes.values()].some((b) => b.has(keyOf(url))); }
}

let disk: Disk, net: Net, on: Map<string, Listener>, asked: string[];
beforeEach(() => { start(); });
function start(home = '/'): void {
  disk = new Disk(); on = new Map(); asked = [];
  net = () => { throw new TypeError('réseau coupé'); };
  const self = { location: { href: `${HOST}${home}sw.js?v=TEST`, origin: HOST }, clients: { claim: async () => undefined }, addEventListener: (t: string, f: Listener) => { on.set(t, f); } };
  runInNewContext(CODE, {
    self, caches: disk, URL, Response, Headers, Promise, console,
    setTimeout: (f: (v: unknown) => void, ms: number, v: unknown) => setTimeout(f, ms / 100, v),
    fetch: async (r: Req | string) => { asked.push(keyOf(r)); return net(keyOf(r)); },
  });
}

/** Envoie une requête au travailleur, puis attend aussi ses travaux de fond. */
async function get(path: string, headers: Record<string, string> = {}, mode = 'cors'): Promise<Response> {
  const later: Promise<unknown>[] = [];
  let answer: Promise<Response> | null = null;
  const request: Req = { url: HOST + path, method: 'GET', mode, cache: 'default', headers: new Headers(headers) };
  on.get('fetch')!({ request, respondWith: (p: Promise<Response>) => { answer = p; }, waitUntil: (p: Promise<unknown>) => { later.push(p); } });
  const res = await answer!;
  await Promise.all(later);
  return res;
}
const image = (body: string): Response => new Response(body, { headers: { 'content-type': 'image/webp' } });
const atlas = (version: number): Response => new Response(JSON.stringify({ version }), { headers: { 'content-type': 'application/json' } });

describe('service worker', () => {
  it('un stockage plein n’empêche aucune réponse', async () => {
    disk.full = true;
    net = (u) => (u.endsWith('.json') ? atlas(2) : u.endsWith('/') ? new Response('<html>', { headers: { 'content-type': 'text/html' } }) : image('vu'));
    expect(await (await get('/assets/atlas.json')).json()).toEqual({ version: 2 });
    for (const p of ['/assets/atlas/neutral.webp?v=2', '/assets/index-DxK3b_9a.js', '/assets/voice/index.webm']) expect(await (await get(p)).text()).toBe('vu');
    expect(await (await get('/', {}, 'navigate')).text()).toBe('<html>');
  });
  it('l’atlas vient du réseau, et de la copie seulement en cas de panne ou de lenteur', async () => {
    net = () => atlas(1);
    await get('/assets/atlas.json');
    net = () => atlas(2);
    expect(await (await get('/assets/atlas.json')).json()).toEqual({ version: 2 });
    net = () => { throw new TypeError('coupé'); };
    expect(await (await get('/assets/atlas.json')).json()).toEqual({ version: 2 });
    net = () => new Response('en maintenance', { status: 502 });
    expect(await (await get('/assets/atlas.json')).json()).toEqual({ version: 2 });
    let free = (): void => undefined;
    net = () => new Promise((ok) => { free = () => ok(atlas(3)); });
    const slow = get('/assets/atlas.json');
    setTimeout(() => free(), 200);
    expect(await (await slow).json()).toEqual({ version: 2 });
  });
  it('une image versionnée ne change plus, et disparaît avec sa version', async () => {
    net = (u) => (u.includes('atlas.json') ? atlas(1) : image('ancienne'));
    await get('/assets/atlas.json');
    await get('/assets/atlas/neutral.webp?v=1'); await get('/assets/voice/human/welcome_0.webm');
    net = (u) => (u.includes('atlas.json') ? atlas(2) : image('nouvelle'));
    asked.length = 0;
    // Page restée ouverte pendant la mise à jour : son ancienne adresse ne doit pas recevoir le nouveau contenu.
    expect(await (await get('/assets/atlas/neutral.webp?v=1')).text()).toBe('ancienne');
    expect(asked).toEqual([]);
    await get('/assets/atlas.json');
    expect(disk.has('/assets/atlas/neutral.webp?v=1')).toBe(false);
    expect(disk.has('/assets/voice/human/welcome_0.webm')).toBe(true);
    expect(await (await get('/assets/atlas/neutral.webp?v=2')).text()).toBe('nouvelle');
  });
  it('les morceaux de musique viennent du réseau ; la copie ne sert que s’il manque', async () => {
    net = () => new Response('0123456789', { headers: { 'content-type': 'audio/mpeg' } });
    await get('/assets/music/menu.mp3');
    net = () => new Response('réseau', { status: 206 });
    expect(await (await get('/assets/music/menu.mp3', { range: 'bytes=2-' })).text()).toBe('réseau');
    net = () => { throw new TypeError('coupé'); };
    const res = await get('/assets/music/menu.mp3', { range: 'bytes=2-5' });
    expect(res.status).toBe(206);
    expect(res.headers.get('content-range')).toBe('bytes 2-5/10');
    expect(await res.text()).toBe('2345');
  });
  it('hors ligne, la page d’accueil gardée répond à toute adresse ; une image absente reste une erreur', async () => {
    net = () => new Response('<html>jeu', { headers: { 'content-type': 'text/html' } });
    await get('/', {}, 'navigate');
    net = () => { throw new TypeError('coupé'); };
    expect(await (await get('/salon/ABCD', {}, 'navigate')).text()).toBe('<html>jeu');
    await expect(get('/assets/icon/gold.webp?v=9')).rejects.toThrow();
  });
  it('dans un sous-dossier : mêmes règles, et le reste du site n’est jamais touché', async () => {
    start('/royality/');
    net = () => image('ok');
    await get('/royality/assets/scene/m01.webp?v=3');
    net = () => { throw new TypeError('réseau coupé'); };
    expect(await (await get('/royality/assets/scene/m01.webp?v=3')).text()).toBe('ok');
    for (const p of ['/', '/blog/', '/royality/api/account', '/royality/ws', '/assets/x.webp']) expect(await get(p), p).toBeNull();
  });
});
