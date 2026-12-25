/** Images définitives sur un réseau capricieux : silence, coupure, mise à jour du jeu pendant le chargement. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AtlasFile } from '../../src/assets/catalog.ts';

type Remote = typeof import('../../src/assets/placeholder/remote.ts');
let remote: Remote;
const calls: string[] = [];
const serve = (f: (url: string, signal: AbortSignal | undefined) => Response | Promise<Response>): void => {
  vi.stubGlobal('fetch', async (url: string, o?: RequestInit) => { calls.push(url); return f(url, o?.signal ?? undefined); });
};
/** Corps qui envoie ses morceaux, puis se tait sans se fermer. */
const mute = (signal: AbortSignal | undefined, ...parts: number[]): ReadableStream<Uint8Array<ArrayBuffer>> => new ReadableStream({
  start(c) { for (const n of parts) c.enqueue(new Uint8Array(n)); signal?.addEventListener('abort', () => c.error(new DOMException('abandon', 'AbortError'))); },
});
const webp = (body: BodyInit, size: number): Response => new Response(body, { headers: { 'content-type': 'image/webp', 'content-length': String(size) } });
const atlas = (version: number): AtlasFile => ({ version, pages: [{ file: 'atlas/a.webp', w: 8, h: 8 }], sprites: { 'b/x_1': { page: 0, x: 0, y: 0, w: 4, h: 4, ax: 0.5, ay: 1 } }, files: {} });
const json = (v: unknown): Response => new Response(JSON.stringify(v), { headers: { 'content-type': 'application/json' } });

beforeEach(async () => { vi.useFakeTimers(); vi.resetModules(); calls.length = 0; remote = await import('../../src/assets/placeholder/remote.ts'); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('téléchargement d’une page', () => {
  it('suit la progression en octets', async () => {
    serve(() => webp(new Uint8Array(1000), 1000));
    const seen: number[] = [], blob = await remote.download('/p', (p) => seen.push(p));
    expect(blob?.size).toBe(1000);
    expect(seen.at(-1)).toBe(1);
  });
  it('un réseau muet est abandonné, réessayé une fois, puis rend null', async () => {
    serve((_u, s) => webp(mute(s, 10), 1000));
    let out: Blob | null | undefined;
    void remote.download('/p', () => undefined).then((b) => { out = b; });
    await vi.advanceTimersByTimeAsync(9000);
    expect(calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(3000);
    expect(calls).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(12000);
    expect(out).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });
  it('un fichier en attente n’est pas abandonné tant qu’un autre avance', async () => {
    let feed: ReadableStreamDefaultController<Uint8Array<ArrayBuffer>> | null = null;
    serve((u, s) => webp(u === '/lent' ? new ReadableStream({ start(c) { feed = c; } }) : mute(s), 1000));
    void remote.download('/lent', () => undefined); void remote.download('/attend', () => undefined);
    for (let i = 0; i < 8; i++) { await vi.advanceTimersByTimeAsync(5000); feed!.enqueue(new Uint8Array(10)); }
    expect(calls).toEqual(['/lent', '/attend']);
  });
  it('une coupure est réessayée ; un fichier absent, non', async () => {
    let n = 0;
    serve(() => { if (n++ === 0) throw new TypeError('coupé'); return webp(new Uint8Array(5), 5); });
    expect((await remote.download('/p', () => undefined))?.size).toBe(5);
    calls.length = 0;
    serve(() => new Response('', { status: 404 }));
    expect(await remote.download('/p', () => undefined)).toBeNull();
    expect(calls).toHaveLength(1);
  });
  it('un atlas qui ne répond pas ne bloque pas le jeu', async () => {
    serve((_u, s) => new Promise((_ok, ko) => { s?.addEventListener('abort', () => ko(new DOMException('abandon', 'AbortError'))); }));
    let out: AtlasFile | null | undefined;
    void remote.fetchAtlas().then((a) => { out = a; });
    await vi.advanceTimersByTimeAsync(11000);
    expect(out).toBeNull();
  });
});

describe('mise à jour du jeu pendant le chargement', () => {
  const im = (): HTMLImageElement => ({} as HTMLImageElement);
  it('une page d’une autre génération fait changer d’atlas, une seule vérification par page', async () => {
    serve(() => json(atlas(1)));
    const old = (await remote.fetchAtlas())!, page = im();
    expect(await remote.confirmAtlas(old, [page])).toBe(old);
    calls.length = 0;
    expect(await remote.confirmAtlas(old, [page])).toBe(old);
    expect(calls).toHaveLength(0);
    serve(() => json(atlas(2)));
    const other = im(), [a, b] = await Promise.all([remote.confirmAtlas(old, [other]), remote.confirmAtlas(old, [other])]);
    expect(a.version).toBe(2); expect(b).toBe(a);
    expect(await remote.fetchAtlas()).toBe(a);
  });
  it('hors ligne, l’atlas en main reste le bon', async () => {
    serve(() => json(atlas(1)));
    const old = (await remote.fetchAtlas())!;
    serve(() => { throw new TypeError('coupé'); });
    expect(await remote.confirmAtlas(old, [im()])).toBe(old);
  });
});
