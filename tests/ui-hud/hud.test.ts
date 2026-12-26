import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { hud as texts } from '../../src/i18n/hud.ts';
import { lang } from '../../src/i18n/index.ts';
import { UNITS } from '../../src/sim/content/index.ts';
import type { Activity, AlertKind, RejectReason } from '../../src/sim/types.ts';
import { ALERT_RULES, AlertQueue } from '../../src/ui/hud/alerts.ts';
import { evaluateAim, nearestSpot, rejectKey, snapBuild, targetFor } from '../../src/ui/hud/aim.ts';
import { niceStep, spread } from '../../src/ui/hud/Chart.tsx';
import { activityText, buildCards, deadRows, heroRows, kingdomRows, selectionVM, spellCards } from '../../src/ui/hud/derive.ts';
import { clock, num, wait } from '../../src/ui/hud/format.ts';
import { keyAction } from '../../src/ui/hud/input.ts';
import { sanctumNeed } from '../../src/ui/hud/names.ts';
import { HudState, clampFlag, same } from '../../src/ui/hud/state.ts';
import { TIPS, tipDone, tipTimely } from '../../src/ui/hud/Tips.tsx';
import { mockSession } from './mock-session.ts';
import { MockSim } from './mock-sim.ts';
import { dress } from './scenes.ts';

const DIR = join(import.meta.dirname, '../../src/ui/hud');
const source = readdirSync(DIR).filter((f) => /\.tsx?$/.test(f)).map((f) => readFileSync(join(DIR, f), 'utf8')).join('\n');

beforeEach(() => { lang.value = 'fr'; });

describe('textes', () => {
  const fr = texts.fr, en = texts.en;
  it('chaque clé écrite en toutes lettres dans le code existe dans les deux langues', () => {
    const used = new Set([...source.matchAll(/['"`](hud\.[A-Za-z0-9.]+)['"`]/g)].map((m) => m[1]!));
    expect(used.size).toBeGreaterThan(100);
    for (const k of used) { expect(fr, k).toHaveProperty([k]); expect(en, k).toHaveProperty([k]); }
  });
  it('les clés composées existent aussi', () => {
    const activities: Activity[] = ['idle', 'wander', 'travel', 'fight', 'hunt', 'raid', 'flee', 'flagAttack', 'flagExplore', 'flagDefend', 'explore', 'defendHome', 'rest', 'buyPotion', 'buyGear', 'goHome', 'loot', 'collect', 'deliver', 'build', 'repair', 'guard', 'follow'];
    const reasons: RejectReason[] = ['gold', 'placement', 'requirement', 'limit', 'queueFull', 'cooldown', 'target', 'fog', 'invalid'];
    const alerts: AlertKind[] = ['palaceAttacked', 'buildingAttacked', 'heroDied', 'collectorKilled', 'flagDone', 'buildDone', 'upgradeDone', 'recruitDone', 'researchDone', 'resurrectDone', 'monsterRaid', 'enemySighted', 'allyAttacked', 'gift', 'notEnoughGold'];
    const keys = [...activities.map((a) => `hud.activity.${a}`), ...reasons.map((r) => `hud.reject.${r}`), ...alerts.map((a) => `hud.alert.${a}`),
      ...['goldEarned', 'recruited', 'lost', 'kills', 'razed', 'flags', 'spells'].map((k) => `hud.end.${k}`), ...['thinking', 'noHero', 'nobody', 'nobodyWhy'].map((k) => `hud.flags.${k}`), ...[...TIPS, 'recruit.go', 'research.go'].map((k) => `hud.tip.${k}`),
      ...['bounds', 'deposit', 'terrain', 'occupied', 'spacing', 'range', 'blocked'].map((k) => `hud.place.${k}`)];
    for (const k of keys) { expect(fr, k).toHaveProperty([k]); expect(en, k).toHaveProperty([k]); }
  });
  it('le français respecte sa typographie', () => {
    for (const [k, v] of Object.entries(fr)) for (const s of typeof v === 'string' ? [v] : v) {
      expect(s, k).not.toMatch(/'/);
      expect(s, k).not.toMatch(/[^\u00a0\u202f][!?;]/);
      expect(s, k).not.toMatch(/ :/);
    }
  });
});

describe('nombres et durées', () => {
  it('suivent la langue', () => {
    expect(num(12345)).toBe('12\u202f345');
    lang.value = 'en';
    expect(num(12345)).toBe('12,345');
    expect(clock(4210)).toBe('7:01');
    expect(clock(36610)).toBe('1:01:01');
    lang.value = 'fr';
    expect(wait(1)).toBe('1\u00a0s');
    expect(wait(800)).toBe('1\u00a0min\u00a020');
  });
});

describe('file du conseiller', () => {
  const at = (kind: AlertKind, x = 10, y = 10) => ({ kind, x, y, ref: '' });
  it('regroupe ce qui se répète au même endroit', () => {
    const q = new AlertQueue(() => 3);
    for (let i = 0; i < 20; i++) { q.push(at('buildingAttacked', 10 + (i % 3)), i * 100); q.update(i * 100); }
    expect(q.shown).toHaveLength(1);
    expect(q.shown[0]!.count).toBe(20);
  });
  it('espace les annonces et ne dépasse jamais le maximum', () => {
    const q = new AlertQueue(() => 2);
    q.push(at('buildDone', 5), 0); q.push(at('recruitDone', 40), 0); q.push(at('researchDone', 80), 0);
    q.update(0);
    expect(q.shown).toHaveLength(1);
    q.update(100);
    expect(q.shown).toHaveLength(1);
    q.update(ALERT_RULES.gapMs + 1);
    expect(q.shown).toHaveLength(2);
    q.update(2 * ALERT_RULES.gapMs + 2);
    expect(q.shown).toHaveLength(2);
  });
  it('une urgence passe devant la routine', () => {
    const q = new AlertQueue(() => 1);
    q.push(at('buildDone'), 0); q.update(0);
    q.push(at('palaceAttacked', 60), 100); q.update(400);
    expect(q.shown.map((a) => a.kind)).toEqual(['palaceAttacked']);
    expect(q.last).toEqual({ x: 60, y: 10 });
  });
  it('une attaque qui dure ne réapparaît pas dès qu’elle est retirée', () => {
    const q = new AlertQueue(() => 3);
    q.push(at('palaceAttacked'), 0); q.update(0);
    q.dismiss(q.shown[0]!.id);
    q.push(at('palaceAttacked'), 500); q.update(500);
    expect(q.shown).toHaveLength(0);
    q.push(at('palaceAttacked'), 500 + ALERT_RULES.groupMs + 1); q.update(500 + ALERT_RULES.groupMs + 1);
    expect(q.shown).toHaveLength(1);
  });
  it('une annonce sans lieu ne devient pas la destination de la barre d’espace', () => {
    const q = new AlertQueue(() => 3);
    q.push(at('notEnoughGold', -1, -1), 0);
    expect(q.last).toBeNull();
  });
});

describe('visée', () => {
  it('centre le bâtiment sous le pointeur et aimante les comptoirs', () => {
    const sim = new MockSim(), d = sim.map.deposits[0]!;
    expect(snapBuild(sim, 'human_guild1', { x: 20.4, y: 30.6 })).toEqual({ x: 19, y: 29 });
    expect(snapBuild(sim, 'human_post', { x: d.x + 2.5, y: d.y - 0.5 })).toEqual({ x: d.x, y: d.y });
  });
  it('propose un emplacement déjà valable, au plus près', () => {
    const sim = new MockSim(), h = sim.building(sim.player(0).palace)!;
    const c = { x: h.x + 2, y: h.y + 2 };
    const s = nearestSpot(sim, 0, 'human_guild1', c)!;
    const p = snapBuild(sim, 'human_guild1', s);
    expect(sim.canPlace(0, 'human_guild1', p.x, p.y).ok).toBe(true);
    expect(Math.hypot(s.x - c.x, s.y - c.y)).toBeLessThan(9);
    const post = nearestSpot(sim, 0, 'human_post', c);
    expect(post === null || sim.map.deposits.some((d) => d.x + 1 === post.x && d.y + 1 === post.y)).toBe(true);
  });
  it('ne retient que les cibles qui conviennent à l’outil', () => {
    const sim = new MockSim();
    const lair = sim.state.buildings.find((b) => b.owner < 0)!, mine = sim.building(sim.player(0).palace)!, ally = sim.building(sim.player(2).palace)!;
    const attack = { k: 'flag', flag: 'attack', gold: 100 } as const, defend = { k: 'flag', flag: 'defend', gold: 100 } as const;
    const hit = (id: number) => ({ k: 'building' as const, id });
    expect(targetFor(sim, 0, attack, hit(lair.id))).toBe(lair.id);
    expect(targetFor(sim, 0, attack, hit(mine.id))).toBe(0);
    expect(targetFor(sim, 0, attack, hit(ally.id))).toBe(0);
    expect(targetFor(sim, 0, defend, hit(ally.id))).toBe(ally.id);
    expect(targetFor(sim, 0, { k: 'flag', flag: 'explore', gold: 100 }, hit(lair.id))).toBe(0);
  });
  it('explique les refus', () => {
    const sim = new MockSim();
    const attack = { k: 'flag', flag: 'attack', gold: 100 } as const;
    expect(evaluateAim(sim, 0, attack, { x: 5, y: 5 }, 0)).toMatchObject({ ok: false, reason: 'target' });
    expect(evaluateAim(sim, 0, { ...attack, gold: 5000 }, { x: 5, y: 5 }, 0)).toMatchObject({ ok: false, reason: 'gold' });
    expect(evaluateAim(sim, 0, { k: 'flag', flag: 'explore', gold: 100 }, { x: -3, y: 5 }, 0).ok).toBe(false);
    expect(rejectKey({ reason: 'placement', detail: 'range' })).toBe('hud.place.range');
    expect(rejectKey({ reason: 'placement', detail: 'inconnu' })).toBe('hud.reject.placement');
  });
});

describe('fiches', () => {
  const sim = new MockSim();
  dress(sim, 'mid');
  it('dit en clair ce que fait un héros', () => {
    const [knight] = sim.state.units.filter((u) => u.hero);
    expect(activityText(sim, knight!)).toBe('Suit votre prime d’attaque (250\u00a0or)');
    expect(heroRows(sim, 0)).toHaveLength(4);
    expect(heroRows(sim, 0)[0]!.level).toBeGreaterThanOrEqual(heroRows(sim, 0)[3]!.level);
  });
  it('explique chaque verrou de construction', () => {
    const cards = buildCards(sim, 0);
    expect(cards).toHaveLength(12);
    expect(cards.find((c) => c.type === 'human_guild4')!.lock).toEqual({ reason: 'requirement', text: 'Palais niveau 2 requis' });
    expect(cards.find((c) => c.type === 'human_forge')!.lock).toMatchObject({ reason: 'limit' });
  });
  it('sorts : recharge et sanctuaire', () => {
    const s = spellCards(sim, 0);
    expect(s).toHaveLength(6);
    expect(s[5]!.lock!.text).toBe('Chapelle des miracles\u00a0: niveau 2 requis');
    // Avant tout sanctuaire, on nomme le bâtiment de SA race : c'est lui qui figure dans le menu Bâtir.
    expect(sanctumNeed('dwarf', 1)).toBe('Bâtissez d’abord\u00a0: Chambre des runes');
  });
  it('ne livre pas les secrets des autres royaumes', () => {
    const foe = sim.addUnit(1, UNITS['undead_ghoul'] ? 'undead_ghoul' : 'human_knight', 20, 50);
    foe.gold = 77;
    const vm = selectionVM(sim, 0, foe.id);
    expect(vm).toMatchObject({ k: 'unit', gold: 0, activity: '', owner: { mine: false, ally: false } });
    expect(selectionVM(sim, 0, sim.player(1).palace)).toMatchObject({ queue: [], upgrade: null, recruit: null, demolish: false });
  });
  it('royaumes et morts', () => {
    expect(kingdomRows(sim, 0).map((k) => [k.mine, k.ally])).toEqual([[true, false], [false, false], [false, true]]);
    expect(deadRows(sim, 0)[0]).toMatchObject({ level: 4, cost: 175, lock: null, progress: null });
  });
});

describe('clavier', () => {
  const k = (code: string, key = '') => keyAction({ code, key });
  it('le 6 d’un clavier AZERTY lance le sixième sort et ne ralentit pas le jeu', () => {
    expect(k('Digit6', '-')).toEqual({ k: 'spell', index: 5 });
    expect(k('Digit1', '&')).toEqual({ k: 'spell', index: 0 });
  });
  it('raccourcis', () => {
    expect(k('KeyB', 'b')).toEqual({ k: 'build' });
    expect(k('KeyP', 'P')).toEqual({ k: 'pause' });
    expect(k('Equal', '=')).toEqual({ k: 'speed', step: 1 });
    expect(k('Minus', ')')).toEqual({ k: 'speed', step: -1 });
    expect(k('Space', ' ')).toEqual({ k: 'alert' });
    expect(k('Digit7', '7')).toBeNull();
  });
});

describe('état', () => {
  it('sans vue, outils et annulations restent sûrs', () => {
    const s = mockSession();
    const h = new HudState(s);
    h.setTool({ k: 'flag', flag: 'explore', gold: 100 });
    expect(h.tool.value.k).toBe('flag');
    expect(h.confirm()).toBe(false);
    expect(h.cancel()).toBe(true);
    expect(h.tool.value.k).toBe('select');
    expect(h.cancel()).toBe(false);
    expect(s.sent).toHaveLength(0);
  });
  it('suit le remplacement de session.sim', () => {
    const s = mockSession();
    const h = new HudState(s);
    const next = new MockSim();
    s.sim = next;
    expect(h.sim).toBe(next);
  });
  it('un spectateur ne prend pas d’outil', () => {
    const s = mockSession();
    s.spectating.value = true;
    const h = new HudState(s);
    h.setTool({ k: 'build', type: 'human_guild1' });
    expect(h.tool.value.k).toBe('select');
  });
  it('le montant d’une prime reste dans les règles', () => {
    expect([10, 74, 76, 99999].map(clampFlag)).toEqual([50, 50, 100, 5000]);
  });
  it('compare les fiches par leur contenu', () => {
    expect(same({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] })).toBe(true);
    expect(same({ a: [1, 2] }, { a: [1, 3] })).toBe(false);
    expect(same([], {})).toBe(false);
  });
});

describe('première partie et courbe', () => {
  it('les bulles avancent quand la chose est faite', () => {
    const sim = new MockSim();
    expect(tipDone('build', sim, 0)).toBe(false);
    expect(tipTimely('recruit', sim, 0)).toBe(false);
    const g = sim.addBuilding(0, 'guild1', 8, 52);
    expect(tipDone('build', sim, 0)).toBe(true);
    expect(tipTimely('recruit', sim, 0)).toBe(true);
    g.queue.push({ kind: 'recruit', what: 'human_knight', ticksLeft: 5, ticksTotal: 5, paid: 0 });
    expect(tipDone('recruit', sim, 0)).toBe(true);
  });
  it('graduations rondes et étiquettes écartées', () => {
    expect(niceStep(9216, 4)).toBe(5000);
    expect(niceStep(23, 7)).toBe(5);
    const ys = spread([50, 52, 51, 120], 15, 0, 130);
    const sorted = [...ys].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) expect(sorted[i]! - sorted[i - 1]!).toBeGreaterThanOrEqual(15);
    expect(ys[0]).toBeLessThan(ys[2]!);
    expect(Math.max(...ys)).toBeLessThanOrEqual(130);
  });
});
