/** Déroulé d'une partie : rideau, lancement solo ou réseau, sauvegarde automatique, retour aux menus. */
import { effect, signal, type ReadonlySignal } from '@preact/signals';
import type { GameSession } from '../../game/contracts.ts';
import type { MatchStart, NetClient } from '../../net/api.ts';
import { browserStores, loadTicket } from '../../net/storage.ts';
import { TICKS_PER_SECOND, type MapSpec, type MatchConfig } from '../../sim/types.ts';
import { t } from '../../i18n/index.ts';
import { toast } from '../kit/Toast.tsx';
import { clearSolo, settings, soloSave, storeSolo } from '../store.ts';
import { stageForPlay } from './fullscreen.ts';
import { go, route, setGuard } from './route.ts';

export type Curtain = 'open' | 'closing' | 'closed' | 'opening';
export const curtain = signal<Curtain>('open');
/** `key` change à chaque partie : l'écran de jeu est remonté à neuf. */
export interface Playing {
  key: number; session: GameSession; config: MatchConfig; net: boolean;
  /** En réseau : suis-je l'hôte (il règle la vitesse) ? */
  isHost: ReadonlySignal<boolean> | null;
}
export const playing = signal<Playing | null>(null);

const SAVE_EVERY_MS = 30_000;
const wait = (ms: number): Promise<void> => new Promise((r) => { setTimeout(r, ms); });
const curtainMs = (): number => (settings.reducedMotion.peek() ? 0 : 520);

/** Ferme le rideau, fait le travail derrière, rouvre. Un deuxième clic pendant ce temps est ignoré ; `queue` attend son tour (départ décidé par l'hôte). */
async function behindCurtain(work: () => Promise<void>, queue = false): Promise<void> {
  while (queue && curtain.peek() !== 'open') await wait(50);
  if (curtain.peek() !== 'open') return;
  curtain.value = 'closing';
  await wait(curtainMs());
  curtain.value = 'closed';
  try { await work(); } finally {
    // Deux images pour laisser le nouvel écran se peindre avant de l'exposer.
    await wait(60);
    curtain.value = 'opening';
    await wait(curtainMs());
    curtain.value = 'open';
  }
}

export const newSeed = (): number => crypto.getRandomValues(new Uint32Array(1))[0]! >>> 1;
export const mapKey = (m: MapSpec): string => (m.kind === 'fixed' ? m.id : 'random');

let count = 0;
let timer = 0;
let backAt = 0;
let unguard = (): void => undefined;

function open(session: GameSession, config: MatchConfig, isHost: ReadonlySignal<boolean> | null): void {
  const net = isHost !== null;
  playing.value = { key: ++count, session, config, net, isHost };
  go('play', '', { force: true });
  backAt = 0;
  unguard = setGuard((to) => {
    if (to.page === 'play') return true;
    if (Date.now() - backAt < 3500) { window.setTimeout(() => void exitMatch(), 0); return false; }
    backAt = Date.now();
    toast(t('menu.backAgain'), { key: 'back' });
    return false;
  });
  clearInterval(timer);
  if (!net) timer = window.setInterval(saveNow, SAVE_EVERY_MS);
}

/** Écrit la partie solo en cours ; sans effet en réseau ou une fois la partie finie. */
export function saveNow(): void {
  const p = playing.peek();
  if (!p || p.net) return;
  if (p.session.result.peek()) { clearSolo(); return; }
  const tick = p.session.sim.state.tick;
  const last = soloSave.peek();
  if (tick === 0 || (last && lastSaved.key === p.key && lastSaved.tick === tick)) return;
  lastSaved = { key: p.key, tick };
  storeSolo({
    data: p.session.save(),
    info: {
      at: Date.now(), minutes: Math.floor(tick / TICKS_PER_SECOND / 60), players: p.config.players.length, map: mapKey(p.config.map),
      race: p.session.sim.player(p.session.localSlot).race,
    },
  });
}
let lastSaved = { key: 0, tick: -1 };
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
  addEventListener('pagehide', saveNow);
}

/** Quitte la partie sur-le-champ, sans rideau ni sauvegarde (écran de partie en panne) ; la dernière sauvegarde automatique reste. */
export function dropMatch(): void {
  const net = playing.peek()?.net;
  close();
  if (net) netClient.peek()?.endMatch();
}
function close(): void {
  const p = playing.peek();
  clearInterval(timer);
  unguard();
  playing.value = null;
  p?.session.dispose();
}

/** Moteur et écran de partie, chargés derrière le rideau : une coupure à ce moment-là nous laisse au salon, avec une explication. */
async function loadGame(): Promise<typeof import('../../game/session.ts') | null> {
  try {
    const [session] = await Promise.all([import('../../game/session.ts'), import('../hud/GameScreen.tsx')]);
    return session;
  } catch (e) {
    console.error(e);
    toast(t('menu.loadFailed'), { tone: 'seal', ms: 7000 });
    return null;
  }
}

export async function launchSolo(config: MatchConfig): Promise<void> {
  stageForPlay();
  await behindCurtain(async () => {
    const game = await loadGame();
    if (!game) return;
    try {
      const session = game.startSolo(config, config.players.findIndex((p) => p.bot === null));
      close();
      clearSolo();
      open(session, config, null);
    } catch (e) {
      console.error(e);
      toast(t('lobby.startFailed'), { tone: 'seal' });
    }
  });
}
export async function resumeSaved(): Promise<void> {
  const save = soloSave.peek();
  if (!save) return;
  stageForPlay();
  await behindCurtain(async () => {
    const game = await loadGame();
    if (!game) return;
    try {
      const session = game.resumeSolo(save.data);
      close();
      open(session, session.sim.state.config, null);
    } catch (e) {
      console.error(e);
      clearSolo();
      toast(t('title.resumeFailed'), { tone: 'seal', ms: 7000 });
    }
  });
}
async function launchNet(m: MatchStart): Promise<void> {
  stageForPlay();
  await behindCurtain(async () => {
    const game = await loadGame();
    if (!game) { netClient.peek()?.endMatch(); return; }
    try {
      const session = game.startNet(m);
      close();
      open(session, m.config, m.source.isHost);
    } catch (e) {
      console.error(e);
      netClient.peek()?.endMatch();
      toast(t('lobby.startFailed'), { tone: 'seal' });
    }
  }, true);
}
/** Rejoue la même configuration avec un nouveau tirage. */
export function restart(): void {
  const p = playing.peek();
  if (p && !p.net) void launchSolo({ ...p.config, seed: newSeed() });
}
export async function exitMatch(): Promise<void> {
  const p = playing.peek();
  if (!p) return;
  saveNow();
  await behindCurtain(async () => {
    close();
    if (p.net) netClient.peek()?.endMatch();
    const back = p.net ? (netClient.peek()?.room.peek() ? 'room' : 'multi') : soloSave.peek() ? 'title' : 'solo';
    go(back, '', { replace: true, force: true });
    await wait(0);
  });
}

// ───────────────────────────── Réseau ─────────────────────────────
export const netClient = signal<NetClient | null>(null);
let makeNet: () => Promise<NetClient> = async () => (await import('../../net/client.ts')).createNetClient();
/** Réservé aux démonstrations et aux tests. */
export function useNetFactory(f: () => Promise<NetClient>): void { makeNet = f; }
let pending: Promise<NetClient> | null = null;
let resuming = false;

/** Le client réseau n'est chargé que si l'on ouvre le multijoueur. */
export function ensureNet(): Promise<NetClient> {
  pending ??= makeNet().then((net) => {
    netClient.value = net;
    let seen = '';
    effect(() => {
      const m = net.match.value;
      if (m && m.matchId !== seen) { seen = m.matchId; void launchNet(m); }
      if (!m) seen = '';
    });
    effect(() => {
      // Entrer dans un salon (créé, rejoint, ou retrouvé après coupure) y mène ; en sortir ramène à la liste.
      const inRoom = net.room.value !== null;
      const page = route.peek().page;
      if (inRoom && (page === 'multi' || page === 'join' || resuming)) { resuming = false; if (page !== 'play') go('room', '', { replace: page === 'join' }); }
      else if (!inRoom && page === 'room') go('multi', '', { replace: true, force: true });
    });
    return net;
  }, (e: unknown) => { pending = null; throw e; });
  return pending;
}
/** Page rechargée ou onglet tué par le téléphone : on retrouve sa place, au salon ou en pleine partie. */
export async function resumeNet(): Promise<void> {
  const ticket = loadTicket(browserStores());
  if (!ticket) return;
  resuming = true;
  try { await (await ensureNet()).connect(ticket.name || settings.name.peek()); } catch (e) { console.warn('reprise', e); }
  // La place n'existe plus : ne pas emmener le joueur au salon s'il en rejoint un plus tard par un autre chemin.
  setTimeout(() => { resuming = false; }, 5000);
}
