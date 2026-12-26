/** Progression de campagne : déblocage, étoiles, reliquaire, et résistance à un stockage abîmé. */
import { signal } from '@preact/signals';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  bookmark, bookOf, BOOKS, currentMission, DIFFICULTIES, followMission, hardestWin, isBookOpen, isUnlocked, MAX_STARS, nextMission, rankOf, sanitizeProgress, settle, starsOf, type CampaignProgress,
} from '../../src/game/campaign.ts';
import type { GameSession } from '../../src/game/contracts.ts';
import { MISSION, MISSIONS } from '../../src/sim/scenario/meta.ts';
import type { CampaignDifficulty, ObjectiveStatus, ScenarioId, SimState } from '../../src/sim/types.ts';

type End = Parameters<typeof settle>[1];
/** Fin de mission : `done` = objectifs secondaires réussis. */
function end(id: ScenarioId, done: readonly string[] = [], over: { won?: boolean; tick?: number; difficulty?: CampaignDifficulty; winner?: number } = {}): End {
  const { won = true, tick = 3000, difficulty = 'normal' } = over;
  const objectives = MISSION[id]!.objectives.map((o) => ({ id: o.id, main: o.main, status: (o.main ? (won ? 'done' : 'failed') : done.includes(o.id) ? 'done' : 'failed') as ObjectiveStatus, have: 0, need: 1, until: 0, x: -1, y: -1, target: 0 }));
  return {
    config: { scenario: { id, difficulty, relic: null } } as SimState['config'], scenario: { id, objectives, fired: [], vars: {}, actors: {}, banned: [] },
    winner: over.winner ?? (won ? 0 : 1), tick, players: [{ team: 0 }] as SimState['players'],
  };
}
const fresh = (): CampaignProgress => sanitizeProgress(null);
const after = (p: CampaignProgress, e: End): CampaignProgress => settle(p, e, 0)!.progress;

describe('déblocage', () => {
  it('ouvre la première mission, puis chacune ouvre la suivante', () => {
    let p = fresh();
    for (const [i, m] of MISSIONS.entries()) {
      expect(MISSIONS.filter((x) => isUnlocked(p, x.id)).map((x) => x.id)).toEqual(MISSIONS.slice(0, i + 1).map((x) => x.id));
      expect(currentMission(p).id).toBe(m.id);
      const r = settle(p, end(m.id), 0)!;
      expect(r.outcome.unlocked).toBe(nextMission(m.id)?.id ?? null);
      p = r.progress;
    }
    expect(p.relics).toHaveLength(12);
    expect(currentMission(p).id).toBe('m20');
  });
  it('le livre II s\'ouvre avec la fin du premier, y compris pour qui l\'avait déjà fini avant qu\'il existe', () => {
    const upTo = (n: number): CampaignProgress => sanitizeProgress({ missions: Object.fromEntries(MISSIONS.slice(0, n).map((m) => [m.id, { story: { best: 100, bonus: [] } }])) });
    expect(Object.values(BOOKS).map((b) => b.length)).toEqual([12, 8]);
    for (const [n, open, one, two] of [[0, false, 'm01', 'm13'], [11, false, 'm12', 'm13'], [12, true, 'm12', 'm13'], [14, true, 'm12', 'm15'], [20, true, 'm12', 'm20']] as const) {
      const p = upTo(n);
      expect([isBookOpen(p, 2), bookmark(p, 1).id, bookmark(p, 2).id], String(n)).toEqual([open, one, two]);
    }
    const last = settle(upTo(11), end('m12'), 0)!.outcome;
    expect(last).toMatchObject({ unlocked: 'm13', reward: 'crown_storm' });
    expect(settle(upTo(12), end('m13'), 0)!.outcome).toMatchObject({ unlocked: 'm14', reward: null });
    expect([bookOf('m12'), rankOf('m12'), bookOf('m13'), rankOf('m13'), rankOf('m20')]).toEqual([1, 12, 2, 1, 8]);
  });
  it('une défaite n\'ouvre rien et ne change rien', () => {
    const p = after(fresh(), end('m01')), r = settle(p, end('m02', ['lairs'], { won: false }), 0)!;
    expect(r.progress).toBe(p);
    expect(r.outcome).toMatchObject({ won: false, stars: 0, bonus: [], reward: null, unlocked: null });
    expect(isUnlocked(r.progress, 'm03')).toBe(false);
  });
  it('un match nul ou une partie en cours ne sont pas des victoires', () => {
    expect(settle(fresh(), end('m01', [], { winner: -1 }), 0)).toBeNull();
    expect(settle(fresh(), end('m01', [], { winner: -2 }), 0)!.outcome.won).toBe(false);
  });
  it('ignore une escarmouche', () => {
    expect(settle(fresh(), { ...end('m01'), config: {} as SimState['config'] }, 0)).toBeNull();
  });
});

describe('étoiles', () => {
  it('une pour la victoire, une par objectif secondaire', () => {
    expect(settle(fresh(), end('m01'), 0)!.outcome).toMatchObject({ stars: 1, before: 0, after: 1 });
    expect(settle(fresh(), end('m01', ['no_loss']), 0)!.outcome).toMatchObject({ stars: 2, after: 2, bonus: ['no_loss'] });
    expect(settle(fresh(), end('m01', ['no_loss', 'quick']), 0)!.outcome).toMatchObject({ stars: MAX_STARS, after: MAX_STARS });
    for (const m of MISSIONS) expect(m.objectives.filter((o) => !o.main), m.id).toHaveLength(MAX_STARS - 1);
  });
  it('les objectifs s\'additionnent d\'une victoire à l\'autre, chaque réglage compte à part', () => {
    let p = after(fresh(), end('m01', ['no_loss']));
    const r = settle(p, end('m01', ['quick']), 0)!;
    expect(r.outcome).toMatchObject({ stars: 2, before: 2, after: 3, reward: null, unlocked: null });
    p = after(r.progress, end('m01', [], { difficulty: 'heroic' }));
    expect(DIFFICULTIES.map((d) => starsOf(p, 'm01', d))).toEqual([0, 3, 1]);
    expect(starsOf(p, 'm01')).toBe(3);
    expect(hardestWin(p, 'm01')).toBe('heroic');
  });
  it('garde le meilleur temps et annonce le record', () => {
    let p = after(fresh(), end('m01', [], { tick: 4000 }));
    expect(settle(p, end('m01', [], { tick: 5000 }), 0)!.outcome.record).toBe(false);
    const r = settle(p, end('m01', [], { tick: 2500 }), 0)!;
    p = r.progress;
    expect(r.outcome.record).toBe(true);
    expect(p.missions.m01!.normal!.best).toBe(2500);
    expect(settle(fresh(), end('m01'), 0)!.outcome.record).toBe(false);
  });
});

describe('reliquaire', () => {
  it('reçoit l\'objet de la mission à la première réussite seulement, à n\'importe quel réglage', () => {
    const r = settle(fresh(), end('m03', [], { difficulty: 'story' }), 0)!;
    expect(r.outcome.reward).toBe(MISSION.m03!.reward);
    expect(settle(r.progress, end('m03'), 0)!.outcome.reward).toBeNull();
    expect(r.progress.relics).toEqual(['mirror_shield']);
  });
});

describe('lecture du stockage', () => {
  it.each([null, undefined, 5, 'x', [], {}, { missions: 4, relics: 'x', last: [] }, { missions: { m01: null, m02: { normal: 3 }, m99: { normal: { best: 1, bonus: [] } } } }])('survit à %j', (raw) => {
    expect(sanitizeProgress(raw)).toEqual({ missions: {}, relics: [], last: { difficulty: 'normal', relic: null } });
  });
  it('garde ce qui est valable et répare le reste', () => {
    const p = sanitizeProgress({
      missions: { m01: { normal: { best: 1234.4, bonus: ['quick', 'burrow', 'triche', 'quick'] }, brutal: { best: 1, bonus: [] } }, m02: { story: { best: -5, bonus: [] } } },
      relics: ['crown_storm', 'crown_storm', 'excalibur', 7], last: { difficulty: 'heroic', relic: 'dragon_egg' },
    });
    expect(p.missions).toEqual({ m01: { normal: { best: 1234, bonus: ['quick'] } } });
    // L'objet de m01 est rendu, puisqu'elle est réussie ; une relique qu'on n'a pas ne peut pas être emportée.
    expect(p.relics).toEqual(['crown_storm', 'lost_banner']);
    expect(p.last).toEqual({ difficulty: 'heroic', relic: null });
  });
  it('fait l\'aller-retour', () => {
    const p = after(after(fresh(), end('m01', ['quick'])), end('m02'));
    expect(sanitizeProgress(JSON.parse(JSON.stringify(p)))).toEqual(p);
  });
});

describe('suivi d\'une partie', () => {
  let disk: Map<string, string>;
  beforeEach(() => {
    disk = new Map();
    vi.stubGlobal('localStorage', { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => { disk.set(k, v); }, removeItem: (k: string) => { disk.delete(k); } });
  });
  afterEach(() => { vi.unstubAllGlobals(); });
  const acts = { onNext: () => undefined, onRetry: () => undefined, onMap: () => undefined };
  const session = (state: End): GameSession & { result: ReturnType<typeof signal<null | { winner: number; won: boolean }>> } =>
    ({ sim: { state }, localSlot: 0, result: signal<null | { winner: number; won: boolean }>(null) }) as unknown as ReturnType<typeof session>;

  it('enregistre le résultat une seule fois, dès qu\'il tombe', () => {
    const s = session(end('m01', ['quick'])), f = followMission(s, acts)!;
    expect(f.context.outcome.value).toBeNull();
    expect(f.context.next?.id).toBe('m02');
    s.result.value = { winner: 0, won: true };
    expect(f.context.outcome.value).toMatchObject({ won: true, stars: 2, reward: 'lost_banner', unlocked: 'm02' });
    const saved = sanitizeProgress(JSON.parse(disk.get('royality.campaign.v1')!));
    expect(starsOf(saved, 'm01')).toBe(2);
    const first = f.context.outcome.value;
    s.result.value = { winner: 0, won: true };
    expect(f.context.outcome.value).toBe(first);
    f.stop();
  });
  it('ne suit pas une escarmouche', () => {
    expect(followMission(session({ ...end('m01'), config: {} as SimState['config'] }), acts)).toBeNull();
  });
});
