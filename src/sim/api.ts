/**
 * API publique de la simulation, utilisée par le rendu, l'UI, les bots, le réseau et les tests.
 * L'implémentation est dans sim.ts. Aucune dépendance au DOM ni à l'horloge.
 */
import type {
  Building, BuildingDef, BuildingTypeId, Command, EntityId, Flag, MapData, MatchConfig, PlayerCommand, PlayerState, RejectReason,
  ResearchId, SimEvent, SimState, Slot, SpellId, Unit, UnitDef,
} from './types.ts';

export type Verdict = { ok: true } | { ok: false; reason: RejectReason; detail?: string };

export interface ISim {
  /** État sérialisable. En LECTURE SEULE hors de src/sim. */
  readonly state: SimState;
  readonly map: MapData;

  /** Avance d'un tick. Les ordres sont validés et appliqués au début du tick. */
  step(cmds: readonly PlayerCommand[]): void;
  /** Rend et vide les événements accumulés depuis le dernier appel. */
  drainEvents(): SimEvent[];

  /** Empreinte 32 bits de l'état de jeu (détection de désynchronisation). */
  hash(): number;
  /** Instantané JSON (chaîne). `createSimFromSnapshot` le restaure à l'identique. */
  snapshot(): string;

  // Accès rapides (index interne, O(1))
  building(id: EntityId): Building | undefined;
  unit(id: EntityId): Unit | undefined;
  flag(id: EntityId): Flag | undefined;
  player(slot: Slot): PlayerState;
  buildingDef(b: Building): BuildingDef;
  unitDef(u: Unit): UnitDef;
  /** Bâtiment occupant la tuile, ou undefined. */
  buildingAt(tx: number, ty: number): Building | undefined;
  isAlly(a: Slot, b: Slot): boolean;

  /** Visibilité de l'équipe : 0 inexploré, 1 exploré, 2 visible. w*h. Ne pas modifier. */
  visibility(team: number): Uint8Array;
  /** Incrémenté à chaque recalcul de visibilité (pour ne remettre à jour la texture que si besoin). */
  readonly visibilityVersion: number;
  isVisible(team: number, x: number, y: number): boolean;

  /** Or rendu si l'on retire cette prime : les héros qui ont entamé la cible gardent leur part. */
  flagRefund(id: EntityId): number;
  /** Or que rendrait la démolition de ce bâtiment ou l'annulation de ce chantier. */
  demolishRefund(id: EntityId): number;

  // Règles interrogées par l'UI et les bots (mêmes fonctions que la validation des ordres)
  canBuild(slot: Slot, type: BuildingTypeId): Verdict;                      // or, prérequis, limite
  canPlace(slot: Slot, type: BuildingTypeId, x: number, y: number): Verdict; // emplacement seul
  canUpgrade(slot: Slot, id: EntityId): Verdict;
  canRecruit(slot: Slot, id: EntityId): Verdict;
  canResearch(slot: Slot, id: EntityId, what: ResearchId): Verdict;
  canCast(slot: Slot, spell: SpellId): Verdict;                             // hors cible
  canCastAt(slot: Slot, spell: SpellId, x: number, y: number, target: EntityId): Verdict;
  canFlag(slot: Slot, order: Extract<Command, { t: 'flag' }>): Verdict;
  canResurrect(slot: Slot, hero: EntityId): Verdict;
  resurrectCost(slot: Slot, hero: EntityId): number;
  sanctumLevel(slot: Slot): number;
  palaceLevel(slot: Slot): number;
  /** Héros vivants + en recrutement attachés à cette guilde, et sa capacité. */
  guildRoster(id: EntityId): { heroes: Unit[]; queued: number; dead: number; capacity: number };
  /** Revenu estimé par minute (affichage et bots). */
  incomePerMinute(slot: Slot): number;
  /** Puissance militaire approximative (affichage de fin et bots). */
  power(slot: Slot): number;
}

export type CreateSim = (config: MatchConfig) => ISim;
export type CreateSimFromSnapshot = (json: string) => ISim;
