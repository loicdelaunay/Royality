/** Façade réseau utilisée par l'UI. Implémentée dans src/net/client.ts : `createNetClient()`. */
import type { ReadonlySignal } from '@preact/signals';
import type { TurnSource, NetStatus } from '../game/contracts.ts';
import type { MatchConfig, MapSpec, MatchOptions, Slot, BotConfig } from '../sim/types.ts';
import type { LobbyProblem } from '../game/lobby.ts';
import type { ChatMsg, LobbyPatch, LobbyState, PeerId, RoomSummary, RoomVisibility, ServerErrorCode } from './protocol.ts';

export interface RoomView {
  code: string; joinUrl: string; visibility: RoomVisibility;
  me: PeerId; host: PeerId; isHost: boolean;
  /** Lien vers chaque pair : direct (P2P), relais, en cours, ou perdu. */
  links: Record<PeerId, { name: string; link: 'direct' | 'relay' | 'connecting' | 'lost'; ping: number }>;
}
export interface MatchStart {
  matchId: string;
  config: MatchConfig;
  localSlot: Slot;
  source: NetTurnSource;
  /** Reprise en cours de partie : instantané à restaurer au lieu de créer la sim. */
  snapshot: string | null;
}
export interface NetTurnSource extends TurnSource {
  readonly net: ReadonlySignal<NetStatus>;
  readonly isHost: ReadonlySignal<boolean>;
  readonly speed: ReadonlySignal<number>;
  readonly paused: ReadonlySignal<boolean>;
  setSpeed(speed: number): void;             // hôte seulement, sinon ignoré
  setPaused(paused: boolean): void;          // hôte : immédiat ; joueur : demande
  /** Appelé par la source quand elle a dû recharger un instantané (désync, retour) : la session remplace sa sim. */
  onResync(cb: (snapshot: string, turn: number) => void): void;
  /** Pseudos des joueurs attendus (pause automatique avant que l'IA ne prenne le relais). Toujours fourni par le client réel. */
  readonly waitingFor?: ReadonlySignal<readonly string[]>;
  /** Pseudo de l'auteur de la pause en cours, '' si pause automatique. Toujours fourni par le client réel. */
  readonly pausedBy?: ReadonlySignal<string>;
}
/** 'gone' : la place qu'on voulait reprendre n'existe plus. */
export type NetError = ServerErrorCode | 'offline' | 'lost' | 'gone';
/** Pourquoi l'hôte ne peut pas lancer. 'linking' : un joueur prêt n'est pas encore joignable. */
export type StartRefusal = LobbyProblem | 'notHost' | 'started' | 'linking';
/** Un message entendu : `id` croît sans trou, pour compter les non-lus. */
export interface ChatLine extends ChatMsg { id: number; mine: boolean }

export interface NetClient {
  readonly status: ReadonlySignal<'offline' | 'connecting' | 'online'>;
  readonly error: ReadonlySignal<NetError | null>;
  readonly rooms: ReadonlySignal<RoomSummary[]>;
  readonly room: ReadonlySignal<RoomView | null>;
  readonly lobby: ReadonlySignal<LobbyState | null>;
  readonly chat: ReadonlySignal<ChatLine[]>;
  readonly match: ReadonlySignal<MatchStart | null>;
  /** Place retrouvée en pleine partie, on attend l'état du jeu ; `match` suit. */
  readonly rejoining: ReadonlySignal<boolean>;

  connect(name: string): Promise<boolean>;
  disconnect(): void;
  /** Abonnement à la liste des salons (publics + réseau local). */
  watchRooms(on: boolean): void;
  create(visibility: RoomVisibility): Promise<boolean>;
  join(code: string): Promise<boolean>;
  leave(): void;
  clearError(): void;

  // Hôte
  setMap(map: MapSpec): void;
  setOptions(o: Partial<MatchOptions>): void;
  setSlotKind(index: number, kind: 'open' | 'closed' | 'bot', bot?: BotConfig): void;
  setSlot(index: number, patch: LobbyPatch & { bot?: BotConfig }): void;
  kick(peer: PeerId): void;
  start(): { ok: true } | { ok: false; reason: StartRefusal };
  // Tous
  want(patch: LobbyPatch): void;
  takeSlot(index: number): void;
  say(text: string, team: boolean): void;    // privé
  phrase(n: number, team: boolean): void;    // public
  /** À appeler en quittant l'écran de partie. */
  endMatch(): void;
}
