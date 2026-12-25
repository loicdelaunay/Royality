import { describe, expect, it } from 'vitest';
import type { ISim } from '../../src/sim/api.ts';
import { LAIRS, RULES } from '../../src/sim/content/index.ts';
import { destroyBuilding } from '../../src/sim/systems/death.ts';
import { flatMap, order, putBuilding, putHero, putUnit, run, setup, until, world } from './helpers.ts';

const raze = (s: ISim, slot: number, by: number): void => destroyBuilding(world(s), s.building(s.player(slot).palace)!, by, 0);
const three = (teams: number[]): ISim => setup({ races: ['human', 'elf', 'dwarf'], teams, map: flatMap(64, { starts: [{ x: 8, y: 8 }, { x: 56, y: 8 }, { x: 32, y: 54 }] }) });

describe('élimination et victoire', () => {
  it('un palais rasé par des héros élimine le royaume et tout disparaît', () => {
    const s = setup(), p = s.building(s.player(1).palace)!;
    putBuilding(s, 1, 'guild1', 34, 34); putHero(s, 1, 0, 30, 40);
    order(s, 1, { t: 'flag', kind: 'explore', x: 20.5, y: 20.5, target: 0, gold: 100 });
    p.hp = 60;
    const h = [0, 1, 2].map((i) => putHero(s, 0, 0, 36 + i, 36, { level: 10, courage: 100, weapon: 3 }));
    for (const u of h) { u.activity = 'raid'; u.target = p.id; u.thinkAt = 1e6; }
    until(s, 300, () => s.state.winner !== -1);
    const e = s.drainEvents();
    expect(s.state.winner).toBe(0);
    expect(e.find((o) => o.t === 'eliminated')).toEqual({ t: 'eliminated', slot: 1, by: 0 });
    expect(e.find((o) => o.t === 'victory')).toEqual({ t: 'victory', team: 0 });
    expect(s.player(1).alive).toBe(false);
    expect(s.player(1).eliminatedAt).toBeGreaterThan(0);
    expect(s.state.buildings.filter((b) => b.owner === 1)).toEqual([]);
    expect(s.state.units.filter((u) => u.owner === 1)).toEqual([]);
    expect(s.state.flags).toEqual([]);
    expect(s.player(0).stats.buildingsRazed).toBe(1);
    // La partie est finie : les ordres n'ont plus d'effet, mais rien ne casse.
    const n = s.state.buildings.length;
    s.step([{ slot: 0, cmd: { t: 'build', type: 'human_guild1', x: 13, y: 8 } }]);
    run(s, 50);
    expect(s.state.buildings.length).toBe(n);
  });
  it('la dernière ÉQUIPE debout gagne, même amputée d’un allié', () => {
    const s = three([0, 0, 1]);
    raze(s, 0, 2); s.step([]);
    expect(s.state.winner).toBe(-1);
    raze(s, 2, 1); s.step([]);
    expect(s.state.winner).toBe(0);
  });
  it('l’abandon élimine sans vainqueur désigné', () => {
    const s = three([0, 1, 2]);
    const e = order(s, 1, { t: 'surrender' });
    expect(e.find((o) => o.t === 'eliminated')).toEqual({ t: 'eliminated', slot: 1, by: -1 });
    expect(s.state.winner).toBe(-1);
    expect(order(s, 1, { t: 'build', type: 'elf_guild1', x: 50, y: 8 }).some((o) => o.t === 'rejected')).toBe(true);
    order(s, 2, { t: 'surrender' });
    expect(s.state.winner).toBe(0);
  });
  it('mort subite : tous les palais s’effritent, égalité parfaite = match nul', () => {
    const s = setup();
    s.state.tick = RULES.suddenDeathTick;
    for (const p of s.state.players) s.building(p.palace)!.hp = 9;
    run(s, 40);
    expect(s.state.winner).toBe(-2);
    const t = setup();
    t.state.tick = RULES.suddenDeathTick;
    t.building(t.player(1).palace)!.hp = 9;
    run(t, 40);
    expect(t.state.winner).toBe(0);
    expect(t.building(t.player(0).palace)!.hp).toBeLessThan(2400);
  });
  it('un royaume repris par l’IA puis rendu garde son état', () => {
    const s = setup(), g = s.player(0).gold;
    order(s, 0, { t: 'setBot', bot: { level: 2, temperament: 'balanced' } });
    order(s, 0, { t: 'setBot', bot: null });
    // L'IA a pu acheter dès son premier tour, mais rien ne s'évapore.
    expect(s.player(0).gold + s.player(0).stats.goldSpent).toBeGreaterThanOrEqual(g);
    expect(s.player(0).alive).toBe(true);
  });
});

describe('tanières et raids', () => {
  const den = (type: string): ISim => setup({ map: flatMap(64, { starts: [{ x: 8, y: 8 }, { x: 56, y: 56 }], lairs: [{ x: 26, y: 26, type, tier: 1 }] }) });
  it('peuple la tanière jusqu’à son maximum et pas plus', () => {
    const s = den('lair_burrow');
    run(s, 1500);
    expect(s.state.units.filter((u) => u.owner === -1).length).toBe(LAIRS['lair_burrow']!.max);
  });
  it('envoie un raid vers le bâtiment le plus proche', () => {
    const s = den('lair_goblin');
    let alert = false;
    until(s, 5000, () => { alert ||= s.drainEvents().some((e) => e.t === 'alert' && e.kind === 'monsterRaid'); return s.state.units.some((u) => u.owner === -1 && u.activity === 'raid'); });
    expect(s.state.tick).toBeGreaterThanOrEqual(RULES.raidFirstTick);
    const band = s.state.units.filter((u) => u.activity === 'raid'), prey = s.building(band[0]!.target)!;
    expect(prey.owner).toBeGreaterThanOrEqual(0);
    until(s, 600, () => prey.hurtAt > 0 || band.every((u) => !s.unit(u.id)));
    expect(alert || s.drainEvents().some((e) => e.t === 'alert' && e.kind === 'monsterRaid')).toBe(true);
  });
  it('tanière détruite : le butin est partagé entre les attaquants', () => {
    const s = den('lair_burrow'), b = s.state.buildings.find((o) => o.owner === -1)!;
    const hs = [0, 1].map((i) => putHero(s, 0, 0, 25, 25 + i, { level: 5, courage: 100 }));
    for (const h of hs) { h.activity = 'hunt'; h.target = b.id; h.thinkAt = 1e6; }
    for (const u of s.state.units) if (u.owner === -1) u.hp = 0;
    b.hp = 30; b.timer = 9999;
    until(s, 100, () => !s.building(b.id));
    expect(hs[0]!.gold + hs[1]!.gold).toBe(LAIRS['lair_burrow']!.reward);
    expect(s.player(0).stats.buildingsRazed).toBe(1);
  });
  it('les monstres se renforcent avec le temps, plafonnés à +100 %', () => {
    const s = setup();
    s.state.tick = 3000 + 6000;
    expect(putUnit(s, -1, 'mon_orc', 24, 24).maxHp).toBe(Math.round(135 * 1.4));
    s.state.tick = 200000;
    expect(putUnit(s, -1, 'mon_orc', 24, 24).maxHp).toBe(270);
  });
});
