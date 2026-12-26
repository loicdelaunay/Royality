/**
 * Protocole réseau. Trois couches :
 *  1. client ↔ serveur VPS (WebSocket /ws, JSON) : salons, listes, signalisation WebRTC, relais de secours.
 *  2. pair ↔ pair (WebRTC DataChannel, ou relais WS si impossible / partie publique) : messages `PeerMsg`.
 *  3. ordonnancement : l'HÔTE numérote les tours et les diffuse ; tout le monde exécute la même simulation.
 *
 * Le serveur ne connaît ni les règles ni l'état du jeu : seulement une fiche résumée du salon.
 */
import type { Command, MatchConfig, PlayerConfig, MapSpec, MatchOptions, Turn, Slot, BotConfig, RaceId } from '../sim/types.ts';

export const PROTOCOL_VERSION = 3;
export type PeerId = string;                 // attribué par le serveur, opaque
export type RoomVisibility = 'private' | 'public';

export interface RoomSummary {
  code: string;                              // 5 lettres sans ambiguïté (ABCDEFGHJKMNPQRSTUVWXYZ23456789)
  host: string;                              // pseudo de l'hôte
  map: string;                               // libellé court (id de carte ou 'random')
  humans: number; maxHumans: number; bots: number;
  visibility: RoomVisibility;
  started: boolean;
  /** true si le salon vient du même réseau que le demandeur. */
  lan: boolean;
}

// ───────────── Client → serveur ─────────────
export type ClientMsg =
  | { t: 'hello'; v: number; name: string; resume?: { peer: PeerId; token: string } }
  | { t: 'create'; visibility: RoomVisibility; summary: Pick<RoomSummary, 'map' | 'maxHumans' | 'bots'> }
  | { t: 'join'; code: string }
  | { t: 'leave' }
  | { t: 'list' }                            // réponse 'rooms' ; le serveur pousse ensuite les mises à jour tant que le client est abonné
  | { t: 'unlist' }
  | { t: 'summary'; summary: Partial<Pick<RoomSummary, 'map' | 'maxHumans' | 'bots' | 'started' | 'visibility'>> } // hôte
  | { t: 'kick'; peer: PeerId }              // hôte
  | { t: 'host'; peer: PeerId }              // l'hôte passe la main volontairement
  | { t: 'signal'; to: PeerId; data: unknown }   // SDP / ICE, refusé dans les salons publics
  | { t: 'relay'; to: PeerId | '*'; data: string } // PeerMsg encodé
  | { t: 'ping'; at: number };

// ───────────── Serveur → client ─────────────
export type ServerErrorCode =
  | 'version' | 'badName' | 'noRoom' | 'roomFull' | 'started' | 'kicked' | 'rate' | 'tooManyRooms' | 'notHost' | 'badMessage';
export type ServerMsg =
  | { t: 'welcome'; peer: PeerId; token: string; ice: { urls: string[] }[]; name: string }
  | { t: 'joined'; code: string; visibility: RoomVisibility; host: PeerId; peers: { peer: PeerId; name: string; lost?: boolean }[]; joinUrl: string; started?: boolean } // renvoyé tel quel après une reprise
  | { t: 'peerJoined'; peer: PeerId; name: string }
  | { t: 'peerLeft'; peer: PeerId; reason: 'left' | 'lost' | 'kicked' }  // 'lost' = coupure ; il peut revenir avec resume
  | { t: 'peerBack'; peer: PeerId }
  | { t: 'newHost'; peer: PeerId }           // l'hôte a disparu : le serveur désigne le plus ancien présent
  | { t: 'left'; reason: 'left' | 'kicked' | 'closed' }
  | { t: 'rooms'; rooms: RoomSummary[] }
  | { t: 'signal'; from: PeerId; data: unknown }
  | { t: 'relay'; from: PeerId; data: string }
  | { t: 'pong'; at: number }
  | { t: 'error'; code: ServerErrorCode; msg?: string };

// ───────────── Pair ↔ pair ─────────────
/** Un emplacement du salon, réglé à la « Alerte Rouge ». */
export interface LobbySlot {
  kind: 'open' | 'closed' | 'human' | 'bot';
  peer: PeerId | null;
  name: string;
  race: RaceId | 'random';
  color: number;
  team: number;                              // 0..5
  start: number;                             // index de départ, -1 = au hasard
  ready: boolean;
  bot: BotConfig | null;
  ping: number;                              // ms, renseigné par l'hôte
}
export interface LobbyState {
  slots: LobbySlot[];                        // 6 entrées ; seules les `map.starts.length` premières sont utilisables
  map: MapSpec;
  options: MatchOptions;
  visibility: RoomVisibility;
  hostPeer: PeerId;
}
export type LobbyPatch = Partial<Pick<LobbySlot, 'race' | 'color' | 'team' | 'start' | 'ready' | 'name'>>;

/** Phrases prédéfinies (parties publiques) ; en privé le texte libre est aussi permis. `color` = royaume de l'auteur, posé par l'hôte. */
export type ChatMsg = { from: string; slot: Slot; text?: string; phrase?: number; team: boolean; color?: number };

export type PeerMsg =
  // Salon
  | { t: 'lobby'; state: LobbyState }                         // hôte → tous, à chaque changement
  | { t: 'want'; patch: LobbyPatch }                          // joueur → hôte
  | { t: 'takeSlot'; index: number }                          // joueur → hôte
  | { t: 'chat'; msg: ChatMsg }
  | { t: 'start'; config: MatchConfig; peers: (PeerId | null)[]; matchId: string } // peers[slot]
  // Partie : ordonnancement par l'hôte. Tout est numéroté et idempotent, donc on peut changer de transport en route.
  // `m` = matchId : écarte les messages attardés d'une partie précédente.
  | { t: 'cmd'; id: number; cmd: Command; m?: string }                    // joueur → hôte (id croissant par joueur, dédoublonné)
  | { t: 'turns'; turns: Turn[]; m?: string; acks?: number[] } // hôte → tous ; acks[slot] = dernier `cmd.id` pris en compte
  | { t: 'need'; from: number; m?: string }                               // « il me manque les tours à partir de… »
  | { t: 'status'; turn: number; hash: [tick: number, hash: number] | null; hidden: boolean; m?: string; ready?: boolean } // 1/s ; envoyé par l'hôte : `turn` = dernier tour fermé
  | { t: 'speed'; speed: number; paused: boolean; by: string; wait?: string[] } // hôte → tous ; wait = pseudos attendus (pause automatique)
  | { t: 'askPause'; paused: boolean }
  // Reprise : migration d'hôte, retour d'un joueur, désynchronisation
  | { t: 'claim'; m: string; epoch: number; last: number }    // nouvel hôte → tous : « je reprends l'ordonnancement »
  | { t: 'hostTurn'; last: number; m?: string; epoch?: number } // chacun annonce son dernier tour au nouvel hôte
  | { t: 'snapBegin'; turn: number; bytes: number; chunks: number; config: MatchConfig; peers: (PeerId | null)[]; matchId: string; acks?: number[]; epoch?: number }
  | { t: 'snapChunk'; i: number; data: string }               // base64 de JSON gzip, morceaux ≤ 12 Ko
  | { t: 'rejoin'; matchId: string; slot: Slot }
  | { t: 'ping'; at: number }
  | { t: 'pong'; at: number };

export type { Turn, PlayerConfig };
