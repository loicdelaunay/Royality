/** Aucun texte ne manque par rapport aux données, et les deux langues disent la même chose au même endroit. */
import { describe, expect, it } from 'vitest';
import { content } from '../../src/i18n/content.ts';
import { ABILITIES, BUILDINGS, HEROES_BY_RACE, PLAYER_COLORS, RESEARCH, SPELLS, UNITS } from '../../src/sim/content/index.ts';
import { HERO_NAMES } from '../../src/sim/content/names.ts';
import { BIOMES, RACES, type AlertKind, type SpeechKind } from '../../src/sim/types.ts';

const SPEECH: Record<SpeechKind, true> = {
  recruited: true, flagAccept: true, flagRefuse: true, flee: true, kill: true, levelUp: true, shop: true, rest: true,
  idle: true, raid: true, explore: true, resurrected: true, defend: true,
};
const ALERTS: Record<AlertKind, true> = {
  palaceAttacked: true, buildingAttacked: true, heroDied: true, collectorKilled: true, flagDone: true, buildDone: true, upgradeDone: true,
  recruitDone: true, researchDone: true, resurrectDone: true, monsterRaid: true, enemySighted: true, allyAttacked: true, gift: true, notEnoughGold: true,
};
const seq = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
const card = (p: string, ids: string[]): string[] => ids.flatMap((id) => [`${p}.${id}.name`, `${p}.${id}.desc`]);
const required = [
  ...RACES.flatMap((r) => ['name', 'desc', 'trait'].map((f) => `race.${r}.${f}`)),
  ...card('building', Object.keys(BUILDINGS)), ...card('unit', Object.keys(UNITS)), ...card('spell', Object.keys(SPELLS)),
  ...card('research', Object.keys(RESEARCH)), ...card('ability', Object.keys(ABILITIES)),
  ...BIOMES.map((b) => `biome.${b}.name`),
  ...card('bot.level', seq(5).map(String)), ...['aggressive', 'balanced', 'economic'].map((x) => `bot.temperament.${x}.name`),
  ...PLAYER_COLORS.map((c) => `color.${c.id}`), ...seq(12).map((i) => `chat.phrase.${i}`),
];
const speechKeys = ['any', ...RACES].flatMap((r) => Object.keys(SPEECH).map((k) => `speech.${r}.${k}`));
const advisorKeys = RACES.flatMap((r) => [...Object.keys(ALERTS), 'welcome', 'victory', 'defeat'].map((k) => `advisor.${r}.${k}`));
const { fr, en } = content;
const list = (v: string | readonly string[] | undefined): readonly string[] => (v === undefined ? [] : typeof v === 'string' ? [v] : v);

describe('textes de contenu', () => {
  it('couvre toutes les données, dans les deux langues', () => {
    const missing = [...required, ...speechKeys, ...advisorKeys].filter((k) => !(k in fr) || !(k in en));
    expect(missing).toEqual([]);
  });
  it('a les mêmes clés et le même nombre de variantes en français et en anglais', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(fr).sort());
    expect(Object.keys(fr).filter((k) => list(fr[k]).length !== list(en[k]).length || Array.isArray(fr[k]) !== Array.isArray(en[k]))).toEqual([]);
  });
  it('n’a ni texte vide, ni accolade oubliée, ni valeur manquante', () => {
    for (const d of [fr, en]) {
      const bad = Object.entries(d).flatMap(([k, v]) => list(v).filter((s) => s.trim().length < 2 || /[{}]|undefined|NaN/.test(s)).map((s) => `${k}: ${s}`));
      expect(bad).toEqual([]);
    }
  });
  it('respecte la typographie française', () => {
    const bad = Object.entries(fr).flatMap(([k, v]) => list(v)
      .filter((s) => /['"]|\.\.\.|[^\u00a0\s!?…][!?;:»]| [!?;:»]|«[^\u00a0]/.test(s)).map((s) => `${k}: ${s}`));
    expect(bad).toEqual([]);
    expect(Object.entries(en).flatMap(([k, v]) => list(v).filter((s) => /'|\.\.\./.test(s)).map((s) => `${k}: ${s}`))).toEqual([]);
  });
  it('a au moins 6 répliques courtes et différentes par situation', () => {
    for (const d of [fr, en]) for (const k of speechKeys) {
      const l = list(d[k]);
      expect(l.length, k).toBeGreaterThanOrEqual(6);
      expect(new Set(l).size, k).toBe(l.length);
      expect(l.filter((s) => s.length > 60), k).toEqual([]);
    }
  });
  it('a 3 répliques de conseiller par alerte, prononçables et sans variable', () => {
    for (const d of [fr, en]) for (const k of advisorKeys) {
      expect(list(d[k]).length, k).toBeGreaterThanOrEqual(3);
      expect(list(d[k]).filter((s) => s.length > 95), k).toEqual([]);
    }
  });
  it('donne un nom différent à chaque bâtiment, chaque sort et chaque héros', () => {
    for (const d of [fr, en]) {
      const names = [...Object.keys(BUILDINGS).map((id) => d[`building.${id}.name`]), ...Object.keys(SPELLS).map((id) => d[`spell.${id}.name`])] as string[];
      expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
      expect(names.filter((n) => /guild|\d/i.test(n))).toEqual([]);
    }
  });
  it('écrit les chiffres des données dans les descriptions', () => {
    expect(fr['spell.human_heal.desc']).toContain('60\u00a0PV');
    expect(en['spell.human_judgement.desc']).toContain('190');
    expect(fr['ability.fireball.desc']).toContain('1,8');
    expect(fr['building.human_market.desc']).toContain(`${BUILDINGS['human_market']!.income![0]}\u00a0or`);
  });
});

describe('noms de héros', () => {
  it('propose au moins 12 noms uniques par classe', () => {
    const heroes = RACES.flatMap((r) => HEROES_BY_RACE[r]);
    expect(Object.keys(HERO_NAMES).sort()).toEqual([...heroes].sort());
    const all = heroes.flatMap((h) => HERO_NAMES[h] ?? []);
    for (const h of heroes) expect(HERO_NAMES[h]?.length ?? 0, h).toBeGreaterThanOrEqual(12);
    expect(new Set(all).size).toBe(all.length);
    expect(all.filter((n) => /'/.test(n) || n.length > 40)).toEqual([]);
  });
});
