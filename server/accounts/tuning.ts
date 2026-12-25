/** Réglages internes des comptes. Seuls les tests en changent : l'exploitant ne règle que ce que lit server/config.ts. */
export interface Rate { /** Jetons rendus par seconde. */ readonly rate: number; /** Réserve. */ readonly burst: number }
/** Ce que les requêtes en cours peuvent occuper à la fois. */
export interface Room { readonly perNet: number; readonly total: number }

export interface Tuning {
  /** Coût de scrypt : N = 2^logN. */
  logN: number; r: number; p: number;
  /** Calculs menés de front, demandes en attente au total et par réseau. */
  hashAtOnce: number; hashQueue: number; hashQueuePerNet: number;
  /** Toutes les requêtes d'un réseau. */
  calls: Rate;
  /** Calculs de mot de passe demandés par un réseau, justes ou faux. */
  work: Rate;
  /** Essais ratés d'un réseau, tous comptes confondus. */
  fails: Rate;
  /** Essais ratés d'un réseau sur un même compte. */
  pair: Rate;
  /** Idem, quand ce compte est attaqué de partout : chaque réseau garde quelques essais, personne n'est donc jamais exclu. */
  pairHot: Rate;
  /** Essais ratés sur un compte, tous réseaux confondus ; à sec, il est « attaqué ». Ne bloque rien par lui-même. */
  aimed: Rate;
  /** Comptes créés par un réseau : une classe entière d'un coup, puis au compte-gouttes. */
  births: Rate;
  /** Écritures de rangements par compte. */
  writes: Rate;
  /** Délais pour recevoir le corps d'une requête. */
  authBodyMs: number; boxBodyMs: number;
  /** Requêtes d'authentification menées de front, en nombre. */
  authRoom: Room;
  /** Rangements en cours d'envoi ou de lecture, en octets. */
  boxRoom: Room;
  /** Durée d'une requête, de son arrivée à la fin de sa réponse. Au-delà, elle est coupée. */
  requestMs: number;
  sessionDays: number; sessionsPerAccount: number; idleDays: number;
  /** Part de DATA_MAX_MB ouverte aux parties en cours ; le reste est gardé pour la progression. */
  saveShare: number;
}

export const DEFAULT_TUNING: Tuning = {
  logN: 15, r: 8, p: 3,
  hashAtOnce: 2, hashQueue: 96, hashQueuePerNet: 36,
  calls: { rate: 10, burst: 300 },
  work: { rate: 1 / 2, burst: 90 },
  fails: { rate: 1 / 20, burst: 60 },
  pair: { rate: 1 / 60, burst: 10 },
  pairHot: { rate: 1 / 1800, burst: 4 },
  aimed: { rate: 1 / 180, burst: 40 },
  births: { rate: 1 / 600, burst: 40 },
  writes: { rate: 1 / 2, burst: 40 },
  authBodyMs: 10_000, boxBodyMs: 40_000,
  authRoom: { perNet: 64, total: 500 },
  boxRoom: { perNet: 16 * 1024 * 1024, total: 48 * 1024 * 1024 },
  requestMs: 120_000,
  sessionDays: 180, sessionsPerAccount: 20, idleDays: 730,
  saveShare: 0.8,
};

export interface AccountsConfig {
  dataDir: string;
  maxAccounts: number;
  dataMaxBytes: number;
  tuning: Tuning;
}
