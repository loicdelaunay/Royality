/**
 * Édits : chacun est estimé en or, d'après le royaume réel (ce qu'il gagne, qui il emploie, ce qu'il perd), puis pondéré par le
 * tempérament et par un goût personnel tiré une fois par partie. Il est proclamé quand il rapporte plus que les autres dépenses.
 */
import { BUILDINGS, DOCTRINES, DOCTRINES_BY_RACE, RULES, UNITS } from '../sim/content/index.ts';
import type { DoctrineBranch, DoctrineDef, Mod } from '../sim/types.ts';
import type { Wish } from './steward.ts';
import { done, type Realm } from './realm.ts';

/** Minutes sur lesquelles un édit doit se rembourser. */
const HORIZON = 8;
/** Ce que le royaume gagne et emploie en ce moment ; or par minute, or investi. */
interface Books {
  /** Revenus imposables par rôle, et tout ce qui n'y figure pas : forêts, caravanes. */
  by: Map<string, number>; taxed: number; direct: number;
  /** Valeur de la troupe par classe : prix, niveaux, équipement. */
  troops: Map<string, number>; army: number;
  walls: number; towers: number; kills: number; losses: number; spells: number;
}
function open(r: Realm): Books {
  const b: Books = { by: new Map(), taxed: 0, direct: 0, troops: new Map(), army: 0, walls: 0, towers: 0, kills: 0, losses: 0, spells: 0 }, min = Math.max(3, r.tick / 600), st = r.me.stats;
  let palace = 0;
  for (const o of r.mine) {
    const d = BUILDINGS[o.type]!, n = done(o) ? (d.income?.[o.level - 1] ?? 0) * (d.role === 'post' && r.me.race === 'dwarf' ? RULES.dwarfPostMultiplier : 1) : 0;
    b.by.set(d.role, (b.by.get(d.role) ?? 0) + n);
    if (d.role === 'palace') palace += n; else b.taxed += n;
    b.walls += d.cost;
    if (d.attack && d.role !== 'palace') b.towers += d.cost;
  }
  const race = r.me.race, tax = race === 'human' ? RULES.humanTaxBonus : 1;
  b.direct = race === 'human' || race === 'elf' ? Math.max(race === 'human' ? 70 : 0, r.sim.incomePerMinute(r.slot) - b.taxed * tax * r.sim.realmMod(r.slot, 'tax') - palace) : 0;
  for (const u of r.heroes) {
    const h = u.hero!, v = (UNITS[u.type]!.cost ?? 300) * (1 + 0.16 * (h.level - 1)) + (h.weapon + h.armor) * 110;
    b.troops.set(u.type, (b.troops.get(u.type) ?? 0) + v); b.army += v;
  }
  b.kills = st.unitsKilled / min; b.losses = st.heroesLost / min;
  // Un royaume qui a son sanctuaire lancera davantage de sorts qu'il ne l'a fait jusqu'ici.
  b.spells = Math.min(260, (st.spellsCast / min) * 200 + (r.ready('sanctum') ? 60 : 15)) * (r.prof.magic >= 2 ? 1 : 0.3);
  return b;
}
/** Or que rapporte un modificateur sur l'horizon choisi. */
function worth(r: Realm, b: Books, m: Mod): number {
  const H = HORIZON, v = m.v;
  // La troupe visée, et celle qui s'y ajoutera.
  const troop = (m.who ? m.who.reduce((n, t) => n + (UNITS[t] ? 350 + (b.troops.get(t) ?? 0) : 0), 0) : b.army) * 1.3, share = m.who ? Math.min(1, troop / (b.army * 1.3 + 700)) : 1;
  switch (m.k) {
    case 'tax': return b.taxed * v * H;
    case 'income': return (m.who ? m.who.reduce((n, k) => n + (b.by.get(k) ?? 0), 0) : b.taxed + (b.by.get('palace') ?? 0)) * v * H;
    case 'caravan': case 'forest': return b.direct * v * H;
    case 'soul': return (b.kills + b.losses) * RULES.soulGold * (r.ready('unique') ? RULES.soulWellBonus : 1) * v * H;
    case 'goldPerMinute': return v * H;
    case 'shopPrice': return r.heroes.length * 14 * -v * H;
    case 'buildCost': return 190 * -v * H;
    case 'buildTime': return 60 * -v * H;
    case 'recruitCost': return 330 * share * -v * H;
    case 'recruitTime': return 60 * share * -v * H;
    case 'houses': return 26 * v * H;
    case 'collectors': return 40 * v * H;
    case 'grow': return 45 * v * H;
    case 'hp': case 'dmg': case 'haste': return troop * v * 0.95;
    case 'armor': return troop * v * 0.05;
    case 'resist': return troop * v * 0.025;
    case 'speed': return troop * v * 0.8;
    case 'range': return troop * v * 0.09;
    case 'vsBuilding': return troop * v * 0.3;
    case 'lifesteal': return troop * v * 1.7;
    case 'regen': return troop * v * 0.09;
    case 'xp': return troop * v * 0.35;
    case 'flagPull': return troop * v * 0.25;
    case 'ability': return troop * 0.32;
    case 'startLevel': return troop * v * 0.12;
    case 'capacity': return 90 * v * H;
    case 'heroGold': return b.kills * 20 * v * H;
    case 'guards': return 180 * v;
    case 'towerDmg': return b.towers * v * 0.9;
    case 'towerRange': return b.towers * v * 0.12;
    case 'buildingHp': return b.walls * v * 0.18;
    case 'repair': return b.walls * v * 0.05;
    case 'spellCost': return b.spells * -v * H * 1.6;
    case 'spellCooldown': return b.spells * -v * H * 0.9;
    case 'spellPower': return b.spells * v * H * 1.1;
    case 'spellRadius': return b.spells * v * H * 0.35;
    case 'summonTime': return (b.troops.get('undead_necromancer') ?? 0) * v * 0.3 + b.spells * v * H * 0.3;
    case 'resCost': return b.losses * 230 * -v * H;
    case 'resTime': return b.losses * 60 * -v * H;
    case 'raise': return b.kills * 45 * v * H;
  }
}
const value = (r: Realm, b: Books, d: DoctrineDef): number => d.mods.reduce((n, m) => n + worth(r, b, m), 0);

const MOOD: Record<string, Record<DoctrineBranch, number>> = {
  aggressive: { wealth: 0.75, war: 1.4, lore: 0.95 }, balanced: { wealth: 1, war: 1, lore: 1 }, economic: { wealth: 1.4, war: 0.75, lore: 1.05 },
};
/** Nombre 0..1 propre à cette partie, ce royaume et cet édit : le goût du souverain, le même du début à la fin. */
function whim(r: Realm, d: DoctrineDef): number {
  let h = (Math.imul(r.state.config.seed | 0, 0x9e3779b1) ^ Math.imul(r.slot + 1, 0x85ebca6b)) >>> 0;
  for (let i = 0; i < d.id.length; i++) h = Math.imul(h ^ d.id.charCodeAt(i), 0x01000193) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}
/** Classes que les édits déjà proclamés favorisent : autant en recruter davantage. */
export function favourites(r: Realm): ReadonlySet<string> {
  const out = new Set<string>();
  for (const id of r.me.doctrines) for (const m of DOCTRINES[id]!.mods) for (const t of m.who ?? []) if (UNITS[t]) out.add(t);
  return out;
}
/** Équilibrage : ce que l'estimation ne voit pas (synergies, moment où l'édit sert vraiment). */
const TRIM: Readonly<Record<string, number>> = {
  human_wealth1: 0.75, human_war1: 0.78, human_wealth2a: 1.2, human_war2b: 1.4, human_lore2b: 2.3, human_lore3: 4.5,
  elf_wealth2a: 1.5, elf_war2b: 2.9, elf_lore2a: 1.4, elf_lore3: 8,
  dwarf_wealth1: 0.62, dwarf_wealth2a: 1.3, dwarf_wealth2b: 1.4, dwarf_war2b: 1.6, dwarf_lore2b: 1.6, dwarf_war3: 7, dwarf_lore3: 4,
  undead_wealth2b: 1.8, undead_wealth3: 2.4, undead_lore2a: 2.1, undead_lore3: 2,
};

/** Intérêt d'un édit : 1 = il se rembourse tout juste. */
export function appeal(r: Realm, b: Books, d: DoctrineDef): number {
  const { whims } = r.prof;
  let v = value(r, b, d);
  // Ouvrir une branche vaut aussi par ce qu'elle promet, si le palais y donne déjà accès.
  if (d.row < 3 && r.palace.level > d.row) {
    let next = 0;
    for (const o of DOCTRINES_BY_RACE[d.race]) if (o.branch === d.branch && o.row === d.row + 1) next = Math.max(next, value(r, b, o) - o.cost * 0.5);
    v += next * 0.4;
  }
  const t = whim(r, d) * 2 - 1;
  return (v / d.cost) * MOOD[r.me.bot!.temperament]![d.branch] * (TRIM[d.id] ?? 1) * (t >= 0 ? 1 + (whims - 1) * t : 1 / (1 + (1 - whims) * t));
}
/** Logarithme en base 2, en ligne brisée : celui de Math n'est pas garanti identique d'un appareil à l'autre. */
function octaves(x: number): number {
  let n = 0;
  while (x >= 2) { x /= 2; n++; }
  while (x < 1) { x *= 2; n--; }
  return n + x - 1;
}
/** L'édit que ce souverain voudrait proclamer maintenant, rangé parmi ses autres envies. */
export function decrees(r: Realm, list: Wish[]): void {
  const { prof, me, w } = r;
  if (me.edict || me.doctrines.length >= prof.edicts || r.tick < prof.edictFrom) return;
  let best: DoctrineDef | null = null, score = 0;
  const b = open(r);
  for (const d of DOCTRINES_BY_RACE[me.race]) {
    const v = r.sim.canEdict(r.slot, d.id);
    if (!v.ok && v.reason !== 'gold') continue;
    const s = appeal(r, b, d);
    if (s > score) { score = s; best = d; }
  }
  if (!best) return;
  const { id, cost, row } = best;
  // Un sommet ne se prend qu'une fois : une fois à portée, on ne le laisse pas traîner.
  const s = w.edict + 16 * octaves(Math.max(0.1, score)) + (row - 1) * w.edictRow;
  list.push({ s: Math.min(w.hoard + 4, s), cost, make: () => ({ t: 'edict', id }) });
}
/** Le palais brûle, la troupe est fauchée et le trésor vide : l'or d'un édit à peine commencé paiera plutôt des recrues. */
export function repeal(r: Realm): void {
  const e = r.me.edict;
  if (!e || !r.prof.tactics || r.gold > 200 || r.heroes.length > 3 || e.ticksLeft < e.ticksTotal * 0.6) return;
  r.order({ t: 'edictCancel' }, -e.paid);
}
