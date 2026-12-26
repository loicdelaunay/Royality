/** Aucun texte ne manque par rapport aux données, et les deux langues disent la même chose au même endroit. */
import { describe, expect, it } from 'vitest';
import { content } from '../../src/i18n/content.ts';
import { modText } from '../../src/i18n/content/mods.ts';
import { ABILITIES, BUILDINGS, DOCTRINES, HEROES_BY_RACE, ITEMS, PLAYER_COLORS, RESEARCH, SPELLS, TITANS, UNITS } from '../../src/sim/content/index.ts';
import { HERO_NAMES } from '../../src/sim/content/names.ts';
import { dialogKeys, MISSIONS } from '../../src/sim/scenario/meta.ts';
import { BIOMES, RACES, type AlertKind, type ModKey, type QuestKind, type RoyalQuestKind, type SpeechKind } from '../../src/sim/types.ts';

const SPEECH: Record<SpeechKind, true> = {
  recruited: true, flagAccept: true, flagRefuse: true, flee: true, kill: true, levelUp: true, shop: true, rest: true,
  idle: true, raid: true, explore: true, resurrected: true, defend: true, item: true,
};
const ALERTS: Record<AlertKind, true> = {
  palaceAttacked: true, buildingAttacked: true, heroDied: true, collectorKilled: true, flagDone: true, buildDone: true, upgradeDone: true,
  recruitDone: true, researchDone: true, resurrectDone: true, monsterRaid: true, enemySighted: true, allyAttacked: true, gift: true, notEnoughGold: true,
  edictDone: true, itemGained: true, itemDropped: true, questStarted: true, questLost: true, titanRisen: true,
};
const QUESTS: Record<QuestKind, true> = { altar: true, beast: true, chest: true };
const ROYAL: Record<RoyalQuestKind, true> = { slay: true, raze: true, mentor: true, wealth: true, posts: true, bounties: true };
const seq = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
const card = (p: string, ids: string[]): string[] => ids.flatMap((id) => [`${p}.${id}.name`, `${p}.${id}.desc`]);
const required = [
  ...RACES.flatMap((r) => ['name', 'desc', 'trait'].map((f) => `race.${r}.${f}`)),
  ...card('building', Object.keys(BUILDINGS)), ...card('unit', Object.keys(UNITS)), ...card('spell', Object.keys(SPELLS)),
  ...card('research', Object.keys(RESEARCH)), ...card('ability', Object.keys(ABILITIES)),
  ...BIOMES.map((b) => `biome.${b}.name`),
  ...card('bot.level', seq(5).map(String)), ...['aggressive', 'balanced', 'economic'].map((x) => `bot.temperament.${x}.name`),
  ...PLAYER_COLORS.map((c) => `color.${c.id}`), ...seq(12).map((i) => `chat.phrase.${i}`),
  ...card('item', Object.keys(ITEMS)), ...Object.keys(ITEMS).map((id) => `item.${id}.lore`),
  ...card('edict', Object.keys(DOCTRINES)), ...Object.keys(DOCTRINES).map((id) => `edict.${id}.lore`),
  ...RACES.flatMap((r) => [`edict.tree.${r}`, ...['wealth', 'war', 'lore'].map((b) => `edict.branch.${r}.${b}`)]),
  ...card('quest', Object.keys(QUESTS)), ...Object.keys(ROYAL).map((k) => `royal.${k}`),
];
const dialogs = MISSIONS.flatMap(dialogKeys).map((d) => d.key);
const campaignKeys = [
  'campaign.title', 'campaign.speaker.rature', 'campaign.speaker.notary', 'campaign.speaker.inspector', ...card('campaign.act', ['1', '2', '3', '4', '5', '6', '7', '8']), ...dialogs,
  ...MISSIONS.flatMap((m) => [`campaign.${m.id}.name`, `campaign.${m.id}.brief`, ...m.objectives.map((o) => `campaign.${m.id}.objective.${o.id}`)]),
];
const speechKeys = ['any', ...RACES].flatMap((r) => Object.keys(SPEECH).map((k) => `speech.${r}.${k}`));
const advisorKeys = RACES.flatMap((r) => [...Object.keys(ALERTS), 'welcome', 'victory', 'defeat'].map((k) => `advisor.${r}.${k}`));
const { fr, en } = content;
const list = (v: string | readonly string[] | undefined): readonly string[] => (v === undefined ? [] : typeof v === 'string' ? [v] : v);

describe('textes de contenu', () => {
  it('couvre toutes les données, dans les deux langues', () => {
    const missing = [...required, ...campaignKeys, ...speechKeys, ...advisorKeys].filter((k) => !(k in fr) || !(k in en));
    expect(missing).toEqual([]);
  });
  it('a les mêmes clés et le même nombre de variantes en français et en anglais', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(fr).sort());
    expect(Object.keys(fr).filter((k) => list(fr[k]).length !== list(en[k]).length || Array.isArray(fr[k]) !== Array.isArray(en[k]))).toEqual([]);
  });
  it('n’a ni texte vide, ni accolade oubliée, ni valeur manquante', () => {
    for (const d of [fr, en]) {
      const bad = Object.entries(d).flatMap(([k, v]) => list(v).map((s) => (k.startsWith('royal.') ? s.replace('{need}', '3') : s)).filter((s) => s.trim().length < 2 || /[{}]|undefined|NaN/.test(s)).map((s) => `${k}: ${s}`));
      expect(bad).toEqual([]);
      // Les quêtes personnelles sont les seules à recevoir un nombre de l'interface.
      for (const k of Object.keys(ROYAL)) expect(d[`royal.${k}`], k).toContain('{need}');
    }
  });
  it('n’a ni mission, ni objectif, ni réplique de campagne en trop', () => {
    expect(Object.keys(fr).filter((k) => k.startsWith('campaign.') && !campaignKeys.includes(k))).toEqual([]);
  });
  it('donne à chaque réplique de campagne une longueur à dire d’une traite', () => {
    for (const d of [fr, en]) expect(dialogs.map((k) => [k, String(d[k]).length] as const).filter(([, n]) => n < 90 || n > 170)).toEqual([]);
    expect(new Set(dialogs.map((k) => fr[k])).size).toBe(dialogs.length);
  });
  it('résume chaque mission en deux ou trois phrases', () => {
    for (const d of [fr, en]) for (const m of MISSIONS) {
      const s = String(d[`campaign.${m.id}.brief`]), n = s.split(/[.!?…](?:\s|$)/).filter(Boolean).length;
      expect(n >= 2 && n <= 4 && s.length <= 260, `${m.id} : ${n} phrases, ${s.length} signes`).toBe(true);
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
      const laws = [...Object.keys(DOCTRINES).map((id) => d[`edict.${id}.name`]), ...Object.keys(ITEMS).map((id) => d[`item.${id}.name`]), ...MISSIONS.map((m) => d[`campaign.${m.id}.name`])] as string[];
      expect(laws.filter((n, i) => laws.indexOf(n) !== i)).toEqual([]);
      // Un nom tient sur une case de l'arbre.
      expect(laws.filter((n) => n.length > 32)).toEqual([]);
    }
  });
  it('écrit les chiffres des données dans les descriptions', () => {
    expect(fr['spell.human_heal.desc']).toContain('60\u00a0PV');
    expect(en['spell.human_judgement.desc']).toContain('190');
    expect(fr['ability.fireball.desc']).toContain('1,8');
    expect(fr['building.human_market.desc']).toContain(`${BUILDINGS['human_market']!.income![0]}\u00a0or`);
    expect(fr['item.crown_storm.desc']).toContain(`${ABILITIES['storm_call']!.cooldown / 10}\u00a0s`);
    expect(fr['item.golden_goose.desc']).toContain('110\u00a0or');
  });
  it('dit chaque modificateur des édits et des objets, avec son chiffre exact', () => {
    const plain = (s: string): string => s.replace(/\u00a0/g, ' ');
    for (const [k, mods] of [...Object.values(DOCTRINES).map((d) => [`edict.${d.id}.desc`, d.mods] as const), ...Object.values(ITEMS).map((i) => [`item.${i.id}.desc`, i.mods] as const)]) {
      for (const m of mods) {
        if (m.k === 'ability') { expect(fr[k], k).toContain(`«\u00a0${String(fr[`ability.${m.ability}.name`])}\u00a0»`); continue; }
        if (m.k === 'houses' || m.v === 1) continue;
        const share = Math.round(Math.abs(m.v) * 100), flat = String(Math.round(m.v * 100) / 100);
        expect([`${share} %`, `${flat.replace('.', ',')} `].some((x) => plain(String(fr[k])).includes(x)), `${k} : ${m.k} ${m.v}`).toBe(true);
        expect([`${share}%`, `${flat} `].some((x) => String(en[k]).includes(x)), `${k} : ${m.k} ${m.v}`).toBe(true);
      }
    }
  });
  it('sait mettre en phrase toutes les clés de modificateur, même celles qu’aucun édit n’emploie encore', () => {
    const KEYS: Record<ModKey, true> = {
      tax: true, income: true, caravan: true, forest: true, soul: true, shopPrice: true, heroGold: true, goldPerMinute: true, buildCost: true, buildTime: true, recruitCost: true, recruitTime: true, houses: true, collectors: true, grow: true,
      hp: true, dmg: true, armor: true, resist: true, speed: true, haste: true, range: true, vsBuilding: true, lifesteal: true, regen: true, xp: true, startLevel: true, capacity: true, flagPull: true, ability: true,
      guards: true, towerDmg: true, towerRange: true, buildingHp: true, repair: true, spellCost: true, spellCooldown: true, spellPower: true, spellRadius: true, summonTime: true, resCost: true, resTime: true, raise: true,
    };
    const text = { name: ['Essai', 'Test'], desc: ['Fait X.', 'Does X.'] } as const;
    for (const k of Object.keys(KEYS) as ModKey[]) for (const v of [2, 0.25]) {
      const [f, e] = modText([{ k, v, ability: 'essai' }], () => text);
      for (const s of [f, e]) expect(s, k).toMatch(/^[A-ZÀÉ0-9].+\.$/);
      expect(`${f}${e}`, k).not.toMatch(/undefined|NaN|\(/);
    }
    expect(modText([{ k: 'range', v: 1 }, { k: 'dmg', v: 0.1 }, { k: 'recruitCost', v: -0.2 }], () => text)[0]).toBe('Vos héros gagnent +1 case de portée et +10 % de dégâts et se recrutent 20 % moins cher.');
  });
});

describe('noms de héros', () => {
  it('propose au moins 12 noms uniques par classe, et un seul par colosse', () => {
    const heroes = RACES.flatMap((r) => HEROES_BY_RACE[r]);
    expect(Object.keys(HERO_NAMES).sort()).toEqual([...heroes, ...Object.values(TITANS)].sort());
    const all = heroes.flatMap((h) => HERO_NAMES[h] ?? []);
    for (const h of heroes) expect(HERO_NAMES[h]?.length ?? 0, h).toBeGreaterThanOrEqual(12);
    expect(new Set(all).size).toBe(all.length);
    expect(all.filter((n) => /'/.test(n) || n.length > 40)).toEqual([]);
  });
});
