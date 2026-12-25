/** Stockage du navigateur. S'il refuse (navigation privée, disque plein), la valeur vit en mémoire : le jeu marche jusqu'à la fermeture de la page. */
const memory = new Map<string, string>();

export const disk = {
  get(key: string): string | null {
    const kept = memory.get(key);
    if (kept !== undefined) return kept;
    try { return localStorage.getItem(key); } catch { return null; }
  },
  /** Rend false si la valeur ne survivra pas à la page. */
  set(key: string, value: string): boolean {
    try { localStorage.setItem(key, value); memory.delete(key); return true; } catch { memory.set(key, value); return false; }
  },
  /** Cette valeur n'a pas pu s'écrire : elle disparaîtra avec la page, et le disque garde l'ancienne. */
  fleeting: (key: string): boolean => memory.has(key),
  drop(key: string): void {
    memory.delete(key);
    try { localStorage.removeItem(key); } catch { /* rien à retirer */ }
  },
  /** Oublie tout ce que le jeu a rangé sur cet appareil. */
  wipe(): void {
    memory.clear();
    try { for (const s of [localStorage, sessionStorage]) for (const k of Object.keys(s)) if (k.startsWith('royality.')) s.removeItem(k); } catch { /* stockage interdit */ }
  },
};
export function readJson(key: string): unknown {
  try { return JSON.parse(disk.get(key) ?? 'null') as unknown; } catch { return null; }
}
export const writeJson = (key: string, value: unknown): boolean => disk.set(key, JSON.stringify(value));
/** Déplace une valeur sans jamais en garder deux exemplaires si la place manque. Rend false, sans rien perdre, si c'est impossible. */
export function moveKey(from: string, to: string): boolean {
  const raw = disk.get(from);
  if (raw === null) return true;
  if (!disk.set(to, raw)) {
    disk.drop(to);
    disk.drop(from);
    if (!disk.set(to, raw)) { disk.drop(to); disk.set(from, raw); return false; }
  }
  disk.drop(from);
  return true;
}
