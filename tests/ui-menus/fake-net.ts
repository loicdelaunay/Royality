/** Faux client réseau pour les démonstrations d'écran : même façade que createNetClient, sans serveur. */
import { signal } from '@preact/signals';
import * as rules from '../../src/game/lobby.ts';
import type { ChatLine, MatchStart, NetClient, NetError, RoomView } from '../../src/net/api.ts';
import type { ChatMsg, LobbyState, RoomSummary, RoomVisibility } from '../../src/net/protocol.ts';
import type { MapSpec } from '../../src/sim/types.ts';

export type Scenario = 'online' | 'offline' | 'guest' | 'empty';
const MAP: MapSpec = { kind: 'fixed', id: 'oasis' };

export function fakeNet(scenario: Scenario): NetClient {
  const status = signal<'offline' | 'connecting' | 'online'>('offline');
  const error = signal<NetError | null>(null), rooms = signal<RoomSummary[]>([]), room = signal<RoomView | null>(null);
  const lobby = signal<LobbyState | null>(null), chat = signal<ChatLine[]>([]), match = signal<MatchStart | null>(null);
  let me = 'Loïc', heard = 0;
  const line = (m: ChatMsg): ChatLine => ({ ...m, id: ++heard, mine: m.from === me });
  const edit = (f: (l: LobbyState) => LobbyState): void => { if (lobby.peek()) lobby.value = f(lobby.peek()!); };
  const mine = (): number => lobby.peek()!.slots.findIndex((s) => s.peer === 'p-me');
  const enter = (code: string, visibility: RoomVisibility, host: boolean): void => {
    let l = rules.createLobby(host ? me : 'Aliénor', host ? 'p-me' : 'p-ali', MAP, false);
    l = rules.addHuman(l, host ? 'p-ali' : 'p-me', host ? 'Aliénor' : me) ?? l;
    l = rules.addHuman(l, 'p-bob', 'Bohémond de Long-Nom') ?? l;
    l = rules.setSlotKind(l, 3, 'bot', { level: 4, temperament: 'aggressive' });
    l = rules.patchSlot(l, 0, { start: 0, race: 'elf' });
    l = rules.patchSlot(l, 1, { start: 2, race: 'dwarf', ready: host });
    l = rules.patchSlot(l, 2, { race: 'undead' });
    l = { ...l, visibility, slots: l.slots.map((s, i) => ({ ...s, ping: i === 1 ? 24 : i === 2 ? 312 : 0 })) };
    room.value = {
      code, joinUrl: `https://royality.exemple.fr/?join=${code}`, visibility, me: 'p-me', host: host ? 'p-me' : 'p-ali', isHost: host,
      links: { [host ? 'p-ali' : 'p-me']: { name: 'Aliénor', link: 'direct', ping: 24 }, 'p-bob': { name: 'Bohémond de Long-Nom', link: 'relay', ping: 312 } },
    };
    lobby.value = l;
    chat.value = visibility === 'private'
      ? ([{ from: 'Aliénor', slot: 1, text: 'Je prends les nains, ils ont de meilleures barbes.', team: false }, { from: 'Bohémond de Long-Nom', slot: 2, phrase: 1, team: false }, { from: me, slot: 0, text: 'On joue sur Oasis ?', team: false }] as ChatMsg[]).map(line)
      : [line({ from: 'Aliénor', slot: 1, phrase: 0, team: false })];
  };
  return {
    status, error, rooms, room, lobby, chat, match, rejoining: signal(false),
    connect: async (name) => {
      me = name;
      if (status.peek() === 'online') return true;
      status.value = 'connecting';
      await new Promise((r) => { setTimeout(r, 120); });
      if (scenario === 'offline') { status.value = 'offline'; error.value = 'offline'; return false; }
      status.value = 'online';
      return true;
    },
    disconnect: () => { status.value = 'offline'; },
    watchRooms: (on) => {
      rooms.value = !on || scenario === 'empty' || scenario === 'offline' ? [] : [
        { code: 'KRB7X', host: 'Mamie', map: 'two_fords', humans: 1, maxHumans: 2, bots: 0, visibility: 'private', started: false, lan: true },
        { code: 'QWE23', host: 'Radegonde', map: 'dragon_crown', humans: 3, maxHumans: 5, bots: 1, visibility: 'public', started: false, lan: false },
        { code: 'QWE24', host: 'xX_Tancrède_Xx', map: 'random', humans: 4, maxHumans: 4, bots: 0, visibility: 'public', started: false, lan: false },
        { code: 'QWE25', host: 'Isaure', map: 'oasis', humans: 2, maxHumans: 4, bots: 2, visibility: 'public', started: true, lan: false },
      ];
    },
    create: async (v) => { enter('KRB7X', v, true); return true; },
    join: async (code) => { if (code === 'ZZZZZ') { error.value = 'noRoom'; return false; } enter(code, 'private', scenario !== 'guest'); return true; },
    leave: () => { room.value = null; lobby.value = null; chat.value = []; },
    clearError: () => { error.value = null; },
    setMap: (m) => edit((l) => rules.setMap(l, m)), setOptions: (o) => edit((l) => rules.setOptions(l, o)),
    setSlotKind: (i, k, b) => edit((l) => rules.setSlotKind(l, i, k, b)), setSlot: (i, p) => edit((l) => rules.patchSlot(l, i, p)),
    kick: (p) => edit((l) => rules.removeHuman(l, p)),
    start: () => (rules.lobbyProblem(lobby.peek()!) ? { ok: false, reason: 'notReady' } : { ok: true }),
    want: (p) => edit((l) => rules.patchSlot(l, mine(), p)), takeSlot: (i) => edit((l) => rules.moveHuman(l, 'p-me', i)),
    say: (text, team) => { chat.value = [...chat.peek(), line({ from: me, slot: mine(), text, team })]; },
    phrase: (n, team) => { chat.value = [...chat.peek(), line({ from: me, slot: mine(), phrase: n, team })]; },
    endMatch: () => { match.value = null; },
  };
}
