/** Constantes de règles, rassemblées ici pour l'équilibrage. */
const S = 10;
export const RULES = {
  /** Part de l'or gagné par un héros reversée à sa guilde quand il y repasse. */
  guildTax: 0.25,
  /** Les humains prélèvent plus. */
  humanTaxBonus: 1.12,
  /** Revenu elfe : or par minute et par tuile de forêt à moins de forestRadius d'un bâtiment, plafonné. */
  elfForestGold: 0.55, elfForestRadius: 5, elfForestCap: 195,
  /** Bâtiments elfes : régénération (PV/s) et amélioration spontanée possible. */
  elfRegen: 1.5,
  /** Les bâtiments elfes améliorés seuls : gratuit après ce délai si le palais le permet. */
  elfGrowTicks: 240 * S,
  dwarfPostMultiplier: 2,
  /** Morts-vivants : or par mort à moins de soulRadius d'un héros ou bâtiment à eux ; le puits l'augmente. */
  soulGold: 6, soulRadius: 9, soulWellBonus: 1.6,
  /** Chance qu'un ennemi tué par un mort-vivant se relève en squelette. */
  undeadRaiseChance: 0.15, undeadRaiseTicks: 35 * S,
  undeadLifesteal: 0.12,
  /** Collecteurs : par niveau de palais, seuil d'or pour déclencher un passage, capacité. */
  collectors: [2, 3, 4], collectorMinGold: 25, collectorCapacity: 260,
  builders: [2, 3, 4], guards: [2, 3, 5], guardRespawnTicks: 45 * S,
  /** Maisons : nombre par niveau de palais (+1 par tranche de 4 bâtiments), délai entre deux. */
  houses: [3, 6, 9], houseEveryTicks: 45 * S,
  caravanEveryTicks: 30 * S, caravanGoldPerTile: 1.8, caravanMinGold: 25,
  /** Résurrection : coût et durée. */
  resurrectCost: 0.6, resurrectPerLevel: 40, resurrectTicks: 35 * S,
  demolishRefund: 0.25,
  repairPerTick: 1.6, buildersMaxPerSite: 3, extraBuilderBonus: 0.5,
  flagMin: 50, flagStep: 50, flagMax: 5000, flagsPerPlayer: 12,
  exploreRadius: 3, defendRadius: 5, defendGoldPerSecond: 1.5,
  queueMax: 5,
  /** Distance d'un bâtiment à soi (bord à bord) pour construire, sauf comptoirs. */
  buildRange: 9,
  /** Raids de monstres vers le royaume le plus proche. */
  raidFirstTick: 270 * S, raidEveryTicks: 180 * S,
  monsterMul: { low: 0.6, normal: 1, high: 1.6 },
  /** Ferveur de siège : passé ce délai, les bâtiments des royaumes subissent +siegePerMinute par minute (plafonné) et se réparent d'autant moins. */
  siegeFrom: 13 * 60 * S, siegePerMinute: 0.08, siegeMax: 3,
  /** Mort subite : au-delà, tous les palais perdent des PV pour garantir une fin. */
  suddenDeathTick: 45 * 60 * S, suddenDeathDps: 4,
  innHealMul: 2, guildHealPerSecond: 0.05,
  corpseTicks: 30 * S,
  /** Objectifs disputés : premier vers 7 min 30, puis environ toutes les 7 min, un seul à la fois, 4 min pour le réussir. */
  questFirstTick: 450 * S, questEveryTicks: 420 * S, questJitterTicks: 60 * S, questLifeTicks: 240 * S,
  altarRadius: 2.8, altarTicks: 25 * S,
  /** Quête personnelle : remise à 2 min 30, avant le premier objectif disputé : l'armée la plus forte n'est pas la première servie. La suivante 8 min après une réussite ; deux au plus par partie. */
  royalFirstTick: 150 * S, royalEveryTicks: 480 * S, royalMax: 2,
  dropRadius: 1.1, dropReturnTicks: 90 * S,
  /** Expérience d'un héros qui aide : par PV rendu, et par protection ou élan donné à un allié. */
  healXp: 0.3, aidXp: 5,
  /** Temps laissé au joueur pour choisir une maîtrise. */
  masteryTicks: 60 * S,
  rebirthTicks: 240 * S, rebirthHp: 0.6,
  tyrantGoldPerMinute: 150,
} as const;

/** Multiplicateur de la ferveur de siège à un tick donné : 1 au début, puis croissant jusqu'à siegeMax. */
export const siegeFervor = (tick: number): number =>
  Math.min(RULES.siegeMax, 1 + Math.max(0, tick - RULES.siegeFrom) / (60 * S) * RULES.siegePerMinute);
