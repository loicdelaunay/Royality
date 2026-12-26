/** Légendes à l'écran : repères de mission, partage de l'autel, paliers du coffre, pouvoirs, place dans la page des effets. */
import { describe, expect, it } from 'vitest';
import { facesBlank } from '../../src/assets/book.ts';
import type { Ctx } from '../../src/render/ctx.ts';
import { detailArt, FX_ART } from '../../src/render/fx/art.ts';
import { COLS, GLYPHS, ROWS } from '../../src/render/fx/atlas.ts';
import { ajarStage } from '../../src/render/fx/chest.ts';
import { Effects } from '../../src/render/fx/effects.ts';
import { LEGEND_POWERS } from '../../src/render/fx/legendFx.ts';
import { frameFor, toEdge, type EdgePoint } from '../../src/render/fx/markers.ts';
import { holder } from '../../src/render/fx/quests.ts';
import { heldBy } from '../../src/render/fx/relics.ts';
import { CHIPS, TOPPLE } from '../../src/render/fx/titanFx.ts';
import { WORDS, WORD_COUNT } from '../../src/render/fx/words.ts';
import { isGrand, topple } from '../../src/render/units.ts';
import { createSim } from '../../src/sim/sim.ts';
import { ABILITIES, DOCTRINES, ITEMS, RULES, TITANS, UNITS } from '../../src/sim/content/index.ts';
import { BIOMES, RACES, type MatchConfig, type SimState, type Unit } from '../../src/sim/types.ts';
import { LEGEND_SCENES, stage } from './stage.ts';

const point = (): EdgePoint => ({ x: 0, y: 0, rot: 0, off: false });

describe('repères de mission', () => {
  it('laisse en place ce qui est à l’écran, et ramène le reste au bord, pointe vers le lieu', () => {
    for (const [w, h] of [[1440, 900], [844, 390], [1024, 768]] as const) {
      const f = frameFor(h), e = point();
      expect(toEdge(w / 2, h / 2, w, h, f, e)).toMatchObject({ x: w / 2, y: h / 2, rot: 0, off: false });
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * Math.PI * 2, sx = w / 2 + Math.cos(a) * 4000, sy = h / 2 + Math.sin(a) * 4000;
        toEdge(sx, sy, w, h, f, e);
        expect(e.off).toBe(true);
        expect(e.x).toBeGreaterThanOrEqual(f.left - 1); expect(e.x).toBeLessThanOrEqual(w - f.right + 1);
        expect(e.y).toBeGreaterThanOrEqual(f.top - 1); expect(e.y).toBeLessThanOrEqual(h - f.bottom + 1);
        // Jamais sous le panneau des objectifs ni sous la mini-carte.
        expect(e.x < f.panelW - 1 && e.y < f.panelH - 1).toBe(false); expect(e.x < f.mapW - 1 && e.y > h - f.mapH + 1).toBe(false);
        // La pointe (vers le bas au repos) regarde bien dans la direction du lieu.
        expect(-Math.sin(e.rot) * Math.cos(a) + Math.cos(e.rot) * Math.sin(a)).toBeGreaterThan(0.98);
      }
    }
  });
});

describe('lieux', () => {
  const config: MatchConfig = {
    seed: 5, map: { kind: 'fixed', id: 'two_fords' }, options: { startGold: 1500, monsters: 'normal', fog: true },
    players: (['human', 'undead'] as const).map((race, slot) => ({ slot, name: `J${slot}`, race, color: slot, team: slot, start: slot, bot: null })),
  };
  it('dit qui tient l’autel, et quand il est disputé', () => {
    const team = [0, 0, 1], at = (list: readonly (readonly [number, number, number])[]): ReturnType<typeof holder> => holder({
      sim: { state: { units: list.map(([owner, x, y]) => ({ hero: {}, inside: 0, hp: 5, owner, x, y })) }, isAlly: (a: number, b: number) => team[a] === team[b] },
    } as unknown as Ctx, 10, 10);
    expect(at([])).toEqual({ slot: -1, contested: false });
    expect(at([[0, 10, 10 + RULES.altarRadius + 0.1]])).toEqual({ slot: -1, contested: false });
    expect(at([[0, 11, 10], [1, 9, 10]])).toEqual({ slot: 0, contested: false });
    expect(at([[0, 11, 10], [2, 9, 10]])).toEqual({ slot: 0, contested: true });
  });
  it('entrouvre le coffre aux paliers où sortent les gardiens', () => {
    expect([100, 76, 75, 51, 50, 26, 25, 1].map((hp) => ajarStage(hp, 100))).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
  });
  it('met en scène chaque cas sur une partie valide', () => {
    const sim = createSim(config), snap = sim.snapshot();
    for (const name of LEGEND_SCENES) {
      const s = JSON.parse(stage(snap, sim.map, name)) as SimState, ids = [...s.units, ...s.buildings, ...s.drops, ...s.quests].map((o) => o.id);
      expect(new Set(ids).size, name).toBe(ids.length);
      for (const u of s.units) { expect(UNITS[u.type], u.type).toBeDefined(); expect(u.x > 0 && u.y > 0 && u.x < sim.map.w && u.y < sim.map.h, name).toBe(true); }
      for (const q of s.quests) expect(ids).toContain(q.target);
    }
  });
});

describe('pouvoirs', () => {
  it('a un effet propre pour chaque capacité venue d’un objet, d’un édit, de l’encre, du Blanc, d’une bête ou d’un colosse', () => {
    const granted = [...Object.values(ITEMS).flatMap((i) => i.ability ?? []), ...Object.values(DOCTRINES).flatMap((d) => d.mods.flatMap((m) => m.ability ?? []))];
    const beasts = Object.values(UNITS).filter((u) => u.titan || /^(ink|leg|blank)_/.test(u.id)).flatMap((u) => u.abilities).filter((a) => a !== 'ground_slam');
    for (const a of [...granted, ...beasts]) expect(LEGEND_POWERS, a).toContain(a);
    for (const a of LEGEND_POWERS) expect(ABILITIES[a], a).toBeDefined();
  });
  it('un geste prévu a lieu même quand l’image saute par-dessus son heure', () => {
    const fx = new Effects(), c = { dt: 0.1 } as Ctx;
    let done = 0;
    fx.after(0.25, () => { done++; });
    for (let i = 0; i < 2; i++) fx.draw(c);
    expect(done).toBe(0);
    for (let i = 0; i < 3; i++) fx.draw(c);
    expect(done).toBe(1);
  });
});

describe('colosses et livre II', () => {
  it('un colosse vacille, puis tombe pour de bon', () => {
    expect(topple(0)).toBeCloseTo(0); expect(topple(TOPPLE * 0.18)).toBeLessThan(0);
    for (let t = TOPPLE * 0.8; t < 6; t += 0.05) { expect(topple(t)).toBeGreaterThan(0.94); expect(topple(t)).toBeLessThanOrEqual(1); }
    for (const race of RACES) { expect(isGrand(TITANS[race])).toBe(true); expect(FX_ART[CHIPS[race]]).toBeDefined(); }
    expect([isGrand('blank_boss'), isGrand('blank_eraser'), isGrand('human_knight')]).toEqual([true, false, false]);
  });
  it('montre au bras du héros la Plume ou la lettre qu’il rapporte, avant son propre objet', () => {
    const c = (actors: Record<string, number>): Ctx => ({ sim: { state: { scenario: { actors } } } }) as unknown as Ctx, u = { id: 7, hero: { item: 'mirror_shield' } } as Unit;
    expect([heldBy(c({}), u), heldBy(c({ 'bearer.letter_b': 7 }), u), heldBy(c({ 'bearer.letter_b': 8 }), u), heldBy(c({ thief: 7 }), u)]).toEqual(['mirror_shield', 'letter_b', 'mirror_shield', 'quill']);
  });
  it('ne reconnaît le Blanc que dans les missions du livre II', () => {
    expect(['m01', 'm12', 'm13', 'm20', undefined, 'autre'].map(facesBlank)).toEqual([false, false, true, true, false, false]);
  });
});

describe('page des effets', () => {
  it('a une case pour chaque découpe, chaque détail d’ambiance, chaque mot et chaque chiffre', () => {
    for (const list of Object.values(WORDS)) expect(list).toHaveLength(WORD_COUNT);
    for (const b of BIOMES) {
      const cells = Object.values(FX_ART).reduce((n, a) => n + a.w * a.h, 0) + detailArt(b).length + WORD_COUNT * 2 + GLYPHS.length * 2;
      expect(cells, b).toBeLessThanOrEqual(COLS * ROWS);
    }
  });
});
