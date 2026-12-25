/** Légendes : objectifs disputés, objets à terre, objets à confier, quête personnelle. Tout ce qui est lu ici est annoncé à tous les joueurs. */
import { ITEMS, RULES, UNITS } from '../sim/content/index.ts';
import { monsterGrowth } from '../sim/systems/stats.ts';
import type { EntityId, Flag, ItemId, Quest, RoyalQuestKind, Unit, UnitDef } from '../sim/types.ts';
import { shun, shunned } from './memory.ts';
import { dist, strength, unitDef, type Realm } from './realm.ts';

export function defStrength(d: UnitDef): number {
  const a = d.attack;
  return a ? Math.sqrt((((a.min + a.max) * 5) / a.cooldown) * d.hp * (1 + 0.06 * d.armor)) * (a.range > 2 ? 1.2 : 1) : 0;
}
const step = (gold: number, min: number, max: number): number => Math.max(min, Math.min(max, Math.floor(gold / RULES.flagStep) * RULES.flagStep));
const removed = (r: Realm, f: Flag): boolean => r.out.some((c) => c.t === 'flagRemove' && c.id === f.id);
function lift(r: Realm, f: Flag): void { if (!removed(r, f)) r.order({ t: 'flagRemove', id: f.id }, -f.gold); }

// ───────────── Quête personnelle ─────────────
/** La quête du royaume, si elle est assez avancée pour qu'on s'en donne la peine. */
export function errand(r: Realm): RoyalQuestKind | null {
  const q = r.me.royalQuest, p = q && r.prof.quests > 0 ? r.sim.royalProgress(r.slot) : null;
  if (!q || !p) return null;
  return p.need - p.have <= (q.kind === 'posts' || q.kind === 'raze' || q.kind === 'mentor' ? 2 : p.need * 0.5) ? q.kind : null;
}

// ───────────── Objectifs disputés ─────────────
/** Ce drapeau sert-il un objectif disputé en cours ? Les autres services n'y touchent pas. */
export const questing = (r: Realm, f: Flag): boolean => r.state.quests.some((q) => f.target === q.target || (f.target === 0 && dist(f.x, f.y, q.x, q.y) < 5));

/** Force qu'il faudra sur place : les gardiens, puis ce que les rivaux y enverront sans doute. */
function hardship(r: Realm, q: Quest): number {
  const grow = monsterGrowth(r.tick), beast = r.sim.unit(q.target);
  let n = q.kind === 'altar' ? 50 : q.kind === 'chest' ? 190 * grow : defStrength(beast ? unitDef(beast) : UNITS['leg_knight']!) * 1.25 * grow, seen = 0, most = 0;
  for (const u of r.foes) if (u.hero && dist(u.x, u.y, q.x, q.y) < 12) seen += strength(u);
  for (const foe of r.enemies()) most = Math.max(most, r.might(foe));
  n += Math.max(seen, most * (q.kind === 'altar' ? 0.35 : 0.25));
  return n;
}
/** Un objectif disputé vaut une prime quand on a de bonnes chances ; `busy` = notre royaume brûle. */
export function contest(r: Realm, busy: boolean): void {
  const { prof, mem, tick } = r, q = r.state.quests.find((o) => o.item !== '');
  strikeCamps(r);
  if (mem.quest && mem.quest.id !== q?.id) mem.quest = null;
  if (!q || prof.quests === 0) return;
  const mine = r.flags.filter((f) => questing(r, f)), army = r.army(), key = `q${q.id}`;
  if (mem.quest) {
    // La troupe a fondu, ou le palais est menacé : aucun trésor ne vaut un royaume.
    if (busy || r.mem.war || army < mem.quest.force * 0.5) { for (const f of mine) lift(r, f); mem.quest = null; shun(mem, key, tick + (busy ? 300 : 4000)); return; }
    press(r, q, mine);
    return;
  }
  if (busy || mem.war || shunned(mem, key) || r.heroes.length < 3 || r.gold < RULES.flagMin + 50) return;
  const near = r.heroes.length ? Math.min(...r.heroes.map((u) => dist(u.x, u.y, q.x, q.y))) : 99, left = q.until > 0 ? q.until - tick : 9999;
  if (near * 7 + (q.kind === 'altar' ? RULES.altarTicks : 250) > left || army < hardship(r, q) * prof.quests) return;
  mem.quest = { id: q.id, force: army, since: tick };
  press(r, q, mine);
}
/** Pose puis entretient la prime : on approche à couvert de la brume, on se rassemble, on frappe. */
function press(r: Realm, q: Quest, mine: Flag[]): void {
  const { prof, mem, tick } = r, beast = r.sim.unit(q.target), known = r.sight(q.x, q.y);
  const strike = q.kind !== 'altar' && (beast ? r.sight(beast.x, beast.y) === 2 : known > 0);
  const kind = strike ? 'attack' : q.kind === 'altar' && known > 0 ? 'defend' : known === 0 ? 'explore' : 'defend', target = strike || kind === 'defend' && q.kind === 'altar' ? q.target : 0;
  const f = mine.find((o) => o.kind === kind && o.target === target), purse = step(r.gold * prof.bounty * 0.6 + (errand(r) === 'bounties' ? 100 : 0), RULES.flagMin, prof.coax ? 200 : 100);
  if (!f) {
    if (r.gold < purse + 50) return;
    for (const o of mine) if (o.kind !== kind && kind === 'attack') lift(r, o);
    const x = strike && beast ? beast.x : q.x, y = strike && beast ? beast.y : q.y;
    r.order({ t: 'flag', kind, x, y, target, gold: purse }, purse);
    if (target === 0 && kind === 'defend') mem.camps.push([x, y]);
    return;
  }
  const sworn = r.heroes.reduce((n, u) => n + (u.target === f.id || dist(u.x, u.y, q.x, q.y) < 8 ? 1 : 0), 0);
  if (prof.coax && sworn < Math.min(4, r.heroes.length * 0.5) && tick - f.bornAt > 100 && f.gold < 350 && r.gold > 200 && (tick - f.bornAt) % 150 < prof.reflex * 12) r.order({ t: 'flagAdd', id: f.id, gold: 50 }, 50);
}

// ───────────── Objets à terre ─────────────
/** Un objet traîne : on envoie du monde le ramasser, ou tenir la place le temps que l'un des nôtres arrive. */
export function salvage(r: Realm, busy: boolean): void {
  if (!r.prof.tactics || busy) return;
  for (const d of r.state.drops) {
    if (!ITEMS[d.item] || (d.last !== r.slot && r.sight(d.x, d.y) !== 2) || r.sight(d.x, d.y) === 0) continue;
    if (r.flags.some((f) => f.kind === 'defend' && dist(f.x, f.y, d.x, d.y) < 5) || r.gold < 150) continue;
    let foes = 0, help = 0, fetch = false;
    for (const u of [...r.foes, ...r.beasts]) if (dist(u.x, u.y, d.x, d.y) < 9) foes += strength(u);
    for (const u of r.heroes) { if (r.fit(u) && dist(u.x, u.y, d.x, d.y) < 45) help += strength(u); if (u.target === d.id) fetch = true; }
    if ((fetch && foes < help * 0.4) || foes > help * 0.9 || help === 0) continue;
    r.order({ t: 'flag', kind: 'defend', x: d.x, y: d.y, target: 0, gold: 100 }, 100);
    r.mem.camps.push([d.x, d.y]);
    return;
  }
}
/** Nos campements dont la raison d'être a disparu : l'or restant rentre au trésor. */
function strikeCamps(r: Realm): void {
  const { mem, state } = r;
  mem.camps = mem.camps.filter(([x, y]) => {
    const f = r.flags.find((o) => o.kind === 'defend' && o.target === 0 && dist(o.x, o.y, x, y) < 1);
    if (!f) return false;
    if (state.quests.some((q) => dist(q.x, q.y, x, y) < 5) || state.drops.some((d) => dist(d.x, d.y, x, y) < 2)) return true;
    lift(r, f);
    return false;
  });
}

// ───────────── À qui le confier ? ─────────────
interface Traits { power: number; tank: number; melee: number; ranged: number; siege: number; care: number; brave: number; wary: number; level: number }
/** Ce que chaque objet demande à son porteur. */
const SUITS: Readonly<Record<ItemId, Partial<Traits>>> = {
  crown_storm: { power: 1, ranged: 0.5, level: 0.3 },
  phoenix_feather: { power: 0.8, level: 1, melee: 0.4, brave: 0.3 },
  titan_hammer: { siege: 1.4, tank: 0.5, brave: 0.3 },
  league_boots: { melee: 0.9, power: 0.8, brave: 0.4 },
  mirror_shield: { care: 0.9, tank: 0.8, level: 0.2 },
  spiral_tome: { ranged: 0.8, wary: 0.4, level: 0.3 },
  still_hourglass: { tank: 0.8, melee: 0.6, brave: 0.4 },
  dragon_egg: { ranged: 0.6, power: 0.4, wary: 0.4 },
  lost_banner: { tank: 0.9, brave: 0.4, care: 0.3 },
  golden_goose: { wary: 1.2, ranged: 0.5, care: 0.5, tank: 0.2 },
  vampire_fang: { melee: 1, power: 1, brave: 0.3 },
  avalanche_horn: { tank: 0.8, melee: 0.4, brave: 0.5 },
};
const CARERS: ReadonlySet<string> = new Set(['human_cleric', 'elf_druid', 'dwarf_priest', 'elf_bard']);
function traitsOf(u: Unit, top: number, stout: number, high: number): Traits {
  const d = unitDef(u), a = d.attack!, h = u.hero!, far = a.range > 2;
  return {
    power: strength(u) / top, tank: (u.maxHp * (1 + 0.06 * (d.armor + h.armor * 3))) / stout, melee: far ? 0 : 1, ranged: far ? 1 : 0, siege: (a.vsBuilding ?? 0.5) / 1.4,
    care: CARERS.has(u.type) ? 1 : 0, brave: h.courage / 100, wary: 1 - h.courage / 100, level: h.level / high,
  };
}
/** Le héros à qui cet objet ira le mieux ; 0 = personne pour l'instant. */
export function bearer(r: Realm, item: ItemId): EntityId {
  // Un seul objet par héros : quand tous sont servis, le reste attend au trésor.
  const able = r.heroes.filter((u) => u.hero!.item === null && u.hp > u.maxHp * 0.35);
  if (able.length === 0) return 0;
  const most = (f: (u: Unit) => number): number => Math.max(1, ...r.heroes.map(f));
  const top = most(strength), high = most((u) => u.hero!.level), stout = most((u) => u.maxHp * (1 + 0.06 * (unitDef(u).armor + u.hero!.armor * 3)));
  const want: Partial<Traits> = r.prof.discerning ? SUITS[item] ?? { power: 1 } : { level: 1 };
  let best = 0, score = -1;
  for (const u of able) {
    const t = traitsOf(u, top, stout, high);
    let s = (0.3 * u.hp) / u.maxHp + 0.35 * t.level;
    for (const k of Object.keys(want) as (keyof Traits)[]) s += want[k]! * t[k];
    if (s > score) { score = s; best = u.id; }
  }
  return best;
}
export function entrust(r: Realm): void {
  const item = r.me.relics.find((i) => ITEMS[i]);
  if (!item) return;
  const hero = bearer(r, item);
  if (hero !== 0 && r.sim.canGive(r.slot, item, hero).ok) r.order({ t: 'giveItem', item, hero });
}
