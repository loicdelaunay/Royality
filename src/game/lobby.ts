/** Règles du salon, partagées par le solo et le réseau. Fonctions pures : elles rendent un nouvel état. */
import { PLAYER_COLORS } from '../sim/content/colors.ts';
import { buildMap } from '../sim/map/index.ts';
import { seedRng, pick, nextU32 } from '../sim/rng.ts';
import { MAX_PLAYERS, RACES, type BotConfig, type MapSpec, type MatchConfig, type MatchOptions, type PlayerConfig } from '../sim/types.ts';
import type { LobbyPatch, LobbySlot, LobbyState, PeerId } from '../net/protocol.ts';

export const DEFAULT_OPTIONS: MatchOptions = { startGold: 1500, monsters: 'normal', fog: true, legends: true };
export const DEFAULT_BOT: BotConfig = { level: 2, temperament: 'balanced' };

/** Sur une petite carte au hasard, au-delà de quatre royaumes les palais se touchent : elle passe en taille moyenne. */
export const SMALL_MAX = 4;
export const fitMap = (m: MapSpec): MapSpec => (m.kind === 'random' && m.size === 'small' && m.players > SMALL_MAX ? { ...m, size: 'medium' } : m);

const startsCache = new Map<string, number>();
export function mapCapacity(map: MapSpec): number {
  const key = JSON.stringify(map);
  let n = startsCache.get(key);
  if (n === undefined) {
    n = Math.min(MAX_PLAYERS, buildMap(map).starts.length);
    if (startsCache.size > 200) startsCache.clear();
    startsCache.set(key, n);
  }
  return n;
}

const emptySlot = (i: number): LobbySlot => ({
  kind: 'open', peer: null, name: '', race: 'random', color: i % PLAYER_COLORS.length, team: i, start: -1, ready: false, bot: null, ping: 0,
});

export function createLobby(hostName: string, hostPeer: PeerId, spec: MapSpec, solo: boolean): LobbyState {
  const map = fitMap(spec);
  const cap = mapCapacity(map);
  const slots = Array.from({ length: MAX_PLAYERS }, (_, i): LobbySlot => {
    const s = emptySlot(i);
    if (i === 0) return { ...s, kind: 'human', peer: hostPeer, name: hostName, ready: true, race: 'human' };
    if (i < cap && solo) return { ...s, kind: 'bot', bot: DEFAULT_BOT, ready: true };
    return i < cap ? s : { ...s, kind: 'closed' };
  });
  return { slots, map, options: { ...DEFAULT_OPTIONS }, visibility: 'private', hostPeer };
}

const withSlot = (l: LobbyState, i: number, s: LobbySlot): LobbyState => ({ ...l, slots: l.slots.map((o, k) => (k === i ? s : o)) });

export const humansIn = (l: LobbyState): number => l.slots.reduce((n, s) => n + (s.kind === 'human' ? 1 : 0), 0);

/** Une carte trop petite pour les joueurs présents est refusée (état inchangé) : ils resteraient au salon sans siège. */
export function setMap(l: LobbyState, spec: MapSpec): LobbyState {
  const map = fitMap(spec);
  const cap = mapCapacity(map);
  if (humansIn(l) > cap) return l;
  let slots = l.slots.map((s) => (s.start >= cap ? { ...s, start: -1 } : s));
  // Les humains au-delà de la capacité remontent dans une place libre ; le reste se ferme.
  for (let i = cap; i < slots.length; i++) {
    const s = slots[i]!;
    if (s.kind === 'human') {
      const free = slots.findIndex((o, k) => k < cap && o.kind !== 'human');
      if (free >= 0) slots = slots.map((o, k) => (k === free ? { ...s } : o));
    }
    slots = slots.map((o, k) => (k === i ? { ...emptySlot(i), kind: 'closed' } : o));
  }
  // Les emplacements rendus utilisables par une carte plus grande s'ouvrent.
  const old = mapCapacity(l.map);
  slots = slots.map((s, k) => (k >= old && k < cap && s.kind === 'closed' ? { ...s, kind: 'open' } : s));
  return { ...l, map, slots };
}

export const setOptions = (l: LobbyState, o: Partial<MatchOptions>): LobbyState => ({ ...l, options: { ...l.options, ...o } });

export function setSlotKind(l: LobbyState, i: number, kind: 'open' | 'closed' | 'bot', bot: BotConfig = DEFAULT_BOT): LobbyState {
  const s = l.slots[i];
  if (!s || i >= mapCapacity(l.map)) return l;
  const base = { ...s, peer: null, name: '', ready: kind === 'bot', bot: kind === 'bot' ? bot : null, kind, ping: 0 };
  // Un joueur a pu prendre la couleur de cette place pendant qu'elle était libre.
  return withSlot(l, i, kind === 'bot' ? { ...base, color: freeColor(l, i) } : { ...base, start: -1 });
}

/** Applique une demande ; une couleur ou un départ déjà pris est refusé (état inchangé pour ce champ). */
export function patchSlot(l: LobbyState, i: number, p: LobbyPatch & { bot?: BotConfig }): LobbyState {
  const s = l.slots[i];
  if (!s || (s.kind !== 'human' && s.kind !== 'bot')) return l;
  const n: LobbySlot = { ...s };
  const taken = (f: (o: LobbySlot) => boolean): boolean => l.slots.some((o, k) => k !== i && (o.kind === 'human' || o.kind === 'bot') && f(o));
  if (p.race !== undefined && (p.race === 'random' || RACES.includes(p.race))) n.race = p.race;
  if (p.color !== undefined && PLAYER_COLORS[p.color] && !taken((o) => o.color === p.color)) n.color = p.color;
  if (p.team !== undefined && Number.isInteger(p.team) && p.team >= 0 && p.team < MAX_PLAYERS) n.team = p.team;
  if (p.start !== undefined && Number.isInteger(p.start) && p.start >= -1 && p.start < mapCapacity(l.map) && (p.start === -1 || !taken((o) => o.start === p.start))) n.start = p.start;
  if (p.ready !== undefined && s.kind === 'human') n.ready = Boolean(p.ready);
  if (p.name !== undefined && s.kind === 'human') n.name = String(p.name).slice(0, 20);
  if (p.bot && s.kind === 'bot') n.bot = p.bot;
  return withSlot(l, i, n);
}

/** Première couleur libre pour l'emplacement i. */
function freeColor(l: LobbyState, i: number): number {
  const used = new Set(l.slots.filter((o, k) => k !== i && (o.kind === 'human' || o.kind === 'bot')).map((o) => o.color));
  const own = l.slots[i]!.color;
  if (!used.has(own)) return own;
  return PLAYER_COLORS.findIndex((_, c) => !used.has(c));
}

export function addHuman(l: LobbyState, peer: PeerId, name: string): LobbyState | null {
  const cap = mapCapacity(l.map);
  const i = l.slots.findIndex((s, k) => k < cap && s.kind === 'open');
  if (i < 0) return null;
  return withSlot(l, i, { ...emptySlot(i), kind: 'human', peer, name, color: freeColor(l, i), team: l.slots[i]!.team });
}
export function removeHuman(l: LobbyState, peer: PeerId): LobbyState {
  const i = l.slots.findIndex((s) => s.peer === peer);
  return i < 0 ? l : withSlot(l, i, { ...emptySlot(i), team: l.slots[i]!.team });
}
export function moveHuman(l: LobbyState, peer: PeerId, to: number): LobbyState {
  const from = l.slots.findIndex((s) => s.peer === peer);
  const target = l.slots[to];
  if (from < 0 || !target || target.kind !== 'open' || to >= mapCapacity(l.map)) return l;
  const moved = withSlot(l, to, { ...l.slots[from]!, ready: l.slots[from]!.peer === l.hostPeer });
  return withSlot(moved, from, { ...emptySlot(from), color: moved.slots[from]!.color === moved.slots[to]!.color ? freeColor({ ...moved, slots: moved.slots.map((s, k) => (k === from ? { ...emptySlot(from) } : s)) }, from) : from });
}

export type LobbyProblem = 'tooFew' | 'oneTeam' | 'notReady';
export function lobbyProblem(l: LobbyState): LobbyProblem | null {
  const on = l.slots.slice(0, mapCapacity(l.map)).filter((s) => s.kind === 'human' || s.kind === 'bot');
  if (on.length < 2) return 'tooFew';
  if (new Set(on.map((s) => s.team)).size < 2) return 'oneTeam';
  if (on.some((s) => s.kind === 'human' && !s.ready && s.peer !== l.hostPeer)) return 'notReady';
  return null;
}

const BOT_NAMES = ['Godefroy', 'Mélusine', 'Barnabé', 'Isaure', 'Childéric', 'Pétronille', 'Tancrède', 'Cunégonde', 'Anselme', 'Radegonde', 'Enguerrand', 'Brunehaut'];

/** Fige le salon en configuration de partie. `peers[slot]` donne le pair de chaque royaume (null = IA). */
export function lobbyToMatch(l: LobbyState, seed: number): { config: MatchConfig; peers: (PeerId | null)[] } {
  const rng = seedRng(seed);
  const cap = mapCapacity(l.map);
  const on = l.slots.slice(0, cap).filter((s) => s.kind === 'human' || s.kind === 'bot');
  const free = Array.from({ length: cap }, (_, i) => i).filter((i) => !on.some((s) => s.start === i));
  const usedColors = new Set<number>();
  const names = [...BOT_NAMES];
  const players = on.map((s, slot): PlayerConfig => {
    const start = s.start >= 0 ? s.start : free.splice(nextU32(rng) % free.length, 1)[0]!;
    let color = s.color;
    if (usedColors.has(color)) color = PLAYER_COLORS.findIndex((_, c) => !usedColors.has(c) && !on.some((o) => o.color === c));
    usedColors.add(color);
    const name = s.kind === 'bot' ? names.splice(nextU32(rng) % names.length, 1)[0]! : s.name || `Joueur ${slot + 1}`;
    return { slot, name, race: s.race === 'random' ? pick(rng, RACES) : s.race, color, team: s.team, start, bot: s.kind === 'bot' ? s.bot ?? DEFAULT_BOT : null };
  });
  return { config: { seed, map: l.map, players, options: l.options }, peers: on.map((s) => (s.kind === 'human' ? s.peer : null)) };
}
