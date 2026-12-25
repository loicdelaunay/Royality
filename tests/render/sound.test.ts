/** Le son des légendes, sans navigateur : chaque événement trouve son timbre, et la musique de colosse prend puis rend la main. */
import { signal } from '@preact/signals';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { audio } from '../../src/audio/core.ts';
import { createGameAudio } from '../../src/audio/game.ts';
import { BOSS } from '../../src/audio/gates.ts';
import type { GameSession, GameView } from '../../src/game/contracts.ts';
import { ABILITIES } from '../../src/sim/content/index.ts';
import { createSim, createSimFromSnapshot } from '../../src/sim/sim.ts';
import type { SimEvent, SimState } from '../../src/sim/types.ts';
import { stage } from './stage.ts';

const base = createSim({
  seed: 5, map: { kind: 'fixed', id: 'two_fords' }, options: { startGold: 1500, monsters: 'normal', fog: false },
  players: (['human', 'undead'] as const).map((race, slot) => ({ slot, name: `J${slot}`, race, color: slot, team: slot, start: slot, bot: null })),
});
const sim = createSimFromSnapshot(stage(base.snapshot(), base.map, 'beasts')), beast = sim.state.units.find((u) => u.type === 'leg_boar')!;
let send: (e: readonly SimEvent[]) => void = () => undefined, now = 0, heard: string[] = [], playing: string | null = null;
const uiTick = signal(0);
const session = {
  sim, localSlot: 0, spectating: signal(true), paused: signal(false), uiTick, result: signal(null),
  onEvents: (cb: typeof send) => { send = cb; return () => undefined; },
} as unknown as GameSession;
const view = { camera: { x: beast.x, y: beast.y, zoom: 0.5, footprint: () => [[beast.x - 14, beast.y], [beast.x, beast.y - 14], [beast.x + 14, beast.y], [beast.x, beast.y + 14]] } } as unknown as GameView;

beforeEach(() => {
  heard = []; playing = null; now = 1000;
  vi.useFakeTimers(); vi.stubGlobal('window', globalThis); vi.spyOn(performance, 'now').mockImplementation(() => now);
  vi.spyOn(audio, 'sfx').mockImplementation((n) => { heard.push(n); });
  vi.spyOn(audio, 'playMusic').mockImplementation((id) => { playing = id; });
  vi.spyOn(audio, 'currentMusic', 'get').mockImplementation(() => playing as typeof audio.currentMusic);
  vi.spyOn(audio.effects, 'startAmbience').mockImplementation(() => undefined);
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('son des légendes', () => {
  it('donne un timbre à chaque événement nouveau', () => {
    const g = createGameAudio(session, view), hero = sim.state.units.find((u) => u.owner === 0)!.id, { x, y } = beast;
    uiTick.value++;
    const cases: [SimEvent, string][] = [
      [{ t: 'edictDone', slot: 0, id: 'human_war1' }, 'edict'], [{ t: 'itemGained', slot: 0, item: 'golden_goose', x, y }, 'item.gain'], [{ t: 'itemGiven', slot: 0, item: 'golden_goose', hero }, 'item.take'],
      [{ t: 'itemDropped', id: 9, item: 'golden_goose', x, y }, 'item.drop'], [{ t: 'itemReturned', slot: 0, item: 'golden_goose', x, y }, 'item.return'], [{ t: 'rebirth', id: hero, x, y }, 'rebirth'],
      [{ t: 'questStarted', id: 9, kind: 'altar', x, y }, 'quest.start'], [{ t: 'questEnded', id: 9, slot: 0, item: 'golden_goose', x, y }, 'quest.win'], [{ t: 'objective', id: 'boss', status: 'done' }, 'quest.win'],
      [{ t: 'unitDied', id: 9, type: 'ink_boss', owner: -1, x, y, face: 1, killer: 0 }, 'ink.end'], [{ t: 'unitDied', id: 9, type: 'ink_blot', owner: -1, x, y, face: 1, killer: 0 }, 'ink.splat'],
      [{ t: 'unitSpawned', id: beast.id, type: 'leg_boar', owner: -1 }, 'beast.land'], [{ t: 'buildingDestroyed', id: 9, type: 'quest_chest', owner: -1, x, y, level: 1, killer: 0 }, 'chest.burst'],
    ];
    for (const [e, name] of cases) { heard = []; send([e]); expect(heard, e.t).toEqual([name]); }
    // Une bête rugit une fois posée ; le royaume adverse, lui, ne sonne pas notre fanfare.
    heard = []; vi.advanceTimersByTime(1000); expect(heard).toEqual(['beast.roar']);
    heard = []; send([{ t: 'itemGained', slot: 1, item: 'golden_goose', x, y }, { t: 'edictDone', slot: 1, id: 'undead_war1' }]); expect(heard).toEqual([]);
    g.dispose();
  });
  it('donne un son à chaque capacité du jeu, bêtes et encre comprises', () => {
    const g = createGameAudio(session, view);
    uiTick.value++;
    for (const id of Object.keys(ABILITIES)) { heard = []; send([{ t: 'ability', src: beast.id, ability: id, x: beast.x, y: beast.y, radius: 1 }]); expect(heard.length, id).toBeGreaterThan(0); }
    g.dispose();
  });
  it('joue la musique de colosse tant qu’une bête se bat à l’écran', () => {
    const g = createGameAudio(session, view), state = sim.state as SimState, tick = (ms: number): void => { now += ms; uiTick.value++; };
    tick(200);
    expect(playing).toBe('human_calm');
    beast.hurtAt = state.tick;
    tick(200); tick(BOSS.enterMs);
    expect(playing).toBe('boss');
    beast.hurtAt = -9999;
    tick(200); tick(BOSS.leaveMs - 1000);
    expect(playing).toBe('boss');
    tick(2000);
    expect(playing).toBe('human_calm');
    g.dispose();
  });
});
