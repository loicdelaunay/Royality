/** Chaîne d'assets : consignes complètes, retouche d'image, atlas, registre. Aucun appel à Google. */
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { CATALOG, SPRITES, type AtlasFile } from '../../src/assets/catalog.ts';
import { pack, type Rect } from '../../tools/assets/packer.ts';
import { addPaperEdge, blank, bounds, colors, despeckle, fixKey, groundAnchor, paperEdgeShare, removeBackground, seam, tileable, transparency, type Img } from '../../tools/assets/pixels.ts';
import { nearestAspect, PROMPTS } from '../../tools/assets/prompts.ts';
import { fakeSvg, writeFake } from './fake-art.ts';

// Avant tout import : la configuration lit ces dossiers au chargement, et les vrais ne doivent jamais être touchés.
const dir = await vi.hoisted(async () => {
  const { mkdtempSync } = await import('node:fs'), { tmpdir } = await import('node:os'), d = mkdtempSync(`${tmpdir()}/royality-assets-`);
  Object.assign(process.env, { ROYALITY_WORK: `${d}/work`, ROYALITY_OUT: `${d}/out`, ROYALITY_LEDGER: `${d}/ledger.json` });
  return d;
});
afterAll(() => { rmSync(dir, { recursive: true, force: true }); });

const render = async (svg: string): Promise<Img> => {
  const { data, info } = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8ClampedArray(data), w: info.width, h: info.height };
};
const knight = SPRITES['u/human_knight']!, atk = SPRITES['u/human_knight_atk']!, wolf = SPRITES['u/mon_wolf']!;

describe('consignes', () => {
  it('décrivent chaque image du catalogue, sans doublon', () => {
    expect(PROMPTS.map((p) => p.id)).toEqual(CATALOG.map((s) => s.id));
    // Le dépouillement d'un lot reconnaît une image à son texte : deux textes identiques seraient confondus.
    expect(new Set(PROMPTS.map((p) => p.text)).size).toBe(PROMPTS.length);
    expect(PROMPTS.filter((p) => /undefined|\.\.|\[object|cloth colour/.test(p.text)).map((p) => p.id)).toEqual([]);
  });
  it('tiennent en deux vagues, avec un modèle qui existe', () => {
    const byId = new Map(PROMPTS.map((p) => [p.id, p]));
    for (const p of PROMPTS) if (p.ref) expect(byId.get(p.ref)?.ref, `${p.id} → ${p.ref}`).toBeNull();
    for (const p of PROMPTS) if (/_atk$|^b\/.+_[23]$/.test(p.id)) expect(p.ref, p.id).not.toBeNull();
  });
  it('demandent le magenta là où il sera teinté, et nulle part ailleurs', () => {
    for (const p of PROMPTS) expect(p.text.includes('#FF00FF'), p.id).toBe(SPRITES[p.id]!.team);
    for (const p of PROMPTS) expect(p.background, p.id).toBe(SPRITES[p.id]!.cutout ? 'TRANSPARENT' : 'OPAQUE');
  });
  it('choisissent une proportion acceptée par le modèle', () => {
    expect([nearestAspect(1), nearestAspect(0.62), nearestAspect(16 / 9), nearestAspect(0.75), nearestAspect(1.2)]).toEqual(['1:1', '2:3', '16:9', '3:4', '5:4']);
  });
});

describe('retouches', () => {
  it('détourent un fond blanc sans ronger le liseré crème', async () => {
    const i = await render(fakeSvg(knight, { background: '#ffffff' })), clear = await render(fakeSvg(knight));
    expect(transparency(i)).toBe(0);
    const cut = removeBackground(i)!;
    expect(Math.abs(transparency(cut) - transparency(clear))).toBeLessThan(0.01);
    expect(paperEdgeShare(cut)).toBeGreaterThan(0.7);
  });
  it('refusent un fond non uni plutôt que de percer l’image', async () => {
    const stripes = [0, 1, 2, 3].map((n) => `<rect x="${n * 64}" width="64" height="256" fill="${['#336', '#c93', '#393', '#eee'][n]}"/>`).join('');
    expect(removeBackground(await render(`<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256">${stripes}</svg>`))).toBeNull();
  });
  it('retirent les poussières et ajoutent un liseré absent', async () => {
    const i = await render(fakeSvg(knight, { dust: true, noEdge: true })), wide = bounds(i)!;
    expect(despeckle(i)).toBe(2);
    expect(bounds(i)!.y).toBeGreaterThan(wide.y);
    expect(paperEdgeShare(i)).toBeLessThan(0.3);
    expect(paperEdgeShare(addPaperEdge(i, 18))).toBeGreaterThan(0.9);
  });
  it('mesurent et corrigent la clé magenta et le violet', async () => {
    const team = await render(fakeSvg(knight)), violet = await render(fakeSvg(knight, { violet: true })), stray = await render(fakeSvg(wolf).replace('#b3372b', '#ff00ff'));
    expect(colors(team).key).toBeGreaterThan(0.05);
    expect(colors(team).stray).toBeLessThan(0.005);
    expect(colors(violet).stray).toBeGreaterThan(0.02);
    fixKey(stray, false);
    expect(colors(stray).key).toBe(0);
    const p = blank(1, 1);
    p.data.set([238, 49, 200, 255]);
    fixKey(p, true);
    expect(p.data[0]).toBe(p.data[2]);
  });
  it('posent l’ancrage sous les pieds, pas sous l’épée', async () => {
    const g = groundAnchor(await render(fakeSvg(atk)), 0.1);
    expect(g.ax).toBeCloseTo(380 / 1024, 1);
    expect(g.ay).toBeGreaterThan(0.88);
  });
  it('rendent une texture répétable', () => {
    const src = blank(256, 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) src.data.set([x, y, ((x * 7 + y * 13) % 32) * 3, 255], (y * 256 + x) * 4);
    const t = tileable(src, 0.2);
    expect(seam(src)).toBeGreaterThan(5);
    expect(seam(t)).toBeLessThan(2);
  });
});

describe('atlas', () => {
  it('range sans chevauchement', () => {
    const rects: Rect[] = Array.from({ length: 60 }, (_, i) => ({ id: `r${i}`, w: 40 + ((i * 37) % 160), h: 30 + ((i * 53) % 170) })), placed = pack(rects, 1024, 1024)!;
    expect(placed).toHaveLength(60);
    for (const [i, a] of placed.entries()) {
      expect(a.x >= 0 && a.y >= 0 && a.x + a.w <= 1024 && a.y + a.h <= 1024).toBe(true);
      for (const b of placed.slice(i + 1)) expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${a.id}/${b.id}`).toBe(true);
    }
    expect(pack([{ id: 'x', w: 2000, h: 10 }], 1024, 1024)).toBeNull();
  });
  it('garde la même échelle au repos et à l’attaque', async () => {
    const { frameUnit } = await import('../../tools/assets/process.ts'), { crop } = await import('../../tools/assets/pixels.ts');
    const a = await render(fakeSvg(knight)), b = await render(fakeSvg(atk)), trim = (i: Img): Img => crop(i, bounds(i)!);
    const f = frameUnit(trim(a), trim(b), { atk: { scale: 1 } });
    expect(Math.abs(f.idle.img.w - f.atk!.img.w)).toBeLessThanOrEqual(1);
    expect(f.idle.ax).toBeCloseTo(0.5, 1);
    expect(f.atk!.ax).toBeLessThan(0.5);
    expect(f.atk!.img.w).toBeGreaterThanOrEqual(bounds(b)!.w);
  });
  it('va des images brutes aux fichiers du jeu', async () => {
    const { RAW, OUT, WORK } = await import('../../tools/assets/config.ts'), { processAll } = await import('../../tools/assets/process.ts');
    expect(RAW.startsWith(dir)).toBe(true);
    await expect(processAll()).rejects.toThrow(/Aucune image brute/);
    const ids = ['b/human_palace_1', 'b/human_tower_1', 'u/human_knight', 'u/human_knight_atk', 'u/mon_wolf', 'd/deposit', 'd/snow_tree1', 'i/gold', 't/snow_grass', 'i/spell_human_heal', 'p/human_advisor', 'ui/emblem_human', 's/defeat'];
    for (const id of ids) await writeFake(RAW, SPRITES[id]!, id === 'd/deposit' ? { background: '#fefefe' } : id === 'u/mon_wolf' ? { cropped: true } : {});
    const b = await processAll(), atlas = JSON.parse(readFileSync(path.join(OUT, 'atlas.json'), 'utf8')) as AtlasFile, hi = JSON.parse(readFileSync(path.join(OUT, 'atlas-4096.json'), 'utf8')) as AtlasFile;
    expect([...new Set([...Object.keys(atlas.sprites), ...Object.keys(atlas.files)])].sort()).toEqual([...ids].sort());
    for (const [id, s] of Object.entries(atlas.sprites)) {
      const page = atlas.pages[s.page]!, spec = SPRITES[id]!;
      expect(s.x >= 0 && s.y >= 0 && s.x + s.w <= page.w && s.y + s.h <= page.h, id).toBe(true);
      expect(s.ax > 0.1 && s.ax < 0.9 && s.ay > 0.4 && s.ay <= 1, id).toBe(true);
      expect(s.w / s.h, id).toBeGreaterThan(spec.aspect * 0.8);
      expect(hi.sprites[id]).toMatchObject({ page: s.page, x: s.x * 2, w: s.w * 2 });
    }
    for (const f of [...atlas.pages.map((p) => ({ file: p.file, w: p.w })), ...hi.pages.map((p) => ({ file: p.file, w: p.w }))]) expect((await sharp(path.join(OUT, f.file)).metadata()).width).toBe(f.w);
    expect((await sharp(path.join(OUT, atlas.files['t/snow_grass']!)).metadata()).width).toBe(1024);
    expect(b.reports.find((r) => r.id === 'u/mon_wolf')?.meta.warnings.join()).toMatch(/bord/);
    expect(b.reports.find((r) => r.id === 'd/deposit')?.meta.notes.join()).toMatch(/détourage/);
    expect((await sharp(path.join(WORK, 'sheets/race_human.png')).metadata()).width).toBeGreaterThan(1000);
    // Avec moins d'images brutes que d'images publiées, on refuse d'écraser.
    rmSync(path.join(RAW, 'b'), { recursive: true });
    await expect(processAll()).rejects.toThrow(/--force/);
  });
});

describe('registre des dépenses', () => {
  it('additionne, corrige, et refuse au-delà du plafond', async () => {
    const { reserve, settle, spent } = await import('../../tools/assets/ledger.ts'), { LEDGER_FILE } = await import('../../tools/assets/config.ts');
    const a = reserve('image', 'essai', 10, 40);
    expect(() => reserve('music', 'trop', 1, 20.01)).toThrow(/plafond/);
    settle(a, 12.5);
    expect(spent()).toBeCloseTo(12.5);
    reserve('music', 'ok', 1, 20.01);
    expect(spent()).toBeCloseTo(32.51);
    writeFileSync(LEDGER_FILE, '{ abîmé');
    expect(() => reserve('voice', 'x', 1, 0.01)).toThrow(/illisible/);
    rmSync(LEDGER_FILE);
  });
});
