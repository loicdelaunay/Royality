/** Personnage escorté, protections et troupes de mission : les petits crochets dont la campagne se sert. */
import { describe, expect, it } from 'vitest';
import type { ISim } from '../../src/sim/api.ts';
import { damageUnit } from '../../src/sim/systems/combat.ts';
import { addEffect } from '../../src/sim/systems/effects.ts';
import { protect, sendNpc, spawnNpc, stopNpc } from '../../src/sim/systems/npc.ts';
import { tickUnits } from '../../src/sim/systems/units.ts';
import type { Unit } from '../../src/sim/types.ts';
import { putHero, putUnit, setup, world } from './helpers.ts';

/** Une mission vide : seuls ses compteurs servent, son moteur ne tourne pas. */
function stage(): { s: ISim; vars: Record<string, number>; go: (n: number, each?: () => void) => void } {
  const s = setup({ legends: false, races: ['human', 'undead'] }), w = world(s), vars: Record<string, number> = {};
  s.state.scenario = { id: 'm02', objectives: [], fired: [], vars, actors: {}, banned: [] };
  return { s, vars, go: (n, each) => { for (let i = 0; i < n; i++) { w.beginTick(); tickUnits(w); w.endTick(); (s.state as { tick: number }).tick++; each?.(); } } };
}
const at = (u: Unit): [number, number] => [Math.round(u.x), Math.round(u.y)];

describe('personnage escorté', () => {
  it('marche seul vers sa destination, et s’y tient', () => {
    const { s, vars, go } = stage(), u = spawnNpc(world(s), 'npc_notary', 16, 24);
    go(30);
    expect(at(u)).toEqual([17, 25]);
    sendNpc(vars, u.id, 30.5, 26.5);
    go(60);
    expect(u.activity).toBe('travel'); expect(u.x).toBeGreaterThan(20);
    go(120);
    expect(u.activity).toBe('idle'); expect(Math.abs(u.x - 30.5) + Math.abs(u.y - 26.5)).toBeLessThan(1);
    sendNpc(vars, u.id, 40.5, 26.5); go(20); stopNpc(vars, u.id); go(2);
    const x = u.x; go(20);
    expect(u.x).toBe(x);
  });
  it('s’arrête devant l’ennemi armé, repart quand la voie est libre, et n’oublie pas où il allait', () => {
    const { s, vars, go } = stage(), u = spawnNpc(world(s), 'npc_notary', 16, 24), wolf = putUnit(s, -1, 'mon_wolf', 25, 24);
    sendNpc(vars, u.id, 34.5, 24.5);
    go(60, () => { wolf.thinkAt = 1e6; wolf.activity = 'idle'; });
    expect(u.activity).toBe('idle'); expect(u.x).toBeLessThan(21);
    addEffect(world(s), u, 'fear', 1, 10, -1);
    wolf.hp = 0;
    go(220);
    expect(u.x).toBeGreaterThan(33);
  });
  it('attaqué par les monstres et les rivaux du joueur, jamais par les siens ; il ne riposte pas', () => {
    const { s, go } = stage(), w = world(s), u = spawnNpc(w, 'npc_notary', 24, 24), ally = putHero(s, 0, 0, 25, 25), rival = putHero(s, 1, 0, 28, 24);
    rival.hero!.courage = 100;
    ally.hp = 0;
    go(80);
    expect(u.hp).toBeLessThan(u.maxHp); expect(rival.hp).toBe(rival.maxHp); expect(u.activity).not.toBe('fight');
    rival.hp = 0; u.hp = u.maxHp;
    const wolf = putUnit(s, -1, 'mon_wolf', 26, 24);
    go(80);
    expect(u.hp).toBeLessThan(u.maxHp); expect(wolf.target).toBe(u.id);
  });
});

it('un raid de mission peut viser un personnage', () => {
  const { s, go } = stage(), u = spawnNpc(world(s), 'npc_notary', 24, 10);
  for (let i = 0; i < 3; i++) { const m = putUnit(s, -1, i < 2 ? 'ink_blot' : 'ink_quill', 36, 11 + i); m.activity = 'raid'; m.target = u.id; }
  go(120);
  expect(u.hp).toBeLessThan(u.maxHp);
});
it('intouchable tant que la mission le protège', () => {
  const { s, vars } = stage(), w = world(s), boss = putUnit(s, -1, 'ink_boss', 24, 24), h = putHero(s, 0, 0, 26.5, 24, { courage: 100, level: 8 });
  protect(vars, boss.id, true);
  expect(damageUnit(w, boss, 500, 'magic', 0, 0)).toBe(0); expect(boss.hp).toBe(boss.maxHp);
  h.activity = 'fight'; h.target = boss.id;
  w.beginTick(); tickUnits(w);
  expect(h.activity).not.toBe('hunt');
  protect(vars, boss.id, false);
  expect(vars).toEqual({});
  expect(damageUnit(w, boss, 500, 'magic', 0, 0)).toBeGreaterThan(300);
});
