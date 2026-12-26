/**
 * Campagne : progression du profil en service, déblocage, lancement d'une mission et enregistrement de son résultat.
 * Le moteur de jeu n'est chargé qu'au lancement : ce fichier sert aussi à l'accueil et à la carte.
 */
import { computed, effect, signal, type ReadonlySignal } from '@preact/signals';
import { mergeProgress } from '../account/merge.ts';
import { keyOf, noteChange, profile } from '../account/profile.ts';
import { has, t } from '../i18n/index.ts';
import { ITEMS, ITEM_IDS } from '../sim/content/items.ts';
import { MISSION, MISSIONS, type MissionMeta } from '../sim/scenario/meta.ts';
import type { CampaignDifficulty, ItemId, MatchConfig, ScenarioId, SimState, Slot } from '../sim/types.ts';
import { readStore, writeStore } from '../ui/store.ts';
import type { GameSession } from './contracts.ts';

export const DIFFICULTIES: readonly CampaignDifficulty[] = ['story', 'normal', 'heroic'];
export const MAX_STARS = 3;

/** Meilleur résultat d'une mission à un réglage donné. Chaque étoile est un objectif : la victoire, puis chaque secondaire réussi un jour. */
export interface MissionRecord {
  /** Meilleur temps, en ticks. */
  best: number;
  /** Objectifs secondaires réussis, toutes victoires confondues. */
  bonus: string[];
}
export interface CampaignProgress {
  missions: Record<ScenarioId, Partial<Record<CampaignDifficulty, MissionRecord>>>;
  /** Reliquaire : objets gagnés, dans l'ordre. */
  relics: ItemId[];
  /** `at` : date du choix (ms), pour garder le plus récent entre deux appareils. */
  last: { difficulty: CampaignDifficulty; relic: ItemId | null; at?: number };
}

// ───────────────────────────── Lecture et écriture ─────────────────────────────
const isObj = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Relit une progression, quel que soit son état : ce qui est valable reste, le reste est oublié. */
export function sanitizeProgress(raw: unknown): CampaignProgress {
  const r = isObj(raw) ? raw : {}, saved = isObj(r.missions) ? r.missions : {}, last = isObj(r.last) ? r.last : {};
  const missions: CampaignProgress['missions'] = {}, relics = new Set<ItemId>();
  for (const m of MISSIONS) {
    const by = saved[m.id];
    if (!isObj(by)) continue;
    const kept: Partial<Record<CampaignDifficulty, MissionRecord>> = {};
    for (const d of DIFFICULTIES) {
      const rec = by[d];
      if (!isObj(rec) || typeof rec.best !== 'number' || !Number.isFinite(rec.best) || rec.best < 0) continue;
      const done = Array.isArray(rec.bonus) ? rec.bonus : [];
      kept[d] = { best: Math.round(rec.best), bonus: m.objectives.filter((o) => !o.main && done.includes(o.id)).map((o) => o.id) };
    }
    if (Object.keys(kept).length) missions[m.id] = kept;
  }
  if (Array.isArray(r.relics)) for (const i of r.relics) if (typeof i === 'string' && ITEMS[i]) relics.add(i);
  // Une mission réussie donne toujours son objet, même si le reliquaire a été abîmé.
  for (const m of MISSIONS) if (missions[m.id] && m.reward) relics.add(m.reward);
  const relic = typeof last.relic === 'string' && relics.has(last.relic) ? last.relic : null;
  const at = typeof last.at === 'number' && Number.isFinite(last.at) && last.at > 0 ? { at: last.at } : {};
  return { missions, relics: [...relics], last: { difficulty: DIFFICULTIES.find((d) => d === last.difficulty) ?? 'normal', relic, ...at } };
}

const load = (): CampaignProgress => sanitizeProgress(readStore(keyOf('campaign')));
const stored = signal<CampaignProgress>(load());
export const progress: ReadonlySignal<CampaignProgress> = stored;
/** Écrit sans écraser ce qu'un autre onglet vient d'ajouter. */
function put(p: CampaignProgress): boolean {
  stored.value = mergeProgress(load(), p);
  return writeStore(keyOf('campaign'), stored.peek());
}
/** Rend false si l'appareil n'a pas pu écrire : la progression ne vit alors que dans cette page. */
function save(p: CampaignProgress): boolean {
  const ok = put(p);
  noteChange('progress');
  return ok;
}
/** Progression fusionnée avec celle du compte : à garder, pas à renvoyer. */
export const adoptProgress = put;
/** Ajoute une autre progression à celle-ci (celle de l'appareil, quand le joueur la confie à son compte). */
export const addProgress = save;
// Changer de profil recharge tout ; un autre onglet du même profil a pu avancer.
effect(() => { void profile.value; stored.value = load(); });
if (typeof addEventListener === 'function') addEventListener('storage', (e) => { if (e.key === keyOf('campaign')) stored.value = load(); });
/** Dernier réglage choisi, proposé d'office la fois suivante. */
export function rememberChoice(difficulty: CampaignDifficulty, relic: ItemId | null): void {
  const p = stored.peek();
  // Toujours après le choix précédent, même si l'horloge d'un autre appareil avance.
  if (p.last.difficulty !== difficulty || p.last.relic !== relic) save({ ...p, last: { difficulty, relic, at: Math.max(Date.now(), (p.last.at ?? 0) + 1) } });
}

// ───────────────────────────── Livres ─────────────────────────────
/** Livre I : l'encre, actes I à IV. Livre II : le Blanc, actes V à VIII, ouvert par la dernière mission du premier. */
export type Book = 1 | 2;
export const BOOK_IDS: readonly Book[] = [1, 2];
export const bookOf = (id: ScenarioId): Book => ((MISSION[id]?.act ?? 1) > 4 ? 2 : 1);
export const BOOKS: Readonly<Record<Book, readonly MissionMeta[]>> = { 1: MISSIONS.filter((m) => m.act <= 4), 2: MISSIONS.filter((m) => m.act > 4) };
/** Numéro affiché : chaque livre compte les siennes à partir de 1. */
export const rankOf = (id: ScenarioId): number => BOOKS[bookOf(id)].findIndex((m) => m.id === id) + 1;
/** Difficulté annoncée la plus haute : la jauge a autant de crans, dans les deux livres. */
export const MAX_LEVEL = Math.max(...MISSIONS.map((m) => m.level));

// ───────────────────────────── Questions posées par les écrans ─────────────────────────────
export const missionIndex = (id: ScenarioId): number => MISSIONS.findIndex((m) => m.id === id);
export const nextMission = (id: ScenarioId): MissionMeta | null => MISSIONS[missionIndex(id) + 1] ?? null;
export const isWon = (p: CampaignProgress, id: ScenarioId): boolean => p.missions[id] !== undefined;
/** La première est ouverte ; chacune ouvre la suivante, à n'importe quel réglage. */
export function isUnlocked(p: CampaignProgress, id: ScenarioId): boolean {
  const i = missionIndex(id);
  return i === 0 || (i > 0 && isWon(p, MISSIONS[i - 1]!.id)) || isWon(p, id);
}
/** Un livre s'ouvre avec sa première mission. */
export const isBookOpen = (p: CampaignProgress, b: Book): boolean => isUnlocked(p, BOOKS[b][0]!.id);
/** Mission à montrer en ouvrant un livre : celle de l'histoire si elle y est, la première s'il est fermé, sinon la dernière. */
export function bookmark(p: CampaignProgress, b: Book): MissionMeta {
  const now = currentMission(p);
  return bookOf(now.id) === b ? now : isBookOpen(p, b) ? BOOKS[b].at(-1)! : BOOKS[b][0]!;
}
/** Étoiles d'une mission à un réglage, ou les meilleures tous réglages confondus. */
export function starsOf(p: CampaignProgress, id: ScenarioId, difficulty?: CampaignDifficulty): number {
  const by = p.missions[id];
  if (!by) return 0;
  return Math.max(0, ...(difficulty ? [difficulty] : DIFFICULTIES).map((d) => (by[d] ? Math.min(MAX_STARS, 1 + by[d].bonus.length) : 0)));
}
/** Réglage le plus dur où la mission a été réussie. */
export const hardestWin = (p: CampaignProgress, id: ScenarioId): CampaignDifficulty | null => [...DIFFICULTIES].reverse().find((d) => p.missions[id]?.[d]) ?? null;
/** Mission à jouer : la première qui n'est pas encore réussie, ou la dernière quand tout est fini. */
export const currentMission = (p: CampaignProgress): MissionMeta => MISSIONS.find((m) => !isWon(p, m.id)) ?? MISSIONS.at(-1)!;

export interface Tally { won: number; total: number; stars: number; maxStars: number }
const tally = (p: CampaignProgress, list: readonly MissionMeta[]): Tally => ({
  won: list.filter((m) => isWon(p, m.id)).length, total: list.length, stars: list.reduce((n, m) => n + starsOf(p, m.id), 0), maxStars: list.length * MAX_STARS,
});
export const summary = computed(() => {
  const p = stored.value, books: Record<Book, Tally> = { 1: tally(p, BOOKS[1]), 2: tally(p, BOOKS[2]) };
  return { ...tally(p, MISSIONS), books, relics: p.relics.length, maxRelics: ITEM_IDS.length, current: currentMission(p) };
});

// ───────────────────────────── Résultat d'une mission ─────────────────────────────
/** Ce que montre le rideau final. */
export interface MissionOutcome {
  won: boolean;
  ticks: number;
  /** Objectifs secondaires réussis cette fois-ci. */
  bonus: string[];
  /** Étoiles de cette partie (0 si perdue), puis total gardé pour ce réglage, avant et après. */
  stars: number; before: number; after: number;
  /** Nouveau meilleur temps à ce réglage. */
  record: boolean;
  /** Objet qui entre au reliquaire : première réussite seulement. */
  reward: ItemId | null;
  /** Mission que cette victoire vient d'ouvrir. */
  unlocked: ScenarioId | null;
}
/** Lit le résultat dans l'état de la partie et rend la progression à jour ; null si la mission n'est pas finie. Fonction pure. */
export function settle(p: CampaignProgress, state: Pick<SimState, 'config' | 'scenario' | 'winner' | 'tick' | 'players'>, slot: Slot): { progress: CampaignProgress; outcome: MissionOutcome } | null {
  const cfg = state.config.scenario, m = cfg && MISSION[cfg.id];
  if (!cfg || !m || state.winner === -1) return null;
  const d = cfg.difficulty, before = starsOf(p, m.id, d), old = p.missions[m.id]?.[d];
  if (state.winner !== state.players[slot]?.team) {
    return { progress: p, outcome: { won: false, ticks: state.tick, bonus: [], stars: 0, before, after: before, record: false, reward: null, unlocked: null } };
  }
  const done = new Set((state.scenario?.objectives ?? []).filter((o) => !o.main && o.status === 'done').map((o) => o.id));
  const secondary = m.objectives.filter((o) => !o.main).map((o) => o.id), bonus = secondary.filter((id) => done.has(id));
  const rec: MissionRecord = { best: Math.min(state.tick, old?.best ?? Infinity), bonus: secondary.filter((id) => done.has(id) || old?.bonus.includes(id)) };
  const reward = m.reward && !p.relics.includes(m.reward) ? m.reward : null, next = nextMission(m.id);
  const after: CampaignProgress = { ...p, missions: { ...p.missions, [m.id]: { ...p.missions[m.id], [d]: rec } }, relics: reward ? [...p.relics, reward] : p.relics };
  return {
    progress: after,
    outcome: {
      won: true, ticks: state.tick, bonus, stars: Math.min(MAX_STARS, 1 + bonus.length), before, after: starsOf(after, m.id, d),
      record: old !== undefined && state.tick < old.best, reward, unlocked: next && !isUnlocked(p, next.id) ? next.id : null,
    },
  };
}

// ───────────────────────────── Partie en cours ─────────────────────────────
/** Reçu par GameScreen (propriété `campaign`) quand la partie est une mission ; absent en escarmouche et en réseau. */
export interface CampaignContext {
  readonly mission: MissionMeta;
  readonly difficulty: CampaignDifficulty;
  /** Objet emporté du reliquaire. */
  readonly relic: ItemId | null;
  /** null tant que la mission n'est pas finie. La progression est déjà enregistrée quand il se remplit. */
  readonly outcome: ReadonlySignal<MissionOutcome | null>;
  /** Mission suivante, null après la dernière. */
  readonly next: MissionMeta | null;
  /** Ouvre la fiche de la mission suivante. */
  onNext(): void;
  /** Rejoue la même mission, au même réglage, avec le même objet. */
  onRetry(): void;
  /** Revient à la carte de campagne. */
  onMap(): void;
}
/** Suit une mission et enregistre son résultat dès qu'il tombe. Rend null si la partie n'est pas une mission. */
export function followMission(session: GameSession, acts: Pick<CampaignContext, 'onNext' | 'onRetry' | 'onMap'>): { context: CampaignContext; stop: () => void } | null {
  const cfg = session.sim.state.config.scenario, mission = cfg && MISSION[cfg.id];
  if (!cfg || !mission) return null;
  const outcome = signal<MissionOutcome | null>(null);
  const stop = effect(() => {
    if (!session.result.value || outcome.peek()) return;
    const r = settle(stored.peek(), session.sim.state, session.localSlot);
    if (!r) return;
    save(r.progress);
    outcome.value = r.outcome;
  });
  return { context: { mission, difficulty: cfg.difficulty, relic: cfg.relic, outcome, next: nextMission(mission.id), ...acts }, stop };
}

/** Prépare la partie d'une mission. L'appelant l'installe à l'écran (menus/flow.ts). */
export async function startMission(id: ScenarioId, difficulty: CampaignDifficulty, relic: ItemId | null, playerName: string, seed: number): Promise<{ session: GameSession; config: MatchConfig }> {
  const [{ scenarioMatch }, { startSolo }] = await Promise.all([import('../sim/scenario/index.ts'), import('./session.ts')]);
  const match = scenarioMatch({ id, difficulty, relic }, playerName, seed);
  // Les royaumes de la mission portent une clé de texte : ils prennent leur nom dans la langue du joueur.
  const config: MatchConfig = { ...match, players: match.players.map((p) => (p.bot && has(p.name) ? { ...p, name: t(p.name) } : p)) };
  const session = startSolo(config, 0);
  rememberChoice(difficulty, relic);
  return { session, config };
}
