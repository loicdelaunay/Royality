import { describe, expect, it } from 'vitest';
import type { ISim } from '../../src/sim/api.ts';
import { setupScenario, scenarioMatch } from '../../src/sim/scenario/index.ts';
import { missionOf } from '../../src/sim/scenario/engine.ts';
import { MISSION, MISSIONS } from '../../src/sim/scenario/meta.ts';
import { realmTexts } from '../../src/sim/scenario/texts.ts';
import { createSim, createSimFromSnapshot } from '../../src/sim/sim.ts';
import type { CampaignDifficulty, PlayerCommand, ScenarioId } from '../../src/sim/types.ts';
import { advise } from './play.ts';
import { bury, CLEAN, LOSSES, ROUGH, Walk } from './walk.ts';

const IDS = MISSIONS.map((m) => m.id);
const start = (id: ScenarioId, difficulty: CampaignDifficulty = 'normal', seed = 5): ISim => createSim(scenarioMatch({ id, difficulty, relic: null }, 'Moi', seed));
/** Joueur automatique, comme au banc d'essai. */
const orders = (s: ISim): PlayerCommand[] => (s.state.tick === 0 ? [{ slot: 0, cmd: { t: 'setBot', bot: { level: 2, temperament: 'balanced' } } }] : advise(s, 2).map((cmd) => ({ slot: 0, cmd })));

describe('fiches et règles', () => {
  it.each(IDS)('%s : mêmes objectifs dans la fiche et dans la logique, noms de royaumes traduits', (id) => {
    const m = missionOf(id), meta = MISSION[id]!;
    expect(Object.keys(m.goals)).toEqual(meta.objectives.map((o) => o.id));
    // « Garder au moins N » : un compteur à préserver, sauf ceux qu'il ne faut pas dépasser.
    for (const o of meta.objectives) { const g = m.goals[o.id]!; expect(o.floor === true, o.id).toBe(g.hold === true && (g.need ?? 1) > 1 && !g.cap); }
    expect(meta.objectives.filter((o) => !o.main).length).toBeGreaterThanOrEqual(2);
    const names = scenarioMatch({ id, difficulty: 'normal', relic: null }, 'Moi', 1).players.slice(1).map((p) => p.name);
    for (const n of names) { expect(realmTexts.fr[n], n).toBeTruthy(); expect(realmTexts.en[n], n).toBeTruthy(); }
  });
  it('le joueur est l’emplacement 0, équipe 0, sans IA ; les IA ennemies suivent la difficulté, jamais Tyran', () => {
    for (const id of IDS) {
      const [a, b, c] = (['story', 'normal', 'heroic'] as const).map((difficulty) => scenarioMatch({ id, difficulty, relic: null }, 'Moi', 1));
      for (const cfg of [a!, b!, c!]) {
        expect(cfg.players[0]).toMatchObject({ slot: 0, team: 0, start: 0, bot: null, name: 'Moi', race: MISSION[id]!.race });
        expect(cfg.players.map((p) => p.slot)).toEqual(cfg.players.map((_, i) => i));
        expect(new Set(cfg.players.map((p) => p.color)).size).toBe(cfg.players.length);
        for (const p of cfg.players.slice(1)) expect(p.bot!.level).toBeLessThan(4);
      }
      b!.players.forEach((p, i) => { if (!p.bot) return; const lo = a!.players[i]!.bot!.level, hi = c!.players[i]!.bot!.level; if (p.team === 0) expect([lo, hi]).toEqual([p.bot.level, p.bot.level]); else { expect(lo).toBeLessThan(p.bot.level); expect(hi).toBeGreaterThanOrEqual(p.bot.level); } });
      expect(a!.options.startGold).toBeGreaterThan(b!.options.startGold);
      expect(c!.options.startGold).toBeLessThan(b!.options.startGold);
    }
  });
  it('l’acte I ouvre les bâtiments peu à peu, et l’arbre de recherche à la troisième mission', () => {
    const ban = (id: ScenarioId): string[] => start(id).state.scenario!.banned;
    expect(ban('m01').length).toBeGreaterThan(ban('m02').length);
    expect(ban('m02').length).toBeGreaterThan(ban('m03').length);
    expect([ban('m01'), ban('m02'), ban('m03')].map((l) => l.includes('edict'))).toEqual([true, true, false]);
    for (const id of IDS.slice(3)) expect(ban(id).includes('edict'), id).toBe(false);
    const s = start('m01');
    expect(s.canBuild(0, 'human_market')).toMatchObject({ ok: false });
    expect(s.canBuild(0, 'human_guild1').ok).toBe(true);
    expect(s.canEdict(0, 'human_war1').ok).toBe(false);
    expect(start('m06').canBuild(0, 'elf_tower')).toMatchObject({ ok: false });
  });
  it('la relique emportée attend au trésor, et la difficulté durcit les ennemis seulement', () => {
    const s = createSim(scenarioMatch({ id: 'm03', difficulty: 'heroic', relic: 'lost_banner' }, 'Moi', 3)), n = start('m03');
    expect(s.player(0).relics).toEqual(['lost_banner']);
    expect(s.state.itemsSeen).toContain('lost_banner');
    expect(s.building(s.player(1).palace)!.hp / n.building(n.player(1).palace)!.hp).toBeCloseTo(1.3, 1);
    expect(s.building(s.player(0).palace)!.hp).toBe(n.building(n.player(0).palace)!.hp);
    expect(s.realmMod(1, 'dmg', 'undead_ghoul')).toBeCloseTo(1.3);
    expect(s.realmMod(0, 'dmg', 'human_knight')).toBe(1);
  });
});

describe('départ', () => {
  it.each(IDS)('%s : démarre aux trois réglages, état JSON pur, intro entendue, palais debout', (id) => {
    for (const d of ['story', 'normal', 'heroic'] as const) {
      const s = start(id, d);
      s.step([]);
      expect(s.drainEvents()).toContainEqual({ t: 'dialog', key: `${id}.intro` });
      for (let i = 0; i < 400; i++) s.step([]);
      expect(s.state.winner).toBe(-1);
      expect(JSON.parse(JSON.stringify(s.state))).toEqual(s.state);
      const goals = s.state.scenario!.objectives;
      expect(goals.some((o) => o.main && o.status === 'active')).toBe(true);
      for (const o of goals) { expect(Number.isFinite(o.have) && o.need > 0, o.id).toBe(true); if (o.target) expect(s.unit(o.target) ?? s.building(o.target), o.id).toBeTruthy(); }
      // Personne n'apparaît coincé dans un mur.
      for (const u of s.state.units) if (u.inside === 0) expect(s.buildingAt(Math.floor(u.x), Math.floor(u.y)) === undefined || u.owner >= -1).toBe(true);
    }
  });
  it('setupScenario rend l’état que le monde garde', () => {
    const s = start('m02');
    expect(s.state.scenario!.id).toBe('m02');
    expect(typeof setupScenario).toBe('function');
    expect(s.unit(s.state.scenario!.actors['notary']!)!.type).toBe('npc_notary');
  });
});

describe('visite guidée', () => {
  it.each(IDS)('%s : la visite parfaite gagne avec tous les objectifs', (id) => {
    const k = new Walk(id, { relic: null });
    CLEAN[id]!(k);
    expect(Object.fromEntries(k.sim.state.scenario!.objectives.map((o) => [o.id, o.status])), k.turns.join(' ')).toEqual(Object.fromEntries(MISSION[id]!.objectives.map((o) => [o.id, 'done'])));
    expect(k.winner).toBe(0);
    expect(k.said.at(-1)).toBe(MISSION[id]!.dialogs.some((d) => d.id === 'epilogue') ? 'epilogue' : 'outro');
  });
  it.each(IDS)('%s : chaque dialogue de la fiche est dit, une seule fois par partie, et aucun autre', (id) => {
    const heard = new Set<string>();
    for (const tour of [CLEAN[id]!, ROUGH[id]]) {
      if (!tour) continue;
      const k = new Walk(id);
      tour(k);
      expect(k.winner, k.turns.join(' ')).toBe(0);
      expect(new Set(k.said).size).toBe(k.said.length);
      for (const d of k.said) heard.add(d);
    }
    expect([...heard].sort()).toEqual(MISSION[id]!.dialogs.map((d) => d.id).sort());
  });
  it.each(IDS)('%s : la chute du palais fait échouer la mission', (id) => {
    const k = new Walk(id).run(30).fall(0).run(5);
    expect(k.winner).not.toBe(0);
    expect(k.winner).not.toBe(-1);
    expect(k.said).toEqual(['intro']);
  });
  it.each(Object.keys(LOSSES))('%s : l’objectif principal raté fait échouer la mission', (id) => {
    const k = new Walk(id);
    LOSSES[id]!(k);
    expect(k.winner).not.toBe(-1);
    expect(k.winner).not.toBe(0);
    expect(k.sim.state.scenario!.objectives.some((o) => o.main && o.status === 'failed')).toBe(true);
    expect(k.said).not.toContain('outro');
  });
});

describe('mécaniques propres', () => {
  it('m02 : le notaire attend son escorte, et s’arrête quand un ennemi approche', () => {
    const k = new Walk('m02');
    k.at(302);
    expect(k.said).toContain('depart');
    // Les héros du départ sont envoyés au diable : il ne bouge pas.
    for (const u of [...k.sim.state.units]) if (u.owner === 0 && u.hero) k.w.dropUnit(u);
    const u = k.sim.unit(k.actor('notary'))!, from = { x: u.x, y: u.y };
    k.run(100);
    expect(Math.abs(u.x - from.x) + Math.abs(u.y - from.y)).toBeLessThan(1);
    // Les bêtes du coin, elles, sont priées de rester chez elles.
    const pal = k.hero(u.x + 2, u.y + 2);
    for (let i = 0; i < 60; i++) { for (const o of [...k.sim.state.units]) if (o.owner < 0) k.w.dropUnit(o); k.move(pal, u.x + 2, u.y + 2); k.run(1); }
    expect(Math.abs(u.x - from.x) + Math.abs(u.y - from.y)).toBeGreaterThan(3);
    const wolf = k.w.addUnit('mon_slime', -1, u.x + 4, u.y, 0);
    wolf.effects.push({ kind: 'root', mag: 1, until: 1e9, src: -1 });
    k.run(12);
    const stop = { x: u.x, y: u.y };
    k.run(30);
    if (k.sim.unit(wolf.id)) expect(Math.abs(u.x - stop.x) + Math.abs(u.y - stop.y)).toBeLessThan(1);
  });
  it('m09 : la Plume ne va ni au trésor ni au héros, un Elfe la rapporte à la cour, et elle ne disparaît jamais', () => {
    const k = new Walk('m09'), p = k.spot('quill');
    k.run(1500);
    expect(k.sim.state.drops.map((d) => d.item)).toEqual(['quill']);
    const u = k.hero(p.x, p.y + 1);
    k.run(10);
    // Les sylvains montent la garde : tant qu'ils sont là, la main se referme sur du vent, et l'alarme sonne.
    expect([k.sim.state.drops.length, k.said.includes('spotted')]).toEqual([1, true]);
    k.disarm(); k.move(u, p.x, p.y + 1); k.run(10);
    expect(k.sim.state.drops).toEqual([]);
    const thief = k.sim.unit(k.actor('thief'))!;
    expect(thief.owner).toBe(0);
    expect([thief.hero!.item, k.sim.player(0).relics.length]).toEqual([null, 0]);
    k.move(thief, p.x - 12, p.y - 2); k.run(2);
    for (const o of [...k.sim.state.units]) if (o.owner === 0 && o.hero && o.id !== thief.id) k.w.dropUnit(o);
    thief.hp = 1; thief.effects = []; k.w.dropUnit(thief); k.run(12);
    const d = k.sim.state.drops[0]!;
    expect(Math.abs(d.x - p.x)).toBeGreaterThan(6);
    k.hero(d.x, d.y, 1); k.run(12);
    expect(Math.abs(k.sim.state.drops[0]!.x - p.x) + Math.abs(k.sim.state.drops[0]!.y - p.y)).toBeLessThan(2);
    expect(u.id).toBeGreaterThan(0);
  });
  it('m12 : le Pâté est intouchable tant qu’un de ses Encriers coule', () => {
    const k = new Walk('m12');
    for (let i = 0; i < 242; i++) { k.purge('ink_blot'); k.purge('ink_quill'); k.run(10); }
    const u = k.sim.unit(k.actor('boss'))!;
    u.hp = Math.round(u.maxHp * 0.2); k.run(3);
    expect(u.hp).toBeGreaterThanOrEqual(Math.round(u.maxHp * 0.66));
    const before = u.hp, fan = k.hero(u.x + 2, u.y, 0, 10);
    for (let i = 0; i < 100; i++) { fan.hp = fan.maxHp; k.run(1); }
    expect(u.hp).toBe(before);
    k.raze('leak0'); k.run(100);
    expect(u.hp).toBe(before);
    k.raze('leak1'); k.run(20);
    expect(k.sim.state.scenario!.vars[`immune.${u.id}`]).toBeUndefined();
  });
  it('m13 : la fiche compte les bâtiments achevés, sans les maisons ni les chantiers', () => {
    const k = new Walk('m13').run(5), have = (): number => k.sim.state.scenario!.objectives.find((o) => o.id === 'town')!.have, n = have(), s = k.sim.map.starts[0]!;
    k.w.addBuilding('human_house', 0, s.x + 3, s.y + 3, true); k.w.addBuilding('human_tower', 0, s.x - 5, s.y + 3, false); k.run(3);
    expect(have()).toBe(n);
  });
  it('m15 : Rature attend son escorte, puis laisse trois lieux debout derrière elle', () => {
    const k = new Walk('m15');
    for (const u of [...k.sim.state.units]) if (u.owner === 0 && u.hero) k.w.dropUnit(u);
    const u = k.sim.unit(k.actor('rature'))!, from = { x: u.x, y: u.y };
    k.at(260);
    expect(Math.abs(u.x - from.x) + Math.abs(u.y - from.y)).toBeLessThan(1);
    const p = k.spot('leaf1'), pal = k.hero(p.x, p.y + 2);
    k.move(u, p.x, p.y + 1);
    for (let i = 0; i < 75; i++) { k.purge(); pal.hp = pal.maxHp; k.run(10); }
    expect(k.sim.state.buildings.some((b) => b.owner === 0 && b.type === 'elf_inn' && Math.abs(b.x - p.x) + Math.abs(b.y - p.y) < 14)).toBe(true);
    expect(k.said).toContain('first');
  });
  it('m16 : un monument rasé avant l’heure compte, et son colosse ne s’éveille jamais', () => {
    const k = new Walk('m16').run(20);
    k.raze('wonder1').run(10);
    expect(k.sim.state.scenario!.objectives[0]!.have).toBe(1);
    k.at(425);
    expect([k.actor('titan1'), k.said.includes('risen1')]).toEqual([0, false]);
    k.at(782);
    expect(k.sim.unit(k.actor('titan2'))!.type).toBe('dwarf_titan');
    k.fall(2).run(10);
    expect(k.winner).toBe(0);
  });
  it('m17 : chaque lettre reste à terre aussi longtemps qu’il faut, et un porteur n’en prend qu’une', () => {
    const k = new Walk('m17').run(1500), items = (): string[] => k.sim.state.drops.map((d) => d.item).sort();
    expect(items()).toEqual(['letter_a', 'letter_b', 'letter_c']);
    const p = k.spot('letter_a'), u = k.hero(p.x, p.y);
    k.run(10);
    expect([k.actor('bearer.letter_a'), items()]).toEqual([u.id, ['letter_b', 'letter_c']]);
    const q = k.spot('letter_b');
    k.move(u, q.x, q.y); k.run(1);
    expect(k.sim.unit(k.actor('bearer.letter_b'))?.id).not.toBe(u.id);
    expect([u.hero!.item, k.sim.player(0).relics.length]).toEqual([null, 0]);
    k.move(u, q.x, q.y + 9); k.run(2); k.slay('bearer.letter_a', -1).run(2);
    expect(items()).toContain('letter_a');
    expect(k.status('undropped')).toBe('failed');
  });
  it('m19 : ni tombe ni retour, et le compteur des pertes garde sa valeur à la victoire', () => {
    const k = new Walk('m19');
    bury(k, 3); k.run(300);
    expect(k.sim.player(0).dead).toEqual([]);
    expect(k.sim.state.buildings.some((b) => b.type === 'undead_graveyard')).toBe(false);
    k.fall(1).run(5).fall(2).run(5);
    expect([k.winner, k.sim.state.scenario!.objectives.find((o) => o.id === 'losses')!.have]).toEqual([0, 3]);
  });
  it('m20 : la Gomme est intouchable derrière ses trois Plumiers, et les trois alliés réveillent leur colosse', () => {
    const k = new Walk('m20');
    for (let i = 0; i < 242; i++) { k.purge('blank_crumb'); k.purge('blank_brush'); k.run(10); }
    const u = k.sim.unit(k.actor('boss'))!, giants = (): number => k.sim.state.units.filter((o) => o.type.endsWith('_titan')).length;
    u.hp = Math.round(u.maxHp * 0.2); k.run(3);
    expect(u.hp).toBeGreaterThanOrEqual(Math.round(u.maxHp * 0.7));
    const before = u.hp;
    k.raze('leak0').raze('leak1').run(60);
    expect(u.hp).toBe(before);
    k.raze('leak2').run(20);
    expect(k.sim.state.scenario!.vars[`immune.${u.id}`]).toBeUndefined();
    k.run(100);
    expect(giants()).toBe(2);
  });
  it('aucune mort subite : une mission qui traîne continue après 45 minutes', () => {
    const k = new Walk('m01');
    k.sim.state.tick = 27100;
    k.run(300);
    expect([k.winner, k.w.palace(0)!.hp >= 2400]).toEqual([-1, true]);
  });
});

describe('déterminisme et sauvegarde', () => {
  it.each(IDS)('%s : reprise d’un instantané en pleine mission, au bit près', (id) => {
    const at = ({ m09: 5200, m12: 3300, m16: 4400, m20: 3300 } as Record<string, number>)[id] ?? 2600, a = start(id, 'heroic', 77), b = start(id, 'heroic', 77);
    for (let i = 0; i < at && a.state.winner === -1; i++) {
      const o = orders(a);
      a.step(o); b.step(JSON.parse(JSON.stringify(o)) as PlayerCommand[]);
      // Lire les événements à un autre rythme ne change rien.
      if (i % 7 === 0) b.drainEvents();
      if (i % 200 === 0) expect(b.hash()).toBe(a.hash());
    }
    const json = a.snapshot(), c = createSimFromSnapshot(json);
    expect(c.snapshot()).toBe(json);
    for (let i = 0; i < 700; i++) { const o = orders(a); expect(orders(c)).toEqual(o); a.step(o); c.step(o); if (i % 100 === 0) expect(c.hash()).toBe(a.hash()); }
    expect(c.snapshot()).toBe(a.snapshot());
  });
});
