/** Acte II, Elfes : tenir, courir, briller. */
import { LAIRS, RULES, UNITS } from '../../content/index.ts';
import { openQuest } from '../../systems/quests.ts';
import { bCx, bCy } from '../../systems/stats.ts';
import { dist } from '../../systems/spatial.ts';
import { at, atLimit, counted, gone, rule, say, type Mission, type Rule } from '../mission.ts';
import type { Quest } from '../../types.ts';
import { ME, SEC, type Pack, type Stage } from '../stage.ts';

// ───────────── m04 : la forêt encerclée ─────────────
const HOLD = 600;
/** Seconde, lieu, bande. Une bande sur l'Arbre-Mère, une sur ce qui se trouve en chemin. */
const TIDE: readonly (readonly [number, 'east' | 'south' | 'well', Pack])[] = [
  [70, 'east', { ink_blot: 5 }],
  [140, 'south', { ink_blot: 5 }], [140, 'east', { ink_blot: 4 }],
  [205, 'east', { ink_blot: 6, ink_quill: 3 }],
  [265, 'south', { ink_blot: 7, ink_quill: 4 }],
  [330, 'east', { ink_blot: 8, ink_quill: 3 }], [330, 'south', { ink_blot: 7, ink_quill: 2 }],
  [400, 'well', { ink_scribe: 2, ink_blot: 5, ink_quill: 2 }],
  [455, 'east', { ink_blot: 9, ink_quill: 4 }], [455, 'south', { ink_blot: 7, ink_quill: 3, ink_scribe: 1 }],
  [535, 'east', { ink_blot: 11, ink_quill: 5, ink_scribe: 1 }], [535, 'south', { ink_blot: 10, ink_quill: 4 }], [535, 'well', { ink_blot: 5, ink_scribe: 1 }],
];
export const m04: Mission = {
  gold: 1500, realms: [],
  goals: { survive: { need: HOLD }, mother: { hold: true }, well: {}, houses: { hold: true } },
  setup(k) {
    const m = k.spot('mother');
    k.cast('mother', k.raise(ME, 'unique', m.x, m.y).id);
    k.settle(ME, 2, [['guild1', 6, -5, 1]]);
    k.enroll(ME, [['guild1', 2, 2]]);
    k.mapped('well');
    // Même durée à tous les réglages : ici, plus de temps serait plus dur.
    k.goal('survive').until = HOLD * SEC;
    k.markActor('mother', 'mother');
  },
  rules: [
    rule(at(0), say('intro')),
    ...TIDE.map(([s, from, pack], i): Rule => rule(at(s), (k) => { k.wave(from, pack, i % 2 === 1 ? { to: 'mother' } : {}); })),
    rule(at(140), say('wave2')),
    // Rature paraît : l'encre sort du côté que tout le monde croyait fermé.
    rule(at(400), say('scribe')),
    rule((k) => k.goal('survive').until - k.tick <= 60 * SEC, say('last')),
    rule(gone('well'), (k) => k.done('well')),
    rule(gone('mother'), (k) => k.fail('mother')),
    rule((k) => k.tick >= k.goal('survive').until, (k) => k.done('survive')),
  ],
  each(k) {
    if (k.tick % SEC === 0) k.gauge('survive', k.tick / SEC);
    for (const e of k.news()) if (e.t === 'buildingDestroyed' && e.owner === ME && e.type === 'elf_house') k.fail('houses');
  },
};

// ───────────── m05 : les cinq sceaux ─────────────
const SEALS = ['seal1', 'seal2', 'seal3', 'seal4', 'seal5'] as const;
type Seal = (typeof SEALS)[number];
const RIVAL = 1;
/** Les sceaux s'éveillent par paires, un près de chacun ; celui du milieu en dernier, et la Chouette avec lui. */
const DAWN: readonly (readonly [number, readonly Seal[], Pack])[] = [
  [150, ['seal1', 'seal4'], { mon_wolf: 2, mon_orc: 1 }],
  [410, ['seal2', 'seal5'], { mon_orc: 2, mon_bandit: 2 }],
  [650, ['seal3'], { leg_owl: 1, mon_wolf: 2 }],
];
function waken(k: Stage, n: Seal, guard: Pack): void {
  const p = k.spot(n), q = openQuest(k.w, { kind: 'altar', x: Math.round(p.x) - 1, y: Math.round(p.y) - 1, item: '', life: 0 });
  k.cast(n, q.target);
  k.post(n, guard);
  k.reveal(p, 4, 8);
}
/** Les Nains vont au sceau éveillé le plus proche de chez eux, le temps de finir leur bière. */
function steer(k: Stage): void {
  const h = k.w.palace(RIVAL);
  if (!h) return;
  const far = (n: Seal): number => { const p = k.spot(n); return dist(p.x, p.y, bCx(h), bCy(h)); };
  const n = SEALS.filter((o) => k.alive(o)).reduce<Seal | null>((a, o) => (a && far(a) <= far(o) ? a : o), null);
  if (n) { const p = k.spot(n); k.bounty(RIVAL, 'defend', p.x, p.y, 0, 150); }
}
/** Repère du joueur : le sceau où il est le plus avancé, sinon le plus proche ; en attendant, le prochain à s'éveiller. */
function markSeal(k: Stage): void {
  const h = k.w.palace(ME);
  if (!h) return;
  const want = (q: Quest): number => (q.score[ME] ?? 0) * 0.4 - dist(q.x, q.y, bCx(h), bCy(h));
  const q = k.w.s.quests.reduce<Quest | null>((a, o) => (a && want(a) >= want(o) ? a : o), null);
  const next = q ? undefined : SEALS.filter((n) => k.idOf(n) === 0).map((n) => k.spot(n)).sort((a, b) => dist(a.x, a.y, bCx(h), bCy(h)) - dist(b.x, b.y, bCx(h), bCy(h)))[0];
  k.mark('seals', q ?? next ?? null, q?.target ?? 0);
}
export const m05: Mission = {
  gold: 1600,
  realms: [{ race: 'dwarf', team: 1, color: 4, level: 2, mood: 'economic' }],
  goals: { seals: { need: 3, limit: 960 }, all_seals: { hold: true }, owl: { hidden: true } },
  setup(k) {
    for (const slot of [ME, RIVAL]) { const c = k.w.map.starts[slot]!; k.raise(slot, 'guild1', c.x + (slot === ME ? 6 : -6), c.y + 5); }
    const c = k.w.map.starts[ME]!;
    k.raise(ME, 'market', c.x - 6, c.y + 4);
    k.enroll(ME, [['guild1', 3, 2]]);
    k.enroll(RIVAL, [['guild1', 2, 1]]);
    k.w.player(RIVAL).gold = Math.round(k.w.player(RIVAL).gold * 0.85);
    for (const n of SEALS) k.reveal(k.spot(n), 4);
    markSeal(k);
  },
  rules: [
    rule(at(0), say('intro')),
    ...DAWN.map(([s, names, guard]): Rule => rule(at(s), (k) => { for (const n of names) waken(k, n, guard); })),
    rule((k) => k.idOf('seal3') !== 0, (k) => { k.cast('owl', k.w.s.units.find((u) => u.type === 'leg_owl')!.id); k.show('owl'); }),
    rule(counted('seals', 1), say('seal1')),
    rule(counted('rival', 1), (k) => { k.say('rival'); k.fail('all_seals'); }),
    rule(counted('rival', 3), (k) => k.fail('seals')),
    // Deux sceaux de rompus, son encrier se ferme : elle vide ce qui reste sur les deux royaumes.
    rule((k) => k.get('seals') + k.get('rival') >= 2, (k) => { k.say('taunt'); for (const slot of [ME, RIVAL]) if (k.w.player(slot).alive) k.wave('seal3', { ink_blot: 5, ink_quill: 2 }, { to: slot }); }),
  ],
  each(k) {
    for (const e of k.news()) {
      if (e.t === 'questEnded' && e.slot >= 0) { if (e.slot === ME) k.have('seals', k.add('seals')); else k.add('rival'); }
      // Abattue par les Nains, la Chouette ne rapporte rien.
      if (e.t === 'unitDied' && e.id === k.idOf('owl')) { if (e.killer === ME) k.done('owl'); else k.fail('owl'); }
    }
    if (k.tick % 300 === 0) steer(k);
    if (k.tick % 20 === 0) { markSeal(k); if (k.isOpen('owl')) k.markActor('owl', 'owl'); }
  },
};

// ───────────── m06 : le concours ─────────────
const GOAL = 120, INKWELL_FAME = 25;
/** Points : un monstre selon sa prime, une tanière selon son rang, une prime versée selon son or. */
const INK: Readonly<Record<string, number>> = { ink_blot: 0.8, ink_quill: 1.4, ink_scribe: 3 };
const prey = (type: string): number => INK[type] ?? (UNITS[type]?.role === 'monster' ? UNITS[type]!.bounty / 50 : 0);
const fame = (slot: number): string => `fame${slot}`;
function score(k: Stage): void {
  for (const e of k.news()) {
    if (e.t === 'unitDied' && e.killer >= 0 && e.owner < 0) k.add(fame(e.killer), prey(e.type));
    else if (e.t === 'buildingDestroyed' && e.killer >= 0 && e.owner < 0) k.add(fame(e.killer), e.type === 'lair_inkwell' ? INKWELL_FAME : (LAIRS[e.type]?.tier ?? 0) * 5);
    else if (e.t === 'flagDone' && e.paid > 0) k.add(fame(e.slot), e.paid / (RULES.flagStep * 2));
    else if (e.t === 'buildingDestroyed' && e.owner === ME) k.fail('spotless');
  }
}
const rivals = (k: Stage): number => Math.max(k.get('fame1'), k.get('fame2'));
export const m06: Mission = {
  gold: 1600,
  realms: [{ race: 'human', team: 1, color: 3, level: 2, mood: 'balanced' }, { race: 'dwarf', team: 2, color: 4, level: 2, mood: 'economic' }],
  banned: ['tower', 'sanctum'],
  goals: { fame: { need: GOAL }, spotless: { hold: true }, humble: { hold: true } },
  setup(k) {
    const c = k.w.map.starts[ME]!;
    for (const i of [0, 1, 2]) k.set(fame(i), 0);
    k.raise(ME, 'guild1', c.x + 6, c.y + 4);
    k.enroll(ME, [['guild1', 3, 1]]);
    // Les deux autres sont déjà à pied d'œuvre : le comité a rédigé le règlement, il s'est entraîné.
    for (const i of [1, 2]) { const h = k.w.map.starts[i]!; k.raise(i, 'guild1', h.x - 6, h.y - 4); k.enroll(i, [['guild1', 1, 1]]); }
    k.mark('fame', k.spot('trophy'));
  },
  rules: [
    rule(at(0), say('intro')),
    rule((k) => k.get('fame0') >= 15 && k.get('fame0') > rivals(k), say('lead')),
    rule((k) => rivals(k) >= k.get('fame0') + 12, say('behind')),
    // Elle raye le trophée : un Encrier s'ouvre au milieu de l'arène. Un fléau pour tous, une aubaine pour qui l'abat.
    rule((k) => Math.max(k.get('fame0'), rivals(k)) >= GOAL * 0.55 || atLimit(600)(k), (k) => {
      const p = k.spot('trophy');
      k.say('ink'); k.note('ink');
      k.cast('inkwell', k.place('lair_inkwell', p.x, p.y, 3).id);
      k.reveal(p, 5, 8);
    }),
    rule((k) => rivals(k) >= GOAL, (k) => k.fail('fame')),
  ],
  each(k) {
    score(k);
    k.have('fame', k.get('fame0'));
    if ((k.w.palace(ME)?.level ?? 1) > 1) k.fail('humble');
    // L'encre vise surtout celui qui mène, et ne laisse jamais le concours sans gibier.
    const t = k.since('ink');
    if (t >= 0 && t % (75 * SEC) === 0) {
      for (const p of k.w.s.players) if (p.alive) k.wave('trophy', k.get(fame(p.slot)) >= Math.max(k.get('fame0'), rivals(k)) ? { ink_blot: 5, ink_quill: 2 } : { ink_blot: 3, ink_quill: 1 }, { to: p.slot });
    }
  },
};
