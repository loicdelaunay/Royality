import { describe, expect, it } from 'vitest';
import { has } from '../../src/i18n/index.ts';
import { lobbyProblem, mapCapacity, SMALL_MAX } from '../../src/game/lobby.ts';
import type { LobbyState } from '../../src/net/protocol.ts';
import { FIXED_MAPS } from '../../src/sim/map/index.ts';
import type { MatchConfig } from '../../src/sim/types.ts';
import { REFUSAL, reviveLobby, soloControl, validMap } from '../../src/ui/menus/lobby/controller.ts';

const seated = (l: LobbyState): LobbyState['slots'] => l.slots.filter((s) => s.kind === 'human' || s.kind === 'bot');
const unique = (a: number[]): boolean => new Set(a).size === a.length;

describe('salon solo', () => {
  it('propose par défaut une partie jouable', () => {
    const l = reviveLobby(null, 'Loïc');
    expect(lobbyProblem(l)).toBeNull();
    expect(l.slots[0]).toMatchObject({ kind: 'human', name: 'Loïc', peer: 'me' });
  });
  it('retrouve le salon tel qu\'il était', () => {
    const c = soloControl('Loïc', () => undefined);
    c.patch(0, { race: 'dwarf', color: 5, start: 2 });
    c.setKind(1, 'bot', { level: 4, temperament: 'aggressive' });
    c.setKind(2, 'open');
    c.setOptions({ startGold: 3000, fog: false });
    c.sit(2);
    const again = reviveLobby(JSON.parse(JSON.stringify(c.lobby.value)), 'Loïc');
    expect(again).toEqual(c.lobby.value);
    expect(again.slots[2]).toMatchObject({ kind: 'human', race: 'dwarf', color: 5, start: 2 });
    expect(again.slots[1]!.bot).toEqual({ level: 4, temperament: 'aggressive' });
  });
  it('ne laisse passer ni couleur ni départ en double, ni valeur absurde', () => {
    const base = reviveLobby(null, 'A');
    const bad = { ...base, slots: base.slots.map((s) => ({ ...s, color: 3, start: 1, team: 42, race: 'orc', bot: { level: 9, temperament: 'fou' } })), options: { startGold: 1e9, monsters: 'x', fog: 1 } };
    const l = reviveLobby(bad, 'A');
    const on = seated(l);
    expect(unique(on.map((s) => s.color))).toBe(true);
    expect(unique(on.map((s) => s.start).filter((s) => s >= 0))).toBe(true);
    expect(on.every((s) => s.race === 'random' && s.team < 6)).toBe(true);
    expect(l.options.startGold).toBe(1500);
  });
  it.each([5, 'x', [], { slots: [] }, { slots: [null, null] }, { map: { kind: 'fixed', id: 'disparue' } }])('survit à %j', (raw) => {
    expect(lobbyProblem(reviveLobby(raw, 'A'))).toBeNull();
  });
  it('lance avec le joueur humain, où qu\'il soit assis', () => {
    const got: MatchConfig[] = [];
    const c = soloControl('Loïc', (m) => got.push(m));
    c.setKind(3, 'open');
    c.sit(3);
    c.start();
    expect(got[0]!.players.filter((p) => p.bot === null).map((p) => p.name)).toEqual(['Loïc']);
  });
  it('refuse de lancer une partie sans adversaire', () => {
    const got: MatchConfig[] = [];
    const c = soloControl('Loïc', (m) => got.push(m));
    c.lobby.value!.slots.forEach((s, i) => { if (s.kind === 'bot') c.setKind(i, 'open'); });
    expect(c.problem.value).toBe('tooFew');
    c.start();
    expect(got).toHaveLength(0);
  });
});

describe('petite carte au hasard', () => {
  const small = (players: number) => ({ kind: 'random', seed: 5, biome: 'meadow', size: 'small', players }) as const;
  it('passe en taille moyenne au-delà de quatre royaumes, d\'où qu\'elle vienne', () => {
    const c = soloControl('Loïc', () => undefined);
    c.setMap(small(SMALL_MAX));
    expect(c.lobby.value!.map).toMatchObject({ size: 'small' });
    for (const n of [5, 6]) { c.setMap(small(n)); expect(c.lobby.value!.map).toMatchObject({ size: 'medium', players: n }); }
    expect(reviveLobby({ ...c.lobby.value!, map: small(6) }, 'A').map).toMatchObject({ size: 'medium', players: 6 });
  });
});

describe('refus de lancer', () => {
  it.each(Object.entries(REFUSAL))('« %s » est expliqué', (_, key) => { expect(has(key)).toBe(true); });
});

describe('cartes enregistrées', () => {
  it('reconnaît les cartes fixes et borne les cartes au hasard', () => {
    for (const m of FIXED_MAPS) expect(validMap({ kind: 'fixed', id: m.id })).toEqual({ kind: 'fixed', id: m.id });
    expect(validMap({ kind: 'random', seed: 12, biome: 'snow', size: 'small', players: 99 })).toMatchObject({ players: 6 });
    expect(validMap({ kind: 'random', seed: 'x', biome: 'snow', size: 'small', players: 2 })).toBeNull();
    expect(validMap(null)).toBeNull();
  });
  it('donne à chaque carte fixe autant de départs qu\'annoncé', () => {
    for (const m of FIXED_MAPS) expect(mapCapacity({ kind: 'fixed', id: m.id })).toBe(m.players);
  });
});
