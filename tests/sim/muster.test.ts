/** Attaque en bande : on attend les retardataires, pas la mort de ceux qui sont déjà au contact. */
import { describe, expect, it } from 'vitest';
import { flatMap, order, putBuilding, putHero, run, setup } from './helpers.ts';

describe('attaque en bande', () => {
  /** Une tour mise à prix, un héros arrivé en lisière, un autre loin derrière ; rend la distance du premier après 5 s. */
  const wait = (engaged: boolean): number => {
    const s = setup({ map: flatMap(96) }), t = putBuilding(s, 1, 'tower', 50, 20);
    order(s, 0, { t: 'flag', kind: 'attack', x: 0, y: 0, target: t.id, gold: 300 });
    const f = s.state.flags[0]!, at = engaged ? [38.5, 15, 47] : [38.5, 15];
    const hs = at.map((x) => { const h = putHero(s, 0, 0, x, 21, { courage: 100 }); h.activity = 'flagAttack'; h.target = f.id; h.thinkAt = 1e9; return h; });
    run(s, 50);
    return 50 - hs[0]!.x;
  };
  it('attend les retardataires hors de portée', () => { expect(wait(false)).toBeGreaterThan(9.5); });
  it('n’attend plus dès qu’un compagnon se bat sur la cible', () => { expect(wait(true)).toBeLessThan(6); });
});
