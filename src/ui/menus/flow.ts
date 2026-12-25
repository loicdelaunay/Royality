/** Déroulé d'une partie : rideau, lancement solo ou réseau, sauvegarde automatique, retour aux menus. */
import { type ReadonlySignal, batch, effect, signal } from '@preact/signals';
import { followMission, startMission, type CampaignContext } from '../../game/campaign.ts';
import type { GameSession } from '../../game/contracts.ts';
import type { MatchStart, NetClient } from '../../net/api.ts';
import { browserStores, clearTicket, loadTicket, type Ticket } from '../../net/storage.ts';
import type { CampaignDifficulty, ItemId, MatchConfig, ScenarioId } from '../../sim/types.ts';
import { t } from '../../i18n/index.ts';
import { toast } from '../kit/Toast.tsx';
import { askToKeep } from '../../account/keep.ts';
import { inPlay } from '../../account/profile.ts';
import type { ChatPort } from '../hud/chat.ts';
import { expose } from '../debug.ts';
import { campaignSave, clearSolo, goneOf, saveSession, settings, soloSave, type Gone, type SaveKind, type SoloSave } from '../store.ts';
import { stageForPlay } from './fullscreen.ts';
import { go, route, setGuard } from './route.ts';

export type Curtain = 'open' | 'closing' | 'closed' | 'opening';
export const curtain = signal<Curtain>('open');
/** `key` change à chaque partie : l'écran de jeu est remonté à neuf. */
export interface Playing {
  key: number; session: GameSession; config: MatchConfig; net: boolean;
  /** En réseau : suis-je l'hôte (il règle la vitesse) ? */
  isHost: ReadonlySignal<boolean> | null;
  /** Discussion, s'il y a d'autres humains à qui parler. */
  chat: ChatPort | null;
  /** Mission de campagne en cours ; null en escarmouche et en réseau. */
  campaign: CampaignContext | null;
}
export const playing = signal<Playing | null>(null);

const SAVE_EVERY_MS = 30_000;
const wait = (ms: number): Promise<void> => new Promise((r) => { setTimeout(r, ms); });
const curtainMs = (): number => (settings.reducedMotion.peek() ? 0 : 520);

/**
 * Ferme le rideau, fait le travail derrière, rouvre. Un deuxième clic pendant ce temps est ignoré ; `queue` attend son tour (départ décidé par l'hôte).
 * `kind` : une partie va s'ouvrir. Son rangement est réservé dès le clic, sinon le compte pourrait en changer le contenu pendant le chargement.
 */
async function behindCurtain(work: () => Promise<void>, { kind, queue = false }: { kind?: SaveKind | 'net'; queue?: boolean } = {}): Promise<void> {
  while (queue && curtain.peek() !== 'open') await wait(50);
  if (curtain.peek() !== 'open') return;
  curtain.value = 'closing';
  if (kind) inPlay.value = kind;
  await wait(curtainMs());
  curtain.value = 'closed';
  try { await work(); } finally {
    // Rien ne s'est ouvert, ou la partie d'avant est restée : la réservation tombe.
    if (kind) { const p = playing.peek(); inPlay.value = p ? kindIn(p) : null; }
    // Deux images pour laisser le nouvel écran se peindre avant de l'exposer.
    await wait(60);
    curtain.value = 'opening';
    await wait(curtainMs());
    curtain.value = 'open';
  }
}

export const newSeed = (): number => crypto.getRandomValues(new Uint32Array(1))[0]! >>> 1;

let count = 0;
let timer = 0;
let backAt = 0;
let unguard = (): void => undefined;
let unfollow = (): void => undefined;

/** Ce que l'écran de partie doit savoir du réseau pour discuter : le client lui-même lui reste inconnu. */
function chatPort(config: MatchConfig): ChatPort | null {
  const net = netClient.peek();
  if (!net || config.players.filter((p) => p.bot === null).length < 2) return null;
  return { lines: net.chat, free: net.room.peek()?.visibility === 'private', say: (text, team) => net.say(text, team), phrase: (n, team) => net.phrase(n, team) };
}

function open(session: GameSession, config: MatchConfig, isHost: ReadonlySignal<boolean> | null): void {
  const net = isHost !== null;
  const mission = net ? null : followMission(session, { onNext: nextMission, onRetry: restart, onMap: () => void exitMatch() });
  unfollow = mission?.stop ?? (() => undefined);
  playing.value = { key: ++count, session, config, net, isHost, chat: net ? chatPort(config) : null, campaign: mission?.context ?? null };
  inPlay.value = kindIn(playing.peek()!);
  expose({ session, net: netClient.peek() });
  go('play', '', { force: true });
  backAt = 0;
  unguard = setGuard((to) => {
    if (to.page === 'play') return true;
    if (Date.now() - backAt < 3500) { window.setTimeout(() => void exitMatch(), 0); return false; }
    backAt = Date.now();
    toast(t(net && !session.result.peek() ? 'menu.backAgainNet' : 'menu.backAgain'), { key: 'back' });
    return false;
  });
  clearInterval(timer);
  if (!net) timer = window.setInterval(saveNow, SAVE_EVERY_MS);
}

const kindOf = (config: MatchConfig): SaveKind => (config.scenario ? 'campaign' : 'skirmish');
const kindIn = (p: Pick<Playing, 'net' | 'config'>): SaveKind | 'net' => (p.net ? 'net' : kindOf(p.config));
/** La partie que le joueur accepte de remplacer, lue au moment du clic : celle qu'il recommence, ou celle qui l'attendait. */
const giveUp = (kind: SaveKind): Gone | null => {
  const p = playing.peek();
  return p && kindIn(p) === kind ? goneOf(p.session) : (kind === 'skirmish' ? soloSave : campaignSave).peek()?.info ?? null;
};
/** Écrit la partie solo en cours ; sans effet en réseau ou une fois la partie finie. */
export function saveNow(): void {
  const p = playing.peek();
  if (!p || p.net) return;
  if (p.session.result.peek()) {
    if (over !== p.key) clearSolo(kindOf(p.config), goneOf(p.session));
    over = p.key;
    return;
  }
  const tick = p.session.sim.state.tick;
  if (tick === 0 || (lastSaved.key === p.key && lastSaved.tick === tick)) return;
  lastSaved = { key: p.key, tick };
  saveSession(p.session);
}
let lastSaved = { key: 0, tick: -1 };
/** Dernière partie déclarée finie. */
let over = 0;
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
  unfollow();
  playing.value = null;
  inPlay.value = null;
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
  void askToKeep();
  const old = giveUp('skirmish');
  await behindCurtain(async () => {
    const game = await loadGame();
    if (!game) return;
    try {
      const session = game.startSolo(config, config.players.findIndex((p) => p.bot === null));
      // Ensemble, sinon l'écran repasse un instant par le menu entre deux parties.
      batch(() => { close(); clearSolo('skirmish', old); open(session, config, null); });
    } catch (e) {
      console.error(e);
      toast(t('lobby.startFailed'), { tone: 'seal' });
    }
  }, { kind: 'skirmish' });
}
/** Mission de campagne ; la sauvegarde de la mission précédente est remplacée, celle de l'escarmouche reste. */
export async function launchMission(id: ScenarioId, difficulty: CampaignDifficulty, relic: ItemId | null): Promise<void> {
  stageForPlay();
  void askToKeep();
  const old = giveUp('campaign');
  await behindCurtain(async () => {
    if (!await loadGame()) return;
    try {
      const { session, config } = await startMission(id, difficulty, relic, settings.name.peek() || t('options.namePlaceholder'), newSeed());
      batch(() => { close(); clearSolo('campaign', old); open(session, config, null); });
    } catch (e) {
      console.error(e);
      toast(t('lobby.startFailed'), { tone: 'seal' });
    }
  }, { kind: 'campaign' });
}
/** Sauvegardes que cette version du jeu ne sait pas ouvrir : gardées, mais plus proposées d'office tant que la page n'est pas rechargée. */
const unreadable = signal<readonly string[]>([]);
/** Sauvegarde la plus récente, celle que propose l'accueil. */
export function latestSave(): SoloSave | null {
  const [a, b] = [soloSave.value, campaignSave.value].map((s) => (s && !unreadable.value.includes(s.data) ? s : null)) as [SoloSave | null, SoloSave | null];
  return a && b ? (a.info.at > b.info.at ? a : b) : a ?? b;
}
export async function resumeSaved(save: SoloSave | null = latestSave()): Promise<void> {
  if (!save) return;
  stageForPlay();
  await behindCurtain(async () => {
    const game = await loadGame();
    if (!game) return;
    try {
      const session = game.resumeSolo(save.data);
      batch(() => { close(); open(session, session.sim.state.config, null); });
    } catch (e) {
      console.error(e);
      unreadable.value = [...unreadable.peek(), save.data];
      toast(t('title.resumeFailed'), { tone: 'seal', ms: 7000 });
    }
  }, { kind: save.info.mission === undefined ? 'skirmish' : 'campaign' });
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
  }, { kind: 'net', queue: true });
}
/** Rejoue la même configuration avec un nouveau tirage. */
export function restart(): void {
  const p = playing.peek(), mission = p?.config.scenario;
  if (!p || p.net) return;
  if (mission) void launchMission(mission.id, mission.difficulty, mission.relic); else void launchSolo({ ...p.config, seed: newSeed() });
}
/** Après une victoire : la fiche de la mission suivante, pour y choisir réglage et relique. */
function nextMission(): void {
  void exitMatch(false, playing.peek()?.campaign?.next?.id ?? '');
}
/** `lost` : la partie nous a été retirée (place reprise dans un autre onglet, expulsion) ; une annonce du réseau dit déjà pourquoi. `mission` : fiche à ouvrir sur la carte de campagne. */
export async function exitMatch(lost = false, mission = ''): Promise<void> {
  const p = playing.peek();
  if (!p) return;
  saveNow();
  await behindCurtain(async () => {
    close();
    if (p.net) netClient.peek()?.endMatch();
    const back = p.net ? (netClient.peek()?.room.peek() ? 'room' : 'multi') : p.campaign ? 'campaign' : soloSave.peek() ? 'title' : 'solo';
    if (back === 'multi' && !lost && !p.session.result.peek() && p.session.sim.player(p.session.localSlot).alive) toast(t('menu.leftMatch'), { key: 'left', ms: 5000 });
    go(back, back === 'campaign' ? mission : '', { replace: true, force: true });
    await wait(0);
  });
}

// ───────────────────────────── Réseau ─────────────────────────────
export const netClient = signal<NetClient | null>(null);
let makeNet: () => Promise<NetClient> = async () => (await import('../../net/client.ts')).createNetClient();
/** Réservé aux démonstrations et aux tests. */
export function useNetFactory(f: () => Promise<NetClient>): void { makeNet = f; }
let pending: Promise<NetClient> | null = null;
/** Vrai le temps de retrouver un salon après un rechargement : y entrer doit y mener, quelle que soit la page. */
let returning = false;

/** Le client réseau n'est chargé que si l'on ouvre le multijoueur. */
export function ensureNet(): Promise<NetClient> {
  pending ??= makeNet().then((net) => {
    netClient.value = net;
    expose({ net });
    let seen = '';
    effect(() => {
      const m = net.match.value;
      if (m && m.matchId !== seen) { seen = m.matchId; void launchNet(m); }
      if (m) return;
      seen = '';
      if (playing.peek()?.net) void exitMatch(true);
    });
    effect(() => {
      // Entrer dans un salon (créé, rejoint, ou retrouvé après coupure) y mène ; en sortir ramène à la liste.
      const inRoom = net.room.value !== null, matchAhead = net.rejoining.value || net.match.value !== null;
      const page = route.peek().page;
      if (!inRoom) { if (page === 'room') go('multi', '', { replace: true, force: true }); return; }
      // Une partie arrive : c'est elle qui s'ouvrira, pas le salon.
      if (matchAhead || !(page === 'multi' || page === 'join' || (returning && page !== 'play'))) return;
      returning = false;
      go('room', '', { replace: page === 'join' });
    });
    return net;
  }, (e: unknown) => { pending = null; throw e; });
  return pending;
}

/** Partie en réseau quittée malgré soi (page rechargée, onglet tué par le téléphone) : on propose d'y revenir. */
export const resumable = signal<Ticket | null>(null);
export const resumeState = signal<'ask' | 'busy' | 'failed'>('ask');

/** Au chargement de la page. Un salon se retrouve tout seul ; une partie se propose, car y revenir demande un geste (son, plein écran). */
export async function resumeNet(): Promise<void> {
  const ticket = loadTicket(browserStores());
  if (!ticket) return;
  if (ticket.matchId !== '') { resumeState.value = 'ask'; resumable.value = ticket; return; }
  returning = true;
  try { await (await ensureNet()).connect(ticket.name || settings.name.peek()); } catch (e) { console.warn('reprise', e); }
  // La place n'existe plus : ne pas emmener le joueur au salon s'il en rejoint un plus tard par un autre chemin.
  setTimeout(() => { returning = false; }, 5000);
}
export async function acceptResume(): Promise<void> {
  const ticket = resumable.peek();
  if (!ticket || resumeState.peek() === 'busy') return;
  resumeState.value = 'busy';
  stageForPlay();
  let back = false;
  returning = true;
  try {
    const net = await ensureNet();
    // « gone » : le serveur a bien répondu, mais la place n'existe plus ; une annonce le dit.
    back = await net.connect(ticket.name || settings.name.peek()) || net.error.peek() === 'gone';
    // La place revient juste après l'accueil : l'annonce « On retrouve votre partie » ne doit pas clignoter.
    for (let i = 0; back && i < 20 && !net.room.peek() && net.error.peek() !== 'gone'; i++) await wait(50);
  } catch (e) { console.warn('reprise', e); }
  if (back) resumable.value = null; else resumeState.value = 'failed';
  setTimeout(() => { returning = false; }, 5000);
}
/** Le joueur préfère laisser sa place : l'IA la garde. */
export function declineResume(): void {
  const ticket = resumable.peek();
  resumable.value = null;
  if (ticket) clearTicket(browserStores(), ticket.peer);
}
