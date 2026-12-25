import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildMap, FIXED_MAPS } from '../../src/sim/map/index.ts';
import { mapTexts } from '../../src/sim/map/texts.ts';
import { PathGrid } from '../../src/sim/path.ts';
import { nextU32, seedRng } from '../../src/sim/rng.ts';
import { BIOMES, Terrain, type MapSize, type MapSpec } from '../../src/sim/types.ts';
import { defects, fingerprint } from './check.ts';

const SIZES: readonly MapSize[] = ['small', 'medium', 'large'];
const random = (seed: number, size: MapSize, players: number, biome = BIOMES[seed % 4]!): MapSpec => ({ kind: 'random', seed, biome, size, players });

describe('cartes fixes', () => {
  it('six cartes, des formats prévus, sur les quatre ambiances', () => {
    expect(FIXED_MAPS.map((m) => [m.players, m.size])).toEqual([[2, 64], [3, 96], [4, 96], [4, 96], [6, 128], [6, 128]]);
    expect(new Set(FIXED_MAPS.map((m) => m.biome)).size).toBe(4);
    expect(buildMap({ kind: 'fixed', id: 'dragon_crown' }).lairs.some((l) => l.type === 'lair_dragon')).toBe(true);
  });

  it.each(FIXED_MAPS)('$id : jouable, accessible et équitable', (info) => {
    const m = buildMap({ kind: 'fixed', id: info.id });
    expect(defects(m)).toEqual([]);
    expect([m.id, m.starts.length, m.w, m.h, m.biome]).toEqual([info.id, info.players, info.size, info.size, info.biome]);
  });

  it('noms et descriptions dans les deux langues', () => {
    const keys = [...FIXED_MAPS.map((m) => m.id), 'random'].flatMap((id) => [`map.${id}.name`, `map.${id}.desc`]).sort();
    expect(Object.keys(mapTexts.fr).sort()).toEqual(keys);
    expect(Object.keys(mapTexts.en).sort()).toEqual(keys);
    // Typographie française : pas d'apostrophe droite, espace insécable devant la ponctuation double.
    for (const s of Object.values(mapTexts.fr)) expect(s).not.toMatch(/'|[^\u00a0\u202f][:;!?]/);
  });

  it('refuse une carte ou des réglages inconnus', () => {
    expect(() => buildMap({ kind: 'fixed', id: 'atlantide' })).toThrow();
    expect(() => buildMap({ kind: 'fixed', id: 'constructor' })).toThrow();
    expect(() => buildMap({ ...random(1, 'small', 2), size: 'huge' as MapSize } as MapSpec)).toThrow();
  });
});

describe('générateur', () => {
  it('200 graines, toutes tailles, ambiances et nombres de joueurs : aucune carte défectueuse', () => {
    const bad: string[] = [];
    for (let k = 0; k < 200; k++) {
      const seed = Math.imul(k + 1, 0x9e3779b1) >>> 0, players = 2 + (k % 5), biome = BIOMES[(k >> 1) % 4]!;
      for (const size of SIZES) {
        const m = buildMap(random(seed, size, players, biome));
        if (m.starts.length !== players) bad.push(`${size} ${biome} ${players} ${seed} : ${m.starts.length} départs`);
        const d = defects(m);
        if (d.length) bad.push(`${size} ${biome} ${players} ${seed} : ${d.join(' | ')}`);
      }
    }
    expect(bad).toEqual([]);
  }, 240000);

  it('ramène un nombre de joueurs aberrant entre 2 et 6', () => {
    expect(buildMap(random(3, 'large', 99)).starts.length).toBe(6);
    expect(buildMap(random(3, 'small', 0)).starts.length).toBe(2);
    expect(buildMap(random(3, 'small', Number.NaN)).starts.length).toBe(2);
  });

  it('des graines voisines donnent des cartes différentes', () => {
    const prints = new Set(Array.from({ length: 60 }, (_, i) => fingerprint(buildMap(random(i, 'small', 2, 'meadow')))));
    expect(prints.size).toBe(60);
  });
});

describe('déterminisme', () => {
  // Ces empreintes figent le résultat : si elles changent, deux versions du jeu ne peuvent plus jouer ensemble,
  // et les sauvegardes existantes se retrouvent sur une autre carte. Ne les mettre à jour qu'en connaissance de cause.
  it('empreintes figées', () => {
    const prints = Object.fromEntries([
      ...FIXED_MAPS.map((m) => [m.id, fingerprint(buildMap({ kind: 'fixed', id: m.id }))]),
      ...BIOMES.flatMap((b, i) => SIZES.map((s, j) => [`${b}/${s}/${2 + ((i + j) % 5)}`, fingerprint(buildMap(random(1000 + i, s, 2 + ((i + j) % 5), b)))])),
    ]);
    expect(prints).toMatchInlineSnapshot(`
      {
        "causeways": "885d940c",
        "desert/large/6": "c66d1fc6",
        "desert/medium/5": "022124f9",
        "desert/small/4": "81085582",
        "dragon_crown": "ae04e73d",
        "frost_fjords": "906eb814",
        "meadow/large/4": "eb35734d",
        "meadow/medium/3": "647648f9",
        "meadow/small/2": "c5bf3f3d",
        "oasis": "7cdcd227",
        "snow/large/5": "42b1504c",
        "snow/medium/4": "f312c329",
        "snow/small/3": "6f91ec51",
        "swamp/large/2": "81ef7cba",
        "swamp/medium/6": "851d3026",
        "swamp/small/5": "72c88e1c",
        "three_passes": "5c2f55b0",
        "two_fords": "cea43d66",
      }
    `);
  });

  it('l’ordre des appels et le cache ne changent rien, et l’appelant ne peut pas corrompre le cache', () => {
    const spec = random(77, 'medium', 4);
    const a = buildMap(spec), print = fingerprint(a);
    a.terrain.fill(Terrain.Water);
    a.starts[0]!.x = -50; a.deposits.length = 0; a.lairs[0]!.type = 'rien';
    expect(fingerprint(buildMap(spec))).toBe(print);
    for (let i = 0; i < 20; i++) buildMap(random(i, 'small', 3));
    const again = buildMap(spec);
    expect(fingerprint(again)).toBe(print);
    expect(again.seed).toBe(77);
  });

  it('aucune fonction dont le résultat varie d’un moteur à l’autre', () => {
    const dir = 'src/sim/map/';
    const files = [...readdirSync(dir, { recursive: true }).map((f) => dir + String(f)).filter((f) => f.endsWith('.ts')), 'src/sim/path.ts', 'src/sim/vision.ts'];
    for (const f of files) {
      const code = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
      expect(code, f).not.toMatch(/Math\.(random|sin|cos|tan|a?tan2?|asin|acos|exp|log\w*|pow|hypot|cbrt)\b|\bDate\b|\bperformance\b|\*\*|localeCompare|\bIntl\b/);
    }
  });
});

describe('performance', () => {
  // Médianes de temps processeur : la machine d'intégration est partagée, le temps d'horloge mesurerait surtout les voisins.
  const median = (v: number[]): number => v.sort((a, b) => a - b)[v.length >> 1]!;
  /** Les machines prêtées par GitHub sont lentes et partagées : on y cherche une dérive, pas la vitesse exacte. */
  const slack = process.env.CI ? 3 : 1;
  const cpu = (run: () => void): number => { const c = process.cpuUsage(); run(); return process.cpuUsage(c).user / 1000; };

  it('128x128 en moins de 60 ms', () => {
    const times = Array.from({ length: 25 }, (_, i) => cpu(() => { buildMap(random(4000 + i, 'large', 2 + (i % 5))); }));
    expect(median(times)).toBeLessThan(60 * slack);
  });

  it('A* en moins de 0,5 ms en moyenne sur 128x128', () => {
    const rng = seedRng(9), rounds: number[] = [];
    for (let round = 0; round < 7; round++) {
      const m = buildMap(round < 2 ? { kind: 'fixed', id: FIXED_MAPS[4 + round]!.id } : random(round, 'large', 6));
      const grid = new PathGrid(m.w, m.h, m.terrain);
      for (const l of m.lairs) grid.setBlocked(l.x, l.y, 3, true);
      const free: { x: number; y: number }[] = [];
      while (free.length < 600) { const x = nextU32(rng) % m.w, y = nextU32(rng) % m.h; if (!grid.isBlocked(x, y)) free.push({ x, y }); }
      let lost = 0;
      rounds.push(cpu(() => {
        for (let i = 0; i < 300; i++) { const a = free[2 * i]!, b = free[2 * i + 1]!; if (!grid.findPath(a.x, a.y, { ...b, w: 1, h: 1 }, 0)) lost++; }
      }) / 300);
      expect(lost).toBe(0);
    }
    expect(median(rounds)).toBeLessThan(0.5 * slack);
  });
});
