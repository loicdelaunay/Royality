import { describe, expect, it } from 'vitest';
import { RULES, UNITS } from '../../src/sim/content/index.ts';
import type { SimEvent } from '../../src/sim/types.ts';
import { flatMap, order, putBuilding, putHero, putUnit, run, setup, until, world } from './helpers.ts';

const reason = (e: SimEvent[]): string | null => { const r = e.find((o) => o.t === 'rejected'); return r?.t === 'rejected' ? r.reason : null; };

describe('primes d’attaque', () => {
  it('payée à la mort de la cible, partagée selon les dégâts', () => {
    const s = setup(), t = putUnit(s, -1, 'mon_troll', 24, 24);
    t.hp = t.maxHp = 200; t.thinkAt = 1e6;
    order(s, 0, { t: 'flag', kind: 'attack', x: 0, y: 0, target: t.id, gold: 300 });
    const f = s.state.flags[0]!;
    expect(f).toMatchObject({ kind: 'attack', target: t.id, gold: 300, owner: 0 });
    const a = putHero(s, 0, 0, 25, 24, { courage: 100 }), b = putHero(s, 0, 1, 21, 24, { courage: 100 }), stranger = putHero(s, 1, 0, 24, 25.2, { courage: 100 });
    let shares: [number, number][] = [];
    const seen: SimEvent[] = [];
    until(s, 600, () => { shares = f.shares.map(([i, n]) => [i, n]); seen.push(...s.drainEvents()); return !s.unit(t.id); });
    seen.push(...s.drainEvents());
    expect(s.flag(f.id)).toBeUndefined();
    expect(seen.find((e) => e.t === 'flagDone')).toMatchObject({ slot: 0, kind: 'attack', paid: 300 });
    expect(shares.length).toBeGreaterThan(0);
    expect(shares.every(([i]) => i === a.id || i === b.id)).toBe(true);
    const loot = UNITS['mon_troll']!.bounty;
    // Butin du troll en plus de la prime ; l'étranger n'a droit qu'au butin s'il a porté le coup fatal.
    expect(a.gold + b.gold).toBeGreaterThanOrEqual(300);
    expect(a.gold + b.gold).toBeLessThanOrEqual(300 + loot);
    expect(stranger.gold).toBeLessThanOrEqual(loot);
    expect(s.player(0).stats.flagsPaid).toBe(1);
  });
  it('remboursée si la cible tombe sans héros méritant ou disparaît', () => {
    const s = setup(), t = putUnit(s, -1, 'mon_rat', 24, 24); t.thinkAt = 1e6;
    order(s, 0, { t: 'flag', kind: 'attack', x: 0, y: 0, target: t.id, gold: 500 });
    const g = s.player(0).gold;
    t.expireAt = s.state.tick + 5;
    run(s, 8);
    expect(s.state.flags).toHaveLength(0);
    expect(s.player(0).gold - g).toBeGreaterThanOrEqual(500);
  });
});

describe('primes d’exploration et de défense', () => {
  it('exploration : un tiers chacun aux trois premiers arrivés', () => {
    const s = setup({ fog: true });
    order(s, 0, { t: 'flag', kind: 'explore', x: 24.5, y: 24.5, target: 0, gold: 300 });
    const id = s.state.flags[0]!.id;
    const hs = [0, 1, 2, 3].map((i) => putHero(s, 0, i, 14 + i, 14, { curiosity: 90, greed: 90 }));
    until(s, 900, () => !s.flag(id));
    const paid = hs.map((h) => h.gold).sort((a, b) => a - b);
    expect(paid.reduce((a, b) => a + b, 0)).toBe(300);
    expect(paid.filter((n) => n === 100)).toHaveLength(3);
  });
  it('exploration : un explorateur seul est payé, le reste revient au trésor', () => {
    const s = setup({ fog: true });
    order(s, 0, { t: 'flag', kind: 'explore', x: 20.5, y: 20.5, target: 0, gold: 300 });
    const id = s.state.flags[0]!.id, h = putHero(s, 0, 1, 14, 14, { curiosity: 90, greed: 90 });
    until(s, 1200, () => !s.flag(id));
    expect(h.gold).toBe(100);
    expect(s.player(0).stats.goldSpent).toBe(100);
  });
  it('défense : goutte à goutte aux héros présents, jusqu’à épuisement', () => {
    const s = setup(), b = putBuilding(s, 0, 'tower', 16, 8);
    order(s, 0, { t: 'flag', kind: 'defend', x: 0, y: 0, target: b.id, gold: 100 });
    const id = s.state.flags[0]!.id, h = putHero(s, 0, 0, 20, 14, { greed: 80, loyalty: 90 });
    const t = until(s, 1500, () => h.gold >= 30);
    expect(t).toBeLessThan(500);
    expect(h.activity).toBe('flagDefend');
    until(s, 1500, () => !s.flag(id));
    expect(h.gold).toBe(100);
  });
});

describe('ordres de prime', () => {
  it('valide, complète, retire et rembourse', () => {
    const s = setup({ gold: 2000 }), own = putHero(s, 0, 0, 12, 14), foe = putHero(s, 1, 0, 24, 24);
    const flag = (kind: 'attack' | 'explore' | 'defend', target: number, gold: number, x = 20.5, y = 20.5): string | null => reason(order(s, 0, { t: 'flag', kind, x, y, target, gold }));
    expect(flag('attack', 0, 100)).toBe('target');
    expect(flag('attack', own.id, 100)).toBe('target');
    expect(flag('defend', foe.id, 100)).toBe('target');
    expect(flag('attack', foe.id, 20)).toBe('invalid');
    expect(flag('attack', foe.id, 100.5)).toBe('invalid');
    expect(flag('attack', foe.id, 4000)).toBe('gold');
    expect(flag('explore', 0, 100, -5, 3)).toBe('target');
    expect(flag('attack', foe.id, 100)).toBeNull();
    // Même cible : la prime grossit au lieu de se dédoubler.
    expect(flag('attack', foe.id, 50)).toBeNull();
    expect(s.state.flags).toHaveLength(1);
    expect(s.state.flags[0]!.gold).toBe(150);
    const f = s.state.flags[0]!;
    expect(reason(order(s, 0, { t: 'flagAdd', id: f.id, gold: 50 }))).toBeNull();
    expect(f.gold).toBe(200);
    expect(reason(order(s, 1, { t: 'flagAdd', id: f.id, gold: 50 }))).toBe('invalid');
    expect(reason(order(s, 1, { t: 'flagRemove', id: f.id }))).toBe('invalid');
    expect(reason(order(s, 0, { t: 'flagRemove', id: f.id }))).toBeNull();
    expect(s.state.flags).toHaveLength(0);
    expect(s.player(0).stats.goldSpent).toBe(0);
    s.player(0).gold = 5000;
    for (let i = 0; i < RULES.flagsPerPlayer; i++) expect(flag('defend', 0, 50, 15.5 + i, 30.5)).toBeNull();
    expect(flag('defend', 0, 50, 30.5, 10.5)).toBe('limit');
  });
  it('refuse une cible hors de vue et un lieu inaccessible', () => {
    const map = flatMap(48, {}, (t, w) => { for (let y = 20; y < 34; y++) for (let x = 14; x < 28; x++) t[y * w + x] = 3; });
    const s = setup({ fog: true, map }), foe = putHero(s, 1, 0, 40, 30);
    expect(reason(order(s, 0, { t: 'flag', kind: 'attack', x: 0, y: 0, target: foe.id, gold: 100 }))).toBe('fog');
    expect(reason(order(s, 0, { t: 'flag', kind: 'attack', x: 0, y: 0, target: s.player(1).palace, gold: 100 }))).toBe('fog');
    expect(reason(order(s, 0, { t: 'flag', kind: 'explore', x: 21, y: 27, target: 0, gold: 100 }))).toBe('target');
    expect(reason(order(s, 0, { t: 'flag', kind: 'explore', x: 40, y: 40, target: 0, gold: 100 }))).toBeNull();
  });
  it('une prime dérisoire et lointaine est refusée, une belle prime attire', () => {
    let mocked = 0;
    const go = (gold: number): number => {
      const s = setup({ seed: 3, fog: true, map: flatMap(96) }), g = putBuilding(s, 0, 'guild1', 13, 8);
      for (let i = 0; i < 4; i++) { const h = putHero(s, 0, 1, 14 + i, 13, { greed: 60, loyalty: 45, curiosity: 20 }); h.home = g.id; }
      order(s, 0, { t: 'flag', kind: 'explore', x: 70.5, y: 60.5, target: 0, gold });
      mocked = run(s, 200).filter((e) => e.t === 'speech' && e.kind === 'flagRefuse').length;
      return world(s).s.units.filter((u) => u.activity === 'flagExplore').length;
    };
    expect(go(50)).toBe(0);
    // Et cela se dit, sans que tout le monde ricane en boucle.
    expect(mocked).toBeGreaterThan(0);
    expect(mocked).toBeLessThanOrEqual(8);
    expect(go(400)).toBeGreaterThanOrEqual(2);
  });
});
