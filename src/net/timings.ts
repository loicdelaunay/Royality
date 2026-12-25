/** Durées du réseau, regroupées pour que les tests puissent les raccourcir. En millisecondes. */
import { TICKS_PER_SECOND, TICKS_PER_TURN } from '../sim/types.ts';

export interface NetTimings {
  /** Durée d'un tour à vitesse 1. */
  turnMs: number;
  /** Attente maximale des joueurs qui chargent encore, au début de la partie. */
  readyMs: number;
  statusMs: number;
  pingMs: number;
  /** Sans nouvelles d'un joueur : il est considéré comme muet. */
  muteMs: number;
  /** Absence avant la pause automatique, puis avant que l'IA ne prenne le relais. */
  autoPauseMs: number;
  takeoverMs: number;
  /** Hôte injoignable avant une élection sans serveur. */
  hostLostMs: number;
  /** Durée de collecte des réponses au nouvel hôte. */
  electMs: number;
  /** Isolé de tous : attente avant de continuer seul contre l'IA. */
  isolatedMs: number;
  /** Relance d'une demande d'instantané vers un autre joueur. */
  snapRetryMs: number;
  /** Écart minimal entre deux instantanés pour un même joueur. */
  snapCooldownMs: number;
  /** Message non acquitté : nouvel envoi. */
  resendMs: number;
  /** Serveur : battement et silence maximal. */
  serverPingMs: number; serverSilentMs: number;
  connectMs: number;
  /** Premier délai de reconnexion, doublé à chaque échec jusqu'au plafond. */
  backoffMs: number; backoffMaxMs: number;
}
export const TIMINGS: NetTimings = {
  turnMs: TICKS_PER_TURN * 1000 / TICKS_PER_SECOND,
  readyMs: 25_000, statusMs: 1000, pingMs: 2000, muteMs: 5000, autoPauseMs: 3000, takeoverMs: 15_000,
  hostLostMs: 5000, electMs: 1500, isolatedMs: 90_000, snapRetryMs: 6000, snapCooldownMs: 8000, resendMs: 2500,
  serverPingMs: 4000, serverSilentMs: 10_000, connectMs: 10_000, backoffMs: 400, backoffMaxMs: 8000,
};
