/** Plein écran et orientation paysage, quand le navigateur le permet (jamais sur iPhone hors installation). */
import { signal } from '@preact/signals';

interface LockableOrientation { lock?: (o: string) => Promise<void> }

const root = typeof document === 'undefined' ? null : document.documentElement;
export const canFullscreen = Boolean(root && 'requestFullscreen' in root && document.fullscreenEnabled);
export const isFullscreen = signal(typeof document !== 'undefined' && document.fullscreenElement !== null);
if (canFullscreen) document.addEventListener('fullscreenchange', () => { isFullscreen.value = document.fullscreenElement !== null; });

export const isTouch = (): boolean => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const installed = (): boolean => matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;

/** À appeler dans un geste du joueur. Les refus sont silencieux : le jeu marche aussi sans. */
export async function enterFullscreen(): Promise<void> {
  if (canFullscreen && !document.fullscreenElement) await root!.requestFullscreen({ navigationUI: 'hide' }).catch(() => undefined);
  await lockLandscape();
}
export async function lockLandscape(): Promise<void> {
  if (!isTouch()) return;
  const o = screen.orientation as unknown as LockableOrientation | undefined;
  try { await o?.lock?.('landscape'); } catch { /* interdit hors plein écran */ }
}
export async function toggleFullscreen(): Promise<void> {
  if (document.fullscreenElement) await document.exitFullscreen().catch(() => undefined);
  else await enterFullscreen();
}
/** Au lancement d'une partie : plein écran d'office sur téléphone, jamais imposé sur ordinateur. */
export function stageForPlay(): void {
  if (isTouch() && !installed()) void enterFullscreen(); else void lockLandscape();
}
