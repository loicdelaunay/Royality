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
}

const STANDARD: Weights = {
  save: 58, hoard: 74, quotaBase: 2, quotaSlope: 0.75, quotaLate: 0.25,
  recruit: 68, recruitNeed: 24, recruitIdle: 52, variety: 22, fallen: 66, fallenLevel: 4, fallenGear: 2,
  guildNeed: 72, guildIdle: 54, post: 76, postStep: 5, market: 74, market2: 56, forge: 70, inn: 60, inn2: 48,
  unique: 62, sanctum: 61, tower: 46, towerBurn: 6, towerPace: 0.167, towerScar: 0.8,
  palace2: 50, palace2Slope: 4.5, palace3: 40, palace3Slope: 3.5, palaceThin: 14,
  upPost: 62, upMarket: 57, upForge: 58, upSanctum: 56, upUnique: 52, upTower: 40, upGuildFull: 50, upGuild: 34,
  potions: 68, trinkets: 57, weapon1: 66, armor1: 65, weapon2: 59, armor2: 58, weapon3: 53, armor3: 52,
  book: 5400, hunt1: 100, hunt2: 150, hunt3: 300, huntOdds: 1.35, yield: 1, guard: 1.4, odds: 1.4, chest: 250,
};
const EXPERT: Weights = { ...STANDARD };

export const weightsOf = (level: BotLevel, _slot: number): Weights => (level >= 3 ? EXPERT : STANDARD);
