/** Le salon vu par l'interface : même forme en solo (état local) et en réseau (NetClient). */
import { computed, signal, type ReadonlySignal } from '@preact/signals';
import {
  createLobby, DEFAULT_BOT, lobbyProblem, lobbyToMatch, mapCapacity, moveHuman, patchSlot, setMap, setOptions, setSlotKind, type LobbyProblem,
} from '../../../game/lobby.ts';
import type { ChatLine, NetClient, RoomView, StartRefusal } from '../../../net/api.ts';
import type { LobbyPatch, LobbySlot, LobbyState } from '../../../net/protocol.ts';
import { PLAYER_COLORS } from '../../../sim/content/colors.ts';
import { FIXED_MAPS } from '../../../sim/map/index.ts';
import { BIOMES, MAX_PLAYERS, RACES, type BotConfig, type MapSpec, type MatchConfig, type MatchOptions } from '../../../sim/types.ts';
import { readStore, writeStore } from '../../store.ts';
import { t } from '../../../i18n/index.ts';
import { newSeed } from '../flow.ts';

export type SlotKind = 'open' | 'closed' | 'bot';
export interface LobbyControl {
  readonly mode: 'solo' | 'net';
  readonly lobby: ReadonlySignal<LobbyState | null>;
  readonly room: ReadonlySignal<RoomView | null>;
  readonly chat: ReadonlySignal<ChatLine[]>;
  /** L'hôte (toujours vrai en solo) choisit la carte, les règles et règle les IA. */
  readonly isHost: ReadonlySignal<boolean>;
  /** Mon emplacement, -1 si aucun. */
  readonly mine: ReadonlySignal<number>;
  readonly problem: ReadonlySignal<LobbyProblem | null>;
  /** Réseau : le serveur ne répond plus, le client réessaie tout seul. */
  readonly cut: ReadonlySignal<boolean>;
  setMap(map: MapSpec): void;
  setOptions(o: Partial<MatchOptions>): void;
  setKind(i: number, kind: SlotKind, bot?: BotConfig): void;
  /** Modifie un emplacement : le mien, ou une IA si je suis l'hôte. */
  patch(i: number, p: LobbyPatch & { bot?: BotConfig }): void;
  sit(i: number): void;
  kick(i: number): void;
  say(text: string): void;
  phrase(n: number): void;
  start(): void;
}

/** Refus de lancer, expliqué à l'hôte. */
export const REFUSAL: Record<StartRefusal, string> = {
  tooFew: 'lobby.problem.tooFew', oneTeam: 'lobby.problem.oneTeam', notReady: 'lobby.problem.notReadyYet',
  linking: 'lobby.linking', started: 'lobby.alreadyStarted', notHost: 'net.error.notHost',
};

const ME = 'me';
const KEY = 'royality.lobby.v1';

export const defaultMap = (): MapSpec => {
  const first = FIXED_MAPS.find((m) => m.players === 4) ?? FIXED_MAPS[0];
  return first ? { kind: 'fixed', id: first.id } : { kind: 'random', seed: newSeed() % 1_000_000, biome: 'meadow', size: 'medium', players: 4 };
};
/** Toute première escarmouche : un seul rival, paisible, sur une carte à deux royaumes. La suite reprend le dernier salon. */
function firstLobby(name: string): LobbyState {
  const duel = FIXED_MAPS.find((m) => m.players === 2);
  const l = createLobby(name, ME, duel ? { kind: 'fixed', id: duel.id } : defaultMap(), true);
  return l.slots.reduce((o, s, i) => (s.kind === 'bot' ? patchSlot(o, i, { bot: { ...DEFAULT_BOT, level: 0 } }) : o), l);
}
/** Rend la carte si elle est jouable, sinon null (données d'une ancienne version, stockage abîmé). */
export function validMap(raw: unknown): MapSpec | null {
  const m = raw as Partial<Record<string, unknown>> | null;
  if (m === null || typeof m !== 'object') return null;
  if (m.kind === 'fixed') return FIXED_MAPS.some((f) => f.id === m.id) ? { kind: 'fixed', id: String(m.id) } : null;
  const biome = BIOMES.find((b) => b === m.biome), size = (['small', 'medium', 'large'] as const).find((s) => s === m.size);
  const { seed, players } = m;
  if (m.kind !== 'random' || !biome || !size || !Number.isSafeInteger(seed) || !Number.isInteger(players)) return null;
  return { kind: 'random', seed: (seed as number) >>> 0, biome, size, players: Math.min(6, Math.max(2, players as number)) };
}
/** Relit le dernier salon solo en vérifiant chaque champ : rien d'incohérent ne peut en sortir. */
export function reviveLobby(raw: unknown, name: string): LobbyState {
  if (raw === null || raw === undefined) return firstLobby(name);
  const r = raw as Partial<LobbyState>;
  const map = validMap(r.map) ?? defaultMap();
  const base = createLobby(name, ME, map, true);
  if (typeof r !== 'object' || !Array.isArray(r.slots)) return base;
  const cap = mapCapacity(map);
  const saved = r.slots as (Partial<LobbySlot> | null)[];
  const me = saved.slice(0, cap).findIndex((s) => s?.kind === 'human');
  if (me < 0) return base;
  const colors = new Set<number>(), starts = new Set<number>();
  const slots = base.slots.map((d, i): LobbySlot => {
    const s = saved[i];
    if (i >= cap || !s) return d;
    const seated = i === me || s.kind === 'bot';
    const bot = s.bot && [0, 1, 2, 3, 4].includes(s.bot.level) && ['aggressive', 'balanced', 'economic'].includes(s.bot.temperament)
      ? { level: s.bot.level, temperament: s.bot.temperament } : DEFAULT_BOT;
    const own = typeof s.color === 'number' && PLAYER_COLORS[s.color] && !colors.has(s.color) ? s.color : PLAYER_COLORS.findIndex((_, c) => !colors.has(c));
    const start = seated && Number.isInteger(s.start) && s.start! >= 0 && s.start! < cap && !starts.has(s.start!) ? s.start! : -1;
    if (seated) colors.add(own);
    if (start >= 0) starts.add(start);
    return {
      kind: i === me ? 'human' : seated ? 'bot' : 'open', peer: i === me ? ME : null, name: i === me ? name : '',
      race: s.race === 'random' || RACES.some((x) => x === s.race) ? s.race! : 'random',
      color: own, team: Number.isInteger(s.team) && s.team! >= 0 && s.team! < MAX_PLAYERS ? s.team! : d.team,
      start, ready: seated, bot: seated && i !== me ? bot : null, ping: 0,
    };
  });
  const o = r.options;
  const good = o && [1000, 1500, 3000].includes(o.startGold) && ['low', 'normal', 'high'].includes(o.monsters);
  const l = { ...base, slots };
  return good ? setOptions(l, { startGold: o.startGold, monsters: o.monsters, fog: o.fog !== false, legends: o.legends !== false }) : l;
}

export function soloControl(name: string, launch: (c: MatchConfig) => void): LobbyControl {
  const lobby = signal<LobbyState>(reviveLobby(readStore(KEY), name));
  const edit = (f: (l: LobbyState) => LobbyState): void => { lobby.value = f(lobby.peek()); writeStore(KEY, lobby.peek()); };
  const mine = computed(() => lobby.value.slots.findIndex((s) => s.peer === ME));
  return {
    mode: 'solo', lobby, cut: signal(false), room: signal(null), chat: signal([]), isHost: signal(true), mine,
    problem: computed(() => lobbyProblem(lobby.value)),
    setMap: (map) => edit((l) => setMap(l, map)),
    setOptions: (o) => edit((l) => setOptions(l, o)),
    setKind: (i, kind, bot) => edit((l) => setSlotKind(l, i, kind, bot)),
    patch: (i, p) => edit((l) => patchSlot(l, i, p)),
    sit: (i) => edit((l) => moveHuman(l.slots[i]?.kind === 'open' ? l : setSlotKind(l, i, 'open'), ME, i)),
    kick: () => undefined, say: () => undefined, phrase: () => undefined,
    // Sans nom choisi, le joueur garde en partie celui que le salon affiche.
    start: () => { if (!lobbyProblem(lobby.peek())) launch(lobbyToMatch(patchSlot(lobby.peek(), mine.peek(), { name: lobby.peek().slots[mine.peek()]?.name || t('options.namePlaceholder') }), newSeed()).config); },
  };
}

export function netControl(net: NetClient, onRefused: (reason: StartRefusal) => void): LobbyControl {
  const isHost = computed(() => net.room.value?.isHost ?? false);
  const mine = computed(() => { const me = net.room.value?.me; return me ? net.lobby.value?.slots.findIndex((s) => s.peer === me) ?? -1 : -1; });
  return {
    mode: 'net', cut: computed(() => net.status.value !== 'online'), lobby: net.lobby, room: net.room, chat: net.chat, isHost, mine,
    problem: computed(() => (net.lobby.value ? lobbyProblem(net.lobby.value) : null)),
    setMap: (map) => net.setMap(map),
    setOptions: (o) => net.setOptions(o),
    setKind: (i, kind, bot) => net.setSlotKind(i, kind, bot),
    patch: (i, p) => { if (i === mine.peek()) net.want(p); else if (isHost.peek()) net.setSlot(i, p); },
    sit: (i) => net.takeSlot(i),
    kick: (i) => { const peer = net.lobby.peek()?.slots[i]?.peer; if (peer) net.kick(peer); },
    say: (text) => net.say(text, false),
    phrase: (n) => net.phrase(n, false),
    start: () => { const r = net.start(); if (!r.ok) onRefused(r.reason); },
  };
}
