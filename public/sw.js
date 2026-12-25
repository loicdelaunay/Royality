/**
 * Service worker : jeu jouable hors ligne en solo.
 * La version vient de l'adresse (/sw.js?v=EMPREINTE), posée par src/ui/menus/pwa.ts : un nouveau déploiement installe un nouveau
 * travailleur, qui attend la fermeture des anciens onglets avant de faire le ménage. Aucun onglet ne perd ses fichiers en route.
 *
 *  - pages            : réseau d'abord (jamais de vieille version en ligne), cache en secours ;
 *  - code avec empreinte (/assets/nom-HASH.ext) : cache d'abord, le contenu ne change jamais ;
 *  - images, sons, manifeste (sans empreinte) : cache tout de suite, mise à jour en arrière-plan ;
 *  - /ws, /api, autres sites, autres méthodes : jamais touchés.
 */
const VERSION = new URL(self.location.href).searchParams.get('v') || 'dev';
const SHELL = `royality-shell-${VERSION}`;
/** Gardé d'une version à l'autre : les images et musiques pèsent lourd et changent peu. */
const MEDIA = 'royality-media-1';
/** Même règle que server/static.ts : l'empreinte de Vite contient une majuscule, « page-portrait.webp » non. */
const HASHED = /^\/assets\/(?:.*\/)?[^/]*-(?=[A-Za-z0-9_-]{8}\.[a-z0-9]+$)(?=[^.]*[A-Z])[A-Za-z0-9_-]{8}\.[a-z0-9]+$/;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    const res = await fetch('/', { cache: 'no-store' });
    if (!res.ok) throw new Error(`page d'accueil : ${res.status}`);
    const html = await res.clone().text();
    await cache.put('/', res);
    // Les fichiers cités par la page suffisent à démarrer ; le reste arrive au fil des visites et par « warm ».
    const urls = [...html.matchAll(/(?:src|href)="(\/(?:assets|icons)\/[^"]+|\/manifest\.webmanifest)"/g)].map((m) => m[1]);
    await Promise.all([...new Set([...urls, '/legal.json'])].map((u) => cache.add(u).catch(() => undefined)));
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('royality-') && key !== SHELL && key !== MEDIA) await caches.delete(key);
    await self.clients.claim();
  })());
});

/** La page signale les fichiers qu'elle a chargés avant que nous prenions la main, et ceux de l'écran de partie. */
self.addEventListener('message', (event) => {
  const urls = event.data && event.data.type === 'warm' && Array.isArray(event.data.urls) ? event.data.urls : [];
  event.waitUntil(Promise.all(urls.map(async (u) => {
    const url = new URL(u, self.location.origin);
    if (!handled(url)) return;
    const cache = await caches.open(HASHED.test(url.pathname) ? SHELL : MEDIA);
    if (!(await cache.match(url.href))) await cache.add(url.href).catch(() => undefined);
  })));
});

const handled = (url) => url.origin === self.location.origin && !/^\/(?:ws|api)(?:\/|$)/.test(url.pathname) && url.pathname !== '/sw.js';

async function page(request) {
  try {
    const res = await fetch(request);
    if (res.ok) (await caches.open(SHELL)).put('/', res.clone());
    return res;
  } catch (e) {
    const old = await caches.match('/');
    if (old) return old;
    throw e;
  }
}
async function immutable(request) {
  const hit = await caches.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.status === 200) (await caches.open(SHELL)).put(request, res.clone());
  return res;
}
async function fresh(event) {
  const { request } = event;
  const name = new URL(request.url).pathname.startsWith('/assets/') ? MEDIA : SHELL;
  const cache = await caches.open(name);
  const hit = await cache.match(request);
  const net = fetch(request).then(async (res) => {
    // Un fichier absent répond parfois par la page d'accueil : ne pas la prendre pour une image.
    if (res.status === 200 && !/text\/html/.test(res.headers.get('content-type') || '')) await cache.put(request, res.clone());
    return res;
  });
  if (!hit) return net;
  event.waitUntil(net.catch(() => undefined));
  return hit;
}
/** Safari et <audio> demandent des morceaux : on les découpe dans la copie en cache, sinon on laisse passer. */
async function ranged(request) {
  const m = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range') || '');
  const hit = m && (await caches.match(request.url));
  if (!hit) return fetch(request);
  const body = await hit.blob();
  const from = Number(m[1]), to = m[2] ? Math.min(Number(m[2]), body.size - 1) : body.size - 1;
  if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${body.size}` } });
  return new Response(body.slice(from, to + 1), {
    status: 206,
    headers: { 'Content-Type': hit.headers.get('content-type') || 'application/octet-stream', 'Content-Range': `bytes ${from}-${to}/${body.size}`, 'Content-Length': String(to - from + 1), 'Accept-Ranges': 'bytes' },
  });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || !handled(url) || request.cache === 'no-store') return;
  if (request.mode === 'navigate') event.respondWith(page(request));
  else if (request.headers.has('range')) event.respondWith(ranged(request));
  else if (HASHED.test(url.pathname)) event.respondWith(immutable(request));
  else event.respondWith(fresh(event));
});
