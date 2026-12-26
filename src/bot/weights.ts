/**
 * Poids des envies d'intendance (notes de 0 à 100 environ). Deux jeux : celui d'un honnête régent, et celui d'un expert,
 * obtenu en faisant jouer des milliers de parties à des variantes (le meilleur des deux garde sa place).
 */
import type { BotLevel } from '../sim/types.ts';

export interface Weights {
  /** À partir de `save`, une envie trop chère fait épargner la moitié de son prix ; à partir de `hoard`, tout. */
  save: number; hoard: number;
  /** Héros souhaités : base + pente par minute + pente en plus après 10 min. */
  quotaBase: number; quotaSlope: number; quotaLate: number;
  recruit: number; recruitNeed: number; recruitIdle: number; variety: number;
  fallen: number; fallenLevel: number; fallenGear: number;
  guildNeed: number; guildIdle: number;
  /** Guilde d'une classe encore absente, une fois le palais agrandi. */
  guildFresh: number;
  post: number; postStep: number; market: number; market2: number; forge: number; inn: number; inn2: number;
  unique: number; sanctum: number; tower: number; towerBurn: number; towerPace: number; towerScar: number;
  palace2: number; palace2Slope: number; palace3: number; palace3Slope: number; palaceThin: number;
  upPost: number; upMarket: number; upForge: number; upSanctum: number; upUnique: number; upTower: number; upGuildFull: number; upGuild: number;
  potions: number; trinkets: number; weapon1: number; armor1: number; weapon2: number; armor2: number; weapon3: number; armor3: number;
  /** Fin du livre d'ouverture, en ticks. */
  book: number;
  /** Primes sur les tanières selon leur rang, et force exigée face à la bande. */
  hunt1: number; hunt2: number; hunt3: number; huntOdds: number;
  /** Rendement exigé d'un sort, en proportion du seuil de son niveau. */
  yield: number;
  /** On ne met le chef des assaillants à prix que si l'aide sur place est sous ce multiple de la menace. */
  guard: number;
  /** Prudence avant une offensive, et taille du trésor de guerre. */
  odds: number; chest: number;
  /** Édit qui se rembourse tout juste, et supplément par rang. */
  edict: number; edictRow: number;
  /** Hâte d'agrandir le palais quand une branche attend son rang suivant. */
  edictHall: number;
  /** Monument de fin de partie, puis son colosse. */
  wonder: number; titan: number;
  /** Leçons de guilde par palier, et envie d'agrandir une guilde pour en ouvrir une. */
  lesson1: number; lesson2: number; lesson3: number; upLesson: number;
}

const STANDARD: Weights = {
  save: 58, hoard: 74, quotaBase: 2, quotaSlope: 0.75, quotaLate: 0.25,
  recruit: 68, recruitNeed: 24, recruitIdle: 52, variety: 22, fallen: 66, fallenLevel: 4, fallenGear: 2,
  guildNeed: 72, guildIdle: 54, guildFresh: 78, post: 76, postStep: 5, market: 74, market2: 56, forge: 70, inn: 60, inn2: 48,
  unique: 62, sanctum: 61, tower: 46, towerBurn: 6, towerPace: 0.167, towerScar: 0.8,
  palace2: 50, palace2Slope: 4.5, palace3: 40, palace3Slope: 3.5, palaceThin: 14,
  upPost: 62, upMarket: 57, upForge: 58, upSanctum: 56, upUnique: 52, upTower: 40, upGuildFull: 46, upGuild: 40,
  potions: 68, trinkets: 57, weapon1: 66, armor1: 65, weapon2: 59, armor2: 58, weapon3: 53, armor3: 52,
  book: 5400, hunt1: 100, hunt2: 150, hunt3: 300, huntOdds: 1.35, yield: 1, guard: 1.4, odds: 1.4, chest: 250, edict: 76, edictRow: 8, edictHall: 20, wonder: 76, titan: 82,
  lesson1: 86, lesson2: 70, lesson3: 70, upLesson: 28,
};
const EXPERT: Weights = { save: 56, hoard: 74.9, quotaBase: 3, quotaSlope: 0.686, quotaLate: 0.244, recruit: 66, recruitNeed: 22, recruitIdle: 47, variety: 22.7, fallen: 79.7, fallenLevel: 3.7, fallenGear: 2.432, guildNeed: 57.5, guildIdle: 56.3, guildFresh: 76, post: 73.6, postStep: 4.4, market: 72.5, market2: 64.3, forge: 73.1, inn: 70, inn2: 50, unique: 67, sanctum: 64.2, tower: 48, towerBurn: 7.3, towerPace: 0.176, towerScar: 0.45, palace2: 51.9, palace2Slope: 4.6, palace3: 38.7, palace3Slope: 3.7, palaceThin: 15, upPost: 68.2, upMarket: 60.3, upForge: 51.7, upSanctum: 55.2, upUnique: 55, upTower: 43.5, upGuildFull: 47.5, upGuild: 39.6, potions: 72.7, trinkets: 58.1, weapon1: 66.8, armor1: 69, weapon2: 63.7, armor2: 54.3, weapon3: 63.9, armor3: 52.8, book: 5425, hunt1: 102.8, hunt2: 157, hunt3: 379, huntOdds: 1.483, yield: 1.143, guard: 1.493, odds: 1.2, chest: 232, edict: 72, edictRow: 8, edictHall: 18, wonder: 76, titan: 82, lesson1: 86, lesson2: 70, lesson3: 70, upLesson: 26 };

export const weightsOf = (level: BotLevel): Weights => (level >= 3 ? EXPERT : STANDARD);
