/** Édits, objets légendaires et objectifs, vus de l'écran de partie : états, raisons, conseils, bonne prime, dialogues. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { lang } from '../../src/i18n/index.ts';
import { DOCTRINES, DOCTRINES_BY_RACE, ITEM_IDS, RULES } from '../../src/sim/content/index.ts';
import { MISSIONS } from '../../src/sim/scenario/meta.ts';
import { RACES } from '../../src/sim/types.ts';
import { alertDetail } from '../../src/ui/hud/alertText.ts';
import { buildCards, selectionVM, spellCards } from '../../src/ui/hud/derive.ts';
import { edictTree, edictsOpen, edictsReady, firstEdict, type EdictState } from '../../src/ui/hud/edicts.ts';
import { objectiveRows, questVM, royalVM, trackedQuest } from '../../src/ui/hud/goals.ts';
import { keyAction } from '../../src/ui/hud/input.ts';
import { edictDesc, edictMood, edictName, itemMood, itemName, itemPower, itemShort, missionName, objectiveText } from '../../src/ui/hud/names.ts';
import { dropKnown, heroPicks, relicRows } from '../../src/ui/hud/relics.ts';
import { HudState } from '../../src/ui/hud/state.ts';
import { Story, readingTime } from '../../src/ui/hud/story.ts';
import { tipDone, tipTimely } from '../../src/ui/hud/Tips.tsx';
import { mockSession } from './mock-session.ts';
import { MockSim, mockConfig } from './mock-sim.ts';
import { dress, dressLegends, dressMission } from './scenes.ts';

beforeEach(() => { lang.value = 'fr'; });
const dressed = (kind: 'altar' | 'beast' | 'chest' = 'altar'): MockSim => { const sim = new MockSim(); dressLegends(sim, kind); return sim; };

describe('arbre des édits', () => {
  const stateOf = (sim: MockSim, id: string): { state: EdictState; why: string } => edictTree(sim, 0).cards.find((c) => c.id === id)!;
  it('montre douze édits, et dit pourquoi un rang est fermé', () => {
    const sim = new MockSim();
    expect(edictTree(sim, 0).cards).toHaveLength(12);
    expect(stateOf(sim, 'human_war1').state).toBe('ready');
    expect(stateOf(sim, 'human_war2a').state).toBe('locked');
    expect(stateOf(sim, 'human_war2a').why).toContain(edictName('human_war1'));
    expect(stateOf(sim, 'human_war3').why).toContain(edictName('human_war2b'));
    sim.player(0).doctrines.push('human_war1');
    expect(stateOf(sim, 'human_war2a').why).toBe('Palais niveau 2 requis');
    sim.player(0).gold = 10;
    expect(stateOf(sim, 'human_lore1').state).toBe('poor');
  });
  it('un choix écarte l’autre, un sommet ferme les deux autres', () => {
    const sim = new MockSim(), p = sim.player(0);
    sim.building(p.palace)!.level = 3;
    p.gold = 9000;
    p.doctrines.push('human_war1', 'human_war2a', 'human_lore1', 'human_lore2b');
    expect(stateOf(sim, 'human_war2b')).toMatchObject({ state: 'barred', closes: ['human_war2a'] });
    expect(stateOf(sim, 'human_war2b').why).toContain(edictName('human_war2a'));
    expect(stateOf(sim, 'human_war3').state).toBe('ready');
    p.doctrines.push('human_war3');
    expect(stateOf(sim, 'human_lore3').state).toBe('barred');
    expect(stateOf(sim, 'human_wealth3').state).toBe('barred');
  });
  it('un seul à la fois : les autres attendent, et le bouton suit la préparation', () => {
    const sim = new MockSim();
    sim.step([{ slot: 0, cmd: { t: 'edict', id: 'human_war1' } }]);
    const vm = edictTree(sim, 0);
    expect(vm.now).toMatchObject({ id: 'human_war1', done: 0, paid: DOCTRINES['human_war1']!.cost });
    expect(stateOf(sim, 'human_war1').state).toBe('active');
    expect(stateOf(sim, 'human_lore1').state).toBe('busy');
    expect(edictsReady(sim, 0)).toBe(0);
    expect(firstEdict(vm)).toBe('human_war1');
    const gold = sim.player(0).gold;
    sim.step([{ slot: 0, cmd: { t: 'edictCancel' } }]);
    expect(sim.player(0).gold).toBeGreaterThanOrEqual(gold + vm.now!.paid);
  });
  it('n’existe pas dans les missions qui l’interdisent', () => {
    const sim = new MockSim();
    dressMission(sim, 'm01');
    expect(edictsOpen(sim, 0)).toBe(true);
    sim.state.scenario!.banned.push('edict');
    expect(edictsOpen(sim, 0)).toBe(false);
  });
  it('change les prix et les durées affichés', () => {
    const sim = new MockSim(mockConfig(['dwarf', 'undead', 'elf']));
    const cost = (): number => buildCards(sim, 0).find((c) => c.type === 'dwarf_market')!.cost, before = cost();
    sim.player(0).doctrines.push('dwarf_wealth1', 'dwarf_wealth2a');
    expect(cost()).toBe(Math.round(before * 0.85));
    const human = new MockSim(), heal = spellCards(human, 0)[0]!.cost;
    human.player(0).doctrines.push('human_lore1');
    expect(spellCards(human, 0)[0]!.cost).toBe(Math.round(heal * 0.88));
  });
});

describe('objets légendaires', () => {
  it('sait où est chaque objet, sans trahir le brouillard', () => {
    const sim = dressed();
    expect(relicRows(sim, 0).map((r) => [r.item, r.where])).toEqual([['titan_hammer', 'chest'], ['mirror_shield', 'chest'], ['phoenix_feather', 'ground'], ['avalanche_horn', 'hero'], ['crown_storm', 'foe']]);
    sim.visibility().fill(1);
    expect(relicRows(sim, 0).map((r) => r.where), 'l’ennemi hors de vue ne se voit plus ; l’objet que l’on a perdu, si').toEqual(['chest', 'chest', 'ground', 'hero']);
    sim.state.drops[0]!.last = 1;
    expect(dropKnown(sim, 0, sim.state.drops[0]!, false)).toBe(false);
    expect(dropKnown(sim, 0, sim.state.drops[0]!, true)).toBe(true);
  });
  it('conseille un héros selon sa classe, les mains vides d’abord', () => {
    const sim = new MockSim();
    dress(sim, 'mid');
    const best = (item: string): string => heroPicks(sim, 0, item)[0]!.type;
    expect(best('vampire_fang')).toBe('human_knight');
    expect(['human_mage', 'human_ranger']).toContain(best('crown_storm'));
    expect(best('lost_banner')).toBe('human_cleric');
    sim.state.units.find((u) => u.type === 'human_knight')!.hero!.item = 'avalanche_horn';
    expect(best('vampire_fang')).not.toBe('human_knight');
    for (const item of ITEM_IDS) { const list = heroPicks(sim, 0, item); expect(list, item).toHaveLength(4); expect(list.filter((p) => p.advice)).toHaveLength(1); }
  });
  it('confier : l’ordre part, l’ancien objet revient, un refus s’explique', () => {
    const sim = dressed(), session = mockSession(sim), hud = new HudState(session), bearer = sim.state.units.find((u) => u.hero?.item === 'avalanche_horn')!;
    hud.give('titan_hammer', bearer.id);
    expect(session.sent).toEqual([{ t: 'giveItem', item: 'titan_hammer', hero: bearer.id }]);
    sim.step([{ slot: 0, cmd: session.sent[0]! }]);
    expect(bearer.hero!.item).toBe('titan_hammer');
    expect(sim.player(0).relics).toEqual(['mirror_shield', 'avalanche_horn']);
    hud.give('titan_hammer', bearer.id);
    expect(session.sent).toHaveLength(1);
    expect(hud.toasts.value.at(-1)!.tone).toBe('bad');
  });
  it('la fiche d’un héros donne ses vrais dégâts, son objet et sa recharge', () => {
    const sim = dressed(), u = sim.state.units.find((x) => x.hero?.item === 'avalanche_horn')!, vm = selectionVM(sim, 0, u.id);
    expect(vm).toMatchObject({ k: 'unit', hero: { item: 'avalanche_horn', power: { id: 'avalanche', left: 140 } } });
    const damage = (): string | null => { const v = selectionVM(sim, 0, u.id); return v?.k === 'unit' ? v.damage : null; }, bare = damage();
    u.hero!.item = 'crown_storm';
    expect(damage()).not.toBe(bare);
    const foe = sim.state.units.find((x) => x.owner === 1 && x.hero)!;
    expect(selectionVM(sim, 0, foe.id), 'l’objet d’un ennemi se voit, pas sa recharge').toMatchObject({ hero: { item: 'crown_storm', power: null } });
  });
  it('un objet à terre se choisit et se décrit', () => {
    const sim = dressed(), d = sim.state.drops[0]!;
    expect(selectionVM(sim, 0, d.id)).toMatchObject({ k: 'drop', item: 'phoenix_feather', mine: true });
    const hud = new HudState(mockSession(sim));
    hud.select(d.id); hud.tick(0);
    expect(hud.selection.peek()).toBe(d.id);
    expect(hud.locate(d.id)).toEqual({ x: d.x, y: d.y });
    sim.state.drops = [];
    hud.tick(1);
    expect(hud.selection.peek()).toBeNull();
  });
  it('annonce les arrivées une à une', () => {
    const hud = new HudState(mockSession());
    hud.treasury.events([{ t: 'itemGained', slot: 0, item: 'dragon_egg', x: 1, y: 1 }, { t: 'itemGained', slot: 1, item: 'crown_storm', x: 1, y: 1 }, { t: 'itemGained', slot: 0, item: 'league_boots', x: 1, y: 1 }], 0);
    expect(hud.treasury.arrivals.value).toEqual(['dragon_egg', 'league_boots']);
    hud.treasury.dismiss();
    expect(hud.treasury.arrivals.value).toEqual(['league_boots']);
  });
});

describe('objectifs', () => {
  it('pose la bonne prime selon l’objectif', () => {
    for (const [kind, flag] of [['altar', 'defend'], ['beast', 'attack'], ['chest', 'attack']] as const) {
      const sim = dressed(kind), session = mockSession(sim), hud = new HudState(session), q = sim.state.quests[0]!;
      hud.flagQuest(q);
      expect(session.sent[0], kind).toMatchObject({ t: 'flag', kind: flag, target: kind === 'altar' ? 0 : q.target });
      expect(questVM(sim, 0, q).placed).toBeNull();
      sim.step([{ slot: 0, cmd: session.sent[0]! }]);
      expect(questVM(sim, 0, q).placed, kind).toMatchObject({ gold: hud.flagGold.peek() });
      expect(tipDone('quest', sim, 0)).toBe(true);
    }
  });
  it('envoie des éclaireurs quand la cible est dans le brouillard', () => {
    const sim = dressed('beast'), hud = new HudState(mockSession(sim)), q = sim.state.quests[0]!;
    sim.canFlag = (_s, c) => (c.kind === 'explore' ? { ok: true } : { ok: false, reason: 'fog' });
    expect(hud.questOrder(q)).toMatchObject({ kind: 'explore', target: 0 });
    sim.canFlag = () => ({ ok: false, reason: 'gold' });
    expect(hud.questOrder(q)).toMatchObject({ kind: 'attack', target: q.target });
  });
  it('classe les royaumes et compte le temps', () => {
    const sim = dressed(), vm = questVM(sim, 0, sim.state.quests[0]!);
    expect(vm.scores.map((s) => s.slot)).toEqual([1, 0]);
    expect(vm.scores[0]!.done).toBe(Math.round((140 / RULES.altarTicks) * 100));
    expect(vm.left).toBeGreaterThan(2000);
    sim.state.quests[0]!.until = 0;
    expect(questVM(sim, 0, sim.state.quests[0]!).left).toBeNull();
    expect(royalVM(sim, 0)).toMatchObject({ kind: 'slay', have: 12, need: 30 });
  });
  it('en mission, ne suit qu’un objectif qui se dispute vraiment', () => {
    const sim = dressed();
    expect(trackedQuest(sim)?.id).toBe(sim.state.quests[0]!.id);
    dressMission(sim, 'm05');
    expect(trackedQuest(sim)?.id).toBe(sim.state.quests[0]!.id);
    sim.state.quests[0]!.score = [0, 0, 0];
    expect(trackedQuest(sim)).toBeUndefined();
  });
  it('la feuille de mission cache ce qui est caché, et repère les lieux', () => {
    const sim = new MockSim();
    dressMission(sim, 'm02');
    sim.state.scenario!.objectives[1]!.status = 'hidden';
    const rows = objectiveRows(sim);
    expect(rows.map((r) => r.id)).not.toContain(sim.state.scenario!.objectives[1]!.id);
    expect(rows.map((r) => r.main)).toEqual([...rows.map((r) => r.main)].sort((a, b) => Number(b) - Number(a)));
    expect(rows.find((r) => r.spot)).toBeDefined();
    expect(rows.find((r) => r.left !== null)!.left).toBeLessThanOrEqual(1500);
  });
  it('« garder au moins N » montre le vrai compte ; les autres compteurs s’arrêtent au but', () => {
    const sim = new MockSim();
    dressMission(sim, 'm12');
    const goals = sim.state.scenario!.objectives, realms = goals.find((o) => o.id === 'realms')!, boss = goals.find((o) => o.id === 'boss')!;
    Object.assign(realms, { status: 'active', have: 4, need: 2 }); Object.assign(boss, { status: 'active', have: 9, need: 1 });
    const row = (id: string): unknown => { const r = objectiveRows(sim).find((o) => o.id === id)!; return [r.have, r.need, r.floor]; };
    expect([row('realms'), row('boss')]).toEqual([[4, 2, true], [1, 1, false]]);
  });
  it('les conseils de passage viennent à leur heure', () => {
    const sim = new MockSim();
    expect(tipTimely('edict', sim, 0), 'pas de héros, pas de lois').toBe(false);
    dress(sim, 'mid');
    expect(tipTimely('edict', sim, 0)).toBe(true);
    expect(tipTimely('quest', sim, 0)).toBe(false);
    sim.addQuest('altar', 'league_boots', 26, 46, [0, 0, 0]);
    expect(tipTimely('quest', sim, 0)).toBe(true);
    expect(tipDone('edict', sim, 0)).toBe(false);
    sim.player(0).doctrines.push('human_war1');
    expect(tipDone('edict', sim, 0)).toBe(true);
    dressMission(sim, 'm03');
    expect(tipTimely('goal', sim, 0), 'le but d’une mission est sur sa feuille').toBe(false);
  });
});

describe('dialogues', () => {
  it('l’ouverture arrête le temps, puis le rend', () => {
    const s = mockSession(), story = new Story(s);
    story.events([{ t: 'dialog', key: 'm02.intro' }], 0);
    expect(story.lines.value).toHaveLength(2);
    expect(s.paused.value).toBe(true);
    story.tick(1e6, true);
    expect(story.now.value!.at, 'elle attend le joueur').toBe(0);
    story.next(0);
    expect([story.now.value!.at, s.paused.value]).toEqual([1, true]);
    story.next(0);
    expect([story.now.value, s.paused.value]).toEqual([null, false]);
  });
  it('une pause demandée par le joueur n’est pas levée par un dialogue', () => {
    const s = mockSession(), story = new Story(s);
    s.paused.value = true;
    story.open('m01.intro', 0); story.next(0);
    expect(s.paused.value).toBe(true);
  });
  it('les autres passent seules, sans courir pendant une pause', () => {
    const s = mockSession(), story = new Story(s);
    story.open('m01.guild', 0);
    expect([s.paused.value, story.now.value!.hold]).toEqual([false, false]);
    story.tick(1000, false);
    expect(story.now.value).not.toBeNull();
    story.tick(60_000, true);
    expect(story.now.value).not.toBeNull();
    story.tick(120_000, false);
    expect(story.now.value).toBeNull();
    expect(readingTime('x'.repeat(170))).toBeGreaterThan(10_000);
  });
  it('le mot de la fin passe devant les bavardages, l’épilogue derrière lui', () => {
    const s = mockSession(), story = new Story(s);
    story.open('m12.phase2', 0); story.open('m12.outro', 0); story.open('m12.epilogue', 0);
    expect(story.now.value).toMatchObject({ key: 'campaign.m12.outro.0', last: true });
    story.skip(0);
    expect(story.now.value!.key).toBe('campaign.m12.epilogue.0');
    story.skip(0);
    expect([story.now.value, s.paused.value]).toEqual([null, false]);
    story.open('m99.intro', 0); story.open('m01.rien', 0);
    expect(story.now.value).toBeNull();
  });
  it('dit la réplique affichée, et se tait à la fin', () => {
    const s = mockSession(), story = new Story(s), said: string[] = [], hush = vi.fn();
    story.open('m02.intro', 0);
    story.voice(async (l) => { said.push(l.key); return 0; }, hush);
    story.next(0); story.next(0);
    expect(said).toEqual(['campaign.m02.intro.0', 'campaign.m02.intro.1']);
    expect(hush).toHaveBeenCalledTimes(1);
  });
});

describe('textes des légendes', () => {
  it('chaque édit, objet et mission a son nom et son texte', () => {
    for (const l of ['fr', 'en'] as const) {
      lang.value = l;
      for (const r of RACES) for (const d of DOCTRINES_BY_RACE[r]) { expect(edictDesc(d.id), d.id).not.toBe(''); expect(edictMood(d.id), d.id).not.toBe(''); expect(edictName(d.id)).not.toMatch(/_|wealth\d|lore\d|war\d/); }
      for (const i of ITEM_IDS) { expect(itemPower(i), i).not.toBe(''); expect(itemShort(i), i).not.toBe(''); expect(itemMood(i), i).not.toBe(''); }
      for (const m of MISSIONS) { expect(missionName(m.id)).not.toBe(m.id); for (const o of m.objectives) expect(objectiveText(m.id, o.id), `${m.id}.${o.id}`).not.toBe(o.id); }
    }
  });
  it('les annonces nomment leur sujet', () => {
    const sim = new MockSim();
    expect(alertDetail(sim, 0, { kind: 'itemGained', refs: ['league_boots'] })).toBe(itemName('league_boots'));
    expect(alertDetail(sim, 0, { kind: 'edictDone', refs: ['human_war1'] })).toBe(edictName('human_war1'));
    expect(alertDetail(sim, 0, { kind: 'questStarted', refs: ['altar'] })).toBe('Autel oublié');
  });
  it('R ouvre les édits, T le trésor', () => {
    expect(keyAction({ code: 'KeyR', key: 'r' })).toEqual({ k: 'edicts' });
    expect(keyAction({ code: 'KeyT', key: 'T' })).toEqual({ k: 'relics' });
  });
});
