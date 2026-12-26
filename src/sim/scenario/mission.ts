/** Forme d'une mission : royaumes, objectifs, règles. Les règles sont des couples « quand / alors », tirés une seule fois. */
import type { BotLevel, BotTemperament, RaceId, Slot } from '../types.ts';
import { dist } from '../systems/spatial.ts';
import { ME, SEC, type Stage } from './stage.ts';

export interface RealmSpec {
  race: RaceId;
  /** 0 = allié du joueur. */
  team: number;
  color: number;
  level: BotLevel; mood: BotTemperament;
}
export interface GoalSpec {
  need?: number;
  /** À préserver : réussi à la fin s'il n'a pas échoué entre-temps. Sinon c'est un but à atteindre. */
  hold?: boolean;
  /** Compteur à ne pas dépasser : il garde sa valeur à la fin au lieu de se remplir. */
  cap?: boolean;
  /** Révélé plus tard par une règle. */
  hidden?: boolean;
  /** Délai en secondes depuis le début : passé ce terme, l'objectif échoue. */
  limit?: number;
}
export type When = (k: Stage) => boolean;
export type Then = (k: Stage) => void;
export interface Rule { when: When; then: Then }
export interface Mission {
  gold: number;
  /** PV et dégâts des monstres en plus (0.5 = +50 %) : à la fin de l'histoire, l'encre a épaissi. */
  might?: number;
  /** Royaumes IA, dans l'ordre des emplacements 1, 2... et des départs de la carte. */
  realms: readonly RealmSpec[];
  /** Un par objectif de la fiche (meta.ts), mêmes identifiants. */
  goals: Readonly<Record<string, GoalSpec>>;
  /** Rôles interdits à tous ('guild4', 'tower'...), et 'edict' pour l'arbre de recherche (voir `banned` dans systems/rules.ts). */
  banned?: readonly string[];
  /** Décor et acteurs, avant le premier tick. */
  setup(k: Stage): void;
  rules: readonly Rule[];
  /** Suivi à chaque tick : compteurs, déplacements, occupations. */
  each?(k: Stage): void;
  /** Dernier mot au moment de la victoire (objectifs secondaires qui se jugent à la fin). */
  curtain?(k: Stage): void;
}

// ───────────── Conditions ─────────────
export const at = (seconds: number): When => (k) => k.tick >= seconds * SEC;
/** Heure fixe en Normal, plus tard en Conte, plus tôt en Héroïque. */
export const atLimit = (seconds: number): When => (k) => k.tick >= k.limit(seconds);
export const gone = (actor: string): When => (k) => k.idOf(actor) !== 0 && !k.alive(actor);
export const heroes = (n: number, slot: Slot = ME): When => (k) => k.heroes(slot).length >= n;
export const counted = (v: string, n: number): When => (k) => k.get(v) >= n;
/** PV d'un acteur sous une fraction. */
export const below = (actor: string, frac: number): When => (k) => {
  const u = k.unit(actor), b = u ? undefined : k.building(actor);
  return u ? u.hp <= u.maxHp * frac : b !== undefined && b.hp <= k.fullHp(b) * frac;
};
export const near = (actor: string, spot: string, r: number): When => (k) => {
  const u = k.unit(actor), p = k.spot(spot);
  return u !== undefined && dist(u.x, u.y, p.x, p.y) <= r;
};

// ───────────── Règles ─────────────
export const rule = (when: When, ...then: Then[]): Rule => ({ when, then: (k) => { for (const f of then) f(k); } });
export const say = (id: string): Then => (k) => k.say(id);
