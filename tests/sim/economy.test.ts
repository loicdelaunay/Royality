import { describe, expect, it } from 'vitest';
import { BUILDINGS, RULES, SHOP } from '../../src/sim/content/index.ts';
import { flatMap, putBuilding, putHero, putUnit, run, setup, until, world } from './helpers.ts';

describe('boucle économique', () => {
  it('l’or des bâtiments n’entre au trésor qu’à l’arrivée du collecteur, bonus humain compris', () => {
    const s = setup({ gold: 0 }), m = putBuilding(s, 0, 'market', 16, 8);
    m.gold = 200;
    const before = s.player(0).gold;
    const c = until(s, 300, () => s.state.units.some((u) => u.type === 'human_collector' && u.gold >= 200));
    const u = s.state.units.find((o) => o.gold >= 200)!, carried = u.gold;
    expect(m.gold).toBe(0);
    // En chemin, seul le revenu direct du palais est tombé.
    expect(s.player(0).gold - before).toBeLessThanOrEqual(Math.ceil((c / 600) * 110) + 3);
    let jump = 0;
    until(s, 300, () => { const g = s.player(0).gold; s.step([]); jump = s.player(0).gold - g; return jump > 100; });
    expect(jump).toBeGreaterThanOrEqual(Math.round(carried * RULES.humanTaxBonus));
    expect(jump).toBeLessThan(Math.round(carried * RULES.humanTaxBonus) + 5);
  });
  it('le palais verse exactement son revenu en une minute', () => {
    const s = setup({ gold: 0, races: ['dwarf', 'undead'] });
    run(s, 600);
    expect(s.player(0).stats.goldEarned).toBe(BUILDINGS['dwarf_palace']!.income![0]);
  });
  it('un collecteur tué lâche sa sacoche au héros tueur', () => {
    const s = setup(), c = s.state.units.find((u) => u.owner === 0 && u.type === 'human_collector')!;
    world(s).leave(c); c.x = 24; c.y = 24; c.gold = 120; c.activity = 'deliver'; c.hp = 1;
    const h = putHero(s, 1, 1, 25.5, 24);
    run(s, 1);
    let ev: string[] = [];
    until(s, 60, () => { ev = ev.concat(s.drainEvents().flatMap((e) => (e.t === 'alert' ? [e.kind] : []))); return !s.unit(c.id); });
    ev = ev.concat(s.drainEvents().flatMap((e) => (e.t === 'alert' ? [e.kind] : [])));
    expect(h.gold).toBe(120);
    expect(ev).toContain('collectorKilled');
    // Il est remplacé un peu plus tard.
    until(s, 400, () => s.state.units.filter((u) => u.owner === 0 && u.type === 'human_collector').length === 2);
  });
  it('le héros paie l’impôt en repassant à sa guilde, puis achète', () => {
    const s = setup(), g = putBuilding(s, 0, 'guild1', 13, 8), m = putBuilding(s, 0, 'market', 13, 13), f = putBuilding(s, 0, 'forge', 18, 8);
    s.player(0).research.push('potions', 'weapon1', 'armor1');
    const h = putHero(s, 0, 0, 22, 22, { loyalty: 90 });
    h.home = g.id; h.gold = 400; h.hero!.untaxed = 400;
    // Or versé dans chaque caisse, en suivant les hausses d'un tick à l'autre (les collecteurs la vident).
    const got = new Map([g, m, f].map((b) => [b.id, 0])), last = new Map([g, m, f].map((b) => [b.id, 0]));
    const watch = (): void => { for (const b of [g, m, f]) { if (b.gold > last.get(b.id)!) got.set(b.id, got.get(b.id)! + b.gold - last.get(b.id)!); last.set(b.id, b.gold); } };
    until(s, 2400, () => { watch(); return h.hero!.untaxed === 0 && h.hero!.weapon === 1 && h.hero!.armor === 1 && h.hero!.potions === 3; });
    expect(got.get(g.id)).toBe(100);
    expect(got.get(f.id)).toBeGreaterThanOrEqual(SHOP.weapon[0] + SHOP.armor[0]);
    expect(got.get(m.id)).toBeGreaterThanOrEqual(3 * SHOP.potion);
    expect(h.gold).toBe(400 - 100 - SHOP.weapon[0] - SHOP.armor[0] - 3 * SHOP.potion);
  });
  it('des maisons apparaissent près du palais et paient l’impôt', () => {
    const s = setup();
    run(s, 2400);
    const houses = s.state.buildings.filter((b) => b.type === 'human_house' && b.owner === 0);
    expect(houses.length).toBe(RULES.houses[0]);
    expect(houses.every((b) => b.progress === 1 || b.bornAt > 2000)).toBe(true);
  });
  it('comptoir nain doublé, forêts elfes comptées et plafonnées', () => {
    const map = flatMap(48, { deposits: [{ x: 14, y: 8 }] }, (t, w) => { for (let y = 34; y < 47; y++) for (let x = 34; x < 38; x++) t[y * w + x] = 5; });
    const s = setup({ races: ['dwarf', 'elf'], map });
    const base = s.incomePerMinute(0);
    putBuilding(s, 0, 'post', 14, 8);
    expect(s.incomePerMinute(0) - base).toBe(BUILDINGS['dwarf_post']!.income![0]! * RULES.dwarfPostMultiplier);
    const forest = s.incomePerMinute(1) - BUILDINGS['elf_palace']!.income![0]!;
    expect(forest).toBeGreaterThan(10);
    expect(forest).toBeLessThanOrEqual(RULES.elfForestCap);
    const g = s.player(1).stats.goldEarned;
    run(s, 600);
    expect(s.player(1).stats.goldEarned - g).toBeGreaterThanOrEqual(BUILDINGS['elf_palace']!.income![0]! + forest - 1);
  });
  it('les caravanes humaines rapportent selon la distance', () => {
    const s = setup({ map: flatMap(48, { deposits: [{ x: 40, y: 8 }] }) });
    putBuilding(s, 0, 'unique', 13, 8); putBuilding(s, 0, 'post', 40, 8);
    until(s, 20, () => s.state.units.some((u) => u.type === 'human_caravan'));
    const c = s.state.units.find((u) => u.type === 'human_caravan')!;
    until(s, 400, () => c.gold > 0);
    // 27 tuiles de centre à centre moins l'écart des portes : bien plus que le minimum garanti.
    expect(c.gold).toBeGreaterThan(RULES.caravanMinGold);
    expect(c.gold).toBeGreaterThanOrEqual(Math.floor(25 * RULES.caravanGoldPerTile));
    until(s, 400, () => !s.unit(c.id));
    expect(s.drainEvents().some((e) => e.t === 'gold' && e.amount >= Math.floor(25 * RULES.caravanGoldPerTile))).toBe(true);
  });
  it('bâtiments elfes : ils guérissent et grandissent seuls ; Arbre-Mère : soin de zone', () => {
    const s = setup({ races: ['elf', 'human'] }), g = putBuilding(s, 0, 'guild1', 13, 8), t = putBuilding(s, 0, 'tower', 13, 13);
    for (const u of s.state.units) if (u.type === 'elf_builder') u.hp = 0;
    s.building(s.player(0).palace)!.level = 2;
    g.hp = 100;
    run(s, 100);
    expect(g.hp).toBeGreaterThanOrEqual(100 + 10 * RULES.elfRegen);
    run(s, RULES.elfGrowTicks);
    expect(g.level).toBe(2); expect(t.level).toBe(2);
    putBuilding(s, 0, 'unique', 18, 8);
    const h = putHero(s, 0, 0, 20, 13); h.hp = 40; h.thinkAt = s.state.tick + 99;
    run(s, 40);
    expect(h.hp).toBeGreaterThan(43);
  });
  it('morts-vivants : âmes, squelettes relevés, vol de vie, puits', () => {
    const s = setup({ races: ['undead', 'human'] });
    const kills = 60, h = putHero(s, 0, 0, 24, 24, { level: 10 });
    let souls = 0, raised = 0;
    for (let i = 0; i < kills; i++) {
      const r = putUnit(s, -1, 'mon_rat', h.x + 0.8, h.y); r.hp = 1; h.hp = Math.min(h.hp, h.maxHp - 20);
      const hp = h.hp;
      run(s, 14).forEach((e) => { if (e.t === 'gold') souls += e.amount; if (e.t === 'unitSpawned' && e.type === 'sum_skeleton') raised++; });
      if (i === 0) expect(h.hp).toBeGreaterThanOrEqual(hp);
    }
    expect(souls).toBeGreaterThanOrEqual(40 * RULES.soulGold);
    expect(raised).toBeGreaterThan(2);
    expect(raised).toBeLessThan(30);
    putBuilding(s, 0, 'unique', 13, 8);
    run(s, 5);
    expect(s.state.units.some((u) => u.type === 'sum_skeleton' && u.home !== 0)).toBe(true);
  });
  it('les bâtisseurs réparent gratuitement', () => {
    const s = setup({ gold: 0 }), g = putBuilding(s, 0, 'guild1', 13, 8);
    g.hp = 200;
    until(s, 700, () => g.hp >= BUILDINGS['human_guild1']!.hp[0]!);
    expect(s.player(0).stats.goldSpent).toBe(0);
  });
});
