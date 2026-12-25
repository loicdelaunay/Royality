/** Fusion de progressions : commutative, associative, idempotente, et jamais une perte. Vérifiée sur des progressions tirées au sort. */
import { describe, expect, it } from 'vitest';
import { mergeProgress, mergeShared, printShared, type Shared } from '../../src/account/merge.ts';
import { cleanEnded } from '../../src/account/profile.ts';
import { decodeShared, encodeShared } from '../../src/account/shared.ts';
import { DIFFICULTIES, sanitizeProgress, starsOf } from '../../src/game/campaign.ts';
import { ITEM_IDS } from '../../src/sim/content/items.ts';
import { nextU32, seedRng } from '../../src/sim/rng.ts';
import { MISSIONS } from '../../src/sim/scenario/meta.ts';

const rng = seedRng(20261225);
const roll = (n: number): number => nextU32(rng) % n;
const some = <T,>(list: readonly T[], oneIn: number): T[] => list.filter(() => roll(oneIn) === 0);
const pick = <T,>(list: readonly T[]): T => list[roll(list.length)]!;
/** Progression quelconque. Peu de dates différentes, pour que les égalités arrivent souvent. */
function any(): Shared {
  const missions = Object.fromEntries(some(MISSIONS, 3).map((m) => [m.id, Object.fromEntries(some(DIFFICULTIES, 2).map((d) => [d, { best: 1000 + roll(5) * 100, bonus: some(m.objectives, 2).map((o) => o.id) }]))]));
  const relics = some(ITEM_IDS, 3).sort(() => roll(3) - 1);
  return {
    campaign: sanitizeProgress({ missions, relics, last: { difficulty: pick(DIFFICULTIES), relic: pick([null, ...relics]), at: roll(4) } }),
    name: { value: pick(['', 'Anne', 'Bob', 'Zoé']), at: roll(4) },
    ended: cleanEnded(Object.fromEntries(some(Array.from({ length: 60 }, (_, i) => `solo-${i}`), 2).map((id) => [id, { at: roll(30), min: roll(5) }]))),
  };
}
const ROUNDS = 400;

describe('fusion', () => {
  it('ne dépend ni de l\'ordre, ni du groupement, ni des répétitions', () => {
    for (let i = 0; i < ROUNDS; i++) {
      const a = any(), b = any(), c = any(), ab = mergeShared(a, b);
      expect(mergeShared(b, a)).toEqual(ab);
      expect(mergeShared(ab, c)).toEqual(mergeShared(a, mergeShared(b, c)));
      expect(mergeShared(a, a)).toEqual(a);
      expect(mergeShared(ab, a)).toEqual(ab);
      expect(mergeShared(b, ab)).toEqual(ab);
    }
  });
  it('ne perd rien : chaque étoile, chaque objet et chaque meilleur temps des deux côtés', () => {
    for (let i = 0; i < ROUNDS; i++) {
      const a = any().campaign, b = any().campaign, m = mergeProgress(a, b);
      for (const p of [a, b]) {
        for (const r of p.relics) expect(m.relics).toContain(r);
        for (const [id, by] of Object.entries(p.missions)) for (const d of DIFFICULTIES) {
          const old = by[d];
          if (!old) continue;
          const kept = m.missions[id]![d]!;
          expect(kept.best).toBeLessThanOrEqual(old.best);
          for (const o of old.bonus) expect(kept.bonus).toContain(o);
          expect(starsOf(m, id, d)).toBeGreaterThanOrEqual(starsOf(p, id, d));
        }
      }
      // Ni rien d'inventé.
      for (const r of m.relics) expect(a.relics.includes(r) || b.relics.includes(r)).toBe(true);
      expect(sanitizeProgress(JSON.parse(JSON.stringify(m)))).toEqual(m);
    }
  });
  it('garde le choix le plus récent, et préfère un vrai choix au réglage d\'origine', () => {
    const base = sanitizeProgress({ relics: ['crown_storm'] }), old = sanitizeProgress({ relics: ['crown_storm'], last: { difficulty: 'heroic', relic: 'crown_storm' } });
    expect(mergeProgress(base, old).last).toEqual({ difficulty: 'heroic', relic: 'crown_storm' });
    const later = sanitizeProgress({ last: { difficulty: 'story', relic: null, at: 5 } });
    expect(mergeProgress(old, later).last).toEqual({ difficulty: 'story', relic: null, at: 5 });
    const x = any(), n = mergeShared({ ...x, name: { value: 'Anne', at: 3 } }, { ...x, name: { value: 'Zoé', at: 2 } });
    expect(n.name).toEqual({ value: 'Anne', at: 3 });
  });
});

describe('rangement « progress »', () => {
  it('fait l\'aller-retour', () => {
    for (let i = 0; i < 50; i++) { const s = any(); expect(printShared(decodeShared(encodeShared(s)).shared)).toBe(printShared(s)); }
  });
  it.each([null, '', '{', '[]', '5', '{"missions":7,"relics":{},"name":3,"ended":[1]}', '{"missions":{"m01":{"normal":{"best":"vite"}}},"relics":["excalibur"],"name":{"value":7},"ended":{"<b>":{"at":1,"min":1},"solo-1":{"at":"hier"},"solo-2":5}}'])('survit à %s', (data) => {
    const { shared } = decodeShared(data);
    expect(shared.campaign).toEqual(sanitizeProgress(null));
    expect(shared.name).toEqual({ value: '', at: 0 });
    expect(shared.ended).toEqual({});
  });
  it('nettoie un nom venu d\'ailleurs', () => {
    expect(decodeShared(JSON.stringify({ name: { value: `a\u202e${'x'.repeat(40)}`, at: 2 } })).shared.name.value).toBe(`a${'x'.repeat(19)}`);
  });
  it('rend intactes les missions et les objets d\'une version plus récente du jeu', () => {
    const { shared, carry } = decodeShared(JSON.stringify({ missions: { m01: { normal: { best: 50, bonus: [] } }, m13: { normal: { best: 9, bonus: ['neuf'] } } }, relics: ['lost_banner', 'futur'] }));
    expect(shared.campaign.missions.m13).toBeUndefined();
    const back = JSON.parse(encodeShared(shared, carry!)) as { missions: Record<string, unknown>; relics: string[] };
    expect(back.missions.m13).toEqual({ normal: { best: 9, bonus: ['neuf'] } });
    expect(back.relics).toEqual(['lost_banner', 'futur']);
  });
  it('et tout ce qu\'elle ajoute à une mission connue, même après une victoire ici', () => {
    const { shared, carry } = decodeShared(JSON.stringify({
      v: 1, missions: { m01: { normal: { best: 50, bonus: ['quick', 'nouveau'], or: 3 }, mythic: { best: 5, bonus: [] } } }, relics: ['lost_banner'], name: { value: 'Anne', at: 3, blason: 'lys' }, titles: ['duc'],
      ended: { 'solo-1': { at: 5, min: 2 } },
    }));
    expect(shared.campaign.missions.m01).toEqual({ normal: { best: 50, bonus: ['quick'] } });
    const won = { ...shared, ended: {}, campaign: mergeProgress(shared.campaign, sanitizeProgress({ missions: { m01: { normal: { best: 40, bonus: ['no_loss'] } }, m02: { normal: { best: 9, bonus: [] } } } })) };
    const back = JSON.parse(encodeShared(won, carry!)) as { missions: Record<string, Record<string, { best: number; bonus: string[] }>>; [k: string]: unknown };
    expect(back.missions.m01!.normal).toMatchObject({ best: 40, or: 3 });
    expect([...back.missions.m01!.normal!.bonus].sort()).toEqual(['no_loss', 'nouveau', 'quick']);
    expect([back.missions.m01!.mythic, Object.keys(back.missions), back.titles, back.name, back.ended]).toEqual([{ best: 5, bonus: [] }, ['m01', 'm02'], ['duc'], { value: 'Anne', at: 3, blason: 'lys' }, {}]);
    // Rien d'inconnu, rien à porter.
    expect(decodeShared(encodeShared(shared)).carry).toBeNull();
  });
  it('tient dans sa place, même campagne finie', () => {
    const missions = Object.fromEntries(MISSIONS.map((m) => [m.id, Object.fromEntries(DIFFICULTIES.map((d) => [d, { best: 123456, bonus: m.objectives.map((o) => o.id) }]))]));
    const s = { campaign: sanitizeProgress({ missions, relics: ITEM_IDS }), name: { value: 'x'.repeat(20), at: 1e13 }, ended: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`solo-abcdef${i}`, { at: 1e13, min: 999 }])) };
    expect(encodeShared(s).length).toBeLessThan(8000);
  });
});
