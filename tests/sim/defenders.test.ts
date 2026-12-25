/** Défendre un bâtiment, c'est déloger l'assaillant où qu'il soit autour des murs. */
import { describe, expect, it } from 'vitest';
import { UNITS } from '../../src/sim/content/index.ts';
import { flatMap, putBuilding, putHero, putHeroType, putUnit, setup, until } from './helpers.ts';

describe('défenseurs', () => {
  it.each(['mon_bandit', 'human_ranger', 'elf_archer'])('arrivés du mauvais côté, ils contournent les murs pour déloger un tireur (%s)', (type) => {
    const s = setup({ races: ['human', 'elf'], gold: 0, map: flatMap(64, { starts: [{ x: 8, y: 32 }, { x: 58, y: 58 }] }) }), g = putBuilding(s, 0, 'guild1', 20, 20);
    const y = 20 - UNITS[type]!.attack!.range + 0.2, foe = type.startsWith('mon') ? putUnit(s, -1, type, 21.5, y) : putHeroType(s, 1, type, 21.5, y);
    const hs = [0, 1, 2].map((i) => { const h = putHero(s, 0, 0, 22 + i, 40, { level: 4, loyalty: 90, courage: 90 }); h.home = g.id; return h; });
    let struck = false;
    until(s, 400, () => {
      // Il ne bouge pas de son poste et crible la guilde sans relâche.
      foe.hp = foe.maxHp; foe.activity = 'raid'; foe.target = g.id; foe.thinkAt = 1e9;
      struck ||= s.drainEvents().some((e) => e.t === 'attack' && e.dst === foe.id && hs.some((h) => h.id === e.src));
      return struck;
    });
    expect(struck).toBe(true);
  });
});
