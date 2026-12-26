import { describe, expect, it } from 'vitest';
import { createSim } from '../../src/sim/sim.ts';
import type { ISim } from '../../src/sim/api.ts';
import { RULES, UNITS } from '../../src/sim/content/index.ts';
import { addEffect } from '../../src/sim/systems/effects.ts';
import { damageUnit } from '../../src/sim/systems/combat.ts';
import type { MatchConfig, RaceId } from '../../src/sim/types.ts';
import { config, flatMap, putBuilding, putHero, putHeroType, putUnit, run, setup, steward, until, world } from './helpers.ts';

const RACES: RaceId[] = ['undead', 'human', 'dwarf', 'elf', 'human', 'undead'];

describe('décisions', () => {
  it('blessé, il fuit, se repose dans sa guilde et en ressort guéri', () => {
    const s = setup(), g = putBuilding(s, 0, 'guild2', 13, 8), h = putHero(s, 0, 1, 20, 16, { courage: 40 });
    h.home = g.id; h.hp = 15;
    const wolf = putUnit(s, -1, 'mon_slime', 21, 16); wolf.target = h.id; wolf.activity = 'fight';
    until(s, 40, () => h.activity === 'flee');
    until(s, 400, () => h.inside !== 0);
    expect(h.activity).toBe('rest');
    until(s, 600, () => h.inside === 0);
    expect(h.hp / h.maxHp).toBeGreaterThan(0.9);
  });
  it('boit une potion en danger', () => {
    const s = setup(), h = putHero(s, 0, 0, 24, 24, { potions: 2 });
    const o = putUnit(s, -1, 'mon_orc', 25, 24); o.target = h.id;
    h.hp = 40;
    until(s, 60, () => h.hero!.potions === 1);
    expect(h.hp).toBeGreaterThan(60);
  });
  it('riposte et vient au secours d’un compagnon', () => {
    const s = setup(), a = putHero(s, 0, 0, 24, 24), b = putHero(s, 0, 1, 27, 27);
    const o = putUnit(s, -1, 'mon_goblin', 24.8, 24); o.target = a.id; o.activity = 'fight';
    until(s, 60, () => a.activity === 'fight' && a.target === o.id);
    until(s, 60, () => b.target === o.id);
    until(s, 300, () => !s.unit(o.id));
    expect(a.hero!.xp + b.hero!.xp).toBeGreaterThanOrEqual(17);
    expect(a.gold + b.gold).toBe(UNITS['mon_goblin']!.bounty);
  });
  it('défend sa guilde attaquée', () => {
    const s = setup(), g = putBuilding(s, 0, 'guild1', 13, 8), h = putHero(s, 0, 0, 10, 16, { loyalty: 90, courage: 85 });
    h.home = g.id;
    const o = putUnit(s, -1, 'mon_orc', 17, 9); o.activity = 'raid'; o.target = g.id;
    until(s, 400, () => !s.unit(o.id) || h.target === o.id);
  });
  it('n’attaque pas seul un palais défendu', () => {
    const s = setup();
    s.state.tick = 9000;
    const h = putHero(s, 0, 0, 30, 30, { greed: 100, courage: 95 });
    run(s, 900, () => expect(h.activity).not.toBe('raid'));
    expect(s.unit(h.id)).toBeDefined();
  });
  it('explore quand la carte est inconnue', () => {
    const s = setup({ fog: true, map: flatMap(64) }), h = putHero(s, 0, 1, 12, 14, { curiosity: 95 });
    const seen = (): number => s.visibility(0).reduce((n, v) => n + (v > 0 ? 1 : 0), 0), before = seen();
    run(s, 900);
    expect(seen()).toBeGreaterThan(before + 200);
    expect(h.hero!.level).toBe(1);
  });
  it('monte de niveau et gagne PV et dégâts', () => {
    const s = setup(), h = putHero(s, 0, 0, 24, 24);
    for (let i = 0; i < 8; i++) { const r = putUnit(s, -1, 'mon_goblin', h.x + 0.7, h.y); r.hp = 1; h.hp = h.maxHp; until(s, 80, () => !s.unit(r.id)); }
    expect(h.hero!.level).toBeGreaterThanOrEqual(2);
    expect(h.maxHp).toBe(Math.round(UNITS['human_knight']!.hp * (1 + UNITS['human_knight']!.growth! * (h.hero!.level - 1))));
  });
});

describe('effets', () => {
  const pair = (): { s: ISim; a: ReturnType<typeof putHero>; b: ReturnType<typeof putHero> } => { const s = setup(), a = putHeroType(s, 0, 'human_knight', 24, 24, {}, { schooled: false }), b = putHeroType(s, 1, 'human_knight', 24.8, 24, {}, { schooled: false }); a.thinkAt = b.thinkAt = 1e6; return { s, a, b }; };
  it('étourdi : rien ; enraciné : frappe mais ne bouge pas ; peur : s’éloigne', () => {
    const { s, a, b } = pair(), w = world(s);
    a.activity = 'fight'; a.target = b.id;
    addEffect(w, a, 'stun', 1, 20, 1);
    run(s, 15); expect(b.hp).toBe(b.maxHp);
    run(s, 25); expect(b.hp).toBeLessThan(b.maxHp);
    b.x = 28; addEffect(w, a, 'root', 1, 30, 1);
    const x = a.x; run(s, 20); expect(a.x).toBeCloseTo(x, 1);
    addEffect(w, a, 'fear', 1, 25, 1); a.effects = a.effects.filter((e) => e.kind === 'fear');
    const d = Math.abs(b.x - a.x); run(s, 20); expect(Math.abs(b.x - a.x)).toBeGreaterThan(d + 1.5);
  });
  it('bouclier, malédiction, armure et résistance modulent les dégâts', () => {
    const { s, a } = pair(), w = world(s);
    const hit = (type: 'blade' | 'magic'): number => { a.hp = a.maxHp; damageUnit(w, a, 100, type, 1, 0); return a.maxHp - a.hp; };
    expect(hit('blade')).toBe(Math.round(10000 / (100 + 36)));
    expect(hit('magic')).toBe(Math.round(10000 / 106));
    addEffect(w, a, 'shield', 0.5, 50, 0); expect(hit('blade')).toBe(37);
    a.effects = []; addEffect(w, a, 'curse', 0.4, 50, 0); expect(hit('blade')).toBe(88);
  });
  it('camouflé : invisible au-delà de deux tuiles', () => {
    const { s, a, b } = pair(), w = world(s);
    b.x = 28; a.activity = 'fight'; a.target = b.id;
    addEffect(w, b, 'cloak', 0.5, 100, 1);
    run(s, 2); expect(a.target).not.toBe(b.id);
  });
});

describe('vie d’une vraie partie', () => {
  it('personne n’est coincé ni ne trépigne, les bulles sont dosées', () => {
    const cfg: MatchConfig = { ...config({ races: RACES.slice(0, 4), gold: 3000, seed: 11, fog: true }), map: { kind: 'fixed', id: 'oasis' } };
    const s = createSim(cfg);
    const at = new Map<number, [number, number, number]>(), last = new Map<number, { a: string; t: number; p: string; pt: number }>(), spoke = new Map<number, number>();
    const stuck: string[] = [], WALK = new Set(['travel', 'goHome', 'deliver', 'collect', 'rest', 'buyGear', 'buyPotion', 'explore', 'wander', 'flagExplore']);
    let flips = 0, heroTicks = 0, inWall = 0;
    for (let i = 0; i < 9000; i++) {
      s.step(s.state.players.flatMap((p) => steward(s, p.slot)));
      for (const e of s.drainEvents()) {
        // Trois bulles passent d'office : l'arrivée, le retour d'outre-tombe et l'objet qu'on lui confie.
        if (e.t !== 'speech' || e.kind === 'recruited' || e.kind === 'resurrected' || e.kind === 'item') continue;
        expect(i - (spoke.get(e.id) ?? -999)).toBeGreaterThanOrEqual(120); spoke.set(e.id, i);
      }
      for (const u of s.state.units) {
        if (u.inside === 0 && s.buildingAt(Math.floor(u.x), Math.floor(u.y))) inWall++;
        const p = at.get(u.id);
        if (!p || u.inside !== 0 || !WALK.has(u.activity) || u.effects.length || Math.abs(p[0] - u.x) + Math.abs(p[1] - u.y) > 0.7) at.set(u.id, [u.x, u.y, i]);
        else if (i - p[2] === 60) stuck.push(`${i} ${u.type} ${u.activity} ${u.x.toFixed(1)},${u.y.toFixed(1)}`);
        if (!u.hero) continue;
        heroTicks++;
        const l = last.get(u.id);
        if (!l || l.a !== u.activity) { if (l && l.p === u.activity && i - l.pt < 40) flips++; last.set(u.id, { a: u.activity, t: i, p: l?.a ?? '', pt: l?.t ?? -999 }); }
      }
    }
    expect(stuck).toEqual([]);
    expect(heroTicks).toBeGreaterThan(20000);
    // Aller-retours d'activité en moins de 4 s : au plus deux par héros et par minute.
    expect(flips / (heroTicks / 600)).toBeLessThan(2);
    expect(inWall / 9000).toBeLessThan(0.2);
    expect(s.state.players.some((p) => p.stats.unitsKilled > 20)).toBe(true);
  });
  it('gardes, héros et civils restent dans les effectifs prévus', () => {
    const s = setup({ gold: 0 });
    run(s, 3000);
    const n = (r: string): number => s.state.units.filter((u) => u.owner === 0 && UNITS[u.type]!.role === r).length;
    expect([n('collector'), n('builder'), n('guard')]).toEqual([RULES.collectors[0], RULES.builders[0], RULES.guards[0]]);
  });
});
