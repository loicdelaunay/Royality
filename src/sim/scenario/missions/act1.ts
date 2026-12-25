/** Acte I, Humains : apprendre à régner. */
import { dist } from '../../systems/spatial.ts';
import { sendNpc, spawnNpc, stopNpc } from '../../systems/npc.ts';
import { setMod } from '../../systems/tune.ts';
import { at, gone, heroes, near, rule, say, type Mission } from '../mission.ts';
import { ME, SEC, type Stage } from '../stage.ts';

// ───────────── m01 : la première prime ─────────────
/** Deux jaillissements : les premières taches, puis une plume qui en ramène d'autres. */
const SPURTS = [{ ink_blot: 3 }, { ink_blot: 2, ink_quill: 1 }] as const, BLOTS = 6;
export const m01: Mission = {
  gold: 1100, realms: [],
  banned: ['guild3', 'guild4', 'market', 'forge', 'post', 'tower', 'sanctum', 'unique', 'edict'],
  goals: { guild: {}, recruit: { need: 2, hidden: true }, burrow: { need: 1 + BLOTS, hidden: true }, no_loss: { hold: true }, quick: { hold: true, limit: 420 } },
  setup(k) {
    k.mapped('burrow');
    k.reveal(k.spot('burrow'), 3.5);
  },
  rules: [
    rule(at(0), say('intro')),
    rule((k) => ['guild1', 'guild2'].some((r) => k.count(r as 'guild1' | 'guild2') > 0), (k) => { k.done('guild'); k.say('guild'); k.show('recruit'); }),
    rule((k) => k.isDone('guild') && k.isDone('recruit'), (k) => { k.say('flag'); k.show('burrow'); k.markActor('burrow', 'burrow'); }),
    // La surprise : le terrier s'écroule, et l'encre en sort.
    rule((k) => gone('burrow')(k) && k.isOpen('burrow'), (k) => { k.say('blot'); k.note('blot'); k.wave('burrow', SPURTS[0], { tag: 'spurt0', exact: true }); k.mark('burrow', k.spot('burrow')); }),
    rule((k) => k.since('blot') >= 8 * SEC && k.left('spurt0') === 0, (k) => { k.wave('burrow', SPURTS[1], { tag: 'spurt1', exact: true }); }),
  ],
  each(k) {
    if (k.isOpen('recruit')) k.have('recruit', k.heroes().length);
    const out = k.get('spurt1.a') > 0 ? 3 : 0;
    if (k.since('blot') >= 0) k.have('burrow', 1 + 3 - k.left('spurt0') + out - k.left('spurt1'));
    if (k.w.player(ME).stats.heroesLost > 0) k.fail('no_loss');
  },
};

// ───────────── m02 : l'escorte ─────────────
const STOPS = ['stone1', 'stone2', 'stone3', 'chancery'] as const;
/** Le notaire tamponne chaque borne, posément. */
const STAMP = 25 * SEC;
/** « Pas un pas sans escorte » : il ne marche que si un héros est à portée de voix. */
const ESCORT = 10;
/** Entre deux alertes, il se remet : seule une vraie négligence le tue. */
const MEND_EVERY = 10;
function walk(k: Stage): void {
  const u = k.unit('notary'), v = k.s.vars;
  if (!u) { k.fail('notary'); return; }
  if (u.hp < u.maxHp * 0.5) k.fail('unhurt');
  if (k.tick % MEND_EVERY === 0 && u.hp < u.maxHp && k.tick - u.hurtAt > 50) u.hp = Math.min(u.maxHp, u.hp + 5);
  const i = k.get('stop'), goal = STOPS[i];
  if (k.since('depart') < 0 || !goal) return;
  const p = k.spot(goal), wait = k.get('stamp');
  if (wait > 0) {
    if (k.tick < wait) return;
    k.set('stamp', 0); k.set('stop', i + 1);
    return;
  }
  // Arrivé à une borne : il s'arrête, tamponne, puis vise la suivante.
  if (dist(u.x, u.y, p.x, p.y) <= 1.6) { k.set('stamp', k.tick + STAMP); k.note(goal); k.have('escort', i + 1); stopNpc(v, u.id); return; }
  if (k.tick % 5 !== 0) return;
  if (k.heroes().some((h) => h.inside === 0 && dist(h.x, h.y, u.x, u.y) <= ESCORT)) sendNpc(v, u.id, p.x, p.y); else stopNpc(v, u.id);
}
/** Embuscade des deux côtés de la route, puis droit sur le dossier. */
const ambush = (a: string, b: string, one: Readonly<Record<string, number>>, two: Readonly<Record<string, number>>) => (k: Stage): void => { k.wave(a, one); k.wave(b, two); };
export const m02: Mission = {
  gold: 1500, realms: [],
  banned: ['guild4', 'forge', 'post', 'sanctum', 'unique', 'edict'],
  goals: { escort: { need: STOPS.length }, notary: { hold: true }, lairs: { need: 3 }, unhurt: { hold: true } },
  setup(k) {
    for (const n of ['den', 'camp', 'hole']) k.mapped(n);
    const home = k.w.map.starts[0]!, end = k.spot('chancery');
    k.raise(ME, 'guild1', home.x + 6, home.y - 5);
    k.enroll(ME, [['guild1', 2, 1]]);
    const u = spawnNpc(k.w, 'npc_notary', home.x + 7, home.y);
    u.maxHp = u.hp = 360;
    k.cast('notary', u.id);
    // La chancellerie : une auberge, deux tours. Les héros s'y reposent, le dossier y sera en sûreté.
    k.cast('chancery', k.raise(ME, 'inn', end.x + 1, end.y - 1).id);
    k.raise(ME, 'tower', end.x - 4, end.y + 1);
    k.mark('escort', end);
    k.markActor('notary', 'notary');
    k.reveal(end, 8);
  },
  rules: [
    rule(at(0), say('intro')),
    // Pas de départ sans quatre héros ; au-delà de cinq minutes, son agenda ne peut plus attendre.
    rule((k) => at(150)(k) && (heroes(4)(k) || at(300)(k)), (k) => { k.note('depart'); k.say('depart'); }),
    rule(near('notary', 'stone1', 2), ambush('ambushA1', 'ambushA2', { mon_goblin: 2 }, { mon_goblin: 1 }), say('ambush1')),
    rule(near('notary', 'stone2', 2), ambush('ambushB1', 'ambushB2', { mon_goblin: 2 }, { ink_blot: 3 }), say('ambush2')),
    rule(near('notary', 'stone3', 2), ambush('ambushC1', 'ambushC2', { ink_blot: 2 }, { ink_blot: 2, ink_quill: 1 })),
    // Dernière surprise : l'encre l'attend devant la porte.
    rule((k) => k.since('stone3') >= STAMP + 5 * SEC, (k) => { k.wave('chancery', { ink_blot: 3, ink_quill: 2 }); }),
  ],
  each(k) {
    walk(k);
    if (k.tick % 5 === 0) { k.sic('notary', 8.5); if (k.alive('notary')) k.markActor('notary', 'notary'); }
    k.gauge('lairs', ['den', 'camp', 'hole'].filter((n) => !k.alive(n)).length);
    if (k.goal('lairs').have >= 3) k.done('lairs');
  },
};

// ───────────── m03 : le malentendu ─────────────
export const m03: Mission = {
  gold: 1700,
  realms: [{ race: 'undead', team: 1, color: 2, level: 1, mood: 'balanced' }],
  banned: ['guild4', 'sanctum', 'unique'],
  goals: { palace: {}, veteran: { need: 5 }, knight: { hidden: true } },
  setup(k) {
    const home = k.w.map.starts[0]!;
    k.raise(ME, 'guild1', home.x + 6, home.y + 4);
    k.enroll(ME, [['guild1', k.heroic ? 3 : 2, k.heroic ? 2 : 1]]);
    k.w.player(1).gold = k.heroic ? 500 : 1100;
    // Huit cents ans de service, la main un peu lourde mais lente : il doit effrayer, pas achever un palais à lui seul.
    setMod(k.w, -1, 'dmg', -0.2, 'leg_knight');
    k.cast('foe', k.w.player(1).palace);
    k.markActor('palace', 'foe');
    k.reveal(k.spot('foe'), 3);
  },
  rules: [
    rule(at(0), say('intro')),
    rule(at(360), (k) => {
      const p = k.spot('barrow');
      k.say('knight'); k.wave('barrow', { leg_knight: 1 }, { to: ME, tag: 'knight' });
      k.cast('knight', k.get('knight.a')); k.show('knight'); k.reveal(p, 4, 8);
      const u = k.unit('knight')!;
      u.maxHp = Math.round(u.maxHp * 0.65); u.hp = u.maxHp;
    }),
    rule(gone('knight'), (k) => { k.done('knight'); k.say('knight_falls'); k.gift(ME, 250); }),
    rule((k) => !k.w.player(1).alive, (k) => { k.done('palace'); }),
  ],
  each(k) {
    k.have('veteran', k.topLevel());
    if (k.isOpen('knight')) k.markActor('knight', 'knight');
  },
};
