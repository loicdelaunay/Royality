/**
 * Service worker : jeu jouable hors ligne en solo.
 * La version vient de l'adresse (/sw.js?v=EMPREINTE), posée par src/ui/menus/pwa.ts : un nouveau déploiement installe un nouveau
 * travailleur, qui attend la fermeture des anciens onglets avant de faire le ménage. Aucun onglet ne perd ses fichiers en route.
 *
 *  - pages, atlas des images      : réseau d'abord (jamais de vieille version en ligne), cache en secours ;
 *  - code avec empreinte (/assets/nom-HASH.ext) et images versionnées (?v=) : cache d'abord, le contenu ne change jamais ;
 *  - sons, manifeste (sans version) : cache tout de suite, mise à jour en arrière-plan ;
 *  - musiques (lues par morceaux) : réseau d'abord, copie en cache découpée en secours ;
 *  - /ws, /api, autres sites, autres méthodes : jamais touchés.
 *
 * Règle d'or : ranger une copie ne retarde ni ne fait échouer aucune réponse. Un téléphone plein refuse l'écriture.
 */
/** Dossier du jeu : « / », ou « /royality/ » s'il partage son site. Les règles ci-dessous raisonnent à partir de là. */
const HOME = new URL('./', self.location.href).pathname;
const local = (url) => (url.pathname.startsWith(HOME) ? `/${url.pathname.slice(HOME.length)}` : null);
const VERSION = new URL(self.location.href).searchParams.get('v') || 'dev';
const SHELL = `royality-shell-${VERSION}`;
/** Gardé d'une version à l'autre : les images et musiques pèsent lourd et changent peu. */
const MEDIA = 'royality-media-1';
/** Même règle que server/static.ts : l'empreinte de Vite contient une majuscule, « page-portrait.webp » non. */
const HASHED = /^\/assets\/(?:.*\/)?[^/]*-(?=[A-Za-z0-9_-]{8}\.[a-z0-9]+$)(?=[^.]*[A-Z])[A-Za-z0-9_-]{8}\.[a-z0-9]+$/;
/** Où se trouve chaque image dans les pages : un exemplaire périmé ferait découper les nouvelles pages aux anciens endroits. */
const ATLAS = /^\/assets\/atlas(?:-\d+)?\.json$/;
/** Au-delà de ce délai, une copie vaut mieux qu'un réseau qui ne répond pas. */
const PATIENCE_MS = 4000;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    const res = await fetch(HOME, { cache: 'no-store' });
    if (!res.ok) throw new Error(`page d'accueil : ${res.status}`);
    const html = await res.clone().text();
    await cache.put(HOME, res);
    // Les fichiers cités par la page suffisent à démarrer ; le reste arrive au fil des visites et par « warm ».
    const urls = [...html.matchAll(/(?:src|href)="(?:\.?\/)((?:assets|icons)\/[^"]+|manifest\.webmanifest)"/g)].map((m) => m[1]);
    await Promise.all([...new Set([...urls, 'legal.json'])].map((u) => cache.add(HOME + u).catch(() => undefined)));
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('royality-') && key !== SHELL && key !== MEDIA) await caches.delete(key);
    await prune();
    await self.clients.claim();
  })());
});

/** La page signale les fichiers qu'elle a chargés avant que nous prenions la main, et ceux de l'écran de partie. */
self.addEventListener('message', (event) => {
  const urls = event.data && event.data.type === 'warm' && Array.isArray(event.data.urls) ? event.data.urls : [];
  event.waitUntil(Promise.all(urls.map(async (u) => {
    try {
      const url = new URL(u, self.location.origin);
      if (!handled(url)) return;
      const cache = await caches.open(HASHED.test(local(url)) ? SHELL : MEDIA);
      if (!(await cache.match(url.href))) await cache.add(url.href);
    } catch { /* coupure ou stockage plein : ce fichier reviendra à une prochaine visite */ }
  })));
});

const handled = (url) => url.origin === self.location.origin && local(url) !== null && !/^\/(?:ws|api)(?:\/|$)/.test(local(url)) && local(url) !== '/sw.js';
/** Un fichier absent répond parfois par la page d'accueil : ne pas la prendre pour une image. */
const isPage = (res) => /text\/html/.test(res.headers.get('content-type') || '');
const stored = (request) => caches.match(request).catch(() => undefined);

async function keep(name, key, res) {
  try { await (await caches.open(name)).put(key, res); } catch { /* stockage plein ou interdit : tant pis pour la copie */ }
}
/** Demande au réseau et range une copie à côté, sans que la réponse l'attende. */
function network(event, name, { key = event.request, page = false, after } = {}) {
  let saved;
  const net = fetch(event.request).then((res) => {
    if (res.status === 200 && isPage(res) === page) saved = keep(name, key, res.clone()).then(after);
    return res;
  });
  event.waitUntil(net.then(() => saved, () => undefined));
  return net;
}
/** Le réseau, sauf s'il échoue ou traîne alors qu'une copie peut dépanner. */
async function patient(net, copy) {
  const late = new Promise((ok) => { setTimeout(ok, PATIENCE_MS, null); });
  const res = await Promise.race([net, late]).catch(() => null);
  return res?.ok ? res : (await copy()) ?? net;
}

async function page(event) {
  const net = network(event, SHELL, { key: HOME, page: true });
  try { return await net; } catch (e) {
    const old = await stored(HOME);
    if (old) return old;
    throw e;
  }
}
const frozen = async (event, name) => (await stored(event.request)) ?? network(event, name);
async function fresh(event) {
  const net = network(event, local(new URL(event.request.url)).startsWith('/assets/') ? MEDIA : SHELL);
  return (await stored(event.request)) ?? net;
}
const atlas = (event) => patient(network(event, MEDIA, { after: prune }), () => stored(event.request));

/** Efface les images d'une autre version que celle de l'atlas : plus personne ne les demandera. */
async function prune() {
  try {
    const cache = await caches.open(MEDIA), res = await cache.match(`${HOME}assets/atlas.json`);
    const version = res ? (await res.json()).version : undefined;
    if (version === undefined) return;
    for (const request of await cache.keys()) {
      const v = new URL(request.url).searchParams.get('v');
      if (v !== null && v !== String(version)) await cache.delete(request);
    }
  } catch { /* le ménage attendra */ }
}
/**
 * Safari et <audio> demandent des morceaux. Le navigateur refuse de mêler, dans une même lecture, des morceaux du réseau et
 * d'autres fabriqués ici : la copie en cache ne sert donc que si le réseau manque.
 */
async function slice(request) {
  const m = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range') || '');
  const hit = m && (await stored(request.url));
  if (!hit) return undefined;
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
  if (request.mode === 'navigate') event.respondWith(page(event));
  else if (request.headers.has('range')) event.respondWith(patient(fetch(request), () => slice(request)));
  else if (HASHED.test(local(url))) event.respondWith(frozen(event, SHELL));
  else if (ATLAS.test(local(url))) event.respondWith(atlas(event));
  else if (url.searchParams.has('v')) event.respondWith(frozen(event, MEDIA));
  else event.respondWith(fresh(event));
});
