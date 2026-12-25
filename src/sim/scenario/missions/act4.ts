/** Acte IV, Morts-vivants, puis tous ensemble. */
import { addEffect } from '../../systems/effects.ts';
import { protect } from '../../systems/npc.ts';
import { halt } from '../../systems/move.ts';
import { bCx, bCy } from '../../systems/stats.ts';
import { setMod } from '../../systems/tune.ts';
import type { Building, Slot, Unit } from '../../types.ts';
import { at, below, counted, gone, rule, say, type Mission, type Rule } from '../mission.ts';
import { ME, SEC, type Pack, type Stage } from '../stage.ts';

// ───────────── m10 : embauche massive ─────────────
const RAISED = 60, SCRIBES = 8;
/** Un assaut est repoussé quand il n'en reste presque rien, ou qu'il s'est épuisé contre les murs. */
const SPENT = 170 * SEC;
const ASSAULTS: readonly (readonly [number, readonly (readonly ['west' | 'south' | 'north', Pack])[]])[] = [
  [300, [['west', { ink_blot: 10, ink_quill: 3, ink_scribe: 1 }]]],
  [600, [['south', { ink_blot: 10, ink_quill: 4, ink_scribe: 2 }], ['west', { ink_blot: 6, ink_quill: 2, ink_scribe: 1 }]]],
  [900, [['north', { ink_blot: 9, ink_quill: 4, ink_scribe: 2 }], ['south', { ink_blot: 9, ink_quill: 3, ink_scribe: 1 }], ['west', { ink_blot: 7, ink_quill: 2, ink_scribe: 1 }]]],
];
function assault(k: Stage, i: number): void {
  const first = k.w.s.nextId;
  for (const [from, pack] of ASSAULTS[i]![1]) k.wave(from, pack);
  k.set(`assault${i}.a`, first); k.set(`assault${i}.b`, k.w.s.nextId - 1);
  k.note(`assault${i}`);
}
export const m10: Mission = {
  gold: 1900,
  realms: [{ race: 'elf', team: 1, color: 6, level: 2, mood: 'balanced' }],
  goals: { raised: { need: RAISED }, assaults: { need: ASSAULTS.length }, scribes: { need: SCRIBES }, raze: {} },
  setup(k) {
    k.settle(ME, 2, [['guild2', 6, -5, 1], ['guild3', -6, -5, 1], ['market', -7, 3, 1]]);
    k.enroll(ME, k.heroic ? [['guild2', 4, 4], ['guild3', 2, 3]] : [['guild2', 3, 3], ['guild3', 1, 3]]);
    k.settle(1, 2, [['guild1', -6, 5, 1], ['guild2', -7, -3, 1], ['market', 6, 3, 1]]);
    k.enroll(1, [['guild1', k.heroic ? 1 : 2, 2], ['guild2', 2, 2]]);
    k.cast('foe', k.w.player(1).palace);
    k.markActor('raze', 'foe');
  },
  rules: [
    rule(at(0), say('intro')),
    rule(counted('raised', 1), say('first')),
    ...ASSAULTS.map(([s], i): Rule => rule(at(s), (k) => assault(k, i))),
    rule(at(600), say('assault2')),
    // Rature ne tient plus son encre : elle déferle de partout, elfes compris.
    rule(at(900), (k) => { k.say('assault3'); if (k.w.player(1).alive) k.wave('north', { ink_blot: 7, ink_quill: 2 }, { to: 1 }); }),
    ...ASSAULTS.map((_, i): Rule => rule((k) => k.since(`assault${i}`) > 20 * SEC && (k.left(`assault${i}`) <= 2 || k.since(`assault${i}`) > SPENT), (k) => { k.add('repelled'); })),
    rule((k) => !k.w.player(1).alive, (k) => k.done('raze')),
  ],
  each(k) {
    for (const e of k.news()) {
      if (e.t === 'unitSpawned' && e.owner === ME && e.type === 'sum_skeleton' && k.w.units.get(e.id)?.home === 0) k.add('raised');
      if (e.t === 'unitDied' && e.type === 'ink_scribe' && e.killer === ME) k.add('scribes');
    }
    k.have('raised', k.get('raised')); k.have('scribes', k.get('scribes')); k.have('assaults', k.get('repelled'));
    // Après le dernier assaut, l'encre continue de goutter : il y aura toujours de quoi embaucher.
    const t = k.since('assault2');
    if (t > 0 && t % (60 * SEC) === 0) k.wave((['west', 'south', 'north'] as const)[(t / (60 * SEC)) % 3]!, { ink_blot: 6, ink_scribe: 1 });
  },
};

// ───────────── m11 : le contrat commun ─────────────
const WELLS = ['well1', 'well2', 'well3'] as const;
const GUARD: readonly Pack[] = [{ ink_blot: 8, ink_quill: 4, ink_scribe: 2 }, { ink_blot: 9, ink_quill: 5, ink_scribe: 2 }, { ink_blot: 10, ink_quill: 6, ink_scribe: 3 }];
/** Chaque Encrier debout déborde à son tour, de plus en plus : les tarir est la seule façon d'avoir la paix. */
const SPILL = { from: 180 * SEC, every: 125 * SEC };
const ALLY = 1, INK = 2;
export const m11: Mission = {
  gold: 1800, might: 0.3,
  realms: [{ race: 'human', team: 0, color: 3, level: 1, mood: 'balanced' }, { race: 'dwarf', team: 1, color: 6, level: 3, mood: 'aggressive' }],
  goals: { wells: { need: WELLS.length }, ally: { hold: true }, raze: {}, quick: { hold: true, limit: 1080 } },
  setup(k) {
    k.settle(ME, 2, [['guild2', 6, -5, 1], ['guild1', -6, -5, 1], ['market', -7, 3, 1]]);
    k.settle(ALLY, 2, [['guild1', 6, 5, 1], ['guild2', 6, -5, 1], ['market', -7, 1, 1], ['tower', 9, 0, 1]]);
    k.settle(INK, 2, [['guild1', -6, 5, 1], ['guild2', -7, -4, 1], ['market', 6, 1, 1]]);
    k.enroll(ME, [['guild2', 3, 3], ['guild1', 1, 3]]);
    k.enroll(ALLY, [['guild1', 2, 3], ['guild2', 1, 3]]);
    k.enroll(INK, [['guild1', 3, 3], ['guild2', 2, 3]]);
    // Trois Encriers épais comme des donjons, chacun mieux gardé que le précédent.
    setMod(k.w, -1, 'buildingHp', 3.5, 'lair');
    WELLS.forEach((n, i) => { k.mapped(n); k.post(n, GUARD[i]!); k.reveal(k.spot(n), 4); });
    k.cast('ally', k.w.player(ALLY).palace); k.cast('foe', k.w.player(INK).palace);
    k.markActor('ally', 'ally'); k.markActor('raze', 'foe');
  },
  rules: [
    rule(at(0), say('intro')),
    rule(counted('wells', 1), say('well1')),
    // Le dernier Encrier déborde : l'encre se jette sur les deux signataires.
    rule(counted('wells', 2), (k) => { k.say('well2'); const last = WELLS.find((n) => k.alive(n)); if (last) for (const slot of [ME, ALLY]) k.wave(last, { ink_blot: 10, ink_quill: 5, ink_scribe: 2 }, { to: slot }); }),
    rule(below('ally', 0.5), say('ally')),
    rule((k) => !k.w.player(ALLY).alive, (k) => k.fail('ally')),
    rule((k) => !k.w.player(INK).alive, (k) => k.done('raze')),
  ],
  each(k) {
    if (k.tick % 5 !== 0) return;
    const turn = (k.tick - SPILL.from) / SPILL.every, n = Math.min(turn, 12);
    if (turn >= 0 && Number.isInteger(turn)) WELLS.forEach((name, i) => {
      if (k.alive(name)) k.wave(name, { ink_blot: 4 + n, ink_quill: 1 + Math.floor(n / 2), ink_scribe: Math.floor(n / 3) }, { to: (i + turn) % 2 === 0 ? ME : ALLY });
    });
    const h = k.w.palace(ME), next = WELLS.filter((n) => k.alive(n)), down = WELLS.length - next.length;
    k.set('wells', down); k.have('wells', down);
    if (h && next[0]) k.markActor('wells', nearest(k, next, h));
    // L'allié prend sa part : là où le joueur a mis une prime, il en met une aussi.
    if (k.tick % 100 === 0) for (const n of next) { const b = k.building(n)!; if (k.w.s.flags.some((f) => f.owner === ME && f.target === b.id)) k.bounty(ALLY, 'attack', bCx(b), bCy(b), b.id, 150); }
  },
};
function nearest(k: Stage, names: readonly string[], h: Building): string {
  const far = (n: string): number => { const p = k.spot(n), dx = p.x - bCx(h), dy = p.y - bCy(h); return dx * dx + dy * dy; };
  return names.reduce((a, n) => (far(n) < far(a) ? n : a));
}

// ───────────── m12 : le Grand Pâté ─────────────
const REALMS: readonly Slot[] = [0, 1, 2, 3];
/** Ordre de marche : un voisin d'abord, le joueur ensuite. */
const MARCH: readonly Slot[] = [1, 0, 3, 2];
const PREP = 240;
const PHASES = [0.66, 0.33] as const;
/** Encre épaisse : part des coups qu'elle absorbe, phase après phase. Un peu moins en Héroïque, où le reste suffit. */
const CRUST = [0.76, 0.8, 0.83] as const;
/** Répandu, il déborde : une bande par Encrier à chaque hoquet. */
const HICCUP = 40 * SEC, DRIP = 45 * SEC;
const boss = (k: Stage): Unit | undefined => k.unit('boss');
/** Il se répand : deux Encriers jaillissent autour de lui, et plus rien ne l'atteint tant qu'ils coulent. */
function spread(k: Stage, i: number): void {
  const u = boss(k)!;
  u.hp = Math.max(u.hp, Math.round(u.maxHp * PHASES[i]!));
  protect(k.s.vars, u.id, true);
  halt(u);
  for (const [j, side] of [-1, 1].entries()) {
    const f = k.w.grid.nearestFree(u.x + side * 7, u.y - side * 3) ?? { x: u.x, y: u.y }, name = `leak${j}`;
    k.cast(name, k.place('lair_inkwell', f.x, f.y, 3).id);
    k.post(name, i === 0 ? { ink_blot: 3, ink_quill: 1 } : { ink_blot: 4, ink_quill: 2, ink_scribe: 1 });
    k.reveal(f, 4, 10);
  }
  k.set('phase', i + 1); k.note(`phase${i + 1}`);
}
/** Le colosse avance de palais en palais ; répandu, il reste cloué sur place. */
function lead(k: Stage, u: Unit): void {
  const leaks = ['leak0', 'leak1'].filter((n) => k.alive(n)), phase = k.get('phase');
  if (k.tick % 10 === 0) addEffect(k.w, u, 'shield', CRUST[phase]! - (k.heroic ? 0.1 : 0), 15, -1);
  // En marche, il perd des gouttes ; elles ont des jambes.
  if (leaks.length === 0 && k.since('boss') % DRIP === DRIP - 1) k.wave({ x: u.x, y: u.y }, { ink_blot: 4 + phase, ink_quill: 1 + phase });
  if (leaks.length > 0 && k.since(`phase${phase}`) % HICCUP === HICCUP - 1) leaks.forEach((n, i) => {
    const b = k.building(n)!, alive = REALMS.filter((s) => k.w.player(s).alive), turn = Math.floor(k.since(`phase${phase}`) / HICCUP) + i;
    k.wave({ x: bCx(b), y: bCy(b) + 2.5 }, { ink_blot: 5 + 2 * phase, ink_quill: 1 + phase, ink_scribe: phase - 1 }, { to: alive[turn % alive.length]! });
  });
  if (leaks.length > 0) {
    if (k.tick % 10 === 0) addEffect(k.w, u, 'root', 1, 15, -1);
    const b = k.building(leaks[0]!)!;
    k.mark('boss', { x: bCx(b), y: bCy(b) }, b.id);
  } else {
    protect(k.s.vars, u.id, false);
    k.markActor('boss', 'boss');
  }
  if (k.tick % 20 === 0 && u.activity !== 'fight') {
    const slot = MARCH.find((s) => k.w.player(s).alive), h = slot === undefined ? undefined : k.w.palace(slot);
    if (h && (u.activity !== 'raid' || u.target !== h.id)) { halt(u); u.activity = 'raid'; u.target = h.id; }
  }
  // Les trois alliés mettent sa tête à prix, ou celle de ses Encriers.
  if (k.tick % 50 === 0) for (const slot of REALMS.slice(1)) {
    if (leaks.length > 0) for (const n of leaks) { const b = k.building(n)!; k.bounty(slot, 'attack', bCx(b), bCy(b), b.id, 200); }
    else k.bounty(slot, 'attack', u.x, u.y, u.id, 250);
  }
}
export const m12: Mission = {
  gold: 2400, might: 0.27,
  realms: [
    { race: 'human', team: 0, color: 3, level: 1, mood: 'balanced' }, { race: 'elf', team: 0, color: 2, level: 1, mood: 'balanced' }, { race: 'dwarf', team: 0, color: 4, level: 1, mood: 'balanced' },
  ],
  goals: { boss: { hidden: true }, realms: { need: 2, hold: true }, all_realms: { hold: true }, legend: {} },
  setup(k) {
    for (const slot of REALMS) {
      const undead = k.w.player(slot).race === 'undead';
      k.settle(slot, 2, [[undead ? 'guild2' : 'guild1', 6, -5, 1], [undead ? 'guild1' : 'guild2', -5, 6, 1], ['market', -7, -1, 1], ['forge', 0, -7, 1], ['tower', 7, 6, 1]]);
      // Les alliés font nombre ; c'est la troupe du joueur qui fait la différence.
      k.enroll(slot, slot === ME ? [['guild1', 2, 4], ['guild2', 3, 3]] : [['guild1', 1, 3], ['guild2', k.heroic ? 2 : 1, 2]]);
      if (slot !== ME) k.w.player(slot).gold = 1200;
      k.w.player(slot).research.push('potions', 'weapon1');
    }
    setMod(k.w, -1, 'buildingHp', 1.5, 'lair');
    setMod(k.w, -1, 'dmg', k.heroic ? 0.12 : 0.35, 'ink_boss'); setMod(k.w, -1, 'vsBuilding', k.heroic ? 0.2 : 0.4, 'ink_boss');
    k.reveal(k.spot('heart'), 8);
    k.mark('realms', k.spot('realm2'));
  },
  rules: [
    rule(at(0), say('intro')),
    ...[60, 120, 180].map((s, i): Rule => rule(at(s), (k) => { for (const slot of REALMS) if (k.w.player(slot).alive) k.wave('heart', { ink_blot: 4 + i, ink_quill: i }, { to: slot }); })),
    rule(at(PREP), (k) => {
      k.say('boss'); k.show('boss'); k.reveal(k.spot('heart'), 8, 8);
      k.wave('heart', { ink_boss: 1 }, { tag: 'boss', to: MARCH[0] });
      k.cast('boss', k.get('boss.a')); k.note('boss');
    }),
    rule(below('boss', PHASES[0]), (k) => { spread(k, 0); k.say('phase2'); }),
    rule((k) => below('boss', PHASES[1])(k) && k.get('phase') === 1, (k) => { spread(k, 1); k.say('phase3'); }),
    rule(gone('boss'), (k) => k.done('boss')),
  ],
  each(k) {
    const u = boss(k), n = REALMS.filter((s) => k.w.player(s).alive).length;
    if (u) lead(k, u);
    k.gauge('realms', n);
    if (n < 2) k.fail('realms');
    if (n < REALMS.length) k.fail('all_realms');
  },
  curtain(k) { if (k.heroes().some((h) => h.hero!.item !== null)) k.done('legend'); },
};
