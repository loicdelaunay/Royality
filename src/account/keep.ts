/** Demande au navigateur de ne pas effacer la progression quand il manque de place. Firefox pose la question au joueur : seulement après un geste. */
import { signal } from '@preact/signals';

/** Le navigateur a promis de garder ce que range le jeu ; null tant qu'on ne sait pas. */
export const kept = signal<boolean | null>(null);
const store = (): StorageManager | undefined => (typeof navigator === 'undefined' ? undefined : navigator.storage as StorageManager | undefined);
export async function checkKept(): Promise<void> {
  try { kept.value = await store()?.persisted?.() ?? null; } catch { /* inconnu */ }
}
let asked = false;
export async function askToKeep(): Promise<void> {
  if (asked) return;
  asked = true;
  try { kept.value = await store()?.persist?.() ?? null; } catch { /* refusé ou absent : l'avertissement reste */ }
}
