/** Mémoire durable des dessins (IndexedDB). Toute panne est silencieuse : on redessine. */
import type { Rect } from './pack.ts';

export interface SavedSheet { blob: Blob; w: number; h: number; rects: Record<string, Rect> }
/** L'adresse du script compilé contient l'empreinte du code de dessin : elle sert de version. */
export const ART_VERSION = `1:${import.meta.url.split('/').pop() ?? ''}`;
const DB = 'royality-dessins', STORE = 'feuilles';

let opening: Promise<IDBDatabase | null> | null = null;
function open(): Promise<IDBDatabase | null> {
  opening ??= new Promise((ok) => {
    try {
      const rq = indexedDB.open(DB, 1);
      rq.onupgradeneeded = () => { rq.result.createObjectStore(STORE); };
      rq.onsuccess = () => { purge(rq.result); ok(rq.result); };
      rq.onerror = rq.onblocked = () => ok(null);
      setTimeout(() => ok(null), 1500);
    } catch { ok(null); }
  });
  return opening;
}
/** Efface les dessins des versions précédentes. */
function purge(db: IDBDatabase): void {
  try {
    const st = db.transaction(STORE, 'readwrite').objectStore(STORE), rq = st.getAllKeys();
    rq.onsuccess = () => { for (const k of rq.result) if (!String(k).startsWith(`${ART_VERSION}|`)) st.delete(k); };
  } catch { /* base indisponible */ }
}
export async function readArt(key: string): Promise<SavedSheet[] | null> {
  const db = await open();
  if (!db) return null;
  return new Promise((ok) => {
    try {
      const rq = db.transaction(STORE).objectStore(STORE).get(`${ART_VERSION}|${key}`);
      rq.onsuccess = () => ok((rq.result as SavedSheet[] | undefined) ?? null);
      rq.onerror = () => ok(null);
    } catch { ok(null); }
  });
}
export async function writeArt(key: string, sheets: SavedSheet[]): Promise<void> {
  const db = await open();
  if (!db) return;
  await new Promise<void>((ok) => {
    try {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(sheets, `${ART_VERSION}|${key}`);
      tx.oncomplete = tx.onerror = tx.onabort = () => ok();
    } catch { ok(); }
  });
}
