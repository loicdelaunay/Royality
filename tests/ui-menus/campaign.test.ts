import { beforeAll, describe, expect, it } from 'vitest';
import { allKeys, has, lang, t } from '../../src/i18n/index.ts';
import { BOOK_IDS, DIFFICULTIES } from '../../src/game/campaign.ts';
import { DOCTRINES } from '../../src/sim/content/doctrines.ts';
import { ITEM_IDS } from '../../src/sim/content/items.ts';
import { MISSION, MISSIONS } from '../../src/sim/scenario/meta.ts';
import { RACES } from '../../src/sim/types.ts';
import { PLACES, trail } from '../../src/ui/menus/campaign/places.ts';
import { lockedWhy, missionName, missionTag } from '../../src/ui/menus/campaign/words.ts';
import { saveInfo } from '../../src/ui/menus/saveInfo.ts';
import { giverOf } from '../../src/ui/menus/gear.tsx';

describe('carte de campagne', () => {
  it('pose chaque mission à part, dans le volet de son acte, même sur un téléphone debout', () => {
    const w = 366, h = 206;
    expect(BOOK_IDS.flatMap((b) => PLACES[b].map((p) => p.id))).toEqual(MISSIONS.map((m) => m.id));
    for (const book of BOOK_IDS) for (const [i, a] of PLACES[book].entries()) {
      const act = MISSION[a.id]!.act - (book - 1) * 4;
      // Une étape peut déborder d'un pli, pas changer de région.
      expect(a.x, a.id).toBeGreaterThan((act - 1) * 25 - 5);
      expect(a.x, a.id).toBeLessThan(act * 25 + 5);
      for (const b of PLACES[book].slice(i + 1)) expect(Math.hypot((a.x - b.x) / 100 * w, (a.y - b.y) / 100 * h), `${a.id} et ${b.id}`).toBeGreaterThanOrEqual(39);
    }
  });
  it('garde au livre II le chemin que suit son illustration', () => {
    expect(PLACES[2].map((p) => [p.x, p.y])).toEqual([[8, 72], [19, 50], [31, 30], [43.5, 40], [54, 62], [67, 74], [80, 56], [91, 32]]);
  });
  it('relie les étapes d\'un seul trait', () => {
    expect(trail(PLACES[1], 3, 3)).toBe('');
    expect(trail(PLACES[1], 0, 11).match(/C/g)).toHaveLength(11);
    expect(trail(PLACES[2], 0, 7).match(/C/g)).toHaveLength(7);
    expect(trail(PLACES[1], 2, 4)).not.toMatch(/NaN|undefined/);
  });
});

describe('numéros et verrous', () => {
  beforeAll(() => { lang.value = 'fr'; });
  it('nomme toujours le livre II, et compte ses missions à partir de 1', () => {
    expect([missionTag('m01'), missionTag('m12'), missionTag('m13'), missionTag('m20')]).toEqual(['Mission 1', 'Mission 12', 'Livre II, mission 1', 'Livre II, mission 8']);
    const at = (mission: string): string => saveInfo({ data: '', info: { at: 0, minutes: 7, race: 'elf', map: '', players: 1, mission } });
    expect([at('m03'), at('m15')]).toEqual(['Mission 3, 7 min de jeu', 'Livre II, mission 3, 7 min de jeu']);
  });
  it('dit ce qui manque : la mission d\'avant, ou la fin du livre I pour tout le livre II', () => {
    expect(lockedWhy('m05')).toContain('mission 4 ');
    for (const id of ['m13', 'm18']) { expect(lockedWhy(id)).toContain('mission 12 du livre I'); expect(lockedWhy(id)).toContain(missionName('m12')); }
  });
});

describe('textes lus par les écrans de campagne et la galerie', () => {
  it('existent tous, dans les deux langues', () => {
    const keys = [
      'campaign.title', ...[1, 2, 3, 4, 5, 6, 7, 8].map((a) => `campaign.act.${a}.name`),
      ...MISSIONS.flatMap((m) => [`campaign.${m.id}.name`, `campaign.${m.id}.brief`, ...m.objectives.map((o) => `campaign.${m.id}.objective.${o.id}`)]),
      ...ITEM_IDS.flatMap((i) => [`item.${i}.name`, `item.${i}.desc`, `item.${i}.lore`]),
      ...Object.keys(DOCTRINES).flatMap((d) => [`edict.${d}.name`, `edict.${d}.desc`, `edict.${d}.lore`]),
      ...RACES.flatMap((r) => [`edict.tree.${r}`, ...['wealth', 'war', 'lore'].flatMap((b) => [`edict.branch.${r}.${b}`, `races.branch.${b}`])]),
      ...DIFFICULTIES.flatMap((d) => [`camp.diff.${d}`, `camp.diff.${d}Hint`]),
    ];
    expect(keys.filter((k) => !has(k))).toEqual([]);
    const en = new Set(allKeys('en'));
    expect(keys.filter((k) => !en.has(k))).toEqual([]);
    expect(t('campaign.m01.name')).not.toBe('campaign.m01.name');
  });
  it('chaque relique vient d\'une mission', () => {
    expect(ITEM_IDS.map(giverOf).sort((a, b) => a - b)).toEqual(MISSIONS.flatMap((m, i) => (m.reward ? [i + 1] : [])));
  });
});
