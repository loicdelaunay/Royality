import { describe, expect, it } from 'vitest';
import { allKeys, has, t } from '../../src/i18n/index.ts';
import { DIFFICULTIES } from '../../src/game/campaign.ts';
import { DOCTRINES } from '../../src/sim/content/doctrines.ts';
import { ITEM_IDS } from '../../src/sim/content/items.ts';
import { MISSIONS } from '../../src/sim/scenario/meta.ts';
import { RACES } from '../../src/sim/types.ts';
import { PLACES, trail } from '../../src/ui/menus/campaign/places.ts';
import { giverOf } from '../../src/ui/menus/gear.tsx';

describe('carte de campagne', () => {
  it('pose chaque mission à part, dans le volet de son acte, même sur un téléphone debout', () => {
    const w = 366, h = 206;
    expect(PLACES.map((p) => p.id)).toEqual(MISSIONS.map((m) => m.id));
    for (const [i, a] of PLACES.entries()) {
      const act = MISSIONS[i]!.act;
      // Une étape peut déborder d'un pli, pas changer de région.
      expect(a.x, a.id).toBeGreaterThan((act - 1) * 25 - 5);
      expect(a.x, a.id).toBeLessThan(act * 25 + 5);
      for (const b of PLACES.slice(i + 1)) expect(Math.hypot((a.x - b.x) / 100 * w, (a.y - b.y) / 100 * h), `${a.id} et ${b.id}`).toBeGreaterThanOrEqual(39);
    }
  });
  it('relie les étapes d\'un seul trait', () => {
    expect(trail(3, 3)).toBe('');
    expect(trail(0, 11).match(/C/g)).toHaveLength(11);
    expect(trail(2, 4)).not.toMatch(/NaN|undefined/);
  });
});

describe('textes lus par les écrans de campagne et la galerie', () => {
  it('existent tous, dans les deux langues', () => {
    const keys = [
      'campaign.title', ...[1, 2, 3, 4].map((a) => `campaign.act.${a}.name`),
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
    expect(ITEM_IDS.map(giverOf).sort((a, b) => a - b)).toEqual(MISSIONS.map((_, i) => i + 1));
  });
});
