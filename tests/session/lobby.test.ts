/** Règles du salon : personne sans siège, jamais deux royaumes de la même couleur. */
import { signal } from '@preact/signals';
import { describe, expect, it } from 'vitest';
import { lobbyToMatch, setMap } from '../../src/game/lobby.ts';
import { LobbyDesk } from '../../src/net/lobbydesk.ts';
import type { LobbyState } from '../../src/net/protocol.ts';
import type { MapSpec } from '../../src/sim/types.ts';

const DUEL: MapSpec = { kind: 'fixed', id: 'two_fords' }, FOUR: MapSpec = { kind: 'fixed', id: 'oasis' }, SIX: MapSpec = { kind: 'fixed', id: 'dragon_crown' };
function room(guests: string[]): { desk: LobbyDesk; now: () => LobbyState; seats: () => string[] } {
  const lobby = signal<LobbyState | null>(null);
  const desk = new LobbyDesk({ me: 'h', lobby, isHost: () => true, sendAll: () => undefined, summary: () => undefined, kick: () => undefined });
  desk.openWith('Hôte', 'private', null, []);
  for (const g of guests) desk.joined(g, g.toUpperCase());
  const now = (): LobbyState => lobby.peek()!;
  return { desk, now, seats: () => now().slots.map((s) => s.peer ?? s.kind) };
}

describe('changer de carte', () => {
  it('refuse une carte où un joueur présent n’aurait plus de siège', () => {
    const { desk, now, seats } = room(['a', 'b', 'c']);
    desk.setMap(FOUR);
    desk.setMap(DUEL);
    expect(now().map).toEqual(FOUR);
    desk.setMap({ kind: 'random', seed: 4, biome: 'snow', size: 'medium', players: 3 });
    expect(now().map).toEqual(FOUR);
    expect(seats()).toEqual(['h', 'a', 'b', 'c', 'closed', 'closed']);
  });
  it('fait remonter un joueur assis trop loin, et rouvre les places d’une carte plus grande', () => {
    const { desk, now, seats } = room(['a']);
    desk.setMap(SIX);
    desk.takeSlot('a', 5);
    desk.setSlotKind(1, 'bot');
    desk.setMap(DUEL);
    expect(seats()).toEqual(['h', 'a', 'closed', 'closed', 'closed', 'closed']);
    desk.setMap(SIX);
    expect(now().slots.slice(2).every((s) => s.kind === 'open')).toBe(true);
  });
  it('se refuse aussi sans l’hôte réseau (règle partagée)', () => {
    const { now } = room(['a', 'b']);
    expect(setMap(now(), DUEL)).toBe(now());
  });
});

describe('couleurs', () => {
  it('une IA posée sur une place dont la couleur est prise en reçoit une autre, et la garde en partie', () => {
    const { desk, now } = room([]);
    desk.want('h', { color: 1 });
    for (const i of [1, 2, 3]) desk.setSlotKind(i, 'bot');
    const shown = now().slots.slice(0, 4).map((s) => s.color);
    expect(new Set(shown).size).toBe(4);
    expect(lobbyToMatch(now(), 7).config.players.map((p) => p.color)).toEqual(shown);
    // Régler le niveau d'une IA ne change pas sa couleur.
    desk.setSlotKind(1, 'bot', { level: 4, temperament: 'aggressive' });
    expect(now().slots[1]!.color).toBe(shown[1]);
  });
});
