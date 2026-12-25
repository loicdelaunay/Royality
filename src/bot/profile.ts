/**
 * Talents et caractères des IA. Un niveau change la qualité et le rythme des décisions, jamais les règles :
 * seul le Tyran reçoit de l'or en plus, versé par la simulation.
 */
import type { BotLevel, BotTemperament } from '../sim/types.ts';
import type { Book } from './plans.ts';

export interface Profile {
  book: Book;
  /** Cadences, en réflexions de 1,2 s : intendance, puis réflexes (défense, sorts, siège). */
  pace: number; reflex: number;
  /** Ordres d'intendance au plus par réflexion. */
  orders: number;
  /** Or qu'il laisse dormir en permanence. */
  float: number;
  /** Ticks entre deux chantiers. */
  buildGap: number;
  /** Relève ses héros tombés. */
  mourns: boolean;
  /** Plafonds de royaume. */
  heroes: number; guilds: number; posts: number; towers: number; palace: number;
  /** Paliers de recherche connus : 0 aucune, 1 potions et premier palier, 2 deuxième, 3 tout. */
  science: number;
  /** 0 aucun sort, 1 soins et défense, 2 tous, 3 tous et au meilleur moment. */
  magic: number;
  /** Drapeaux d'exploration en même temps. */
  scouts: number;
  /** Met les tanières à prix. */
  hunter: boolean;
  /** Rapport de force (nous / eux) exigé pour attaquer. */
  odds: number;
  /** Justesse avec laquelle il jauge l'armée d'en face, 0..1. */
  insight: number;
  /** Pas d'offensive avant ce tick, ni à moins de héros. */
  warFrom: number; warband: number;
  /** Part du trésor mise dans les primes d'attaque, et coup de pouce si personne ne vient. */
  bounty: number; coax: boolean;
  /** Choisit les cibles selon les défenses, ouvre un second drapeau, met les chefs ennemis à prix. */
  tactics: boolean;
  /** Rassemble ses héros avant de les lancer sur l'ennemi. */
  rally: boolean;
  /** Répond aux attaques par des primes et des tours. */
  guard: boolean;
  /** Édits qu'il sait mener à bien, pas avant ce tick ; `whims` = part du goût personnel dans son choix (1 = aucun caprice). */
  edicts: number; edictFrom: number; whims: number;
  /** Rapport de force exigé pour disputer un objectif légendaire, 0 = il n'y va jamais. */
  quests: number;
  /** Confie un objet au héros à qui il va le mieux ; sinon, au plus gradé. */
  discerning: boolean;
  /** Préférences de tempérament : multiplicateurs des envies. */
  army: number; trade: number; walls: number;
}

const LEVELS: Record<BotLevel, Profile> = {
  0: { book: 'novice', mourns: false, pace: 8, reflex: 6, orders: 1, float: 700, buildGap: 700, heroes: 5, guilds: 2, posts: 1, towers: 1, palace: 1, science: 0, magic: 0, scouts: 1, hunter: false,
    odds: 2.6, insight: 0, warFrom: 16800, warband: 6, bounty: 0.2, coax: false, rally: false, tactics: false, guard: false, army: 0.6, trade: 1, walls: 0.6, edicts: 1, edictFrom: 6600, whims: 6, quests: 0, discerning: false },
  1: { book: 'novice', mourns: true, pace: 5, reflex: 5, orders: 1, float: 300, buildGap: 340, heroes: 12, guilds: 4, posts: 2, towers: 2, palace: 2, science: 1, magic: 1, scouts: 1, hunter: true,
    odds: 1.7, insight: 0, warFrom: 9600, warband: 7, bounty: 0.3, coax: false, rally: false, tactics: false, guard: true, army: 0.9, trade: 1, walls: 1, edicts: 4, edictFrom: 4200, whims: 3, quests: 1.7, discerning: false },
  2: { book: 'regular', mourns: true, pace: 4, reflex: 3, orders: 1, float: 180, buildGap: 280, heroes: 18, guilds: 6, posts: 3, towers: 5, palace: 3, science: 2, magic: 2, scouts: 2, hunter: true,
    odds: 1.3, insight: 0.3, warFrom: 6000, warband: 7, bounty: 0.45, coax: true, rally: true, tactics: true, guard: true, army: 1, trade: 1, walls: 1, edicts: 7, edictFrom: 3000, whims: 2.6, quests: 1.15, discerning: true },
  3: { book: 'expert', mourns: true, pace: 2, reflex: 1, orders: 4, float: 0, buildGap: 0, heroes: 40, guilds: 10, posts: 7, towers: 8, palace: 3, science: 3, magic: 3, scouts: 3, hunter: true,
    odds: 1.05, insight: 1, warFrom: 4800, warband: 7, bounty: 0.6, coax: true, rally: true, tactics: true, guard: true, army: 1, trade: 1, walls: 1, edicts: 7, edictFrom: 2400, whims: 1.5, quests: 0.95, discerning: true },
  4: { book: 'expert', mourns: true, pace: 1, reflex: 1, orders: 5, float: 0, buildGap: 0, heroes: 40, guilds: 10, posts: 8, towers: 10, palace: 3, science: 3, magic: 3, scouts: 3, hunter: true,
    odds: 1, insight: 1, warFrom: 4200, warband: 7, bounty: 0.6, coax: true, rally: true, tactics: true, guard: true, army: 1, trade: 1, walls: 1, edicts: 7, edictFrom: 2400, whims: 1.4, quests: 0.9, discerning: true },
};

function make(level: BotLevel, mood: BotTemperament): Profile {
  const p = { ...LEVELS[level] };
  if (mood === 'aggressive') {
    p.army = 1.15; p.trade = 0.92; p.walls = 0.45;
    p.odds *= 0.82; p.warFrom = Math.round(p.warFrom * 0.72); p.warband = Math.max(4, p.warband - 2); p.bounty *= 1.25;
  } else if (mood === 'economic') {
    p.army = 0.85; p.trade = 1.3; p.walls = 1.7;
    p.odds *= 1.22; p.warFrom = Math.round(p.warFrom * 1.35); p.warband += 3; p.bounty *= 0.9;
  }
  return p;
}
const TABLE = new Map<string, Profile>();
for (const l of [0, 1, 2, 3, 4] as const) for (const m of ['aggressive', 'balanced', 'economic'] as const) TABLE.set(`${l}${m}`, make(l, m));

export const profileOf = (level: BotLevel, mood: BotTemperament): Profile => TABLE.get(`${level}${mood}`)!;
