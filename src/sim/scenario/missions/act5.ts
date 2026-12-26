/** Livre II, actes V (Humains) et VI (Elfes) : le Blanc efface, et l'on apprend à réveiller les colosses. */
import { BUILDINGS, DOCTRINES } from '../../content/index.ts';
import { spawnNpc } from '../../systems/npc.ts';
import { bCx, bCy } from '../../systems/stats.ts';
import { setMod } from '../../systems/tune.ts';
import type { Building, Slot } from '../../types.ts';
import { at, counted, gone, heroes, rule, say, type Mission, type Rule } from '../mission.ts';
import { ME, SEC, type Pack, type Stage } from '../stage.ts';
import { walk, type Escort } from './escort.ts';

const FOE = 1;
const crowned = (k: Stage): boolean => k.w.player(ME).doctrines.some((id) => DOCTRINES[id]!.row === 3);
/** Repère du colosse à réveiller : le monument s'il est debout, sinon le palais. */
export function markTitan(k: Stage, goal: string): void {
  const b = k.w.ownBuildings(ME).find((o) => BUILDINGS[o.type]!.role === 'wonder') ?? k.w.palace(ME);
  if (b) k.mark(goal, { x: bCx(b), y: bCy(b) }, b.id);
}

// ───────────── m13 : le grand ménage ─────────────
const CASES = ['west', 'east'] as const, TOWN = 8;
/** Tant qu'un Plumier est ouvert, il balaie à son tour : gommes, pelures et copeaux, un peu plus à chaque passage. */
const SWEEP = { from: 60 * SEC, every: 85 * SEC };
const sweep = (n: number): Pack => ({ blank_crumb: 3 + n, blank_brush: 1 + Math.floor(n / 2), blank_eraser: Math.floor((n + 1) / 2) });
/** Achevés de ces rôles : un chantier annulé n'est pas une perte. */
const halls = (k: Stage): number => (['guild1', 'guild2', 'guild3', 'guild4', 'market'] as const).reduce((n, r) => n + k.count(r), 0);
export const m13: Mission = {
  gold: 1800, realms: [],
  goals: { cases: { need: CASES.length }, town: { need: TOWN, hold: true }, intact: { hold: true }, quick: { hold: true, limit: 660 } },
  setup(k) {
    k.settle(ME, 2, [['guild1', -6, -6, 1], ['guild2', 7, -6, 1], ['guild3', 6, 7, 1], ['market', -7, 6, 1], ['forge', 0, 8, 1], ['inn', -1, -7, 1], ['tower', -11, -1, 1], ['tower', 11, 1, 1], ['tower', -10, 4, 1], ['post', 2, -12, 1]]);
    k.versed(ME, [], 'potions', 'weapon1');
    k.enroll(ME, [['guild1', 2, 3], ['guild2', 2, 3], ['guild3', 1, 2]]);
    setMod(k.w, -1, 'buildingHp', 0.6, 'lair');
    for (const n of CASES) { k.mapped(n); k.post(n, { blank_crumb: 4, blank_brush: 2, blank_eraser: 1 }); k.reveal(k.spot(n), 4); }
    k.markActor('cases', 'west');
    k.set('halls', halls(k));
  },
  rules: [
    rule(at(0), say('intro')),
    // Un monsieur ganté se présente, et le mur du fond n'est plus là.
    rule(at(130), say('inspector')),
    rule(counted('closed', 1), say('half')),
    rule((k) => k.w.player(ME).alive && k.standing() <= TOWN + 1, say('low')),
  ],
  each(k) {
    const turn = (k.tick - SWEEP.from) / SWEEP.every;
    if (turn >= 0 && Number.isInteger(turn)) { const n = CASES[turn % 2]!; if (k.alive(n)) k.wave(n, sweep(Math.min(turn, 12))); }
    const n = k.standing(), h = halls(k);
    k.gauge('town', n);
    if (n < TOWN) k.fail('town');
    if (h < k.get('halls')) k.fail('intact');
    k.set('halls', h);
    if (k.tick % 5 !== 0) return;
    const open = CASES.filter((c) => k.alive(c));
    k.set('closed', CASES.length - open.length);
    if (open[0]) k.markActor('cases', open[0]);
    k.have('cases', CASES.length - open.length);
  },
};

// ───────────── m14 : le premier colosse ─────────────
/** Les Gommes envoyées contre le colosse, puis tous les `every`. */
const RUB = { after: 25 * SEC, every: 150 * SEC };
export const m14: Mission = {
  gold: 2200,
  realms: [{ race: 'human', team: 1, color: 7, level: 3, mood: 'balanced' }],
  banned: ['1:wonder'],
  goals: { titan: {}, palace: {}, proud: { hidden: true, hold: true }, quick: { hold: true, limit: 930 } },
  setup(k) {
    k.versed(ME, ['human_wealth1', 'human_war1', 'human_war2a'], 'potions', 'weapon1', 'armor1');
    k.versed(FOE, ['human_war1', 'human_wealth1'], 'potions', 'weapon1');
    k.settle(ME, 3, [['guild1', 6, -6, 2], ['guild2', -6, -6, 1], ['market', -7, 4, 1], ['forge', 0, 8, 1], ['tower', 9, -1, 1]]);
    k.settle(FOE, 3, [['guild1', -7, 0, 2], ['guild1', 9, -3, 1], ['guild2', 0, 7, 1], ['guild3', 7, 1, 1], ['market', 6, -5, 1], ['forge', -1, -7, 1], ['tower', -9, 7, 2], ['tower', -5, 11, 1], ['tower', -11, 4, 1]]);
    k.enroll(ME, [['guild1', 3, 4], ['guild2', 2, 4]], 1);
    k.enroll(FOE, k.heroic ? [['guild1', 4, 5], ['guild2', 2, 5], ['guild3', 2, 4]] : [['guild1', 4, 5], ['guild2', 2, 4], ['guild3', 2, 4]], 1);
    k.w.player(FOE).gold += k.heroic ? 400 : 500;
    // Des murs blanchis à la chaux, deux fois plus épais : seul un colosse en vient vite à bout.
    setMod(k.w, FOE, 'buildingHp', 1);
    setMod(k.w, ME, 'vsBuilding', 0.6, 'human_titan');
    k.cast('foe', k.w.player(FOE).palace);
    k.markActor('palace', 'foe'); markTitan(k, 'titan');
    k.reveal(k.spot('gate'), 4); k.reveal(k.spot('foe'), 4);
  },
  rules: [
    rule(at(0), say('intro')),
    rule(crowned, say('summit')),
    rule((k) => k.titan() !== undefined, (k) => { k.cast('titan', k.titan()!.id); k.done('titan'); k.show('proud'); k.note('risen'); k.say('risen'); }),
    rule((k) => k.since('risen') >= RUB.after && k.alive('titan') && k.w.player(FOE).alive, say('counter')),
    rule(gone('titan'), (k) => k.fail('proud')),
    rule((k) => !k.w.player(FOE).alive, (k) => k.done('palace')),
  ],
  each(k) {
    const t = k.since('risen') - RUB.after;
    if (t >= 0 && t % RUB.every === 0 && k.alive('titan') && k.w.player(FOE).alive) k.wave('rear', { blank_eraser: 2, blank_brush: 3, blank_crumb: 4 }, { to: 'titan' });
    if (k.tick % 20 !== 0) return;
    if (k.isOpen('titan')) markTitan(k, 'titan');
    if (k.isOpen('proud')) k.markActor('proud', 'titan');
  },
};

// ───────────── m15 : la promenade de Rature ─────────────
const LEAVES = ['leaf1', 'leaf2', 'leaf3', 'leaf4'] as const;
/** Elle dessine une minute, puis laisse sécher avant de repartir : le temps de panser la troupe. */
const DRAW = 60 * SEC, DRY = 90 * SEC;
type Edge = 'west' | 'north' | 'east' | 'south' | 'southW';
/** Pendant qu'elle dessine : une première vague en arrivant, une seconde à mi-dessin, de deux côtés. */
const TIDE: readonly (readonly [readonly [Edge, Pack], readonly [Edge, Pack]])[] = [
  [['west', { blank_crumb: 4, blank_eraser: 1 }], ['southW', { blank_crumb: 4, blank_brush: 1 }]],
  [['north', { blank_crumb: 5, blank_brush: 1, blank_eraser: 1 }], ['west', { blank_crumb: 5, blank_brush: 2, blank_eraser: 1 }]],
  [['east', { blank_crumb: 6, blank_brush: 2, blank_eraser: 2 }], ['north', { blank_crumb: 6, blank_brush: 3, blank_eraser: 2 }]],
  [['south', { blank_crumb: 7, blank_brush: 3, blank_eraser: 3 }], ['east', { blank_crumb: 8, blank_brush: 4, blank_eraser: 3 }]],
];
/** Ce qu'elle retrace reste, un peu de travers : une auberge de lisière, une tour de guet, un Arbre-Mère. */
const DRAWN = ['inn', 'tower', 'unique'] as const;
const RATURE: Escort = {
  who: 'rature', stops: LEAVES, pause: DRAW, rest: DRY, unhurt: 'steady', leash: 11,
  arrive: (k, i) => { const [from, pack] = TIDE[i]![0]; k.wave(from, pack, { to: 'rature' }); },
  leave: (k, i) => {
    k.have('redraw', i + 1);
    const p = k.spot(LEAVES[i]!), role = DRAWN[i];
    k.zone('heal', ME, p, 6, 6, 20);
    if (role) k.raise(ME, role === 'unique' && k.count('unique') > 0 ? 'inn' : role, p.x + 1, p.y - 4.5);
  },
};
export const m15: Mission = {
  gold: 1800, realms: [],
  goals: { redraw: { need: LEAVES.length }, rature: { hold: true }, steady: { hold: true }, erasers: { need: 6 } },
  setup(k) {
    const c = k.w.map.starts[ME]!;
    k.versed(ME, ['elf_war1'], 'potions', 'weapon1');
    k.settle(ME, 2, [['guild1', -7, -5, 1], ['guild2', 7, -5, 1], ['market', -7, 4, 1], ['forge', 0, 8, 1]]);
    k.enroll(ME, [['guild1', 3, 3], ['guild2', 2, 3]]);
    const u = spawnNpc(k.w, 'npc_rature', c.x - 2, c.y - 6);
    u.maxHp = u.hp = k.heroic ? 1000 : 1500;
    if (k.heroic) setMod(k.w, -1, 'dmg', 0.3, 'monster');
    k.cast('rature', u.id);
    k.mark('redraw', k.spot(LEAVES[0])); k.markActor('rature', 'rature');
    for (const n of LEAVES) k.reveal(k.spot(n), 3.5);
  },
  rules: [
    rule(at(0), say('intro')),
    // Elle attend cinq héros ; au-delà de trois minutes, l'inspiration n'attend plus.
    rule((k) => at(100)(k) && (heroes(7)(k) || at(200)(k)), (k) => k.note('depart')),
    ...LEAVES.map((n, i): Rule => rule((k) => k.since(n) >= DRAW / 2, (k) => { const [from, pack] = TIDE[i]![1]; k.wave(from, pack, { to: 'rature' }); })),
    rule((k) => k.goal('redraw').have >= 1, say('first')),
    rule((k) => k.since('leaf2') >= DRAW / 2, say('inspector')),
    rule((k) => k.goal('redraw').have >= 3, say('third')),
  ],
  each(k) {
    walk(k, RATURE);
    for (const e of k.news()) if (e.t === 'unitDied' && e.type === 'blank_eraser' && e.killer === ME) k.add('erasers');
    k.have('erasers', k.get('erasers'));
    if (k.tick % 5 !== 0) return;
    k.sic('rature', 8.5);
    if (!k.alive('rature')) return;
    k.markActor('rature', 'rature');
    const next = LEAVES[k.get('stop')];
    if (next) k.mark('redraw', k.spot(next));
  },
};

// ───────────── m16 : le bal des colosses ─────────────
/** Royaume, heure du réveil, acteur : le mort-vivant ouvre le bal, le nain le ferme. */
const DANCERS: readonly { slot: Slot; hour: number; titan: string; stage: string }[] = [
  { slot: 1, hour: 420, titan: 'titan1', stage: 'wonder1' }, { slot: 2, hour: 780, titan: 'titan2', stage: 'wonder2' },
];
/** Abattu ; ou empêché de naître : monument rasé avant l'heure, ou royaume tombé. */
const down = (k: Stage, d: (typeof DANCERS)[number]): boolean => !k.w.player(d.slot).alive || (k.idOf(d.titan) !== 0 ? !k.alive(d.titan) : !k.alive(d.stage));
export const m16: Mission = {
  gold: 2200,
  realms: [{ race: 'undead', team: 1, color: 7, level: 3, mood: 'balanced' }, { race: 'dwarf', team: 1, color: 5, level: 3, mood: 'economic' }],
  // Leurs colosses s'éveillent à l'heure du carton d'invitation, jamais avant, jamais deux fois.
  banned: ['1:wonder', '2:wonder', '1:undead_titan', '2:dwarf_titan'],
  goals: { titans: { need: DANCERS.length }, own: {}, raze: {} },
  setup(k) {
    k.versed(ME, ['elf_wealth1', 'elf_war1', 'elf_war2b'], 'potions', 'weapon1', 'armor1');
    k.settle(ME, 3, [['guild1', -7, -5, 2], ['guild1', 7, -5, 1], ['guild2', 7, 3, 1], ['market', 1, 8, 2], ['forge', -7, 1, 1], ['tower', -3, -9, 2], ['tower', 4, -9, 2]]);
    k.enroll(ME, [['guild1', 4, 4], ['guild2', 2, 4]], 1);
    for (const d of DANCERS) {
      const h = k.w.map.starts[d.slot]!, a = k.spot('floor'), g = d.slot === 1 ? 'guild2' : 'guild1', sx = Math.sign(a.x - h.x);
      k.settle(d.slot, 2, [[g, 6 * sx, 4, 2], ['guild3', 0, 7, 1], ['market', -6 * sx, 3, 1], ['forge', 7 * sx, 0, 1], ['tower', 8 * sx, 7, 2], ['tower', 9 * sx, -3, 1]]);
      k.cast(d.stage, k.raise(d.slot, 'wonder', h.x - 2 * sx, h.y - 8).id);
      k.versed(d.slot, [], 'potions', 'weapon1');
      k.enroll(d.slot, k.heroic ? [[g, 2, 3], ['guild3', 1, 3]] : [[g, 3, 4], ['guild3', 2, 4]]);
      k.w.player(d.slot).gold = k.heroic ? 1000 : 2600;
    }
    k.mark('titans', k.spot('floor')); markTitan(k, 'own');
    k.cast('foe', k.w.player(1).palace); k.markActor('raze', 'foe');
    for (const n of ['undead', 'dwarf']) k.reveal(k.spot(n), 4);
    k.reveal(k.spot('floor'), 8);
  },
  rules: [
    rule(at(0), say('intro')),
    rule((k) => at(DANCERS[0]!.hour - 60)(k) && k.alive('wonder1'), (k) => { k.say('warn1'); k.markActor('titans', 'wonder1'); k.reveal(at2(k, 'wonder1'), 5, 8); }),
    ...DANCERS.map((d, i): Rule => rule(at(d.hour), (k) => {
      const u = k.w.player(d.slot).alive ? k.awaken(d.stage) : undefined;
      if (!u) return;
      k.cast(d.titan, u.id); k.say(`risen${i + 1}`); k.reveal(u, 5, 8);
    })),
    rule((k) => k.titan() !== undefined, (k) => k.done('own')),
    rule((k) => DANCERS.some((d) => !k.w.player(d.slot).alive), (k) => k.done('raze')),
  ],
  each(k) {
    if (k.tick % 5 !== 0) return;
    k.have('titans', DANCERS.filter((d) => down(k, d)).length);
    const awake = DANCERS.find((d) => k.alive(d.titan));
    if (awake) k.markActor('titans', awake.titan);
    else { const next = DANCERS.find((d) => !down(k, d)); if (next && k.idOf(next.stage) !== 0 && k.w.sightOf(0, k.building(next.stage)!) > 0) k.markActor('titans', next.stage); }
    if (k.tick % 20 === 0 && k.isOpen('own')) markTitan(k, 'own');
    // Le bal a un sens de danse : chaque colosse est payé pour marcher sur le joueur.
    if (k.tick % 100 === 0) for (const d of DANCERS) {
      const u = k.unit(d.titan), b = u && k.prey(u.x, u.y, ME);
      if (b) k.bounty(d.slot, 'attack', bCx(b), bCy(b), b.id, 400);
    }
    if (!k.alive('foe') && k.isOpen('raze')) { k.cast('foe', k.w.player(2).palace); k.markActor('raze', 'foe'); }
  },
};
const at2 = (k: Stage, name: string): { x: number; y: number } => { const b: Building = k.building(name)!; return { x: bCx(b), y: bCy(b) }; };
