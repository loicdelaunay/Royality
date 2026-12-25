/** Réglages de campagne : ce que Conte, Normal et Héroïque changent. */
import type { BotLevel, CampaignDifficulty } from '../types.ts';

interface Tuning {
  /** Écart de PV et de dégâts de tous les ennemis (monstres, royaumes adverses, leurs murs et leurs tours). */
  foe: number;
  /** Niveaux d'IA en plus ou en moins pour les adversaires. */
  bots: number;
  gold: number;
  /** Délais : plus long, plus facile. */
  time: number;
  /** Taille des bandes : en Héroïque, moins nombreuses mais bien plus coriaces. */
  crowd: number;
}
const TUNING: Record<CampaignDifficulty, Tuning> = {
  story: { foe: -0.25, bots: -1, gold: 1.3, time: 1.25, crowd: 1 },
  normal: { foe: 0, bots: 0, gold: 1, time: 1, crowd: 1 },
  heroic: { foe: 0.3, bots: 1, gold: 0.95, time: 0.95, crowd: 0.72 },
};
export const foeMod = (d: CampaignDifficulty): number => TUNING[d].foe;
export const purse = (d: CampaignDifficulty, gold: number): number => Math.round((gold * TUNING[d].gold) / 50) * 50;
export const clock = (d: CampaignDifficulty, ticks: number): number => Math.round((ticks * TUNING[d].time) / 10) * 10;
export const crowd = (d: CampaignDifficulty, n: number): number => Math.max(1, Math.round(n * TUNING[d].crowd));
/** Tyran exclu : en campagne, aucune IA ne triche. */
export const rank = (d: CampaignDifficulty, level: BotLevel): BotLevel => Math.max(0, Math.min(3, level + TUNING[d].bots)) as BotLevel;
