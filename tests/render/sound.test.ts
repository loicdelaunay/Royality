/** Le son des légendes, sans navigateur : chaque événement trouve son timbre, et la musique de colosse prend puis rend la main. */
import { signal } from '@preact/signals';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { audio } from '../../src/audio/core.ts';
import { createGameAudio } from '../../src/audio/game.ts';
import { BOSS } from '../../src/audio/gates.ts';
import type { GameSession, GameView } from '../../src/game/contracts.ts';
import { ABILITIES, UNITS } from '../../src/sim/content/index.ts';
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

describe('son des colosses et du Blanc', () => {
  const play = (over: Partial<GameSession>): { tick: (ms: number) => void; stop: () => void } => { const g = createGameAudio({ ...session, ...over } as GameSession, view); return { tick: (ms) => { now += ms; uiTick.value++; }, stop: () => { g.dispose(); } }; };
  const scene = (name: 'titans' | 'gomme', at: 'human_titan' | 'undead_titan' | 'blank_boss'): GameSession['sim'] => {
    const s = createSimFromSnapshot(stage(base.snapshot(), base.map, name)), u = s.state.units.find((o) => o.type === at)!;
    // La caméra du test regarde la bête : on y amène l'acteur.
    u.x = u.px = beast.x; u.y = u.py = beast.y;
    for (const o of s.state.units) if (o !== u && UNITS[o.type]!.titan) { o.x = o.px = o.y = o.py = 2; }
    return s;
  };
  it('réveil partout, chute, effacement : chacun son timbre', () => {
    const s = scene('gomme', 'blank_boss'), p = play({ sim: s }), { x, y } = beast;
    p.tick(200);
    const cases: [SimEvent, string[]][] = [
      [{ t: 'alert', slot: 0, kind: 'titanRisen', x, y, name: 'undead_titan' } as unknown as SimEvent, ['titan.wake']], [{ t: 'unitDied', id: 9, type: 'elf_titan', owner: 1, x, y, face: 1, killer: 0 }, ['titan.fall']],
      [{ t: 'unitDied', id: 9, type: 'blank_boss', owner: -1, x, y, face: 1, killer: 0 }, ['blank.end']], [{ t: 'unitDied', id: 9, type: 'blank_crumb', owner: -1, x, y, face: 1, killer: 0 }, ['blank.pop']],
      [{ t: 'buildingDestroyed', id: 9, type: 'human_inn', owner: 0, x, y, level: 1, killer: -1 }, ['blank.rub', 'build.collapse']], [{ t: 'buildingDestroyed', id: 9, type: 'human_inn', owner: 0, x, y, level: 1, killer: 1 }, ['build.collapse']],
    ];
    for (const [e, names] of cases) { heard = []; send([e]); expect(heard, e.t).toEqual(names); }
    p.stop();
  });
  it('un colosse ennemi à l’écran prend la musique sans se battre, le sien non ; la Grande Gomme joue le Blanc', () => {
    for (const [name, at, want] of [['titans', 'undead_titan', 'boss'], ['titans', 'human_titan', 'human_calm'], ['gomme', 'blank_boss', 'blank']] as const) {
      const s = scene(name, at), p = play({ sim: s });
      if (at === 'blank_boss') s.state.units.find((u) => u.type === at)!.hurtAt = s.state.tick;
      playing = null;
      p.tick(200); p.tick(BOSS.enterMs); p.tick(200);
      expect(playing, at).toBe(want);
      p.stop();
    }
  });
  it('un colosse en marche pose ses pas en cadence', () => {
    const s = scene('titans', 'human_titan'), u = s.state.units.find((o) => o.type === 'human_titan')!, p = play({ sim: s });
    u.px = u.x - 0.135;
    heard = [];
    for (let i = 0; i < 40; i++) p.tick(200);
    const steps = heard.filter((n) => n === 'titan.step').length;
    expect(steps).toBeGreaterThanOrEqual(7); expect(steps).toBeLessThanOrEqual(9);
    p.stop();
  });
});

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
