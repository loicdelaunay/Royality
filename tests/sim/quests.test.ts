import { describe, expect, it } from 'vitest';
import { createSim } from '../../src/sim/sim.ts';
import type { ISim } from '../../src/sim/api.ts';
import { ITEM_IDS, LAIRS, RULES } from '../../src/sim/content/index.ts';
import { FIXED_MAPS } from '../../src/sim/map/index.ts';
import { damageBuilding, damageUnit } from '../../src/sim/systems/combat.ts';
import { destroyBuilding, heroXp, killUnit } from '../../src/sim/systems/death.ts';
import { fairSpot, openQuest } from '../../src/sim/systems/quests.ts';
import { dist } from '../../src/sim/systems/spatial.ts';
import type { Quest, QuestKind, RoyalQuest, RoyalQuestKind, SimEvent } from '../../src/sim/types.ts';
import { config, flatMap, order, putBuilding, putHero, putUnit, run, setup, until, world, type Setup } from './helpers.ts';

/** Un objectif posé à la main au milieu d'une prairie, sans rien d'autre au programme. */
function open(kind: QuestKind, o: Setup & { beast?: string; life?: number } = {}): { s: ISim; q: Quest } {
  const s = setup({ races: ['human', 'dwarf'], ...o }), w = world(s);
  s.state.nextQuestAt = 0;
  for (const p of s.state.players) p.royalAt = 0;
  s.step([]); s.drainEvents(); s.state.itemsSeen = ['dragon_egg'];
  const q = openQuest(w, { kind, x: 23, y: 23, item: 'dragon_egg', life: o.life ?? RULES.questLifeTicks, ...(o.beast ? { beast: o.beast } : {}) });
  return { s, q };
}
const ended = (e: SimEvent[]): unknown => e.find((o) => o.t === 'questEnded');
const alerts = (e: SimEvent[]): string[] => e.flatMap((o) => (o.t === 'alert' ? [`${o.slot}:${o.kind}:${o.ref}`] : []));
const still = (s: ISim, ...ids: number[]): void => { for (const id of ids) { const u = s.unit(id); if (u) { u.thinkAt = 1e6; u.activity = 'idle'; u.target = 0; } } };

describe('autel', () => {
  it('s’annonce à tous, compte le temps d’occupation sans ennemi, et ne redescend pas', () => {
    const { s, q } = open('altar'), e = s.drainEvents(), a = putHero(s, 0, 0, 24, 26), b = putHero(s, 1, 0, 40, 30);
    expect(e).toContainEqual({ t: 'questStarted', id: q.id, kind: 'altar', x: 24, y: 24 }); expect(alerts(e)).toEqual(['0:questStarted:altar', '1:questStarted:altar']);
    run(s, 100, () => still(s, a.id, b.id));
    expect(q.score).toEqual([100, 0]);
    b.x = 26; b.y = 24;
    run(s, 50, () => { still(s, a.id, b.id); a.hp = a.maxHp; b.hp = b.maxHp; });
    expect(q.score[0]).toBeLessThanOrEqual(101); expect(q.score[1]).toBe(0);
    a.x = 30; a.y = 40;
    run(s, 40, () => still(s, a.id, b.id));
    expect(q.score[0]).toBeGreaterThanOrEqual(100); expect(q.score[1]).toBeGreaterThan(35);
    b.x = 40; b.y = 40; a.x = 24; a.y = 26;
    const end = run(s, RULES.altarTicks, () => still(s, a.id, b.id));
    expect(ended(end)).toMatchObject({ slot: 0, item: 'dragon_egg' }); expect(alerts(end)).toEqual(expect.arrayContaining(['0:itemGained:dragon_egg', '1:questLost:altar'])); expect(alerts(end)).not.toContain('0:questLost:altar');
    expect(s.player(0).relics).toEqual(['dragon_egg']); expect(s.state.quests).toEqual([]); expect(s.building(q.target)).toBeUndefined();
  });
  it('ne se casse ni ne se vise ; une prime de défense y envoie des héros qui l’occupent vraiment', () => {
    const { s, q } = open('altar'), w = world(s), b = s.building(q.target)!;
    expect(damageBuilding(w, b, 1e9, 'siege', 0, 0)).toBe(0); expect(b.hp).toBeGreaterThan(9000);
    expect(s.canFlag(0, { t: 'flag', kind: 'attack', x: 0, y: 0, target: b.id, gold: 200 }).ok).toBe(false);
    expect(s.canCastAt(0, 'human_heal', 24, 24, b.id).ok).toBe(true);
    const g = putBuilding(s, 0, 'guild1', 13, 14);
    for (let i = 0; i < 4; i++) { const h = putHero(s, 0, i, 15 + i, 19, { loyalty: 70, greed: 60 }); h.home = g.id; }
    expect(order(s, 0, { t: 'flag', kind: 'defend', x: 0, y: 0, target: b.id, gold: 300 }).some((e) => e.t === 'rejected')).toBe(false);
    until(s, 900, () => s.player(0).relics.length === 1);
    // L'autel parti, le reste de la prime est rendu.
    s.step([]);
    expect(s.state.flags).toEqual([]);
  });
  it('personne ne vient : il disparaît, et son objet pourra revenir', () => {
    const { s, q } = open('altar', { life: 300 }), e = run(s, 302);
    expect(ended(e)).toMatchObject({ slot: -1, id: q.id }); expect(alerts(e)).toEqual(expect.arrayContaining(['0:questLost:altar', '1:questLost:altar']));
    expect(s.state.itemsSeen).toEqual([]); expect(s.state.buildings.some((b) => b.type === 'quest_altar')).toBe(false); expect(s.buildingAt(24, 24)).toBeUndefined();
  });
  it('deux alliés l’occupent ensemble ; on n’y bâtit pas', () => {
    const { s, q } = open('altar', { teams: [0, 0] }), a = putHero(s, 0, 0, 24, 26), b = putHero(s, 1, 0, 26, 24);
    run(s, 60, () => still(s, a.id, b.id));
    expect(q.score).toEqual([60, 60]);
    putBuilding(s, 0, 'guild1', 16, 16);
    expect(s.canPlace(0, 'human_tower', 26, 26)).toMatchObject({ ok: false, detail: 'spacing' });
  });
});

describe('bête légendaire', () => {
  it('rôde autour de son point sans piller les alentours, et se voit de partout', () => {
    const { s, q } = open('beast', { beast: 'leg_owl', fog: true, map: flatMap(64, { starts: [{ x: 8, y: 8 }, { x: 56, y: 56 }] }) }), u = s.unit(q.target)!;
    putBuilding(s, 0, 'market', 29, 25);
    let far = 0;
    run(s, 600, () => { far = Math.max(far, dist(u.x, u.y, 24, 24)); });
    expect(far).toBeGreaterThan(1); expect(far).toBeLessThan(15); expect(u.activity).not.toBe('raid');
    for (const p of [0, 1]) expect(s.isVisible(p, u.x, u.y)).toBe(true);
    expect(s.canFlag(1, { t: 'flag', kind: 'attack', x: 0, y: 0, target: u.id, gold: 300 }).ok).toBe(true);
  });
  it('au plus gros dégât, pas au dernier coup', () => {
    const { s, q } = open('beast', { beast: 'leg_boar' }), w = world(s), u = s.unit(q.target)!;
    s.step([]);
    damageUnit(w, u, 1300, 'magic', 1, 0);
    while (s.unit(u.id)) damageUnit(w, u, 60, 'magic', 0, 0);
    expect(q.score[1]).toBeGreaterThan(q.score[0]!);
    const e = run(s, 1);
    expect(ended(e)).toMatchObject({ slot: 1, item: 'dragon_egg' }); expect(s.player(1).relics).toEqual(['dragon_egg']);
  });
  it('une troupe bien payée en vient à bout', () => {
    const { s, q } = open('beast', { beast: 'leg_boar' }), g = putBuilding(s, 0, 'guild1', 13, 14);
    for (let i = 0; i < 8; i++) { const h = putHero(s, 0, i % 4, 14 + i, 20, { level: 5, weapon: 1, armor: 1, courage: 85 }); h.home = g.id; }
    order(s, 0, { t: 'flag', kind: 'attack', x: 0, y: 0, target: q.target, gold: 800 });
    until(s, 1500, () => s.state.quests.length === 0);
    expect(s.player(0).relics).toEqual(['dragon_egg']);
  });
});

describe('coffre maudit', () => {
  it('libère ses gardiens à 75, 50 et 25 %, puis va au plus gros dégât', () => {
    const { s, q } = open('chest'), w = world(s), b = s.building(q.target)!, wardens = (): number => s.state.units.filter((u) => u.home === b.id).length;
    s.step([]);
    const beat = (frac: number, slot: number): void => { while (b.hp > 1400 * frac) damageBuilding(w, b, 60, 'magic', slot, 0); s.step([]); };
    beat(0.8, 1); expect(wardens()).toBe(0);
    beat(0.74, 1); expect(wardens()).toBe(2);
    beat(0.45, 1); expect(wardens()).toBe(4);
    beat(0.2, 0); expect(wardens()).toBe(7);
    while (s.building(b.id)) damageBuilding(w, b, 60, 'magic', 0, 0);
    expect(ended(run(s, 1))).toMatchObject({ slot: 1 });
  });
  it('se vise par une prime d’attaque et se force pour de bon', () => {
    const { s, q } = open('chest', { fog: true }), g = putBuilding(s, 0, 'guild1', 13, 14);
    run(s, 6);
    for (let i = 0; i < 8; i++) { const h = putHero(s, 0, i % 4, 14 + i, 20, { level: 5, weapon: 1, armor: 1, courage: 85 }); h.home = g.id; }
    expect(order(s, 0, { t: 'flag', kind: 'attack', x: 0, y: 0, target: q.target, gold: 600 }).some((e) => e.t === 'rejected')).toBe(false);
    until(s, 1800, () => s.state.quests.length === 0);
    expect(s.player(0).relics).toEqual(['dragon_egg']);
  });
});

describe('calendrier', () => {
  it('un seul à la fois, jamais deux fois le même objet, au rythme prévu', () => {
    const s = setup({ map: flatMap(64) }), starts: number[] = [], items: string[] = [];
    let most = 0;
    for (let i = 0; i < 16000; i++) {
      s.step([]);
      most = Math.max(most, s.state.quests.length);
      for (const e of s.drainEvents()) if (e.t === 'questStarted') { starts.push(s.state.tick); items.push(s.state.quests[0]!.item); s.state.quests[0]!.until = s.state.tick + 50; }
    }
    expect(starts[0]).toBeGreaterThanOrEqual(RULES.questFirstTick); expect(starts[0]).toBeLessThan(RULES.questFirstTick + 5);
    expect(starts.length).toBeGreaterThanOrEqual(3); expect(starts.length).toBeLessThanOrEqual(5); expect(most).toBe(1);
    for (let i = 1; i < starts.length; i++) expect(Math.abs(starts[i]! - starts[i - 1]! - RULES.questEveryTicks)).toBeLessThanOrEqual(RULES.questJitterTicks + 5);
  });
  it('options.legends = false : rien n’apparaît, rien n’est promis', () => {
    const s = setup({ legends: false, races: ['elf', 'undead'] });
    run(s, 4000);
    expect(s.state.quests).toEqual([]); expect(s.state.itemsSeen).toEqual([]); expect(s.player(0).royalQuest).toBeNull(); expect(s.royalProgress(0)).toBeNull();
    // Les édits, eux, restent ouverts.
    expect(s.canEdict(0, 'elf_war1').ok).toBe(true);
  });
  it.each(FIXED_MAPS.map((m) => [m.id, m.players] as const))('%s : une place équitable et dégagée à chaque tirage', (id, n) => {
    const s = createSim({ ...config({ races: (['human', 'elf', 'dwarf', 'undead', 'human', 'elf'] as const).slice(0, n) }), map: { kind: 'fixed', id } }), w = world(s);
    s.step([]);
    const seen = new Set<string>();
    for (let k = 0; k < 12; k++) {
      const p = fairSpot(w)!;
      expect(p).not.toBeNull();
      seen.add(`${p.x},${p.y}`);
      const away = s.state.players.map((o) => { const b = s.building(o.palace)!, path = w.grid.findPath(p.x, p.y, { x: b.x, y: b.y, w: 4, h: 4 }, 1); expect(path).not.toBeNull(); return path!.length; });
      expect(Math.min(...away)).toBeGreaterThan(7);
      // À deux, l'écart de marche reste faible ; à plus, on ne peut qu'éviter le pire.
      if (n === 2) expect(Math.max(...away) - Math.min(...away)).toBeLessThan(Math.min(...away) * 0.6 + 8);
      for (const b of s.state.buildings) expect(Math.max(Math.abs(b.x + 1 - p.x), Math.abs(b.y + 1 - p.y))).toBeGreaterThan(4);
    }
    expect(seen.size).toBeGreaterThan(3);
  });
});

describe('quête personnelle', () => {
  const pose = (s: ISim, kind: RoyalQuestKind, need: number, base = 0): RoyalQuest => (s.player(0).royalQuest = { kind, need, base, bornAt: s.state.tick, item: 'dragon_egg' });
  const have = (s: ISim): number => s.royalProgress(0)!.have;
  it.each(['slay', 'raze', 'mentor', 'wealth', 'posts', 'bounties'] as const)('%s : avance, puis rapporte son objet', (kind) => {
    const s = setup({ map: flatMap(48, { deposits: [{ x: 14, y: 14 }, { x: 18, y: 14 }] }) }), w = world(s);
    s.state.nextQuestAt = 0; for (const p of s.state.players) p.royalAt = 0;
    s.step([]);
    const h = putHero(s, 0, 0, 24, 24, { level: 2 });
    h.thinkAt = 1e6;
    pose(s, kind, 2, kind === 'wealth' ? s.player(0).stats.goldEarned : 0);
    if (kind === 'mentor') s.player(0).royalQuest!.need = 4;
    if (kind === 'wealth') s.player(0).royalQuest!.need = 500;
    if (kind === 'bounties') s.player(0).royalQuest!.need = 200;
    const act: Record<RoyalQuestKind, () => void> = {
      slay: () => { killUnit(w, putUnit(s, 1, 'sum_skeleton', 30, 30), 0, h.id); killUnit(w, putUnit(s, -1, 'mon_rat', 30, 30), 0, h.id); },
      raze: () => { destroyBuilding(w, w.addBuilding('lair_burrow', -1, 30, 30, true, 1), 0, h.id); },
      mentor: () => { heroXp(w, h, 250); },
      wealth: () => { w.pay(0, 250); },
      posts: () => { w.addBuilding('human_post', 0, s.state.buildings.some((b) => b.type === 'human_post') ? 18 : 14, 14, true, 0); },
      bounties: () => { const t = putUnit(s, -1, 'mon_rat', 25, 24); order(s, 0, { t: 'flag', kind: 'attack', x: 0, y: 0, target: t.id, gold: 100 }); const f = s.state.flags.find((o) => o.target === t.id); if (f) f.shares = [[h.id, 5]]; killUnit(w, t, 0, h.id); },
    };
    act[kind]();
    const half = have(s);
    expect(half).toBeGreaterThan(0); expect(half).toBeLessThan(s.royalProgress(0)!.need); expect(s.player(0).relics).toEqual([]);
    act[kind]();
    run(s, 12);
    expect(s.player(0).relics).toEqual(['dragon_egg']); expect(s.player(0).royalQuest).toBeNull(); expect(s.player(0).royalsDone).toBe(1);
    expect(s.player(0).royalAt).toBeGreaterThan(s.state.tick + RULES.royalEveryTicks - 30);
  });
  it('remise à l’heure, faisable, deux réussites au plus', () => {
    const s = setup({ map: flatMap(64, { deposits: [], lairs: [] }), races: ['human', 'elf'] });
    run(s, RULES.royalFirstTick + 12);
    for (const p of s.state.players) {
      // Ni gisement ni tanière sur cette carte : trois quêtes seulement ont un sens.
      expect(['mentor', 'wealth', 'bounties']).toContain(p.royalQuest!.kind);
      expect(s.state.itemsSeen).toContain(p.royalQuest!.item);
    }
    expect(new Set(s.state.itemsSeen).size).toBe(s.state.itemsSeen.length);
    const p = s.player(0);
    p.royalQuest!.base = -1e9; if (p.royalQuest!.kind === 'mentor') putHero(s, 0, 0, 24, 24, { level: 9 });
    run(s, 12);
    expect(p.royalsDone).toBe(1);
    p.royalAt = s.state.tick; run(s, 12);
    expect(p.royalQuest).not.toBeNull();
    p.royalQuest = { kind: 'wealth', need: 1, base: 0, bornAt: 0, item: p.royalQuest!.item };
    run(s, 12);
    expect(p.royalsDone).toBe(2); expect(p.royalAt).toBe(0); expect(p.relics.length).toBe(2);
    run(s, 100);
    expect(p.royalQuest).toBeNull();
  });
  it('quand il ne reste plus d’objet, plus rien n’est promis', () => {
    const s = setup({ map: flatMap(64) });
    s.state.itemsSeen = [...ITEM_IDS];
    run(s, RULES.questFirstTick + 20);
    expect(s.state.quests).toEqual([]); expect(s.state.nextQuestAt).toBe(0); expect(s.player(0).royalQuest).toBeNull(); expect(s.player(0).royalAt).toBe(0);
  });
});

it('lieux d’objectif : ni tanière, ni raid, ni revenu', () => {
  const { s, q } = open('chest', { life: 0 });
  expect(LAIRS['quest_chest']).toBeUndefined(); expect(q.until).toBe(0);
  const n = s.state.units.length;
  run(s, 2000);
  expect(s.state.units.filter((u) => u.owner < 0)).toEqual([]); expect(s.state.units.length).toBeGreaterThanOrEqual(n); expect(s.building(q.target)!.gold).toBe(0); expect(s.state.quests).toHaveLength(1);
});
