/** Livre II, actes VII (Nains) et VIII (Morts-vivants, puis tous ensemble) : les lettres, la forge, l'oubli, et la Grande Gomme. */
import { destroyBuilding } from '../../systems/death.ts';
import { bCx, bCy, bDef } from '../../systems/stats.ts';
import { setMod } from '../../systems/tune.ts';
import { NEUTRAL, type Slot } from '../../types.ts';
import { at, atLimit, below, counted, gone, rule, say, type Mission, type Rule } from '../mission.ts';
import { ME, SEC, type Pack, type Stage } from '../stage.ts';
import { markTitan } from './act5.ts';
import { emerge, lead, retreat, type Boss } from './boss.ts';
import { delivered, homeward, lying, spilt, take, taker } from './carry.ts';

// ───────────── m17 : les lettres volées ─────────────
const LETTERS = ['letter_a', 'letter_b', 'letter_c'] as const, CAMPS = ['campA', 'campB', 'campC'] as const;
type Letter = (typeof LETTERS)[number];
const bearerOf = (l: Letter): string => `bearer.${l}`, homeOf = (l: Letter): string => `home.${l}`;
const BEARERS = LETTERS.map(bearerOf);
const RAIDS = ['raidW', 'raidE', 'raidN'] as const;
/** Plus il lui manque de lettres, plus il s'énerve : bandes plus grosses, et plus souvent. */
const TEMPER = [{ every: 85, pack: { blank_crumb: 10, blank_brush: 4, blank_eraser: 2 } }, { every: 75, pack: { blank_crumb: 12, blank_brush: 5, blank_eraser: 4 } }, { every: 55, pack: { blank_crumb: 14, blank_brush: 7, blank_eraser: 5 } }] as const;
/** Une lettre : prise, portée, tombée, reprise, rendue à l'enseigne du palais. */
function deliver(k: Stage, l: Letter): void {
  if (k.get(homeOf(l)) > 0) return;
  const bearer = bearerOf(l), u = k.unit(bearer);
  if (spilt(k, l, bearer)) { k.add('dropped'); k.fail('undropped'); return; }
  if (u && delivered(k, bearer)) {
    k.cast(bearer, 0); k.set(homeOf(l), 1);
    k.have('letters', k.add('home'));
    return;
  }
  if (u) { homeward(k, u, l); return; }
  const d = lying(k, l), who = d && taker(k, d, BEARERS);
  if (d && who) take(k, d, who, bearer);
}
/** Repère : une lettre en route d'abord, sinon la plus proche du palais. */
function markLetter(k: Stage): void {
  const carried = LETTERS.find((l) => k.alive(bearerOf(l)));
  if (carried) { k.markActor('letters', bearerOf(carried)); return; }
  const h = k.w.palace(ME), far = (l: Letter): number => { const d = lying(k, l)!; return h ? Math.abs(d.x - bCx(h)) + Math.abs(d.y - bCy(h)) : 0; };
  const next = LETTERS.filter((l) => lying(k, l)).reduce<Letter | null>((a, l) => (a && far(a) <= far(l) ? a : l), null);
  k.mark('letters', next ? lying(k, next)! : null);
}
export const m17: Mission = {
  gold: 1800, realms: [],
  goals: { letters: { need: LETTERS.length }, time: { hold: true, limit: 960 }, undropped: { hold: true }, camps: { need: CAMPS.length } },
  setup(k) {
    k.versed(ME, ['dwarf_wealth1', 'dwarf_war1'], 'potions', 'weapon1');
    k.settle(ME, 2, [['guild1', -6, -6, 1], ['guild2', 7, -5, 1], ['market', -8, 1, 1], ['forge', 7, 3, 1]]);
    k.enroll(ME, [['guild1', 2, 3], ['guild2', 2, 3]]);
    CAMPS.forEach((n, i) => { k.mapped(n); k.post(n, { blank_crumb: 9 + i, blank_brush: 5, blank_eraser: 4 }); });
    for (const l of LETTERS) { const p = k.spot(l); k.drop(l, p); k.reveal(p, 5); }
    markLetter(k);
    k.markActor('camps', CAMPS[0]);
  },
  rules: [
    rule(at(0), say('intro')),
    rule(counted('home', 1), say('first')),
    rule(counted('dropped', 1), say('dropped')),
    rule(counted('home', 2), say('second')),
  ],
  each(k) {
    for (const l of LETTERS) deliver(k, l);
    const mood = TEMPER[Math.min(2, k.get('home'))]!;
    if (k.get('raid') === 0) k.set('raid', 120 * SEC);
    if (k.tick >= k.get('raid')) { k.set('raid', k.tick + mood.every * SEC); k.wave(RAIDS[k.add('raids') % RAIDS.length]!, mood.pack); }
    if (k.tick % 5 !== 0) return;
    markLetter(k);
    const open = CAMPS.filter((n) => k.alive(n));
    if (open[0]) k.markActor('camps', open[0]);
    k.have('camps', CAMPS.length - open.length);
  },
};

// ───────────── m18 : le barrage ─────────────
const HOLD = 900, WALLS = 6, EARLY = 600;
type Pass = 'west' | 'east' | 'north';
/** Seconde où chaque col s'ouvre : l'ouest, l'est, puis le nord cède à son tour. */
const OPENS: Readonly<Record<Pass, number>> = { west: 70, east: 210, north: 420 };
const TIDES = { every: 75 };
/** Une bande par col ouvert ; `n` = rang de la marée. La moitié vise la Forge, le reste ce qui se trouve en chemin. */
const flood = (n: number, open: number): Pack => ({ blank_crumb: 5 + Math.ceil((n * 1.3) / open), blank_brush: 1 + Math.floor(n / 2.5), blank_eraser: Math.floor((n + 1) / 3) });
const ramparts = (k: Stage): number => k.count('tower') + k.count('unique');
export const m18: Mission = {
  gold: 1300, realms: [],
  goals: { survive: { need: HOLD }, forge: { hold: true }, titan: { limit: EARLY }, walls: { need: WALLS } },
  setup(k) {
    const p = k.spot('forge');
    k.versed(ME, ['dwarf_wealth1', 'dwarf_lore1'], 'potions', 'weapon1', 'armor1');
    k.settle(ME, 2, [['guild1', -7, -4, 1], ['guild2', 7, -4, 1], ['guild3', -7, 1, 1], ['market', 7, 2, 1], ['forge', 5, 8, 1], ['post', -10, 6, 1]]);
    // Pierre des ancêtres : moitié plus épaisse que la nôtre.
    setMod(k.w, ME, 'buildingHp', 0.5, 'wonder');
    k.cast('forge', k.raise(ME, 'wonder', p.x, p.y).id);
    for (const n of ['passW', 'passE', 'passN']) { const q = k.spot(n), c = k.w.map.starts[ME]!; k.raise(ME, 'tower', q.x + (c.x - q.x) * 0.3 + (n === 'passN' ? 3 : 0), q.y + (c.y - q.y) * 0.3 + (n === 'passN' ? 0 : 3)); }
    k.enroll(ME, [['guild1', 2, 3], ['guild2', 2, 3], ['guild3', 1, 3]], 1);
    // Les bandes héroïques, moins nombreuses, mordent un peu plus.
    if (k.heroic) setMod(k.w, NEUTRAL, 'hp', 0.1, 'monster');
    // Même durée à tous les réglages : ici, plus de temps serait plus dur.
    k.goal('survive').until = HOLD * SEC;
    k.markActor('forge', 'forge'); k.markActor('titan', 'forge');
  },
  rules: [
    rule(at(0), say('intro')),
    rule(at(OPENS.north), say('north')),
    rule(at(600), say('siege'), (k) => { for (const n of ['west', 'east'] as const) k.wave(n, { blank_eraser: 3, blank_brush: 2 }, { to: 'forge' }); }),
    rule((k) => k.goal('survive').until - k.tick <= 120 * SEC, say('last')),
    rule((k) => k.titan() !== undefined, (k) => k.done('titan')),
    rule(gone('forge'), (k) => k.fail('forge')),
    rule((k) => k.tick >= k.goal('survive').until, (k) => k.done('survive')),
  ],
  each(k) {
    if (k.tick % SEC !== 0) return;
    const s = k.tick / SEC, open = (Object.keys(OPENS) as Pass[]).filter((n) => s >= OPENS[n]), turn = (s - OPENS.west) / TIDES.every;
    k.gauge('survive', s); k.gauge('walls', ramparts(k));
    if (turn >= 0 && Number.isInteger(turn)) open.forEach((n, i) => { k.wave(n, flood(turn + (k.heroic ? 1 : 0), open.length), (turn + i) % 2 === 1 ? { to: 'forge' } : {}); });
  },
  curtain(k) { if (ramparts(k) >= WALLS) k.done('walls'); },
};

// ───────────── m19 : la grève des morts ─────────────
const ELVES = 1, HUMANS = 2, LIMIT = 10, FEW = 5;
/** Tous les deux détestent le joueur : à tour de rôle, une prime sur ses murs. */
const GRUDGE = { from: 240 * SEC, every: 150 * SEC };
export const m19: Mission = {
  gold: 2300,
  realms: [{ race: 'elf', team: 1, color: 7, level: 3, mood: 'balanced' }, { race: 'human', team: 2, color: 5, level: 3, mood: 'balanced' }],
  banned: ['1:wonder', '2:wonder'],
  goals: { palaces: { need: 2 }, losses: { need: LIMIT, hold: true, cap: true }, few: { need: FEW, hold: true, cap: true }, titan: {} },
  setup(k) {
    k.versed(ME, ['undead_war1', 'undead_wealth1', 'undead_war2b'], 'potions', 'weapon1', 'armor1', 'weapon2');
    k.settle(ME, 3, [['guild1', -7, -5, 2], ['guild1', 7, -5, 1], ['guild3', 7, 3, 1], ['guild2', -7, 3, 1], ['market', 0, 8, 2], ['forge', 0, -9, 2], ['tower', -4, -10, 1], ['tower', 5, -10, 1]]);
    k.enroll(ME, [['guild1', 4, 5], ['guild3', 2, 5]], k.heroic ? 3 : 1);
    for (const [slot, sx] of [[ELVES, 1], [HUMANS, -1]] as const) {
      k.versed(slot, [], 'potions', 'weapon1');
      k.settle(slot, 3, [['guild1', 6 * sx, 4, 1], ['guild2', -1, 7, 1], ['guild3', 7 * sx, -2, 1], ['market', -6 * sx, -4, 1], ['forge', -6 * sx, 2, 1], ['tower', 4 * sx, 9, 2], ['tower', 10 * sx, 2, 2]]);
      k.enroll(slot, [['guild1', k.heroic ? 1 : 2, 3], ['guild2', 2, 3]]);
      k.w.player(slot).gold = k.heroic ? 400 : 600;
      setMod(k.w, slot, 'buildingHp', 0.6);
    }
    k.cast('foe1', k.w.player(ELVES).palace); k.cast('foe2', k.w.player(HUMANS).palace);
    k.markActor('palaces', 'foe1'); markTitan(k, 'titan');
    for (const n of ['elves', 'humans']) k.reveal(k.spot(n), 3);
  },
  rules: [
    rule(at(0), say('intro')),
    rule(at(300), say('inspector')),
    rule((k) => k.w.player(ME).stats.heroesLost >= FEW, say('five')),
    rule(counted('fallen', 1), say('one')),
    rule((k) => k.titan() !== undefined, (k) => k.done('titan')),
  ],
  each(k) {
    const p = k.w.player(ME), lost = p.stats.heroesLost;
    // Effacés : ni tombe, ni retour. Le cimetière qui voudrait pousser est gommé aussitôt.
    p.dead = [];
    for (const b of k.w.ownBuildings(ME)) if (bDef(b).role === 'graveyard') destroyBuilding(k.w, b, NEUTRAL, 0, true);
    k.gauge('losses', lost); k.gauge('few', lost);
    if (lost > LIMIT) k.fail('losses');
    if (lost > FEW) k.fail('few');
    const n = [ELVES, HUMANS].filter((s) => !k.w.player(s).alive).length;
    k.set('fallen', n); k.have('palaces', n);
    if (k.tick % 20 === 0) { if (!k.alive('foe1')) k.markActor('palaces', 'foe2'); if (k.isOpen('titan')) markTitan(k, 'titan'); }
    const t = k.tick - GRUDGE.from;
    if (t >= 0 && t % GRUDGE.every === 0) {
      const slot = (t / GRUDGE.every) % 2 === 0 ? ELVES : HUMANS, h = k.w.palace(slot), b = h && k.prey(bCx(h), bCy(h), ME);
      if (b) k.bounty(slot, 'attack', bCx(b), bCy(b), b.id, 300);
    }
  },
};

// ───────────── m20 : la Grande Gomme ─────────────
const REALMS: readonly Slot[] = [0, 1, 2, 3];
const PREP = 240;
const GOMME: Boss = {
  type: 'blank_boss', leak: 'lair_pencase', around: [[-7, 2], [7, -2], [1, 8]], phases: [0.7, 0.35], crust: [0.84, 0.86, 0.88], ease: 0.15,
  // Les Humains d'abord, à l'autre bout du coup de gomme ; vexée, elle revient ensuite sur le joueur.
  march: (p) => (p === 0 ? [1, 0, 2, 3] : [0, 1, 2, 3]),
  guard: (i) => ({ blank_crumb: 2 + i, blank_brush: 1 + i, blank_eraser: i }),
  dripEvery: 45 * SEC, drip: (p) => ({ blank_crumb: 4 + p, blank_brush: 1 + p, blank_eraser: p }),
  hiccupEvery: 45 * SEC, hiccup: (p) => ({ blank_crumb: 3 + p, blank_brush: p, blank_eraser: p - 1 }),
  price: [200, 250],
};
/** Colosses alliés : chacun descend de son socle à un moment du combat. */
const ALLIES: readonly (readonly [Slot, string])[] = [[1, 'boss'], [2, 'phase1'], [3, 'phase2']];
export const m20: Mission = {
  gold: 2600, might: 0.18,
  realms: [
    { race: 'human', team: 0, color: 3, level: 1, mood: 'balanced' }, { race: 'elf', team: 0, color: 2, level: 1, mood: 'balanced' }, { race: 'dwarf', team: 0, color: 4, level: 1, mood: 'balanced' },
  ],
  banned: ['1:human_titan', '2:elf_titan', '3:dwarf_titan'],
  goals: { boss: { hidden: true }, realms: { need: 2, hold: true }, all_realms: { hold: true }, titan: {} },
  setup(k) {
    for (const slot of REALMS) {
      const undead = k.w.player(slot).race === 'undead';
      k.w.player(slot).research.push('potions', 'weapon1', 'armor1');
      k.settle(slot, 2, [[undead ? 'guild2' : 'guild1', 7, -5, 1], [undead ? 'guild1' : 'guild2', -7, 4, 1], ['market', -7, -4, 1], ['forge', 7, 2, 1], ['tower', 4, -9, 1], ['wonder', slot === 0 ? 7 : 0, 8, 1]]);
      k.enroll(slot, slot === ME ? [['guild1', k.heroic ? 3 : 2, 4], ['guild2', k.heroic ? 3 : 2, 3]] : [['guild1', 1, 3], ['guild2', 1, 3]], slot === ME ? 1 : 0);
      if (slot !== ME) k.w.player(slot).gold = 1200;
      k.cast(`wonder${slot}`, k.w.s.buildings.find((b) => b.owner === slot && bDef(b).role === 'wonder')!.id);
    }
    setMod(k.w, NEUTRAL, 'buildingHp', 0.8, 'lair');
    setMod(k.w, NEUTRAL, 'dmg', 0.15, 'blank_boss'); setMod(k.w, NEUTRAL, 'hp', 0.05, 'blank_boss');
    // Les alliés font nombre ; c'est la troupe du joueur qui use la Gomme.
    for (const slot of REALMS) if (slot !== ME) setMod(k.w, slot, 'dmg', k.heroic ? -0.4 : -0.55, 'hero');
    k.reveal(k.spot('wake'), 9);
    k.mark('realms', k.spot('human')); k.markActor('titan', 'wonder0');
  },
  rules: [
    rule(at(0), say('intro')),
    ...[60, 110, 160].map((s, i): Rule => rule(at(s), (k) => { for (const slot of REALMS) if (k.w.player(slot).alive) k.wave('wake', { blank_crumb: 3 + i, blank_brush: i }, { to: slot }); })),
    rule(atLimit(PREP), (k) => emerge(k, GOMME, 'gate')),
    rule(below('boss', GOMME.phases[0]!), (k) => { retreat(k, GOMME, 0); k.say('phase2'); }),
    rule((k) => below('boss', GOMME.phases[1]!)(k) && k.get('phase') === 1, (k) => {
      retreat(k, GOMME, 1); k.say('phase3');
      // Usée jusqu'à la corde, elle glisse bien mieux.
      setMod(k.w, NEUTRAL, 'speed', 0.6, 'blank_boss');
    }),
    rule(gone('boss'), (k) => k.done('boss')),
    ...ALLIES.map(([slot, cue]): Rule => rule((k) => k.since(cue) >= 10 * SEC, (k) => { if (k.w.player(slot).alive) k.awaken(`wonder${slot}`); })),
  ],
  each(k) {
    const n = REALMS.filter((s) => k.w.player(s).alive).length, t = k.titan();
    lead(k, GOMME);
    k.gauge('realms', n);
    if (n < 2) k.fail('realms');
    if (n < REALMS.length) k.fail('all_realms');
    if (k.tick % 20 === 0) { if (t) k.mark('titan', { x: t.x, y: t.y }, t.id); else k.markActor('titan', 'wonder0'); }
  },
  curtain(k) { if (k.titan()) k.done('titan'); },
};
