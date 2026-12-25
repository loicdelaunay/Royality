/** Acte III, Nains : l'or, le siège, le vol. */
import { dist, distToBuilding } from '../../systems/spatial.ts';
import { setMod } from '../../systems/tune.ts';
import { at, counted, gone, rule, say, type Mission, type Rule } from '../mission.ts';
import { ME, SEC, type Pack, type Stage } from '../stage.ts';
import { carry, layQuill } from './quill.ts';

const FOE = 1;

// ───────────── m07 : la mine a le rhume ─────────────
const SUM = 5000, POSTS = 3, SNEEZE = 540;
const RAIDS: readonly Pack[] = [
  { mon_goblin: 4 }, { mon_goblin: 4, mon_bandit: 1 }, { mon_bandit: 3, mon_orc: 1 }, { ink_blot: 6, ink_quill: 1 },
  { mon_bandit: 3, mon_orc: 2 }, { ink_blot: 7, ink_quill: 3 }, { mon_orc: 4, mon_bandit: 3 }, { ink_blot: 8, ink_quill: 3, ink_scribe: 1 },
];
export const m07: Mission = {
  gold: 1600, realms: [],
  goals: { gold: { need: SUM, limit: 1080 }, posts: { need: POSTS, limit: 1080 }, no_post_lost: { hold: true }, boar: { hidden: true } },
  setup(k) {
    k.settle(ME, 1, [['guild1', 6, -6, 1]]);
    k.enroll(ME, [['guild1', 2, 1]]);
    // Un Nain connaît ses filons par leur petit nom.
    for (const d of k.w.map.deposits) k.reveal({ x: d.x + 1, y: d.y + 1 }, 3);
    markVein(k);
  },
  rules: [
    rule(at(0), say('intro')),
    rule((k) => k.count('post') >= POSTS, say('post3')),
    rule((k) => k.w.player(ME).gold >= SUM / 2 && k.tick > 60 * SEC, say('half')),
    ...RAIDS.map((pack, i): Rule => rule(at(150 + i * 120), (k) => { k.wave(i % 2 === 0 ? 'east' : 'north', pack); })),
    // Atchoum : le sol tremble, et le Sanglier sort de la mine, très contrarié.
    rule(at(SNEEZE), (k) => {
      const p = k.spot('mine');
      k.say('sneeze'); k.reveal(p, 6, 10);
      k.zone('quake', -1, p, 8, 14, 6);
      k.wave('mine', { leg_boar: 1 }, { tag: 'boar' });
      k.cast('boar', k.get('boar.a')); k.show('boar');
    }),
  ],
  each(k) {
    const gold = k.w.player(ME).gold, posts = k.count('post');
    k.gauge('gold', gold); k.gauge('posts', posts);
    if (gold >= SUM && posts >= POSTS) { k.done('gold'); k.done('posts'); }
    // Un chantier abandonné n'est pas un comptoir perdu : seuls comptent les comptoirs achevés.
    if (posts < k.get('posts')) k.fail('no_post_lost');
    k.set('posts', posts);
    for (const e of k.news()) if (e.t === 'unitDied' && e.id === k.idOf('boar')) k.done('boar');
    if (k.isOpen('boar')) k.markActor('boar', 'boar');
    if (k.tick % 20 === 0 && k.isOpen('posts')) markVein(k);
  },
};
/** Repère des comptoirs : le gisement libre le plus proche, tant qu'il en manque. */
function markVein(k: Stage): void {
  const c = k.w.map.starts[0]!, free = k.w.map.deposits.filter((d) => k.w.occ[d.y * k.w.map.w + d.x] === 0);
  const far = (d: { x: number; y: number }): number => dist(d.x + 1, d.y + 1, c.x, c.y), d = free.sort((a, b) => far(a) - far(b))[0];
  k.mark('posts', d && k.count('post') < POSTS ? { x: d.x + 1, y: d.y + 1 } : null);
}

// ───────────── m08 : le siège ─────────────
const OOZE = { from: 180 * SEC, every: 150 * SEC };
const TOWERS = ['tower1', 'tower2', 'tower3', 'tower4'] as const;
export const m08: Mission = {
  gold: 1800,
  realms: [{ race: 'human', team: 1, color: 6, level: 2, mood: 'economic' }],
  goals: { towers: { need: TOWERS.length }, palace: {}, cannon: { hold: true }, quick: { hold: true, limit: 900 } },
  setup(k) {
    const camp = k.spot('camp');
    k.settle(ME, 2, [['guild1', 6, -5, 1], ['guild2', -1, -7, 1], ['market', -7, 2, 1], ['forge', 1, 7, 1]]);
    k.settle(FOE, 2, [['guild1', -7, 1, 2], ['guild2', 1, 7, 2], ['guild3', 7, -5, 1], ['market', 6, 1, 1], ['forge', 0, -7, 1], ['tower', -6, 7, 1], ['tower', 6, 7, 1]]);
    // Des tours deux fois plus épaisses que les nôtres, dont quatre grandes à l'enceinte.
    setMod(k.w, FOE, 'buildingHp', 1, 'tower');
    for (const n of TOWERS) { const p = k.spot(n); k.cast(n, k.raise(FOE, 'tower', p.x, p.y, 2).id); }
    k.cast('cannon', k.raise(ME, 'unique', camp.x, camp.y).id);
    k.raise(ME, 'tower', camp.x + 4, camp.y + 4);
    // L'escouade attend déjà au camp, au pied du canon.
    k.enroll(ME, [['guild1', k.heroic ? 3 : 2, 4], ['guild2', 2, 4]], 1).forEach((u, i) => { const f = k.w.grid.nearestFree(camp.x - 4 + i, camp.y + 4) ?? camp; k.w.placeAt(u, f.x + 0.5, f.y + 0.5); });
    k.enroll(FOE, [['guild1', 3, 3], ['guild2', 2, 3], ['guild3', 1, 3]]);
    k.w.player(FOE).gold = k.heroic ? 1200 : 2600;
    k.w.player(FOE).research.push('potions', 'weapon1');
    k.w.player(ME).research.push('potions', 'weapon1', 'armor1');
    k.cast('foe', k.w.player(FOE).palace);
    k.markActor('palace', 'foe'); k.markActor('cannon', 'cannon');
    for (const n of ['tower1', 'tower2']) k.reveal(k.spot(n), 3);
  },
  rules: [
    rule(at(0), say('intro')),
    rule(counted('towers', 1), say('tower1')),
    // Les tours tombées, elle vide ses encriers sur le camp.
    rule(counted('towers', 4), (k) => { if (!k.w.player(FOE).alive) return; k.say('towers'); k.wave('rear', { ink_scribe: 2, ink_quill: 3, ink_blot: 5 }, { to: 'cannon' }); }),
    rule(gone('cannon'), (k) => k.fail('cannon')),
    rule((k) => !k.w.player(FOE).alive, (k) => { k.done('towers'); k.done('palace'); }),
  ],
  each(k) {
    // Tant que la forteresse tient, elle déborde : des bandes de plus en plus lourdes, tour à tour sur le canon et sur le palais.
    const turn = (k.tick - OOZE.from) / OOZE.every, n = Math.min(turn, 10);
    if (turn >= 0 && Number.isInteger(turn) && k.w.player(FOE).alive) k.wave('rear', { ink_blot: 4 + 2 * n, ink_quill: 1 + n, ink_scribe: Math.floor(n / 2) }, { to: turn % 2 === 0 && k.alive('cannon') ? 'cannon' : ME });
    if (k.tick % 5 !== 0) return;
    const down = TOWERS.filter((n) => !k.alive(n)).length, next = TOWERS.find((n) => k.alive(n));
    k.set('towers', down); k.have('towers', down);
    if (next) k.markActor('towers', next);
  },
};

// ───────────── m09 : l'emprunt ─────────────
export const m09: Mission = {
  gold: 1700,
  realms: [{ race: 'elf', team: 1, color: 2, level: 2, mood: 'balanced' }],
  goals: { grab: {}, bring: { hidden: true }, swift: { hold: true, limit: 720 }, polite: { hold: true } },
  setup(k) {
    k.settle(ME, 2, [['guild1', 6, -5, 1], ['guild2', -6, -5, 1], ['market', -7, 3, 1]]);
    k.settle(FOE, 2, [['guild1', -7, -2, 1], ['guild1', 2, -7, 1], ['guild2', 7, 4, 1], ['market', -2, 7, 1], ['tower', 4, 9, 1], ['tower', -9, 5, 1]]);
    k.enroll(ME, [['guild1', 2, 3], ['guild2', 2, 3]]);
    layQuill(k);
  },
  rules: [
    rule(at(0), say('intro')),
    rule(counted('alarms', 1), say('spotted')),
    rule(counted('grabs', 1), say('grabbed'), (k) => k.show('bring')),
    rule(counted('losses', 1), say('lost')),
    rule((k) => { const u = k.unit('thief'), h = k.w.palace(ME); return u !== undefined && h !== undefined && distToBuilding(u.x, u.y, h) < 2.4; }, (k) => { k.done('grab'); k.done('bring'); }),
  ],
  each(k) {
    carry(k);
    for (const e of k.news()) if (e.t === 'buildingDestroyed' && e.owner === FOE && e.killer === ME) k.fail('polite');
  },
};
