import { describe, expect, it } from 'vitest';
import { CATALOG, SPRITES, type AtlasFile } from '../../src/assets/catalog.ts';
import { tintPixels } from '../../src/assets/placeholder/canvas.ts';
import { pack, type PackItem } from '../../src/assets/placeholder/pack.ts';
import { parsePath, polyPts, smooth, tubePts } from '../../src/assets/placeholder/path.ts';
import { groupsFor, MAX_PAGES, missingGroups, PAGE_MAX, pagesFor, sizeOf, standIn, texturesFor, urlSize } from '../../src/assets/placeholder/plan.ts';
import { cleanAtlas, finePages } from '../../src/assets/placeholder/remote.ts';
import { ITEM_IDS } from '../../src/sim/content/index.ts';
import { BIOMES, RACES, type RaceId } from '../../src/sim/types.ts';

describe('rangement des pages', () => {
  it('ne superpose rien et garde les marges', () => {
    const items: PackItem[] = Array.from({ length: 160 }, (_, i) => ({ id: `n${i}`, w: 20 + ((i * 37) % 180), h: 24 + ((i * 53) % 220) }));
    const pages = pack(items, 1024, 1024, 4);
    expect(pages.flatMap((p) => Object.keys(p.rects)).sort()).toEqual(items.map((i) => i.id).sort());
    for (const p of pages) {
      const r = Object.values(p.rects);
      expect(p.w).toBeLessThanOrEqual(1024); expect(p.h).toBeLessThanOrEqual(1024);
      for (const [x, y, w, h] of r) { expect(x).toBeGreaterThanOrEqual(4); expect(y).toBeGreaterThanOrEqual(4); expect(x + w + 4).toBeLessThanOrEqual(p.w); expect(y + h + 4).toBeLessThanOrEqual(p.h); }
      for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) {
        const [a, b, c, d] = r[i]!, [x, y, w, h] = r[j]!;
        expect(a + c + 8 <= x || x + w + 8 <= a || b + d + 8 <= y || y + h + 8 <= b).toBe(true);
      }
    }
  });
  it('refuse une image plus grande que la page', () => { expect(() => pack([{ id: 'x', w: 600, h: 10 }], 512, 512)).toThrow(); });
});

describe('plan de chargement', () => {
  it('tient en 8 pages au pire, à toutes les qualités', () => {
    for (const q of ['low', 'medium', 'high'] as const) for (const biome of BIOMES) {
      const n = groupsFor({ races: RACES, biome, legends: true, blank: true }).reduce((a, g) => a + pack(g.ids.map((id) => sizeOf(id, q)), PAGE_MAX[q], PAGE_MAX[q]).length, 0);
      expect(n, `${q} ${biome}`).toBeLessThanOrEqual(MAX_PAGES);
    }
  });
  it('ne charge que les races et le biome de la partie', () => {
    const ids = groupsFor({ races: ['elf', 'elf'], biome: 'snow' }).flatMap((g) => g.ids);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) { const s = SPRITES[id]!; expect(s.race === undefined || s.race === 'elf', id).toBe(true); expect(s.biome === undefined || s.biome === 'snow', id).toBe(true); }
    for (const need of ['u/elf_blade', 'u/elf_blade_atk', 'u/sum_treant', 'b/elf_palace_3', 'b/lair_dragon_1', 'u/mon_dragon', 'd/snow_tree1', 'd/deposit', 'd/flag_attack', 'i/gold']) expect(ids).toContain(need);
    expect(texturesFor({ biome: 'snow' })).toHaveLength(8);
  });
  it('ne charge l’encre, les bêtes et les objets que si la partie peut en avoir', () => {
    const plan = (legends: boolean, races: readonly RaceId[] = ['elf']): string[] => groupsFor({ races, biome: 'snow', legends }).flatMap((g) => g.ids);
    const need = ['u/ink_blot', 'u/ink_boss_atk', 'u/leg_owl', 'u/npc_notary', 'u/sum_whelp', 'b/quest_altar_1', 'b/quest_chest_1', 'b/lair_inkwell_1', ...ITEM_IDS.map((i) => `i/item_${i}`)];
    for (const id of need) { expect(plan(true)).toContain(id); expect(plan(false), id).not.toContain(id); }
    // Le grimoire à spirale lève des squelettes dans toutes les races ; sans légendes, ils restent aux Morts-vivants.
    expect(plan(true)).toContain('u/sum_skeleton'); expect(plan(false)).not.toContain('u/sum_skeleton'); expect(plan(false, ['undead'])).toContain('u/sum_skeleton');
    for (const legends of [true, false]) { const all = plan(legends, RACES); expect(new Set(all).size).toBe(all.length); }
    // Les édits et les scènes sont des fichiers d'interface.
    expect(plan(true, RACES).filter((id) => /^i\/edict_|^[sp]\//.test(id))).toEqual([]);
  });
  it('charge un colosse avec sa race, et le Blanc seulement au livre II', () => {
    const plan = (blank: boolean): string[] => groupsFor({ races: ['elf'], biome: 'snow', legends: true, blank }).flatMap((g) => g.ids);
    for (const id of ['u/elf_titan', 'u/elf_titan_atk', 'b/elf_wonder_1']) expect(plan(false)).toContain(id);
    for (const id of ['u/human_titan', 'b/dwarf_wonder_1']) expect(plan(true)).not.toContain(id);
    for (const id of ['u/blank_crumb', 'u/blank_boss_atk', 'u/npc_rature', 'b/lair_pencase_1']) { expect(plan(true)).toContain(id); expect(plan(false), id).not.toContain(id); }
    expect(new Set(plan(true)).size).toBe(plan(true).length);
  });
  it('réunit les restes quand l’atlas est partiel', () => {
    const groups = groupsFor({ races: ['human', 'dwarf'], biome: 'meadow' }), have = new Set(groups.flatMap((g) => g.ids).filter((id) => !['u/human_mage', 'b/dwarf_inn_1', 'd/meadow_bush'].includes(id)));
    expect(missingGroups(groups, have)).toEqual([{ key: 'rest', ids: ['u/human_mage', 'b/dwarf_inn_1', 'd/meadow_bush'] }]);
    expect(missingGroups(groups, new Set())).toEqual(groups);
    expect(missingGroups(groups, new Set(groups.flatMap((g) => g.ids)))).toEqual([]);
  });
  it('laisse toujours de la place aux pages d’un atlas partiel', () => {
    for (const q of ['low', 'medium', 'high'] as const) for (const biome of BIOMES) {
      const groups = groupsFor({ races: RACES, biome, legends: true, blank: true }), one = new Set(groups.map((g) => g.ids[0]!));
      expect(pagesFor(missingGroups(groups, one), q), `${q} ${biome}`).toBeLessThan(MAX_PAGES);
    }
  });
  it('ne mélange pas deux styles sur un même sujet', () => {
    const got = new Set(['u/mon_wolf', 'u/elf_blade', 'u/elf_blade_atk', 'u/mon_rat_atk', 'b/elf_guild3_1', 'b/human_palace_1', 'b/human_palace_2']), via = (id: string): string | null => standIn(id, (i) => got.has(i));
    expect(via('u/mon_wolf')).toBe('u/mon_wolf'); expect(via('u/mon_wolf_atk')).toBe('u/mon_wolf'); expect(via('u/elf_blade_atk')).toBe('u/elf_blade_atk');
    expect(via('u/mon_rat')).toBeNull(); expect(via('u/mon_rat_atk')).toBeNull(); // attaque seule : les deux poses restent dessinées
    expect(via('b/elf_guild3_2')).toBe('b/elf_guild3_1'); expect(via('b/human_palace_3')).toBe('b/human_palace_2'); expect(via('b/dwarf_inn_1')).toBeNull();
  });
  it('garde les proportions du catalogue', () => {
    for (const s of CATALOG) { const { w, h } = urlSize(s); expect(Math.abs(w / h - s.aspect)).toBeLessThan(0.02); }
  });
});

describe('atlas distant', () => {
  it('écarte les entrées abîmées et garde le reste', () => {
    const a = cleanAtlas({ version: 3, pages: [{ file: 'a.webp', w: 100, h: 100 }, { file: 5 }], files: { 't/paper': 'p.webp', bad: 4 },
      sprites: { ok: { page: 0, x: 0, y: 0, w: 50, h: 50, ax: 0.5, ay: 0.9 }, hors: { page: 0, x: 80, y: 0, w: 50, h: 50 }, page: { page: 1, x: 0, y: 0, w: 5, h: 5 }, texte: { page: 0, x: 'a' }, defaut: { page: 0, x: 0, y: 0, w: 5, h: 5 } } });
    expect(Object.keys(a!.sprites)).toEqual(['ok', 'defaut']);
    expect(a!.sprites.defaut).toMatchObject({ ax: 0.5, ay: 0.95 });
    expect(a!.files).toEqual({ 't/paper': 'p.webp' });
    for (const bad of [null, 3, 'x', [], {}, { pages: 'non' }]) expect(cleanAtlas(bad)).toBeNull();
  });
  it('n’accepte les pages fines que si elles vont avec l’atlas de base', () => {
    const make = (version: number, side: number, file = 'a.webp'): AtlasFile => ({ version, pages: [{ file, w: side, h: side / 2 }], sprites: {}, files: {} }), base = make(7, 2048);
    expect(finePages(base, make(7, 4096, 'a@2x.webp'))).toEqual([{ file: 'a@2x.webp', w: 4096, h: 2048 }]);
    for (const bad of [null, make(8, 4096), make(7, 2048), make(7, 4096, ''), { ...make(7, 4096), pages: [] }]) expect(finePages(base, bad)).toBeNull();
  });
});

describe('teinte', () => {
  it('remplace le magenta, y compris ses nuances, et laisse le reste intact', () => {
    const d = new Uint8ClampedArray([255, 0, 255, 255, 128, 0, 128, 255, 255, 106, 255, 255, 90, 120, 40, 255, 255, 0, 255, 0]);
    tintPixels(d, '#2f6fd1');
    expect([...d.slice(0, 4)]).toEqual([47, 111, 209, 255]);
    expect(d[6]!).toBeGreaterThan(90); expect(d[6]!).toBeLessThan(115); // nuance sombre
    expect(d[8]!).toBeGreaterThan(125); // nuance claire
    expect([...d.slice(12, 16)]).toEqual([90, 120, 40, 255]);
    expect(d[19]).toBe(0);
  });
});

describe('géométrie', () => {
  it('ferme les chemins sans point doublé', () => {
    const p = parsePath('M0 0 L10 0 L10 10 L0 10 Z');
    expect(p.length % 2).toBe(0); expect([p[0], p[1]]).toEqual([0, 0]);
    expect(p[p.length - 2] === 0 && p[p.length - 1] === 0).toBe(false);
    expect(() => parsePath('M0 0 B1 2')).toThrow();
  });
  it('fait des tubes et des courbes finis', () => {
    for (const v of [tubePts([0, 0, 10, 0], [4, 4]), tubePts([0, 0, 10, 5, 20, 0], [8, 4, 0]), smooth([0, 0, 10, 0, 10, 10], true), polyPts([0, 0, 5, 0, 5, 5])]) { expect(v.length).toBeGreaterThan(5); expect(v.every(Number.isFinite)).toBe(true); }
    const t = tubePts([0, 0, 100, 0], [10, 10]), xs = t.filter((_, i) => i % 2 === 0);
    expect(Math.min(...xs)).toBeLessThan(-3); expect(Math.max(...xs)).toBeGreaterThan(103); // bouts arrondis des deux côtés
  });
});
