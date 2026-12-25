/**
 * Compte du joueur, vu des écrans : qui est connecté, où en est la synchronisation, et tout ce que l'on peut demander.
 * Le profil en service (profile.ts) commande le reste : en changer remplace la progression, les parties et le nom affichés.
 */
import { computed, effect, signal, untracked, type ReadonlySignal } from '@preact/signals';
import { DEMO } from '../base.ts';
import { addProgress, adoptProgress, progress, sanitizeProgress, starsOf, type CampaignProgress } from '../game/campaign.ts';
import type { AccountInfo, BoxId, Me } from '../net/accountApi.ts';
import { MISSIONS } from '../sim/scenario/meta.ts';
import { adoptName, campaignSave, cleanName, playerName, putSave, rawSave, readSave, SAVE_KINDS, saveKey, settings, soloSave, type SaveKind, type SoloSave } from '../ui/store.ts';
import { http, type Reply, type Trouble } from './api.ts';
import { disk, moveKey, readJson, writeJson } from './disk.ts';
import { mergeProgress, printProgress } from './merge.ts';
import {
  chosen, dropProfile, endPlay, holdTabs, idOf, inPlay, isCurrent, isDirty, keyOf, LOCAL, onChange, profile, readMeta, releaseTabs, switchTo, writeMeta, type Profile,
} from './profile.ts';
import { Sync, type Clash, type Deck, type StayWhy, type SyncState } from './sync.ts';
import { canZip, pack, unpack } from './zip.ts';

/** Le serveur propose-t-il des comptes ? « unknown » tant qu'il n'a pas répondu. */
export const service = signal<'unknown' | 'on' | 'off'>(DEMO ? 'off' : 'unknown');
/** Code de secours à montrer une seule fois ; il n'est écrit nulle part. */
export const freshCode = signal<string | null>(null);
/** Le code de secours de ce compte n'a jamais été noté sur cet appareil. */
const due = signal(false);
export const codeDue = computed(() => due.value);
/** Ce que cet appareil a gagné sans compte, proposé au compte qui vient de s'ouvrir. */
export interface Gain { missions: number; stars: number; saves: SoloSave[] }
export const offer = signal<Gain | null>(null);
/** Le même, tant qu'il n'est pas dans le compte : l'écran Compte le rappelle, même après « La laisser à part ». */
export const apart = signal<Gain | null>(null);

const engine = signal<Sync | null>(null);
export type AccountState = 'local' | SyncState;
/** L'état dit par l'étiquette de l'accueil. */
export const accountState = computed<AccountState>(() => (profile.value.account ? engine.value?.state.value ?? 'busy' : 'local'));
export const account = computed<AccountInfo | null>(() => profile.value.account ?? null);
export const syncedAt = computed(() => engine.value?.at.value ?? 0);
export const syncTrouble = computed<Trouble | null>(() => engine.value?.why.value ?? null);
export const homebound = computed<ReadonlyMap<SaveKind, StayWhy>>(() => engine.value?.stays.value ?? new Map());
export const clash = computed<Clash | null>(() => engine.value?.clash.value ?? null);
export const clashLater = computed(() => engine.value?.later.value ?? false);
export const answerClash = (keep: 'mine' | 'theirs'): void => engine.peek()?.answer(keep);
export const postponeClash = (later: boolean): void => { const e = engine.peek(); if (e) e.later.value = later; };
export const syncNow = (): Promise<void> => engine.peek()?.flush(true) ?? Promise.resolve();
/** Des progrès attendent encore sur cet appareil. */
export const unsent = (): boolean => { const p = profile.peek(); return p.account !== undefined && isDirty(readMeta(p.id)); };

const slot = (k: SaveKind): ReadonlySignal<SoloSave | null> => (k === 'skirmish' ? soloSave : campaignSave);
const deckOf = (id: string): Deck => ({
  meta: () => readMeta(id), setMeta: (m) => { writeMeta(id, m); },
  shared: () => ({ campaign: progress.peek(), name: playerName(), ended: readMeta(id).ended }),
  adopt: (s) => { adoptProgress(s.campaign); adoptName(s.name); },
  save: (k) => slot(k).peek(), raw: rawSave, put: (k, raw) => { putSave(k, raw); }, read: readSave,
});
function open(p: Profile): Sync {
  return new Sync({
    http, deck: deckOf(p.id), zip: { ready: canZip(), pack, unpack }, now: Date.now,
    owns: (name) => idOf(name) === p.id, mine: () => isCurrent(p.id), playing: () => inPlay.peek(),
    later: (f, ms) => { const t = setTimeout(f, ms); return () => clearTimeout(t); },
  });
}

// ───────────────────────────── Démarrage ─────────────────────────────
/** Déconnexion demandée sans réseau : le cookie, que la page ne voit pas, reste à fermer. */
const LOGOUT = 'royality.logout.v1';
async function finishLogout(): Promise<boolean> {
  if (disk.get(LOGOUT) === null) return true;
  const r = await http.logout();
  if (!r.ok && r.error === 'offline') return false;
  disk.drop(LOGOUT);
  return true;
}
async function ask(): Promise<void> {
  if (service.peek() !== 'unknown' || profile.peek().account || !await finishLogout()) return;
  const me = await http.me();
  if (me.ok || me.error === 'disabled') service.value = me.ok && me.value.enabled ? 'on' : 'off';
  // Le navigateur a vidé son stockage mais gardé la session (Safari, après une semaine) : on retrouve le compte sans rien demander.
  if (me.ok && me.value.account && !chosen.peek() && !profile.peek().account) enter(me.value.account);
}
let started = false;
export function startAccount(): void {
  if (DEMO || started) return;
  started = true;
  effect(() => {
    const p = profile.value;
    return untracked(() => {
      offer.value = apart.value = null;
      due.value = p.account !== undefined && disk.get(keyOf('code', p.id)) !== null;
      if (!p.account) { engine.value = null; return undefined; }
      service.value = 'on';
      const sync = open(p);
      engine.value = sync;
      const off = onChange((box) => sync.touch(box));
      void propose(sync, sync.start());
      return () => { off(); sync.stop(); };
    });
  });
  let was = inPlay.peek();
  effect(() => {
    const now = inPlay.value;
    if (now === null && was !== null) {
      endPlay();
      // Fin de partie : la sauvegarde part, et l'on regarde ce que les autres appareils ont fait entre-temps.
      untracked(() => { void engine.peek()?.flush(was !== 'net'); });
    }
    was = now;
  });
  void ask();
  const wake = (stale?: number): void => { if (engine.peek()) engine.peek()!.wake(stale); else void ask(); };
  let quiet = Date.now();
  const stir = (): void => { const now = Date.now(); if (now - quiet > 60_000) wake(60_000); quiet = now; };
  for (const e of ['pointerdown', 'pointermove', 'keydown']) addEventListener(e, stir, { passive: true });
  addEventListener('online', () => wake(0));
  document.addEventListener('visibilitychange', () => { if (document.hidden) engine.peek()?.leave(); else wake(); });
  addEventListener('pagehide', () => { engine.peek()?.leave(); endPlay(); });
}

// ───────────────────────────── Entrer dans un compte ─────────────────────────────
const localProgress = (): CampaignProgress => sanitizeProgress(readJson(keyOf('campaign', LOCAL)));
const localSave = (k: SaveKind): SoloSave | null => readSave(disk.get(saveKey(k, LOCAL)), k);
const bump = (id: string, boxes: readonly ('progress' | SaveKind)[], rev?: number): void => {
  const m = readMeta(id);
  for (const b of boxes) m.boxes[b] = { ...m.boxes[b], n: m.boxes[b].n + 1, ...(rev === undefined ? {} : { rev, sum: '', out: [] }) };
  writeMeta(id, m);
};
function gainOf(p: CampaignProgress, save: (k: SaveKind) => SoloSave | null): Gain | null {
  const saves = SAVE_KINDS.flatMap((k) => save(k) ?? []), missions = Object.keys(p.missions).length;
  return missions || p.relics.length || saves.length ? { missions, stars: MISSIONS.reduce((n, m) => n + starsOf(p, m.id), 0), saves } : null;
}
/** Ce que l'appareil a gagné sans compte : à montrer avant de créer un compte. */
export const localGain = (): Gain | null => gainOf(localProgress(), localSave);
/** Ce que l'appareil garde du compte ouvert ; null s'il n'y a rien à perdre. */
export const accountGain = (): Gain | null => gainOf(progress.peek(), (k) => slot(k).peek());
function enter(info: AccountInfo): void {
  disk.drop(LOGOUT);
  switchTo({ id: idOf(info.name), account: info });
}
/** Un compte tout neuf reçoit la progression de l'appareil, qui n'en garde pas de double. */
function enterNew(info: AccountInfo): void {
  const id = idOf(info.name), name = cleanName(settings.name.peek()).trim();
  const old = sanitizeProgress(readJson(keyOf('campaign', id)));
  if (writeJson(keyOf('campaign', id), mergeProgress(old, localProgress()))) disk.drop(keyOf('campaign', LOCAL));
  if (readJson(keyOf('name', id)) === null) writeJson(keyOf('name', id), name ? { value: name, at: Date.now() } : { value: cleanName(info.name), at: 1 });
  for (const k of SAVE_KINDS) if (disk.get(saveKey(k, id)) === null) moveKey(saveKey(k, LOCAL), saveKey(k, id));
  // Le serveur part de zéro : tout est à envoyer, même si un ancien compte du même nom a laissé des traces ici.
  bump(id, ['progress', ...SAVE_KINDS.filter((k) => disk.get(saveKey(k, id)) !== null)], 0);
  enter(info);
}
async function attempt<T>(ask: () => Promise<Reply<T>>, done: (v: T) => void): Promise<Reply<T>> {
  holdTabs();
  const r = await ask();
  if (r.ok) done(r.value); else releaseTabs();
  return r;
}
/** Toute demande qui fait naître un code : tant que le joueur ne l'a pas noté, l'appareil s'en souvient (jamais du code lui-même). */
async function withCode<T>(name: string, ask: () => Promise<Reply<T>>): Promise<Reply<T>> {
  const key = keyOf('code', idOf(name)), had = disk.get(key) !== null;
  disk.set(key, '1');
  const r = await ask();
  // Refus net : aucun code n'est né. Sans réponse, on ne sait pas, et le rappel reste.
  if (!r.ok && !had && r.error !== 'offline' && r.error !== 'server') disk.drop(key);
  return r;
}
/** « Je l'ai noté » : le code quitte la mémoire, et le rappel l'écran. */
export function codeNoted(): void {
  freshCode.value = null;
  disk.drop(keyOf('code'));
  due.value = false;
}
export const createAccount = (name: string, password: string): Promise<Reply<unknown>> =>
  attempt(() => withCode(name, () => http.create(name, password)), (v) => { freshCode.value = v.code; enterNew(v.account); });
/** Réponse perdue en route : le serveur a peut-être ouvert la session quand même. On le lui demande avant de rendre la main aux autres onglets. */
async function askLogin(name: string, password: string): Promise<Reply<Me>> {
  const r = await http.login(name, password);
  if (r.ok || (r.error !== 'offline' && r.error !== 'disabled')) return r;
  const me = await http.me();
  return me.ok && me.value.account && idOf(me.value.account.name) === idOf(name) ? me : r;
}
export const login = (name: string, password: string): Promise<Reply<unknown>> =>
  attempt(() => askLogin(name, password), (v) => { if (v.account) enter(v.account); });
export const recover = (name: string, code: string, password: string): Promise<Reply<unknown>> =>
  attempt(() => withCode(name, () => http.recover(name, code, password)), (v) => { freshCode.value = v.code; enter(v.account); });

/** Ce que la progression sans compte apporterait à ce compte ; null si elle y est déjà. */
function newGain(): Gain | null {
  const gain = localGain(), mine = progress.peek();
  if (!gain) return null;
  const news = printProgress(mergeProgress(mine, localProgress())) !== printProgress(mine);
  return news || gain.saves.some((s) => s.data !== slot(s.info.mission === undefined ? 'skirmish' : 'campaign').peek()?.data) ? gain : null;
}
/** Empreinte de la progression locale : la laisser à part vaut pour elle, pas pour ce que l'on y ajoutera. */
const printGain = (g: Gain): string => JSON.stringify([printProgress(localProgress()), g.saves.map((s) => [s.info.game ?? '', s.info.at])]);
/** À chaque ouverture d'un compte, tant que le joueur n'a pas répondu : faut-il y ajouter la progression de l'appareil ? */
async function propose(e: Sync, met: Promise<void>): Promise<void> {
  await met;
  if (engine.peek() !== e || e.state.peek() === 'expired') return;
  const gain = apart.value = newGain();
  if (gain && disk.get(keyOf('left')) !== printGain(gain)) offer.value = gain;
}
export async function takeOffer(): Promise<void> {
  const p = profile.peek(), e = engine.peek();
  offer.value = null;
  if (!p.account || !e) return;
  // Copies locales que l'appareil n'a pas pu écrire dans le compte (stockage plein) : elles attendent que le serveur les ait.
  const unsure: { box: BoxId; key: string; raw: string | null }[] = [];
  const spend = (box: BoxId, key: string, written: boolean): void => { if (written) disk.drop(key); else unsure.push({ box, key, raw: disk.get(key) }); };
  spend('progress', keyOf('campaign', LOCAL), addProgress(mergeProgress(progress.peek(), { ...localProgress(), last: progress.peek().last })));
  for (const k of SAVE_KINDS) {
    const mine = localSave(k), m = readMeta(p.id);
    // Une partie du compte pas encore envoyée ne se remplace pas : celle de l'appareil reste où elle est.
    if (!mine || (slot(k).peek() && isDirty(m, k))) continue;
    spend(k, saveKey(k, LOCAL), putSave(k, JSON.stringify(mine)));
    // Révision inconnue : si le compte a déjà une partie, la question sera posée.
    bump(p.id, [k], -1);
  }
  await e.flush(true);
  if (engine.peek() !== e) return;
  for (const { box, key, raw } of unsure) if (!isDirty(readMeta(p.id), box) && disk.get(key) === raw) disk.drop(key);
  apart.value = newGain();
}
export function leaveOffer(): void {
  const gain = offer.peek();
  offer.value = null;
  if (gain) disk.set(keyOf('left'), printGain(gain));
}
/** Depuis l'écran Compte : reposer la question. */
export const askOffer = (): void => { offer.value = apart.peek(); };
/** « Continuer sur cet appareil » : la question du premier lancement ne revient plus. */
export const stayLocal = (): void => switchTo({ id: LOCAL });

// ───────────────────────────── Sortir et gérer ─────────────────────────────
const within = <T,>(p: Promise<T>, ms: number): Promise<T | undefined> => Promise.race([p, new Promise<undefined>((r) => { setTimeout(r, ms, undefined); })]);
/** Avant de sortir : tente l'envoi, et dit si tout est parti. */
export async function sendAll(): Promise<boolean> {
  await within(syncNow(), 5000);
  return !unsent();
}
/** Recopie la progression du compte dans le profil local, sans rien y écraser. */
function copyToLocal(): void {
  writeJson(keyOf('campaign', LOCAL), mergeProgress(localProgress(), progress.peek()));
  for (const k of SAVE_KINDS) { const raw = rawSave(k); if (raw !== null && !localSave(k)) disk.set(saveKey(k, LOCAL), raw); }
}
/**
 * Envoie ce qui reste, ferme la session, et rend l'appareil au profil local. La copie du compte n'est effacée d'ici que si le serveur vient
 * de confirmer qu'il a tout : sinon c'est peut-être la dernière, et elle attend la prochaine connexion. `keep` : continuer à y jouer sans compte.
 */
export async function logout(keep = false): Promise<void> {
  const p = profile.peek(), from = Date.now();
  if (!p.account) return;
  await within(syncNow(), 5000);
  // Un autre onglet a changé de compte pendant l'attente : sa session n'est pas la nôtre.
  if (profile.peek().id !== p.id) return;
  const safe = accountState.peek() === 'synced' && syncedAt.peek() >= from && !isDirty(readMeta(p.id));
  if (keep) copyToLocal();
  disk.set(LOGOUT, '1');
  switchTo({ id: LOCAL });
  if (safe) dropProfile(p.id);
  await finishLogout();
}
/** Une réponse « session fermée » vaut pour tout l'écran, pas seulement pour cette demande. */
function heed<T>(r: Reply<T>): Reply<T> {
  if (!r.ok && r.error === 'session') engine.peek()?.expire();
  return r;
}
export async function removeAccount(password: string): Promise<Reply<unknown>> {
  const p = profile.peek(), r = heed(await http.remove(password));
  if (r.ok) { switchTo({ id: LOCAL }); dropProfile(p.id); }
  return r;
}
const renewed = async <T extends { code: string }>(ask: () => Promise<Reply<T>>): Promise<Reply<T>> => {
  const r = heed(await withCode(account.peek()?.name ?? '', ask));
  if (r.ok) { freshCode.value = r.value.code; due.value = true; }
  return r;
};
/** Le code de secours change avec le mot de passe : il est à noter de nouveau. */
export const changePassword = (password: string, next: string): Promise<Reply<unknown>> => renewed(() => http.password(password, next));
export const renewCode = (password: string): Promise<Reply<{ code: string }>> => renewed(() => http.code(password));
export const exportData = async (): Promise<Reply<Blob>> => heed(await http.export());
/** Avant d'effacer l'appareil : la session se ferme, tout de suite ou au prochain passage en ligne. */
export async function forgetDevice(): Promise<void> {
  const had = profile.peek().account !== undefined;
  if (had) await logout();
  const owed = disk.get(LOGOUT) !== null;
  disk.wipe();
  if (owed) disk.set(LOGOUT, '1');
}
