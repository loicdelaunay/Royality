/**
 * Contrôle de tout ce qui arrive d'un autre joueur. Chaque fonction rend un objet NEUF ne contenant que les champs
 * attendus, ou null : rien d'imprévu ne peut entrer dans la simulation ni dans l'interface.
 */
import { BIOMES, MAX_PLAYERS, RACES, type BiomeId, type BotConfig, type BotLevel, type Command, type FlagKind, type MapSize, type MapSpec, type MatchConfig, type MatchOptions, type PlayerCommand, type PlayerConfig, type RaceId, type Turn } from '../sim/types.ts';
import { PLAYER_COLORS } from '../sim/content/colors.ts';
import { FIXED_MAPS } from '../sim/map/index.ts';
import type { ChatMsg, LobbyPatch, LobbySlot, LobbyState, PeerId, PeerMsg } from './protocol.ts';
import { CHAT_MAX, cleanName, cleanText } from './text.ts';

type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => v !== null && typeof v === 'object' && !Array.isArray(v);
const isInt = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
// « + 0 » efface le zéro négatif, que JSON perd en route : l'hôte jouerait -0 et les autres 0.
const real = (v: unknown, min: number, max: number): number | null => (typeof v === 'number' && v >= min && v <= max ? v + 0 : null);
const oneOf = <T extends string>(v: unknown, all: readonly T[]): v is T => typeof v === 'string' && (all as readonly string[]).includes(v);
const isId = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9_]{1,48}$/i.test(v);
const isPeer = (v: unknown): v is PeerId => typeof v === 'string' && /^[\w-]{1,40}$/.test(v);
const isMatchId = (v: unknown): v is string => typeof v === 'string' && /^[\w-]{1,24}$/.test(v);

const MAX_ID = 0x7fffffff;
const MAX_TURN = 10_000_000;
const MAX_COORD = 1024;
const MAX_GOLD = 1_000_000;
const MAX_TURNS_PER_MSG = 400;
const MAX_CMDS_PER_TURN = 400;
const SIZES: readonly MapSize[] = ['small', 'medium', 'large'];
const FLAGS: readonly FlagKind[] = ['attack', 'explore', 'defend'];

export function parseBot(v: unknown): BotConfig | null {
  if (!isObj(v) || !isInt(v.level, 0, 4) || !oneOf(v.temperament, ['aggressive', 'balanced', 'economic'])) return null;
  return { level: v.level as BotLevel, temperament: v.temperament };
}

/** `system` : autorise aussi les ordres réservés à l'hôte (setBot). */
export function parseCommand(v: unknown, system: boolean): Command | null {
  if (!isObj(v)) return null;
  const x = real(v.x, -MAX_COORD, MAX_COORD), y = real(v.y, -MAX_COORD, MAX_COORD);
  const id = isInt(v.id, 0, MAX_ID) ? v.id : null;
  const target = isInt(v.target, 0, MAX_ID) ? v.target : null;
  const gold = isInt(v.gold, 0, MAX_GOLD) ? v.gold : null;
  switch (v.t) {
    case 'build': return isId(v.type) && x !== null && y !== null && Number.isInteger(x) && Number.isInteger(y) ? { t: 'build', type: v.type, x, y } : null;
    case 'demolish': case 'upgrade': case 'recruit': case 'flagRemove': return id === null ? null : { t: v.t, id };
    case 'research': return id !== null && isId(v.what) ? { t: 'research', id, what: v.what } : null;
    case 'cancel': return id !== null && isInt(v.index, 0, 64) ? { t: 'cancel', id, index: v.index } : null;
    case 'resurrect': return isInt(v.hero, 0, MAX_ID) ? { t: 'resurrect', hero: v.hero } : null;
    case 'cast': return isId(v.spell) && x !== null && y !== null && target !== null ? { t: 'cast', spell: v.spell, x, y, target } : null;
    case 'flag': return oneOf(v.kind, FLAGS) && x !== null && y !== null && target !== null && gold !== null ? { t: 'flag', kind: v.kind, x, y, target, gold } : null;
    case 'flagAdd': return id !== null && gold !== null ? { t: 'flagAdd', id, gold } : null;
    case 'gift': return isInt(v.to, 0, MAX_PLAYERS - 1) && gold !== null ? { t: 'gift', to: v.to, gold } : null;
    case 'edict': return isId(v.id) ? { t: 'edict', id: v.id } : null;
    case 'edictCancel': return { t: 'edictCancel' };
    case 'mastery': return isId(v.pick) && isInt(v.hero, 0, MAX_ID) ? { t: 'mastery', hero: v.hero, pick: v.pick } : null;
    case 'giveItem': return isId(v.item) && isInt(v.hero, 0, MAX_ID) ? { t: 'giveItem', item: v.item, hero: v.hero } : null;
    case 'ping': return x !== null && y !== null ? { t: 'ping', x, y } : null;
    case 'surrender': return { t: 'surrender' };
    case 'setBot': {
      if (!system) return null;
      if (v.bot === null) return { t: 'setBot', bot: null };
      const bot = parseBot(v.bot);
      return bot ? { t: 'setBot', bot } : null;
    }
    default: return null;
  }
}

function parseTurn(v: unknown): Turn | null {
  if (!isObj(v) || !isInt(v.n, 0, MAX_TURN) || !Array.isArray(v.cmds) || v.cmds.length > MAX_CMDS_PER_TURN) return null;
  const cmds: PlayerCommand[] = [];
  for (const c of v.cmds as unknown[]) {
    const cmd = isObj(c) && isInt(c.slot, 0, MAX_PLAYERS - 1) ? parseCommand(c.cmd, true) : null;
    // Un tour doit rester identique partout : au moindre ordre illisible, c'est tout le tour qu'on refuse.
    if (!cmd) return null;
    cmds.push({ slot: (c as { slot: number }).slot, cmd });
  }
  return { n: v.n, cmds };
}

export function parseMap(v: unknown): MapSpec | null {
  if (!isObj(v)) return null;
  if (v.kind === 'fixed') return FIXED_MAPS.some((m) => m.id === v.id) ? { kind: 'fixed', id: v.id as string } : null;
  if (v.kind !== 'random' || !isInt(v.seed, 0, 0xffffffff) || !oneOf<BiomeId>(v.biome, BIOMES) || !oneOf(v.size, SIZES) || !isInt(v.players, 2, MAX_PLAYERS)) return null;
  return { kind: 'random', seed: v.seed, biome: v.biome, size: v.size, players: v.players };
}
/** Nombre de départs, sans construire la carte : ce contrôle précède celui de l'expéditeur, il doit rester gratuit. */
const startsOf = (m: MapSpec): number => (m.kind === 'random' ? m.players : FIXED_MAPS.find((f) => f.id === m.id)?.players ?? 0);
/** Chacun son départ, et tous sur la carte : sinon la simulation refuserait de se créer. */
const startsFit = (map: MapSpec, starts: readonly number[]): boolean => new Set(starts).size === starts.length && starts.every((s) => s < startsOf(map));
export function parseOptions(v: unknown): MatchOptions | null {
  if (!isObj(v) || !isInt(v.startGold, 0, 100_000) || !oneOf(v.monsters, ['low', 'normal', 'high']) || typeof v.fog !== 'boolean') return null;
  if (v.legends !== undefined && typeof v.legends !== 'boolean') return null;
  return { startGold: v.startGold, monsters: v.monsters, fog: v.fog, ...(typeof v.legends === 'boolean' ? { legends: v.legends } : {}) };
}
const isColor = (v: unknown): v is number => isInt(v, 0, PLAYER_COLORS.length - 1);

function parsePlayer(v: unknown, slot: number): PlayerConfig | null {
  if (!isObj(v) || v.slot !== slot || !oneOf<RaceId>(v.race, RACES) || !isColor(v.color) || !isInt(v.team, 0, MAX_PLAYERS - 1) || !isInt(v.start, 0, MAX_PLAYERS - 1)) return null;
  const bot = v.bot === null ? null : parseBot(v.bot);
  if (v.bot !== null && !bot) return null;
  return { slot, name: cleanName(v.name) || `#${slot + 1}`, race: v.race, color: v.color, team: v.team, start: v.start, bot };
}
/** La campagne est solo : une mission reçue par le réseau est ignorée, et `parseMap` refuse déjà ses cartes. */
export function parseConfig(v: unknown): MatchConfig | null {
  if (!isObj(v) || !isInt(v.seed, 0, 0xffffffff) || !Array.isArray(v.players) || v.players.length < 2 || v.players.length > MAX_PLAYERS) return null;
  const map = parseMap(v.map), options = parseOptions(v.options);
  const players = (v.players as unknown[]).map(parsePlayer).filter((p) => p !== null);
  if (!map || !options || players.length !== v.players.length || !startsFit(map, players.map((p) => p.start))) return null;
  return { seed: v.seed, map, options, players };
}
function parsePeers(v: unknown, n: number): (PeerId | null)[] | null {
  return Array.isArray(v) && v.length === n && v.every((p) => p === null || isPeer(p)) ? [...v] as (PeerId | null)[] : null;
}
const parseAcks = (v: unknown): number[] | undefined => (Array.isArray(v) && v.length <= MAX_PLAYERS && v.every((a) => isInt(a, 0, Number.MAX_SAFE_INTEGER)) ? [...v] as number[] : undefined);

export function parsePatch(v: unknown): LobbyPatch | null {
  if (!isObj(v)) return null;
  const p: LobbyPatch = {};
  if (v.race === 'random' || oneOf<RaceId>(v.race, RACES)) p.race = v.race;
  if (isColor(v.color)) p.color = v.color;
  if (isInt(v.team, 0, MAX_PLAYERS - 1)) p.team = v.team;
  if (isInt(v.start, -1, MAX_PLAYERS - 1)) p.start = v.start;
  if (typeof v.ready === 'boolean') p.ready = v.ready;
  const name = cleanName(v.name);
  if (name) p.name = name;
  return Object.keys(p).length ? p : null;
}
function parseSlot(v: unknown): LobbySlot | null {
  if (!isObj(v) || !oneOf(v.kind, ['open', 'closed', 'human', 'bot']) || !(v.race === 'random' || oneOf<RaceId>(v.race, RACES))) return null;
  if (!isColor(v.color) || !isInt(v.team, 0, MAX_PLAYERS - 1) || !isInt(v.start, -1, MAX_PLAYERS - 1) || typeof v.ready !== 'boolean') return null;
  if (v.kind === 'human' ? !isPeer(v.peer) : v.peer !== null) return null;
  const bot = v.kind === 'bot' ? parseBot(v.bot) : null;
  if (v.kind === 'bot' && !bot) return null;
  return {
    kind: v.kind, peer: v.peer as PeerId | null, name: cleanName(v.name), race: v.race, color: v.color, team: v.team, start: v.start,
    ready: v.ready, bot, ping: isInt(v.ping, -1, 60_000) ? v.ping : 0,
  };
}
export function parseLobby(v: unknown): LobbyState | null {
  if (!isObj(v) || !Array.isArray(v.slots) || v.slots.length !== MAX_PLAYERS || !oneOf(v.visibility, ['private', 'public']) || !isPeer(v.hostPeer)) return null;
  const map = parseMap(v.map), options = parseOptions(v.options), slots = (v.slots as unknown[]).map(parseSlot).filter((s) => s !== null);
  // Un départ impossible bloquerait le lancement plus tard, chez celui qui reprendrait ce salon.
  if (!map || !options || slots.length !== MAX_PLAYERS || !startsFit(map, slots.map((s) => s.start).filter((s) => s >= 0))) return null;
  return { slots, map, options, visibility: v.visibility, hostPeer: v.hostPeer };
}
function parseChat(v: unknown): ChatMsg | null {
  if (!isObj(v)) return null;
  const base = { from: cleanName(v.from), slot: isInt(v.slot, -1, MAX_PLAYERS - 1) ? v.slot : -1, team: v.team === true, ...(isColor(v.color) ? { color: v.color } : {}) };
  if (isInt(v.phrase, 0, 99)) return { ...base, phrase: v.phrase };
  const text = cleanText(v.text, CHAT_MAX);
  return text ? { ...base, text } : null;
}

const optMatch = (v: unknown): { m?: string } => (isMatchId(v) ? { m: v } : {});

/** Décode un message de pair déjà passé par JSON.parse. Rend null s'il n'est pas conforme. */
export function parsePeerMsg(v: unknown): PeerMsg | null {
  if (!isObj(v)) return null;
  switch (v.t) {
    case 'ping': case 'pong': { const at = real(v.at, 0, Number.MAX_SAFE_INTEGER); return at === null ? null : { t: v.t, at }; }
    case 'turns': {
      if (!Array.isArray(v.turns) || v.turns.length === 0 || v.turns.length > MAX_TURNS_PER_MSG) return null;
      const turns = (v.turns as unknown[]).map(parseTurn);
      if (turns.some((x) => !x)) return null;
      const acks = parseAcks(v.acks);
      return { t: 'turns', turns: turns as Turn[], ...optMatch(v.m), ...(acks ? { acks } : {}) };
    }
    case 'cmd': {
      const cmd = parseCommand(v.cmd, false);
      return cmd && isInt(v.id, 1, Number.MAX_SAFE_INTEGER) ? { t: 'cmd', id: v.id, cmd, ...optMatch(v.m) } : null;
    }
    case 'status': {
      if (!isInt(v.turn, -1, MAX_TURN) || typeof v.hidden !== 'boolean') return null;
      const h = v.hash;
      const hash = Array.isArray(h) && h.length === 2 && isInt(h[0], 0, MAX_TURN * 4) && typeof h[1] === 'number' && Number.isFinite(h[1]) ? [h[0], h[1]] as [number, number] : null;
      return { t: 'status', turn: v.turn, hash, hidden: v.hidden, ready: v.ready === true, ...optMatch(v.m) };
    }
    case 'need': return isInt(v.from, 0, MAX_TURN) ? { t: 'need', from: v.from, ...optMatch(v.m) } : null;
    case 'speed': {
      const speed = real(v.speed, 0.5, 4);
      if (speed === null || typeof v.paused !== 'boolean') return null;
      const wait = Array.isArray(v.wait) ? (v.wait as unknown[]).slice(0, MAX_PLAYERS).map(cleanName).filter(Boolean) : [];
      return { t: 'speed', speed, paused: v.paused, by: cleanName(v.by), wait };
    }
    case 'askPause': return typeof v.paused === 'boolean' ? { t: 'askPause', paused: v.paused } : null;
    case 'claim': return isMatchId(v.m) && isInt(v.epoch, 0, 1_000_000) && isInt(v.last, -1, MAX_TURN) ? { t: 'claim', m: v.m, epoch: v.epoch, last: v.last } : null;
    case 'hostTurn': return isInt(v.last, -1, MAX_TURN) ? { t: 'hostTurn', last: v.last, epoch: isInt(v.epoch, 0, 1_000_000) ? v.epoch : 0, ...optMatch(v.m) } : null;
    case 'rejoin': return typeof v.matchId === 'string' && v.matchId.length <= 24 && isInt(v.slot, -1, MAX_PLAYERS - 1) ? { t: 'rejoin', matchId: v.matchId, slot: v.slot } : null;
    case 'snapBegin': {
      const config = parseConfig(v.config);
      const peers = config ? parsePeers(v.peers, config.players.length) : null;
      if (!config || !peers || !isMatchId(v.matchId) || !isInt(v.turn, -1, MAX_TURN) || !isInt(v.bytes, 1, 8 << 20) || !isInt(v.chunks, 1, 2000)) return null;
      const acks = parseAcks(v.acks);
      return { t: 'snapBegin', turn: v.turn, bytes: v.bytes, chunks: v.chunks, config, peers, matchId: v.matchId, epoch: isInt(v.epoch, 0, 1_000_000) ? v.epoch : 0, ...(acks ? { acks } : {}) };
    }
    case 'snapChunk': return isInt(v.i, 0, 2000) && typeof v.data === 'string' && v.data.length <= 16_384 && /^[A-Za-z0-9+/]*={0,2}$/.test(v.data) ? { t: 'snapChunk', i: v.i, data: v.data } : null;
    case 'lobby': { const state = parseLobby(v.state); return state ? { t: 'lobby', state } : null; }
    case 'want': { const patch = parsePatch(v.patch); return patch ? { t: 'want', patch } : null; }
    case 'takeSlot': return isInt(v.index, 0, MAX_PLAYERS - 1) ? { t: 'takeSlot', index: v.index } : null;
    case 'chat': { const msg = parseChat(v.msg); return msg ? { t: 'chat', msg } : null; }
    case 'start': {
      const config = parseConfig(v.config);
      const peers = config ? parsePeers(v.peers, config.players.length) : null;
      return config && peers && isMatchId(v.matchId) ? { t: 'start', config, peers, matchId: v.matchId } : null;
    }
    default: return null;
  }
}
