/** Contrats entre la session de jeu, le rendu, l'UI et l'audio. */
import type { ReadonlySignal, Signal } from '@preact/signals';
import type { ISim } from '../sim/api.ts';
import type { Command, EntityId, FlagKind, SimEvent, Slot, SpellId, BuildingTypeId, Turn } from '../sim/types.ts';

/** Source de tours : locale (solo) ou réseau. */
export interface TurnSource {
  /** Émet un ordre du joueur local. */
  submit(cmd: Command): void;
  /** Rend le prochain tour s'il est prêt, sinon null (on attend sans bloquer le rendu). */
  next(): Turn | null;
  /** Nombre de tours déjà reçus et pas encore exécutés (pour rattraper un retard). */
  backlog(): number;
  /** true : la session doit cadencer elle-même (solo). false : la cadence vient des tours reçus. */
  readonly selfPaced: boolean;
  /** Prévenu après chaque tour exécuté (empreintes, statut). */
  onTurnDone?(turn: Turn, sim: ISim): void;
  dispose(): void;
}

export type NetStatus = 'solo' | 'direct' | 'relay' | 'waiting' | 'reconnecting';

/** Une partie en cours, solo ou réseau. Implémentée dans src/game/session.ts. */
export interface GameSession {
  readonly sim: ISim;
  readonly localSlot: Slot;
  /** Joueur éliminé ou spectateur : l'UI masque les ordres, la carte est révélée. */
  readonly spectating: ReadonlySignal<boolean>;
  readonly speed: Signal<number>;            // 1, 1.5, 2, 3 (solo) ; en réseau seul l'hôte change
  readonly paused: Signal<boolean>;
  readonly net: ReadonlySignal<NetStatus>;
  /** Incrémenté ~5 fois par seconde : l'UI s'y abonne pour relire `sim` sans tout redessiner à 60 i/s. */
  readonly uiTick: ReadonlySignal<number>;
  readonly result: ReadonlySignal<null | { winner: number; won: boolean }>;
  /** Réseau seulement. Pseudos que la partie attend, et auteur de la pause en cours ('' si elle est automatique). */
  readonly waitingFor?: ReadonlySignal<readonly string[]>;
  readonly pausedBy?: ReadonlySignal<string>;
  /** Réseau seulement. Secondes de retard à rattraper (retour d'onglet, téléphone en veille) ; 0 = au présent. */
  readonly behind?: ReadonlySignal<number>;
  send(cmd: Command): void;
  /** Reçoit tous les événements de la sim dans l'ordre. Rend la fonction de désabonnement. */
  onEvents(cb: (events: readonly SimEvent[]) => void): () => void;
  /** Appelée à chaque image par la boucle ; rend l'interpolation alpha 0..1 entre px/py et x/y. */
  advance(dtMs: number): number;
  /** Solo : instantané + config pour la sauvegarde. */
  save(): string;
  dispose(): void;
}

/** Ce que le joueur est en train de viser au doigt ou à la souris. */
export type Tool =
  | { k: 'select' }
  | { k: 'build'; type: BuildingTypeId }
  | { k: 'spell'; spell: SpellId }
  | { k: 'flag'; flag: FlagKind; gold: number }
  | { k: 'ping' };

export type Pick =
  | { k: 'unit'; id: EntityId } | { k: 'building'; id: EntityId } | { k: 'flag'; id: EntityId }
  | { k: 'ground'; x: number; y: number };

/** Rendu 3D. Implémenté dans src/render/view.ts : `createGameView(container, session, opts)`. */
export interface GameView {
  /** Une image. `alpha` = interpolation rendue par session.advance. */
  frame(dtMs: number, alpha: number): void;
  resize(): void;
  /** Coordonnées écran CSS relatives au conteneur → sol (réels, en tuiles), même hors carte. */
  screenToGround(sx: number, sy: number): { x: number; y: number };
  groundToScreen(x: number, y: number, height?: number): { x: number; y: number };
  /** Entité sous le doigt, avec tolérance (plus large au tactile). */
  pick(sx: number, sy: number, touch: boolean): Pick;
  readonly camera: {
    x: number; y: number;                    // point visé au sol
    zoom: number;                            // 0 (loin) .. 1 (près)
    panPixels(dx: number, dy: number): void;
    zoomAt(factor: number, sx: number, sy: number): void;
    centerOn(x: number, y: number, smooth?: boolean): void;
    /** Quadrilatère visible au sol, pour la mini-carte : 4 points. */
    footprint(): [number, number][];
  };
  /** Fantôme de construction : emplacement et validité ; null pour l'enlever. */
  setGhost(g: { type: BuildingTypeId; x: number; y: number; ok: boolean } | null): void;
  /** Cercle de visée d'un sort, d'une prime ou d'un ping. */
  setAim(a: { x: number; y: number; radius: number; ok: boolean; kind: 'spell' | FlagKind | 'ping' } | null): void;
  setSelection(id: EntityId | null): void;
  setHover(id: EntityId | null): void;
  setQuality(q: 'low' | 'medium' | 'high' | 'auto'): void;
  /** Résolution automatique, ou fixée par le joueur à une part (0,5..1) des points de l'écran. */
  setResolution(auto: boolean, share: number): void;
  /** Taille réelle de l'image rendue. */
  readonly pixels: { w: number; h: number };
  readonly fps: number;
  dispose(): void;
}
