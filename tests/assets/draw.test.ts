import { beforeAll, describe, expect, it } from 'vitest';
import { CATALOG } from '../../src/assets/catalog.ts';
import * as color from '../../src/assets/placeholder/color.ts';
import { context, makeCanvas } from '../../src/assets/placeholder/canvas.ts';
import { iconArt } from '../../src/assets/placeholder/icons.ts';
import { biomeDecor, objects } from '../../src/assets/placeholder/decor.ts';
import { Pen, type Ctx } from '../../src/assets/placeholder/pen.ts';
import { unitArt } from '../../src/assets/placeholder/units.ts';
import { installFakeCanvas, type FakeStats } from './fakeCanvas.ts';

let st: FakeStats;
let drawSprite: (typeof import('../../src/assets/placeholder/draw.ts'))['drawSprite'];
beforeAll(async () => { st = installFakeCanvas(); ({ drawSprite } = await import('../../src/assets/placeholder/draw.ts')); });

function trace(id: string, w: number, h: number): { calls: number; hash: number } {
  st.calls = 0; st.hash = 0;
  drawSprite(context(makeCanvas(w, h)), id, 0, 0, w, h);
  return { calls: st.calls, hash: st.hash };
}

describe('dessins provisoires', () => {
  it('couvre tout le catalogue, sans nombre invalide', () => {
    trace('inconnu', 100, 100); // prépare la tuile de grain, partagée ensuite
    for (const s of CATALOG) {
      const { calls } = trace(s.id, Math.round(120 * s.aspect), 120);
      expect(calls, s.id).toBeGreaterThan(s.kind === 'building' ? 1200 : s.kind === 'texture' ? 60 : 250);
    }
    expect(st.bad).toEqual([]);
  });
  it('est déterministe : même id, mêmes traits', () => {
    for (const id of ['b/human_palace_3', 'u/mon_dragon_atk', 'd/swamp_tree1', 't/meadow_grass', 's/title', 'i/spell_undead_curse']) expect(trace(id, 160, 160).hash, id).toBe(trace(id, 160, 160).hash);
  });
  it('distingue les niveaux et les poses', () => {
    for (const [a, b] of [['b/elf_palace_1', 'b/elf_palace_2'], ['b/elf_palace_2', 'b/elf_palace_3'], ['b/dwarf_forge_1', 'b/dwarf_forge_2'], ['u/elf_bard', 'u/elf_bard_atk']] as const) expect(trace(b, 160, 160).hash).not.toBe(trace(a, 160, 160).hash);
    for (const r of ['human', 'elf', 'dwarf', 'undead']) expect(trace(`b/${r}_palace_3`, 200, 200).calls).toBeGreaterThan(trace(`b/${r}_palace_1`, 200, 200).calls);
  });
  it('a un dessin dédié pour chaque unité, décor et icône', () => {
    // L'étiquette vierge des images inconnues sert d'étalon.
    trace('inconnu', 160, 160);
    const blank = trace('inconnu', 160, 160).calls;
    for (const s of CATALOG) {
      const name = s.id.slice(s.id.indexOf('/') + 1);
      if (s.kind === 'unit') expect(unitArt[name.replace(/_atk$/, '')], s.id).toBeTypeOf('function');
      if (s.kind === 'icon') expect(iconArt(name), s.id).toBeTypeOf('function');
      if (s.kind === 'scene' || s.kind === 'portrait' || s.kind === 'building') expect(trace(s.id, 160, 160).calls, s.id).toBeGreaterThan(blank * 1.4);
      if (s.kind === 'decor') expect(objects[name] ?? biomeDecor[name.split('_')[0]!]?.[name.split('_')[1]!], s.id).toBeTypeOf('function');
    }
  });
});

describe('papier découpé', () => {
  /** Couleurs posées par `fn`, dans l'ordre. */
  const fills = (fn: (p: Pen) => void): unknown[] => {
    const seen: unknown[] = [];
    const ctx = new Proxy({}, { get: () => () => undefined, set: (_, k, v) => { if (k === 'fillStyle') seen.push(v); return true; } }) as Ctx;
    fn(new Pen(ctx, 'essai'));
    return seen;
  };
  it('pose des pièces unies avec une ombre, jamais de contour d’encre', () => {
    const piece = fills((p) => p.rect(10, 10, 60, 60, color.WOOD));
    expect(piece).toContain(color.WOOD.b); expect(piece).not.toContain(color.INK); expect(piece.some((c) => String(c).startsWith('rgba('))).toBe(true);
    expect(fills((p) => p.rect(10, 10, 60, 60, color.WOOD, { ink: 0 }))).toEqual([color.WOOD.b]);
  });
  it('garde l’encre pour les traits appuyés, et oublie les détails fins', () => {
    expect(fills((p) => p.line('M0 0 L20 0', 1.6))).toEqual([color.INK]);
    expect(fills((p) => p.line('M0 0 L20 0', 0.8))).not.toContain(color.INK);
    expect(fills((p) => p.line('M0 0 L20 0', 0.5))).toEqual([]);
  });
});

describe('palette', () => {
  it('ne contient aucune trace de la clé magenta hors du tissu du royaume', () => {
    const seen: string[] = [];
    const walk = (v: unknown, path: string): void => {
      if (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)) { seen.push(path); expect(color.magentaKey(v), `${path} ${v}`).toBeLessThanOrEqual(6); }
      else if (typeof v === 'object' && v !== null) for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
    };
    for (const [k, v] of Object.entries(color)) if (k !== 'TEAM' && typeof v !== 'function') walk(v, k);
    expect(seen.length).toBeGreaterThan(60);
    for (const v of Object.values(color.TEAM)) expect(color.magentaKey(v)).toBeGreaterThan(100);
  });
});
