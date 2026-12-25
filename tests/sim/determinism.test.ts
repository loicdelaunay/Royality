import { describe, expect, it } from 'vitest';
import { createSim, createSimFromSnapshot } from '../../src/sim/sim.ts';
import type { ISim } from '../../src/sim/api.ts';
import type { MatchConfig, PlayerCommand, RaceId } from '../../src/sim/types.ts';
import { DOCTRINES_BY_RACE, ITEM_IDS } from '../../src/sim/content/index.ts';
import { proclaim } from '../../src/sim/systems/legends.ts';
import { fairSpot, openQuest } from '../../src/sim/systems/quests.ts';
import { dropItem, gainItem } from '../../src/sim/systems/relics.ts';
import { steward, world } from './helpers.ts';

const RACES: RaceId[] = ['human', 'elf', 'dwarf', 'undead', 'undead', 'elf'];
const match = (id: string, n: number, seed: number, fog = true): MatchConfig => ({
  seed, map: { kind: 'fixed', id },
  players: Array.from({ length: n }, (_, i) => ({ slot: i, name: `J${i}`, race: RACES[i]!, color: i, team: i % 3 === 2 ? 2 : i % 3, start: i, bot: i === 1 ? { level: 4 as const, temperament: 'balanced' as const } : null })),
  options: { startGold: 3000, monsters: 'high', fog },
});
const orders = (s: ISim): PlayerCommand[] => s.state.players.flatMap((p) => steward(s, p.slot));

describe('déterminisme', () => {
  it('deux simulations nourries des mêmes ordres restent identiques sur 6000 ticks', () => {
    const cfg = match('oasis', 4, 42), a = createSim(cfg), b = createSim(cfg);
    for (let i = 0; i < 6000; i++) {
      const cmds = orders(a);
      a.step(cmds);
      // La seconde interroge l'API entre deux ticks et draine ses événements à un autre rythme : aucune influence permise.
      b.step(JSON.parse(JSON.stringify(cmds)) as PlayerCommand[]);
      if (i % 7 === 0) { b.drainEvents(); b.power(0); b.incomePerMinute(1); b.canPlace(0, 'human_market', 20, 20); b.visibility(0); b.snapshot(); }
      if (i % 250 === 0) expect(b.hash()).toBe(a.hash());
    }
    expect(b.hash()).toBe(a.hash());
    expect(b.snapshot()).toBe(a.snapshot());
    expect(a.state.units.length).toBeGreaterThan(30);
  });

  it('une graine différente donne une autre partie', () => {
    const a = createSim(match('two_fords', 2, 1)), b = createSim(match('two_fords', 2, 2));
    for (let i = 0; i < 600; i++) { a.step([]); b.step([]); }
    expect(a.hash()).not.toBe(b.hash());
  });

  it.each([[4501, 'oasis', 4, true], [7303, 'dragon_crown', 6, true], [2222, 'two_fords', 2, false]] as const)('instantané au tick %i sur %s : la suite est identique', (at, id, n, fog) => {
    const a = createSim(match(id, n, at, fog));
    for (let i = 0; i < at; i++) a.step(orders(a));
    const json = a.snapshot(), b = createSimFromSnapshot(json);
    expect(b.hash()).toBe(a.hash());
    expect(b.snapshot()).toBe(json);
    for (const p of a.state.players) expect([...b.visibility(p.team)]).toEqual([...a.visibility(p.team)]);
    for (let i = 0; i < 1500; i++) {
      const cmds = orders(a);
      expect(orders(b)).toEqual(cmds);
      a.step(cmds); b.step(cmds);
      if (i % 100 === 0) expect(b.hash()).toBe(a.hash());
    }
    expect(b.snapshot()).toBe(a.snapshot());
  });

  it.each([['altar', 3], ['beast', 5], ['chest', 9]] as const)('légendes au plein milieu (%s) : édits, objets, recharges, objectif, objets à terre', (kind, seed) => {
    const a = createSim({ ...match('oasis', 4, seed), options: { startGold: 6000, monsters: 'high', fog: true } }), w = world(a);
    a.state.nextQuestAt = 0;
    for (let i = 0; i < 1400; i++) a.step(orders(a));
    // Chacun a de quoi se servir de tout : édits du premier rang au sommet, objets portés, au trésor et à terre.
    const items = [...ITEM_IDS];
    for (const p of a.state.players) {
      for (const d of DOCTRINES_BY_RACE[p.race]) if (d.branch === 'war' && d.alt !== 'b') proclaim(w, p.slot, d.id);
      for (const u of a.state.units.filter((o) => o.owner === p.slot && o.hero).slice(0, 2)) { const item = items.pop(); if (item) { gainItem(w, p.slot, item, u.x, u.y); a.step([{ slot: p.slot, cmd: { t: 'giveItem', item, hero: u.id } }]); } }
    }
    const spot = fairSpot(w)!;
    openQuest(w, { kind, ...spot, item: items.pop()!, life: 2400, beast: 'leg_owl' });
    dropItem(w, items.pop()!, spot.x + 5, spot.y + 5, 1);
    for (let i = 0; i < 500; i++) a.step(orders(a));
    expect(a.state.players.some((p) => p.edict !== null || p.doctrines.length > 3)).toBe(true);
    expect(a.state.units.some((u) => u.hero?.item)).toBe(true);
    const json = a.snapshot(), b = createSimFromSnapshot(json);
    expect(b.snapshot()).toBe(json);
    for (let i = 0; i < 1500; i++) {
      const cmds = orders(a);
      expect(orders(b)).toEqual(cmds);
      a.step(cmds); b.step(cmds);
      if (i % 50 === 0) expect(b.hash()).toBe(a.hash());
    }
    expect(b.snapshot()).toBe(a.snapshot());
    expect(a.state.itemsSeen.length).toBeGreaterThan(4);
  });

  it('l’état est du JSON pur', () => {
    const s = createSim(match('three_passes', 3, 5));
    for (let i = 0; i < 4000; i++) s.step(orders(s));
    expect(JSON.parse(JSON.stringify(s.state))).toEqual(s.state);
    const bad: string[] = [];
    const walk = (v: unknown, path: string): void => {
      if (typeof v === 'number' && !Number.isFinite(v)) bad.push(path);
      if (v === undefined) bad.push(path);
      if (typeof v === 'object' && v !== null) for (const [k, o] of Object.entries(v)) walk(o, `${path}.${k}`);
    };
    walk(s.state, 'state');
    expect(bad).toEqual([]);
    const ids = s.state.units.map((u) => u.id), bids = s.state.buildings.map((b) => b.id);
    expect(ids).toEqual([...ids].sort((x, y) => x - y));
    expect(bids).toEqual([...bids].sort((x, y) => x - y));
  });
});
