/** Prime d'attaque retirée en plein siège : les attaquants ne travaillent pas pour rien. */
import { describe, expect, it } from 'vitest';
import { flatMap, order, putBuilding, putHero, setup, until } from './helpers.ts';

describe('prime d’attaque retirée', () => {
  it('chacun garde sa part, selon ses dégâts ; le reste revient au trésor', () => {
    const s = setup({ gold: 5000, map: flatMap(64) }), t = putBuilding(s, 1, 'guild1', 36, 36), whole = t.hp;
    const hs = [0, 1, 2].map((i) => putHero(s, 0, 0, 30 + i, 34, { level: 3, courage: 100 }));
    order(s, 0, { t: 'flag', kind: 'attack', x: 0, y: 0, target: t.id, gold: 4000 });
    const f = s.state.flags[0]!;
    expect(s.flagRefund(f.id)).toBe(4000);
    until(s, 3000, () => t.hp < whole * 0.1);
    const back = s.flagRefund(f.id), spent = s.player(0).stats.goldSpent, before = hs.map((h) => h.gold);
    expect(back).toBeLessThan(4000 * 0.2);
    order(s, 0, { t: 'flagRemove', id: f.id });
    expect(s.state.flags).toHaveLength(0);
    expect(spent - s.player(0).stats.goldSpent).toBe(back);
    expect(hs.reduce((n, h, i) => n + h.gold - before[i]!, 0)).toBe(4000 - back);
  });
});
