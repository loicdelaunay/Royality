/**
 * Chaque mission est gagnable par quelqu'un qui joue correctement. Garde-fou large : les vraies mesures (réussite, durée, étoiles
 * par niveau et par réglage) viennent du banc d'essai, `npx tsx tests/scenario/arena.ts`, et sont dans docs/EQUILIBRAGE.md.
 */
import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../../src/sim/scenario/meta.ts';
import type { BotLevel } from '../../src/sim/types.ts';
import { play } from './play.ts';

const TRIES: readonly (readonly [BotLevel, number])[] = [[2, 107], [3, 114], [2, 121], [3, 128], [2, 135], [3, 142], [2, 149], [3, 156]];

describe('banc d’essai', () => {
  it.each(MISSIONS)('$id : le joueur automatique gagne en Normal', (m) => {
    const lost: string[] = [];
    for (const [level, seed] of TRIES) {
      const r = play(m.id, level, seed, { minutes: 32 });
      if (r.won) { expect(r.log.at(-1)![1]).toMatch(/outro|epilogue/); return; }
      lost.push(`${level}/${seed} ${r.cause} ${(r.ticks / 600).toFixed(1)}`);
    }
    expect(lost).toEqual([]);
  }, 120000);
  it('un souverain absent ne gagne pas la fin de l’histoire', () => {
    // Un coup de chance par mission reste possible : on en joue trois.
    for (const id of ['m08', 'm10', 'm11', 'm12', 'm13', 'm14', 'm15', 'm16', 'm17', 'm18', 'm19', 'm20']) expect([100, 107, 114].filter((seed) => play(id, 0, seed, { minutes: 25 }).won).length, id).toBeLessThanOrEqual(1);
  }, 180000);
});
