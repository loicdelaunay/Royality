/** Places des guildes : la limite vaut pour toute la classe, quel que soit le chemin pris. */
import { describe, expect, it } from 'vitest';
import type { ISim } from '../../src/sim/api.ts';
import { killUnit } from '../../src/sim/systems/death.ts';
import type { Command, SimEvent, Unit } from '../../src/sim/types.ts';
import { flatMap, order, putBuilding, run, setup, until, world } from './helpers.ts';

const why = (e: SimEvent[]): string | null => { const r = e.find((o) => o.t === 'rejected'); return r?.t === 'rejected' ? r.reason : null; };
const give = (s: ISim, cmd: Command): string | null => why(order(s, 0, cmd));

describe('places des guildes', () => {
  it('ni démolir et rebâtir, ni ressusciter puis recruter, n’en ouvre de nouvelles', () => {
    const s = setup({ gold: 50000, map: flatMap(64) }), b = putBuilding(s, 0, 'guild1', 13, 14);
    let a = putBuilding(s, 0, 'guild1', 13, 8);
    const heroes = (): Unit[] => s.state.units.filter((u) => u.type === 'human_knight');
    for (const g of [a, b]) for (let i = 0; i < 3; i++) expect(give(s, { t: 'recruit', id: g.id })).toBeNull();
    until(s, 900, () => heroes().length === 6);
    expect(give(s, { t: 'demolish', id: a.id })).toBeNull();
    run(s, 20);
    expect(give(s, { t: 'build', type: a.type, x: 13, y: 8 })).toBeNull();
    a = s.state.buildings.at(-1)!;
    until(s, 900, () => a.progress >= 1);
    expect(give(s, { t: 'recruit', id: a.id })).toBe('limit');
    // Les délogés s'installent dans la guilde neuve au lieu de s'entasser dans l'autre.
    until(s, 900, () => s.guildRoster(a.id).heroes.length === 3 && s.guildRoster(b.id).heroes.length === 3);
    const fallen = s.guildRoster(a.id).heroes;
    for (const u of fallen) killUnit(world(s), u, 1, 0);
    s.step([]);
    expect(give(s, { t: 'recruit', id: a.id })).toBeNull();
    for (const u of fallen.slice(0, 2)) expect(give(s, { t: 'resurrect', hero: u.id })).toBeNull();
    expect(give(s, { t: 'recruit', id: a.id })).toBe('limit');
    expect(give(s, { t: 'resurrect', hero: fallen[2]!.id })).toBe('limit');
    run(s, 1200);
    expect(heroes()).toHaveLength(6);
  });
});
