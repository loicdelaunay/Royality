/** Banc : 6 royaumes, carte 128x128, environ 200 unités. On mesure le temps processeur, pas l'horloge : la machine peut être partagée. */
import { expect, it } from 'vitest';
import { createSim } from '../../src/sim/sim.ts';
import type { RaceId } from '../../src/sim/types.ts';
import { config, putHero, steward } from './helpers.ts';

const RACES: RaceId[] = ['human', 'elf', 'dwarf', 'undead', 'human', 'elf'];
const N = 800;
/** Temps processeur du fil en ms. */
const cpu = (): number => { const u = process.cpuUsage(); return (u.user + u.system) / 1000; };
it('moins de 3 ms par tick en moyenne', () => {
  // La partie est déterministe : on la rejoue et on garde le meilleur temps de chaque tick, ce qui efface le bruit de la machine.
  const best = new Array<number>(N).fill(Infinity);
  let units = 0;
  for (let pass = 0; pass < 3; pass++) {
    const s = createSim({ ...config({ races: RACES, gold: 20000, seed: 5, fog: true }), map: { kind: 'fixed', id: 'dragon_crown' } });
    for (const p of s.state.players) {
      const b = s.building(p.palace)!;
      b.level = 3;
      for (let i = 0; i < 36; i++) putHero(s, p.slot, i % 4, b.x - 4 + (i % 9) * 1.4, b.y + 6 + Math.floor(i / 9), { level: 1 + (i % 5) });
    }
    units = 0;
    for (let i = 0; i < N; i++) {
      const cmds = s.state.players.flatMap((p) => steward(s, p.slot)), t = cpu();
      s.step(cmds);
      best[i] = Math.min(best[i]!, cpu() - t);
      s.drainEvents(); units += s.state.units.length;
    }
  }
  const avg = best.reduce((a, b) => a + b, 0) / N;
  best.sort((a, b) => a - b);
  const p99 = best[Math.floor(N * 0.99)]!;
  console.log(`banc sim : ${(units / N).toFixed(0)} unités, moyenne ${avg.toFixed(2)} ms, p99 ${p99.toFixed(2)} ms, max ${best[N - 1]!.toFixed(2)} ms`);
  expect(units / N).toBeGreaterThan(150);
  const slack = process.env.CI ? 3 : 1; // machine prêtée par GitHub : lente et partagée
  expect(avg).toBeLessThan(3 * slack);
  expect(p99).toBeLessThan(12 * slack);
});
