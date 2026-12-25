/** Installation et mises à jour. Le numéro de version est l'empreinte que Vite met dans le nom du script principal. */
import { signal } from '@preact/signals';
import { DEMO } from '../../base.ts';
import { t } from '../../i18n/index.ts';
import { toast } from '../kit/Toast.tsx';

interface InstallPrompt extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }
let ask: InstallPrompt | null = null;
export const canInstall = signal(false);
/** Une version plus récente attend : proposée seulement dans les menus, jamais en pleine partie. */
export const updateReady = signal(false);

export async function install(): Promise<void> {
  const p = ask;
  if (!p) return;
  await p.prompt();
  await p.userChoice;
  ask = null;
  canInstall.value = false;
}

const entryOf = (html: string): string | null => /<script[^>]+type="module"[^>]+src="([^"]+)"/.exec(html)?.[1] ?? null;
let current: string | null = null;
let checkedAt = 0;
async function checkUpdate(): Promise<void> {
  if (updateReady.peek() || Date.now() - checkedAt < 600_000) return;
  checkedAt = Date.now();
  try {
    const res = await fetch('/', { cache: 'no-store' });
    const now = res.ok ? entryOf(await res.text()) : null;
    if (now && current && new URL(now, location.href).href !== new URL(current, location.href).href) updateReady.value = true;
  } catch { /* hors ligne : on réessaiera */ }
}

/** Efface réglages, sauvegarde et fichiers hors ligne de cet appareil. */
export async function eraseDevice(): Promise<void> {
  try { for (const s of [localStorage, sessionStorage]) for (const k of Object.keys(s)) if (k.startsWith('royality.')) s.removeItem(k); } catch { /* stockage interdit */ }
  if ('caches' in window) for (const k of await caches.keys()) if (k.startsWith('royality-')) await caches.delete(k);
  for (const r of await navigator.serviceWorker?.getRegistrations?.() ?? []) await r.unregister();
}

export function startPwa(): void {
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e as InstallPrompt; canInstall.value = true; });
  addEventListener('appinstalled', () => { canInstall.value = false; toast(t('menu.installed'), { tone: 'moss' }); });
  if (!import.meta.env.PROD || DEMO) return;
  current = document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.src ?? null;
  const version = /-([\w-]{8,})\.js$/.exec(current ?? '')?.[1] ?? 'dev';
  checkedAt = Date.now();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void checkUpdate(); });
  // Après le premier affichage, pour ne pas disputer la bande passante au jeu.
  if ('serviceWorker' in navigator) addEventListener('load', () => { offline(version).catch((e: unknown) => console.warn('service worker', e)); });
}
/** Enregistre le travailleur, puis lui confie ce que la page a déjà chargé et l'écran de partie, pour jouer hors ligne dès la première visite. */
async function offline(version: string): Promise<void> {
  await navigator.serviceWorker.register(`/sw.js?v=${version}`);
  const reg = await navigator.serviceWorker.ready;
  await new Promise((r) => { setTimeout(r, 4000); });
  await Promise.allSettled([import('../hud/GameScreen.tsx'), import('../../game/session.ts'), import('../../render/view.ts')]);
  const urls = performance.getEntriesByType('resource').map((e) => e.name).filter((u) => u.startsWith(location.origin));
  reg.active?.postMessage({ type: 'warm', urls });
}
