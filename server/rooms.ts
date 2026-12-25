/** Salons et membres. Structure pure : aucune socket ici, seulement l'interface `Conn`. */
import { randomBytes, randomInt } from 'node:crypto';
import { CODE_ALPHABET, CODE_LENGTH } from '../src/net/text.ts';
import type { PeerId, RoomSummary, RoomVisibility, ServerMsg } from '../src/net/protocol.ts';
import type { Network } from './ip.ts';
import { isRude } from './names.ts';

export const ROOM_MAX = 6;

/** Ce que le salon sait d'une connexion. */
export interface Conn {
  readonly net: Network;
  readonly ip: string;
  send(msg: ServerMsg): void;
  /** Envoi d'un texte déjà sérialisé (diffusion). */
  sendRaw(raw: string): void;
  close(code: number, reason: string): void;
}
/** Un joueur présenté. Il survit à sa connexion tant que sa place est gardée. */
export interface Member {
  readonly peer: PeerId;
  readonly token: string;
  name: string;
  net: Network;
  ip: string;
  conn: Conn | null;
  room: Room | null;
  lostAt: number;                // 0 si connecté
}
export interface Room {
  readonly code: string;
  visibility: RoomVisibility;
  host: Member;
  /** Par ordre d'arrivée. */
  members: Member[];
  map: string; maxHumans: number; bots: number;
  started: boolean;
  readonly createdAt: number;
  startedAt: number;
  /** Depuis quand plus personne n'est connecté, 0 sinon. */
  emptyAt: number;
  /** IP du créateur : compte dans la limite de salons par IP. */
  readonly ownerIp: string;
  readonly bannedPeers: Set<PeerId>;
  readonly bannedIps: Set<string>;
  readonly joinBase: string;
}

export const newPeerId = (): PeerId => randomBytes(9).toString('base64url');
export const newToken = (): string => randomBytes(24).toString('base64url');

export function newCode(taken: (code: string) => boolean): string {
  for (;;) {
    let code = '';
    for (let i = 0; i < CODE_LENGTH; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
    if (!taken(code) && !isRude(code)) return code;
  }
}

export function summaryOf(r: Room, lan: boolean): RoomSummary {
  return {
    code: r.code, host: r.host.name, map: r.map, humans: r.members.length, maxHumans: r.maxHumans, bots: r.bots,
    visibility: r.visibility, started: r.started, lan,
  };
}

/** Libellé de carte affiché chez des inconnus : un identifiant, jamais du texte libre. */
export const cleanMapLabel = (v: unknown): string => (typeof v === 'string' && /^[a-z0-9_-]{1,32}$/i.test(v) ? v : 'random');
export const clampInt = (v: unknown, min: number, max: number, def: number): number =>
  (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.trunc(v))) : def);
