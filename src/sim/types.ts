/**
 * Contrat central de la simulation. Tout ce qui est dans `SimState` est du JSON pur (ni Map, ni classe, ni undefined
 * significatif), pour que l'instantané (snapshot) soit identique d'un appareil à l'autre.
 *
 * Positions en tuiles (réels), temps en ticks (10 par seconde). Centre de la tuile (tx, ty) : (tx + 0.5, ty + 0.5).
 */
import type { RngState } from './rng.ts';

export const TICKS_PER_SECOND = 10;
/** Un « tour » réseau regroupe ce nombre de ticks ; les ordres ne sont appliqués qu'en début de tour. */
export const TICKS_PER_TURN = 2;
export const MAX_PLAYERS = 6;
export const NEUTRAL = -1;

// ───────────────────────────── Identités ─────────────────────────────
export type RaceId = 'human' | 'elf' | 'dwarf' | 'undead';
export const RACES: readonly RaceId[] = ['human', 'elf', 'dwarf', 'undead'];
export type BiomeId = 'meadow' | 'snow' | 'desert' | 'swamp';
export const BIOMES: readonly BiomeId[] = ['meadow', 'snow', 'desert', 'swamp'];
/** 0..5 = joueur, -1 = neutre (monstres, tanières). */
export type Slot = number;
export type EntityId = number;

export type BuildingRole =
  | 'palace' | 'guild1' | 'guild2' | 'guild3' | 'guild4'
  | 'market' | 'forge' | 'inn' | 'tower' | 'sanctum'
  | 'post' | 'unique' | 'wonder' | 'house' | 'graveyard' | 'lair'
  /** Lieu neutre d'un objectif légendaire ou de campagne (autel, coffre) : ni production, ni raid. */
  | 'quest';
/** `${race}_${role}` pour les royaumes (ex. 'human_palace'), `lair_xxx` pour les tanières neutres. */
export type BuildingTypeId = string;
/** ex. 'human_knight', 'dwarf_collector', 'mon_wolf', 'sum_skeleton'. */
export type UnitTypeId = string;
export type SpellId = string;
export type ResearchId = string;
export type AbilityId = string;
/** Édit de l'arbre de recherche d'une race, ex. 'human_war2a' (content/doctrines.ts). */
export type DoctrineId = string;
/** Objet légendaire, ex. 'crown_storm' (content/items.ts). */
export type ItemId = string;
/** Mission de campagne, ex. 'm01' (src/sim/scenario). */
export type ScenarioId = string;

// ───────────────────────────── Configuration ─────────────────────────────
export type BotLevel = 0 | 1 | 2 | 3 | 4; // Paisible, Facile, Normal, Difficile, Tyran
export type BotTemperament = 'aggressive' | 'balanced' | 'economic';
export interface BotConfig { level: BotLevel; temperament: BotTemperament }

export interface PlayerConfig {
  slot: Slot;
  name: string;
  race: RaceId;
  /** Index dans PLAYER_COLORS (src/sim/content/colors.ts). */
  color: number;
  /** 0..5. Même numéro = alliés. */
  team: number;
  /** Index dans MapData.starts. Unique par joueur. */
  start: number;
  bot: BotConfig | null; // null = humain
}

export type MapSize = 'small' | 'medium' | 'large'; // 64 / 96 / 128
export type MapSpec =
  | { kind: 'fixed'; id: string }
  | { kind: 'random'; seed: number; biome: BiomeId; size: MapSize; players: number }
  | { kind: 'scenario'; id: ScenarioId };

export interface MatchOptions {
  startGold: number;             // 1000 / 1500 / 3000
  monsters: 'low' | 'normal' | 'high';
  fog: boolean;                  // false = carte révélée
  /** Objectifs et objets légendaires. Absent = oui. */
  legends?: boolean;
}
/** Réglage de campagne, choisi avant la mission. */
export type CampaignDifficulty = 'story' | 'normal' | 'heroic';
export interface ScenarioConfig {
  id: ScenarioId;
  difficulty: CampaignDifficulty;
  /** Objet du reliquaire emporté dans la mission, ou null. */
  relic: ItemId | null;
}
export interface MatchConfig {
  seed: number;
  map: MapSpec;
  players: PlayerConfig[];       // 2..6, `slot` = index dans ce tableau
  options: MatchOptions;
  /** Mission de campagne (solo) : objectifs, déclencheurs et victoire propres. */
  scenario?: ScenarioConfig;
}

// ───────────────────────────── Carte ─────────────────────────────
export const Terrain = {
  Grass: 0,      // sol de base du biome (prairie, neige, sable, boue)
  Dirt: 1,       // terre battue, constructible
  Road: 2,       // chemin : vitesse x1.25, constructible
  Water: 3,      // infranchissable
  Rock: 4,       // montagne : infranchissable
  Forest: 5,     // infranchissable, non constructible, compte pour le revenu elfe
  Ford: 6,       // gué / pont : franchissable, NON constructible
} as const;
export type TerrainCode = (typeof Terrain)[keyof typeof Terrain];

export interface Point { x: number; y: number }
export interface LairSpawn { x: number; y: number; type: BuildingTypeId; tier: 1 | 2 | 3 }
/** Résultat pur et déterministe de la génération ; sert aussi à l'aperçu du salon. */
export interface MapData {
  id: string;                    // id de carte fixe, ou 'random'
  w: number; h: number;
  biome: BiomeId;
  seed: number;                  // pour le décor visuel
  terrain: Uint8Array;           // w*h, codes Terrain
  starts: Point[];               // tuile du CENTRE du palais (palais 4x4 posé en x-2..x+1)
  deposits: Point[];             // coin haut-gauche d'un emplacement 2x2 de gisement
  lairs: LairSpawn[];            // coin haut-gauche de la tanière
}

// ───────────────────────────── Bâtiments ─────────────────────────────
export interface QueueItem {
  kind: 'recruit' | 'research' | 'upgrade' | 'resurrect';
  /** UnitTypeId, ResearchId, '' pour upgrade, id du héros mort (string) pour resurrect. */
  what: string;
  ticksLeft: number;
  ticksTotal: number;
  paid: number;                  // remboursé si annulé
}
export interface Building {
  id: EntityId;
  type: BuildingTypeId;
  owner: Slot;
  x: number; y: number;          // tuile haut-gauche
  hp: number;
  level: number;                 // 1..maxLevel ; 1 dès la pose
  /** 0..1 ; < 1 = en chantier (hp proportionnels). */
  progress: number;
  /** Or imposable en attente d'un collecteur. */
  gold: number;
  queue: QueueItem[];
  /** Ticks restants avant la prochaine attaque (tours, palais). */
  cooldown: number;
  /** Dernier tick où le bâtiment a pris des dégâts (-9999 si jamais). */
  hurtAt: number;
  /** Compteurs propres au rôle (apparition de monstres, impôts, caravanes...). */
  timer: number;
  timer2: number;
  /** Tick de création, utile au rendu (animation livre pop-up). */
  bornAt: number;
  /** Index du gisement pour un comptoir, tier pour une tanière, sinon -1. */
  ref: number;
}

// ───────────────────────────── Unités ─────────────────────────────
export type EffectKind =
  | 'stun' | 'root' | 'slow' | 'haste' | 'shield' | 'regen' | 'dot'
  | 'bless' | 'curse' | 'rage' | 'fear' | 'cloak';
export interface StatusEffect { kind: EffectKind; mag: number; until: number; src: Slot }

/** Ce que l'unité est en train de faire ; sert aussi à l'UI (« Poursuit la prime ») et aux bulles. */
export type Activity =
  | 'idle' | 'wander' | 'travel'
  | 'fight' | 'hunt' | 'raid' | 'flee'
  | 'flagAttack' | 'flagExplore' | 'flagDefend' | 'explore' | 'defendHome'
  | 'rest' | 'buyPotion' | 'buyGear' | 'goHome' | 'loot'
  | 'collect' | 'deliver' | 'build' | 'repair' | 'guard' | 'follow';

export interface Unit {
  id: EntityId;
  type: UnitTypeId;
  owner: Slot;
  x: number; y: number;
  /** Position au tick précédent, pour l'interpolation du rendu. */
  px: number; py: number;
  /** Direction horizontale à l'écran : -1 gauche, 1 droite (axe écran = x - y). */
  face: number;
  hp: number;
  maxHp: number;
  activity: Activity;
  /** Cible d'attaque ou de l'activité (unité, bâtiment ou drapeau), 0 = aucune. */
  target: EntityId;
  /** Destination courante, -1 si aucune. */
  dx: number; dy: number;
  /** Chemin restant en indices de tuile (y*w+x), consommé depuis la fin (pop). */
  path: number[];
  cooldown: number;              // ticks avant prochaine attaque
  thinkAt: number;               // tick de la prochaine décision
  effects: StatusEffect[];
  /** Bâtiment d'attache : guilde du héros, tanière du monstre, palais du collecteur... 0 = aucun. */
  home: EntityId;
  /** > 0 : à l'intérieur de ce bâtiment (invisible, intouchable). */
  inside: EntityId;
  /** Or transporté (bourse du héros, sacoche du collecteur). */
  gold: number;
  /** Tick d'expiration (invocations), 0 = permanent. */
  expireAt: number;
  hurtAt: number;
  /** Présent uniquement pour les héros. */
  hero: HeroData | null;
}

export interface HeroData {
  name: string;                  // nom propre généré
  level: number;                 // 1..10
  xp: number;
  weapon: number;                // 0..3 paliers achetés à la forge
  armor: number;                 // 0..3
  potions: number;               // 0..3
  trinket: number;               // 0/1 amulette du marché
  kills: number;
  /** Tirage individuel autour des traits de sa classe, 0..100. */
  greed: number; courage: number; curiosity: number; loyalty: number;
  /** Ticks de recharge par capacité, même ordre que UnitDef.abilities. */
  abilityCd: number[];
  /** Or gagné depuis le dernier passage à la guilde (sert à l'impôt de guilde). */
  untaxed: number;
  /** Objet légendaire porté, ou null. Un seul par héros. */
  item: ItemId | null;
  /** Recharges des capacités venues d'un objet ou d'un édit : [capacité, ticks restants]. */
  extraCd: [AbilityId, number][];
  mastery: AbilityId | null;     // compétence choisie au niveau de maîtrise
  masteryBy: number;             // tick où il choisira lui-même ; 0 = choix pas encore ouvert
}

export interface DeadHero {
  id: EntityId; type: UnitTypeId; hero: HeroData; gold: number; diedAt: number;
}

// ───────────────────────────── Légendes : objets, objectifs disputés, quêtes ─────────────────────────────
/** Objet à terre : le premier héros qui passe dessus le ramasse, ami ou ennemi. Sans preneur, il retourne à `last`. */
export interface Drop {
  id: EntityId; item: ItemId; x: number; y: number; at: number;
  /** Dernier royaume propriétaire, -1 si aucun. */
  last: Slot;
}
/** `altar` : occuper l'autel ; `beast` : abattre un monstre légendaire ; `chest` : forcer un coffre maudit qui se défend. */
export type QuestKind = 'altar' | 'beast' | 'chest';
/** Objectif disputé, visible de tous sur la carte. Le royaume qui le réussit gagne `item`. */
export interface Quest {
  id: EntityId; kind: QuestKind; item: ItemId;
  x: number; y: number;
  /** Bâtiment (autel, coffre) ou unité (bête) à viser. */
  target: EntityId;
  bornAt: number; until: number;
  /** Par joueur : ticks d'occupation (altar) ou dégâts infligés (beast, chest). */
  score: number[];
}
export type RoyalQuestKind = 'slay' | 'raze' | 'mentor' | 'wealth' | 'posts' | 'bounties';
/** Quête personnelle d'un royaume. `base` = valeur du compteur à la remise de la quête. */
export interface RoyalQuest { kind: RoyalQuestKind; need: number; base: number; bornAt: number; item: ItemId }

// ───────────────────────────── Campagne ─────────────────────────────
export type ObjectiveStatus = 'hidden' | 'active' | 'done' | 'failed';
export interface ObjectiveState {
  id: string;
  /** Principal : la mission échoue s'il échoue. Secondaire : une étoile. */
  main: boolean;
  status: ObjectiveStatus;
  have: number; need: number;
  /** Tick limite, 0 = aucun. */
  until: number;
  /** Repère sur la carte (-1 = aucun) ; suit `target` si non nul. */
  x: number; y: number; target: EntityId;
}
export interface ScenarioState {
  id: ScenarioId;
  objectives: ObjectiveState[];
  /** Déclencheurs déjà tirés (index dans la définition de la mission). */
  fired: number[];
  /** Compteurs libres de la mission. */
  vars: Record<string, number>;
  /** Entités nommées par la mission : 'notary', 'boss'... */
  actors: Record<string, EntityId>;
  /** Ce que la mission interdit de construire ou de recruter. */
  banned: string[];
}

// ───────────────────────────── Primes (drapeaux) ─────────────────────────────
export type FlagKind = 'attack' | 'explore' | 'defend';
export interface Flag {
  id: EntityId;
  owner: Slot;
  kind: FlagKind;
  x: number; y: number;          // suit la cible si target != 0
  target: EntityId;              // attack/defend : unité ou bâtiment ; 0 = position libre
  gold: number;                  // prime restante (déjà prélevée au trésor)
  bornAt: number;
  /** Contributions [idHéros, points] pour partager la prime. */
  shares: [EntityId, number][];
}

// ───────────────────────────── Projectiles et zones ─────────────────────────────
export type ProjectileKind = 'arrow' | 'bolt' | 'fireball' | 'cannonball' | 'magic' | 'leaf' | 'bone' | 'rune';
export interface Projectile {
  id: EntityId; kind: ProjectileKind; owner: Slot;
  src: EntityId; dst: EntityId;
  x: number; y: number;          // origine
  tx: number; ty: number;        // point visé
  firedAt: number; hitsAt: number;
  damage: number; dmgType: DamageType; splash: number; // rayon, 0 = cible seule
}
export type ZoneKind = 'plague' | 'heal' | 'thorns' | 'fog' | 'sanctify' | 'quake';
export interface Zone {
  id: EntityId; kind: ZoneKind; owner: Slot;
  x: number; y: number; radius: number; mag: number; bornAt: number; until: number;
}

// ───────────────────────────── Joueurs ─────────────────────────────
export interface PlayerStats {
  goldEarned: number; goldSpent: number; heroesRecruited: number; heroesLost: number;
  unitsKilled: number; buildingsBuilt: number; buildingsLost: number; buildingsRazed: number;
  flagsPaid: number; spellsCast: number;
  /** Échantillon toutes les 30 s pour le graphique de fin : [or total, puissance]. */
  timeline: [number, number][];
}
export interface PlayerState {
  slot: Slot;
  name: string; race: RaceId; color: number; team: number;
  bot: BotConfig | null;
  /** Mémoire JSON libre du bot (src/bot). */
  botMemory: Record<string, unknown>;
  gold: number;
  alive: boolean;
  eliminatedAt: number;          // -1 si vivant
  palace: EntityId;
  /** Recherches terminées. */
  research: ResearchId[];
  /** Édits proclamés, dans l'ordre. */
  doctrines: DoctrineId[];
  /** Édit en préparation (un seul à la fois). */
  edict: { id: DoctrineId; ticksLeft: number; ticksTotal: number; paid: number } | null;
  /** Objets légendaires au trésor, pas encore confiés à un héros. */
  relics: ItemId[];
  royalQuest: RoyalQuest | null;
  /** Quêtes personnelles déjà réussies, et tick où la prochaine sera remise. */
  royalsDone: number; royalAt: number;
  /** Tick à partir duquel chaque sort est de nouveau disponible. */
  spellReady: Record<SpellId, number>;
  dead: DeadHero[];
  stats: PlayerStats;
}

// ───────────────────────────── État complet ─────────────────────────────
export interface SimState {
  version: number;
  tick: number;
  nextId: number;
  rng: RngState;
  config: MatchConfig;
  players: PlayerState[];
  buildings: Building[];         // ordre d'id croissant, toujours
  units: Unit[];                 // ordre d'id croissant, toujours
  flags: Flag[];
  projectiles: Projectile[];
  zones: Zone[];
  drops: Drop[];
  quests: Quest[];
  /** Tick du prochain objectif disputé, 0 = jamais. */
  nextQuestAt: number;
  /** Objets déjà apparus dans la partie : jamais deux fois le même. */
  itemsSeen: ItemId[];
  /** Présent en campagne seulement. */
  scenario: ScenarioState | null;
  /** Cadavres récents (relevés par les morts-vivants), purgés après 30 s. */
  corpses: { x: number; y: number; at: number; type: UnitTypeId }[];
  /** 0 = inexploré, 1 = exploré ; un tableau RLE par équipe : [valeur, longueur, ...]. */
  explored: Record<number, number[]>;
  /** Équipe gagnante, -1 tant que la partie continue, -2 si match nul. */
  winner: number;
}

// ───────────────────────────── Ordres ─────────────────────────────
export type Command =
  | { t: 'build'; type: BuildingTypeId; x: number; y: number }
  | { t: 'demolish'; id: EntityId }                    // annule un chantier (remboursé) ou démolit (25 %)
  | { t: 'upgrade'; id: EntityId }
  | { t: 'recruit'; id: EntityId }                     // dans une guilde : recrute son héros
  | { t: 'research'; id: EntityId; what: ResearchId }
  | { t: 'cancel'; id: EntityId; index: number }       // annule un élément de file
  | { t: 'resurrect'; hero: EntityId }
  | { t: 'cast'; spell: SpellId; x: number; y: number; target: EntityId } // target 0 si sort de zone
  | { t: 'flag'; kind: FlagKind; x: number; y: number; target: EntityId; gold: number }
  | { t: 'flagAdd'; id: EntityId; gold: number }
  | { t: 'flagRemove'; id: EntityId }                  // rembourse le reste, moins la part déjà gagnée par les attaquants
  | { t: 'gift'; to: Slot; gold: number }              // allié uniquement
  | { t: 'edict'; id: DoctrineId }                     // lance la préparation d'un édit
  | { t: 'edictCancel' }                               // rembourse
  | { t: 'mastery'; hero: EntityId; pick: AbilityId } // une des deux maîtrises de sa classe
  | { t: 'giveItem'; item: ItemId; hero: EntityId }    // du trésor vers un héros ; son objet précédent revient au trésor
  | { t: 'ping'; x: number; y: number }
  | { t: 'surrender' }
  /** Ordres système, émis par l'hôte : confie un royaume à l'IA ou le rend à son joueur. */
  | { t: 'setBot'; bot: BotConfig | null };

export interface PlayerCommand { slot: Slot; cmd: Command }
export interface Turn { n: number; cmds: PlayerCommand[] }

// ───────────────────────────── Événements (sim → rendu / UI / audio) ─────────────────────────────
export type AlertKind =
  | 'palaceAttacked' | 'buildingAttacked' | 'heroDied' | 'collectorKilled' | 'flagDone'
  | 'buildDone' | 'upgradeDone' | 'recruitDone' | 'researchDone' | 'resurrectDone'
  | 'monsterRaid' | 'enemySighted' | 'allyAttacked' | 'gift' | 'notEnoughGold'
  | 'edictDone' | 'itemGained' | 'itemDropped' | 'questStarted' | 'questLost' | 'titanRisen';
export type SpeechKind =
  | 'recruited' | 'flagAccept' | 'flagRefuse' | 'flee' | 'kill' | 'levelUp' | 'shop' | 'rest'
  | 'idle' | 'raid' | 'explore' | 'resurrected' | 'defend' | 'item';

export type SimEvent =
  | { t: 'attack'; src: EntityId; dst: EntityId; ranged: boolean }
  | { t: 'hit'; dst: EntityId; dmg: number; x: number; y: number; dmgType: DamageType; owner: Slot }
  | { t: 'heal'; dst: EntityId; amount: number }
  | { t: 'projectile'; id: EntityId }
  | { t: 'ability'; src: EntityId; ability: AbilityId; x: number; y: number; radius: number }
  | { t: 'spell'; slot: Slot; spell: SpellId; x: number; y: number; radius: number }
  | { t: 'unitDied'; id: EntityId; type: UnitTypeId; owner: Slot; x: number; y: number; face: number; killer: Slot }
  | { t: 'unitSpawned'; id: EntityId; type: UnitTypeId; owner: Slot }
  | { t: 'buildingPlaced'; id: EntityId; type: BuildingTypeId; owner: Slot }
  | { t: 'buildingDone'; id: EntityId; type: BuildingTypeId; owner: Slot }
  | { t: 'buildingUpgraded'; id: EntityId; type: BuildingTypeId; owner: Slot; level: number }
  | { t: 'buildingDestroyed'; id: EntityId; type: BuildingTypeId; owner: Slot; x: number; y: number; level: number; killer: Slot }
  | { t: 'gold'; slot: Slot; amount: number; x: number; y: number }          // pièces qui volent
  | { t: 'levelUp'; id: EntityId; level: number }
  | { t: 'speech'; id: EntityId; kind: SpeechKind; n: number }               // n = tirage pour choisir la réplique
  | { t: 'flagPlaced'; id: EntityId; slot: Slot }
  | { t: 'flagDone'; id: EntityId; slot: Slot; kind: FlagKind; x: number; y: number; paid: number }
  | { t: 'alert'; slot: Slot; kind: AlertKind; x: number; y: number; ref: string }
  | { t: 'ping'; slot: Slot; x: number; y: number }
  | { t: 'gift'; from: Slot; to: Slot; gold: number }
  | { t: 'rejected'; slot: Slot; reason: RejectReason }
  | { t: 'edictDone'; slot: Slot; id: DoctrineId }
  | { t: 'itemGained'; slot: Slot; item: ItemId; x: number; y: number }      // arrive au trésor
  | { t: 'masteryReady'; id: EntityId } | { t: 'mastered'; id: EntityId; ability: AbilityId }
  | { t: 'itemGiven'; slot: Slot; item: ItemId; hero: EntityId }             // confié ou ramassé
  | { t: 'itemDropped'; id: EntityId; item: ItemId; x: number; y: number }
  | { t: 'itemReturned'; slot: Slot; item: ItemId; x: number; y: number }    // personne ne l'a ramassé
  | { t: 'rebirth'; id: EntityId; x: number; y: number }                      // plume du phénix
  | { t: 'questStarted'; id: EntityId; kind: QuestKind; x: number; y: number }
  | { t: 'questEnded'; id: EntityId; slot: Slot; item: ItemId; x: number; y: number } // slot -1 = expiré
  | { t: 'dialog'; key: string }                                              // campagne : 'm01.intro' (content/campaign)
  | { t: 'objective'; id: string; status: ObjectiveStatus }
  | { t: 'eliminated'; slot: Slot; by: Slot }
  | { t: 'victory'; team: number };

export type RejectReason =
  | 'gold' | 'placement' | 'requirement' | 'limit' | 'queueFull' | 'cooldown' | 'target' | 'fog' | 'invalid';

// ───────────────────────────── Définitions de contenu ─────────────────────────────
export type DamageType = 'blade' | 'pierce' | 'blunt' | 'magic' | 'siege';

export interface AttackDef {
  min: number; max: number;
  type: DamageType;
  range: number;                 // en tuiles, 1.2 = corps à corps
  cooldown: number;              // ticks
  projectile?: ProjectileKind;
  splash?: number;
  /** Multiplicateur contre les bâtiments (défaut 0.5 ; siège et géants plus). */
  vsBuilding?: number;
}

export interface BuildingDef {
  id: BuildingTypeId;
  race: RaceId | null;
  role: BuildingRole;
  size: number;                  // carré size x size
  cost: number;
  buildTicks: number;
  /** Par niveau : index 0 = niveau 1. La longueur donne maxLevel. */
  hp: number[];
  armor: number;
  sight: number;
  /** Coût et durée d'amélioration vers le niveau i+2 (longueur = maxLevel - 1). */
  upgrades: { cost: number; ticks: number; palace: number }[];
  /** Niveau de palais requis pour construire. */
  palace: number;
  limit: number;                 // nombre max par joueur, 0 = illimité
  playerBuilt: boolean;          // false : palais, maison, cimetière, tanière
  summit?: true;                 // exige un sommet de l'arbre de recherche
  attack?: AttackDef[];          // par niveau
  recruits?: UnitTypeId;         // guildes
  /** Nombre max de héros par guilde, par niveau. */
  capacity?: number[];
  /** Or imposable généré spontanément, par minute et par niveau. */
  income?: number[];
  research?: ResearchId[];
}

/** Ce qu'un édit ou un objet modifie. Clés et sens : content/mods.ts. */
export interface Mod {
  k: ModKey;
  /** Fraction (+0.2 = +20 %) ou valeur ajoutée, selon la clé (ADDITIVE_MODS). */
  v: number;
  /** Classes d'unités ou rôles de bâtiments concernés ; absent = tous. */
  who?: readonly string[];
  /** Pour k = 'ability' : capacité apprise. */
  ability?: AbilityId;
}
export type ModKey =
  // Économie
  | 'tax' | 'income' | 'caravan' | 'forest' | 'soul' | 'shopPrice' | 'heroGold' | 'goldPerMinute'
  | 'buildCost' | 'buildTime' | 'recruitCost' | 'recruitTime' | 'houses' | 'collectors' | 'grow'
  // Héros
  | 'hp' | 'dmg' | 'armor' | 'resist' | 'speed' | 'haste' | 'range' | 'vsBuilding' | 'lifesteal' | 'regen' | 'xp' | 'startLevel' | 'capacity' | 'flagPull' | 'ability'
  // Bâtiments et gardes
  | 'guards' | 'towerDmg' | 'towerRange' | 'buildingHp' | 'repair'
  // Sorts et outre-tombe
  | 'spellCost' | 'spellCooldown' | 'spellPower' | 'spellRadius' | 'summonTime' | 'resCost' | 'resTime' | 'raise';

export type DoctrineBranch = 'wealth' | 'war' | 'lore';
export interface DoctrineDef {
  id: DoctrineId; race: RaceId; branch: DoctrineBranch;
  row: 1 | 2 | 3;
  /** Rang 2 : 'a' OU 'b', jamais les deux. Rang 3 : un seul des trois sommets de l'arbre. */
  alt: 'a' | 'b' | null;
  cost: number; ticks: number; palace: number;
  mods: readonly Mod[];
}
export interface ItemDef {
  id: ItemId;
  /** Capacité spéciale donnée au porteur ; null si elle est passive. */
  ability: AbilityId | null;
  passive: 'rebirth' | null;
  mods: readonly Mod[];
}

export interface AbilityDef {
  id: AbilityId;
  minLevel: number;
  cooldown: number;              // ticks
  range: number;
  /** Quand la déclencher. */
  trigger: 'enemyInRange' | 'enemyCluster' | 'allyHurt' | 'selfHurt' | 'engage' | 'corpseNear' | 'enemyBuilding';
  effect:
    | { k: 'damage'; amount: number; radius: number; type: DamageType }
    | { k: 'heal'; amount: number; radius: number }
    | { k: 'status'; status: EffectKind; mag: number; ticks: number; radius: number; on: 'enemy' | 'ally' | 'self' }
    | { k: 'summon'; unit: UnitTypeId; count: number; ticks: number }
    | { k: 'charge'; amount: number; stun: number }
    | { k: 'drain'; amount: number }
    | { k: 'steal'; gold: number }   // l'or du royaume adverse ; la moitié dans les poches d'un monstre
    | { k: 'blink'; range: number }; // vers les siens, à cette distance au plus
  /** Effets de plus, sur la même cible et au même endroit. */
  also?: readonly AbilityDef['effect'][];
}

export interface UnitDef {
  id: UnitTypeId;
  race: RaceId | null;
  role: 'hero' | 'collector' | 'builder' | 'caravan' | 'guard' | 'monster' | 'summon' | 'npc';
  hp: number;
  attack: AttackDef | null;
  speed: number;                 // tuiles par seconde
  armor: number;                 // réduction : dmg * 100 / (100 + armor * 6)
  resist: number;                // idem pour 'magic'
  sight: number;
  radius: number;                // encombrement (0.3 humain, 0.8 géant)
  abilities: AbilityId[];
  titan?: true;                  // colosse : héros sans boutique, sans objet et sans résurrection
  // Héros
  cost?: number;
  recruitTicks?: number;
  traits?: { greed: number; courage: number; curiosity: number; loyalty: number };
  /** Gains par niveau, en fraction (0.12 = +12 % PV et dégâts). */
  growth?: number;
  // Monstres et butin
  xp: number;
  bounty: number;                // or gagné par le tueur
}

export interface SpellDef {
  id: SpellId;
  race: RaceId;
  cost: number;
  cooldown: number;              // ticks
  sanctum: number;               // niveau de sanctuaire requis (0 = dès le palais)
  /** 'area' = clic au sol, 'unit' = unité, 'building' = bâtiment, 'none' = immédiat. */
  aim: 'area' | 'unit' | 'building' | 'none';
  /** Filtre de cible pour unit/building. */
  side: 'ally' | 'enemy' | 'any';
  radius: number;
  effect:
    | { k: 'damage'; amount: number; type: DamageType; vsBuilding: number }
    | { k: 'heal'; amount: number }
    | { k: 'status'; status: EffectKind; mag: number; ticks: number; on: 'enemy' | 'ally' }
    | { k: 'zone'; zone: ZoneKind; mag: number; ticks: number }
    | { k: 'reveal'; ticks: number }
    | { k: 'summon'; unit: UnitTypeId; count: number; ticks: number }
    | { k: 'raise'; unit: UnitTypeId; max: number; ticks: number }
    | { k: 'recall' }                                  // rappelle les héros de la zone au palais
    | { k: 'repair'; amount: number };
}

export interface ResearchDef {
  id: ResearchId;
  role: BuildingRole;            // bâtiment où elle se fait
  level: number;                 // niveau minimum de ce bâtiment
  cost: number;
  ticks: number;
  requires?: ResearchId; unit?: UnitTypeId; ability?: AbilityId; // leçon de guilde : classe, compétence apprise
}
