/** Bulles des héros : lisibles même en pleine mêlée, sous la barre du haut et sans se couvrir. */
import { beforeEach, describe, expect, it } from 'vitest';
import type { Buildings } from '../../src/render/buildings.ts';
import type { Ctx } from '../../src/render/ctx.ts';
import { Speech } from '../../src/render/speech.ts';
import type { Units } from '../../src/render/units.ts';
import type { SpeechKind } from '../../src/sim/types.ts';

interface Shown { key: string; text: string; scale: number }
let shown: Shown[], speech: Speech, spots: Map<number, { x: number; y: number }>, c: Ctx, units: Units;
const buildings = { views: new Map() } as unknown as Buildings;

/** Un héros à cet endroit de l'écran ; une unité de sol = un pixel. */
const hero = (id: number, x: number, y: number): void => {
  spots.set(id, { x, y });
  units.views.set(id, { get x() { return spots.get(id)!.x; }, get y() { return spots.get(id)!.y; }, top: 0, hover: 0, vis: 1, onScreen: true, label: '', def: { race: 'human' } } as never);
};
const run = (seconds: number): void => { for (let t = 0; t < seconds; t += 0.05) { shown = []; speech.draw(c, units, buildings); } };
const say = (id: number, kind: SpeechKind, n = id): void => speech.say(c, units, id, kind, n);
const readable = (): string[] => shown.filter((s) => s.scale > 0.9).map((s) => s.text);

beforeEach(() => {
  shown = []; spots = new Map(); speech = new Speech();
  units = { views: new Map() } as unknown as Units;
  c = {
    dt: 0.05, unitScale: 1, selection: 0, hover: 0, team: 0,
    sim: { unit: () => ({ owner: 0 }), state: { players: [{ team: 0 }] } },
    cam: { width: 1280, height: 720, stretch: 1, groundToScreen: (x: number, y: number, _h: number, out: { x: number; y: number }) => { out.x = x; out.y = y; return out; } },
    labels: { put: (_k: string, key: string, text: string, _s: string, _c: unknown, _x: number, _y: number, _h: number, _d: number, scale: number) => { shown.push({ key, text, scale }); } },
  } as unknown as Ctx;
});

describe('bulles des héros', () => {
  it('une seule bulle au même endroit ; ailleurs, une autre peut s’ouvrir', () => {
    hero(1, 400, 400); hero(2, 480, 420); hero(3, 900, 400);
    for (const id of [1, 2, 3]) say(id, 'flagAccept');
    run(0.5);
    expect(readable()).toHaveLength(2);
  });
  it('une réplique plus importante prend la place', () => {
    hero(1, 400, 400); hero(2, 480, 420);
    say(1, 'flagAccept'); run(0.5);
    const before = readable();
    say(2, 'resurrected'); run(0.5);
    expect(readable()).toHaveLength(1);
    expect(readable()).not.toEqual(before);
  });
  it('la même phrase ne se lit jamais deux fois en même temps', () => {
    hero(1, 200, 400); hero(2, 1000, 400);
    say(1, 'flagAccept', 3); say(2, 'flagAccept', 3);
    run(0.5);
    expect(readable()).toHaveLength(1);
  });
  it('deux bulles au plus pendant un combat', () => {
    for (let i = 1; i <= 4; i++) hero(i, i * 260, i % 2 ? 250 : 600);
    speech.fight();
    for (let i = 1; i <= 4; i++) say(i, 'flagAccept');
    run(0.5);
    expect(readable()).toHaveLength(2);
  });
  it('deux bavards qui se rejoignent : la plus récente se replie', () => {
    hero(1, 300, 400); hero(2, 900, 400);
    say(1, 'flagAccept'); say(2, 'flagAccept'); run(0.5);
    expect(readable()).toHaveLength(2);
    const first = readable()[0];
    spots.get(2)!.x = 420; run(0.4);
    expect(readable()).toEqual([first]);
  });
  it('en haut de l’écran, deux têtes à des hauteurs différentes partagent la même place', () => {
    hero(1, 400, 10); hero(2, 420, 140);
    say(1, 'flagAccept'); say(2, 'flagAccept'); run(0.5);
    expect(readable()).toHaveLength(1);
  });
});
