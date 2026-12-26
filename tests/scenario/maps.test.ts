import { describe, expect, it } from 'vitest';
import { buildMap } from '../../src/sim/map/index.ts';
import { missionMap, spotNames } from '../../src/sim/scenario/maps/index.ts';
import { MISSIONS } from '../../src/sim/scenario/meta.ts';
import { missionOf } from '../../src/sim/scenario/engine.ts';
import { Terrain } from '../../src/sim/types.ts';
import { fingerprint } from '../map/check.ts';
import { defects } from './maps.ts';

describe('cartes de campagne', () => {
  it.each(MISSIONS)('$id : jouable, tout y est accessible', (m) => {
    expect(defects(m.id)).toEqual([]);
    const map = missionMap(m.id);
    expect([map.id, map.biome]).toEqual([m.id, m.biome]);
    expect(map.starts.length).toBe(1 + missionOf(m.id).realms.length);
    expect(map.w).toBe(map.h);
    expect([64, 80, 96, 112, 128]).toContain(map.w);
  });
  it('vingt cartes différentes, chacune avec ses lieux', () => {
    expect(new Set(MISSIONS.map((m) => fingerprint(missionMap(m.id)))).size).toBe(MISSIONS.length);
    for (const m of MISSIONS) expect(spotNames(m.id).length, m.id).toBeGreaterThan(0);
  });
  it('l’appelant ne peut pas abîmer la carte gardée en mémoire', () => {
    const a = buildMap({ kind: 'scenario', id: 'm05' }), print = fingerprint(a);
    a.terrain.fill(Terrain.Water); a.starts[0]!.x = -9; a.lairs.length = 0;
    expect(fingerprint(buildMap({ kind: 'scenario', id: 'm05' }))).toBe(print);
    expect(() => buildMap({ kind: 'scenario', id: 'm99' })).toThrow();
    expect(() => buildMap({ kind: 'scenario', id: 'constructor' })).toThrow();
  });
});
