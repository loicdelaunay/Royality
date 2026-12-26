/** Verdicts : mêmes fonctions pour l'interface, les bots et la validation des ordres. */
import type { Verdict } from '../api.ts';
import { BUILDINGS, DOCTRINES, RESEARCH, RULES, SPELLS, UNITS } from '../content/index.ts';
import type { Building, BuildingTypeId, Command, DeadHero, EntityId, Flag, RejectReason, ResearchId, Slot, SpellId, Unit } from '../types.ts';
import { buildingIncome, forestIncome, repairable, roomOf } from './kingdom.ts';
import { realmMod, sheetOf } from './mods.ts';
import { solid } from './npc.ts';
import { dist } from './spatial.ts';
import { corpsesNear, spellDef, spellRadius } from './spells.ts';
import { bDef, bMaxHp, buildingStrength, done, strength } from './stats.ts';
import type { World } from './world.ts';

const OK: Verdict = { ok: true };
export const no = (reason: RejectReason, detail?: string): Verdict => (detail === undefined ? { ok: false, reason } : { ok: false, reason, detail });
const own = <T>(o: Record<string, T>, k: string): T | undefined => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);

export const palaceLevel = (w: World, slot: Slot): number => w.palace(slot)?.level ?? 0;
export function sanctumLevel(w: World, slot: Slot): number {
  let lv = 0;
  for (const b of w.s.buildings) if (b.owner === slot && done(b) && bDef(b).role === 'sanctum') lv = Math.max(lv, b.level);
  return lv;
}

// ───────────── Prix ─────────────
export type Goods = 'build' | 'upgrade' | 'recruit' | 'spell';
/** Prix réel, édits compris : c'est lui que l'on affiche, que l'on vérifie et que l'on paie. */
export function priceOf(w: World, slot: Slot, what: Goods, id: string, level = 1): number {
  if (what === 'spell') return Math.round((own(SPELLS, id)?.cost ?? 0) * realmMod(w, slot, 'spellCost', id));
  if (what === 'recruit') return Math.round((own(UNITS, id)?.cost ?? 0) * realmMod(w, slot, 'recruitCost', id));
  const d = own(BUILDINGS, id);
  return d ? Math.round((what === 'build' ? d.cost : d.upgrades[level - 1]?.cost ?? 0) * realmMod(w, slot, 'buildCost', d.role)) : 0;
}
/**
 * Interdit par la mission ? `banned` contient des rôles ('tower'), des types ('human_mage'), des sorts, ou 'edict' pour tout l'arbre ;
 * précédé de « 0: », l'interdit ne vise que ce royaume.
 */
export function banned(w: World, slot: Slot, ...names: string[]): boolean {
  const list = w.s.scenario?.banned;
  return list !== undefined && list.length > 0 && names.some((n) => list.includes(n) || list.includes(`${slot}:${n}`));
}

export function canBuild(w: World, slot: Slot, type: BuildingTypeId): Verdict {
  const p = w.player(slot), d = own(BUILDINGS, type);
  if (!p.alive || !d || !d.playerBuilt || d.race !== p.race) return no('invalid');
  if (banned(w, slot, type, d.role)) return no('invalid', 'banned');
  if (palaceLevel(w, slot) < d.palace) return no('requirement', `palace${d.palace}`);
  if (d.summit && !p.doctrines.some((id) => DOCTRINES[id]?.row === 3)) return no('requirement', 'summit');
  if (d.limit > 0) {
    let n = 0;
    for (const b of w.s.buildings) if (b.owner === slot && b.type === type && b.hp > 0) n++;
    if (n >= d.limit) return no('limit');
  }
  return p.gold < priceOf(w, slot, 'build', type) ? no('gold') : OK;
}

function mine(w: World, slot: Slot, id: EntityId): Building | null {
  const b = w.buildings.get(id);
  return b && b.owner === slot && w.player(slot).alive ? b : null;
}

export function canUpgrade(w: World, slot: Slot, id: EntityId): Verdict {
  const b = mine(w, slot, id);
  if (!b) return no('invalid');
  if (!done(b)) return no('requirement', 'unfinished');
  const up = bDef(b).upgrades[b.level - 1];
  if (!up) return no('limit');
  if (b.queue.some((q) => q.kind === 'upgrade')) return no('limit', 'queued');
  if (palaceLevel(w, slot) < up.palace) return no('requirement', `palace${up.palace}`);
  if (b.queue.length >= RULES.queueMax) return no('queueFull');
  return w.player(slot).gold < priceOf(w, slot, 'upgrade', b.type, b.level) ? no('gold') : OK;
}

export function guildRoster(w: World, id: EntityId): { heroes: Unit[]; queued: number; dead: number; capacity: number } {
  const b = w.buildings.get(id), d = b && bDef(b);
  if (!b || !d?.recruits) return { heroes: [], queued: 0, dead: 0, capacity: 0 };
  const heroes = w.s.units.filter((u) => u.home === id && u.hp > 0 && u.hero !== null);
  const queued = b.queue.filter((q) => q.kind === 'recruit').length;
  const dead = b.owner >= 0 ? w.player(b.owner).dead.filter((o) => o.type === d.recruits).length : 0;
  return { heroes, queued, dead, capacity: done(b) ? roomOf(w, b) : 0 };
}

/** Héros d'une classe, vivants, en recrutement ou en résurrection, et places offertes par toutes les guildes de cette classe. */
function classRoll(w: World, slot: Slot, type: string): { n: number; room: number } {
  const dead = w.player(slot).dead;
  let n = 0, room = 0;
  for (const u of w.s.units) if (u.owner === slot && u.type === type && u.hp > 0) n++;
  for (const b of w.s.buildings) {
    if (b.owner !== slot) continue;
    if (bDef(b).recruits === type && done(b)) room += roomOf(w, b);
    for (const q of b.queue) if ((q.kind === 'recruit' && q.what === type) || (q.kind === 'resurrect' && dead.some((o) => String(o.id) === q.what && o.type === type))) n++;
  }
  return { n, room };
}

export function canRecruit(w: World, slot: Slot, id: EntityId): Verdict {
  const b = mine(w, slot, id);
  if (!b || !bDef(b).recruits) return no('invalid');
  if (banned(w, slot, bDef(b).recruits!)) return no('invalid', 'banned');
  if (!done(b)) return no('requirement', 'unfinished');
  const r = guildRoster(w, id), all = classRoll(w, slot, bDef(b).recruits!);
  // On compte aussi toute la classe : démolir puis rebâtir, ou ressusciter puis recruter, n'ouvre pas de places en plus.
  if (r.heroes.length + r.queued >= r.capacity || all.n >= all.room) return no('limit');
  if (b.queue.length >= RULES.queueMax) return no('queueFull');
  return w.player(slot).gold < priceOf(w, slot, 'recruit', bDef(b).recruits!) ? no('gold') : OK;
}

export function canResearch(w: World, slot: Slot, id: EntityId, what: ResearchId): Verdict {
  const b = mine(w, slot, id), r = own(RESEARCH, what);
  if (!b || !r || !bDef(b).research?.includes(what)) return no('invalid');
  const p = w.player(slot);
  if (!done(b)) return no('requirement', 'unfinished');
  if (p.research.includes(what)) return no('limit');
  for (const o of w.s.buildings) if (o.owner === slot && o.queue.some((q) => q.kind === 'research' && q.what === what)) return no('limit', 'queued');
  if (b.level < r.level) return no('requirement', `level${r.level}`);
  if (r.requires && !p.research.includes(r.requires)) return no('requirement', r.requires);
  if (b.queue.length >= RULES.queueMax) return no('queueFull');
  return p.gold < r.cost ? no('gold') : OK;
}

export function canCast(w: World, slot: Slot, spell: SpellId): Verdict {
  const sp = spellDef(spell), p = w.player(slot);
  if (!sp || !p.alive || sp.race !== p.race) return no('invalid');
  if (banned(w, slot, spell)) return no('invalid', 'banned');
  if (sanctumLevel(w, slot) < sp.sanctum) return no('requirement', `sanctum${sp.sanctum}`);
  if ((p.spellReady[spell] ?? 0) > w.tick) return no('cooldown');
  return p.gold < priceOf(w, slot, 'spell', spell) ? no('gold') : OK;
}

export function canCastAt(w: World, slot: Slot, spell: SpellId, x: number, y: number, target: EntityId): Verdict {
  const v = canCast(w, slot, spell);
  if (!v.ok) return v;
  const sp = spellDef(spell)!, team = w.team(slot);
  if (sp.aim === 'none') return OK;
  if (sp.aim === 'area') {
    if (!inMap(w, x, y)) return no('target');
    if (sp.effect.k !== 'reveal' && w.sight(team, x, y) !== 2) return no('fog');
    return sp.effect.k === 'raise' && corpsesNear(w, x, y, spellRadius(w, slot, sp)) === 0 ? no('target', 'corpses') : OK;
  }
  const u = sp.aim === 'unit' ? w.units.get(target) : undefined;
  // Un sort « unité » qui sait frapper les murs accepte aussi un bâtiment.
  const b = u ? undefined : sp.aim === 'building' || sp.effect.k === 'damage' ? w.buildings.get(target) : undefined;
  if (!u && !b) return no('target');
  if (u ? u.inside !== 0 : solid(b!)) return no('target');
  if ((u ? w.sight(team, u.x, u.y) : w.sightOf(team, b!)) !== 2) return no('fog');
  const friend = w.ally((u ?? b)!.owner, slot);
  if (sp.side !== 'any' && friend !== (sp.side === 'ally')) return no('target');
  // En mort subite, aucun soin ne sauve plus un palais : deux souverains passifs joueraient sans fin.
  if (sp.effect.k === 'repair' && (!b || !repairable(w, b))) return no('target', b && b.hp < bMaxHp(b) && done(b) ? 'doomed' : 'intact');
  return OK;
}

export const resurrectCost = (w: World, slot: Slot, hero: EntityId): number => {
  const d = w.player(slot).dead.find((o) => o.id === hero);
  return d ? costOf(w, slot, d) : 0;
};
const costOf = (w: World, slot: Slot, d: DeadHero): number =>
  Math.round((Math.round((UNITS[d.type]!.cost ?? 0) * RULES.resurrectCost) + (d.hero.level - 1) * RULES.resurrectPerLevel) * realmMod(w, slot, 'resCost', d.type));

/** Bâtiment qui relèvera les héros : le cimetière s'il est prêt et libre, sinon le palais. */
export function resurrectSite(w: World, slot: Slot): Building | undefined {
  const g = w.s.buildings.find((b) => b.owner === slot && done(b) && bDef(b).role === 'graveyard');
  return g && g.queue.length < RULES.queueMax ? g : w.palace(slot);
}
export function canResurrect(w: World, slot: Slot, hero: EntityId): Verdict {
  const p = w.player(slot), d = p.dead.find((o) => o.id === hero);
  if (!p.alive || !d) return no('invalid');
  if (w.s.buildings.some((b) => b.owner === slot && b.queue.some((q) => q.kind === 'resurrect' && q.what === String(hero)))) return no('limit', 'queued');
  // Même sans guilde debout, un souverain peut relever quelques anciens.
  const all = classRoll(w, slot, d.type);
  if (all.n >= Math.max(3, all.room)) return no('limit');
  const site = resurrectSite(w, slot);
  if (!site || site.queue.length >= RULES.queueMax) return no('queueFull');
  return p.gold < costOf(w, slot, d) ? no('gold') : OK;
}

const inMap = (w: World, x: number, y: number): boolean => Number.isFinite(x) && Number.isFinite(y) && x >= 0 && y >= 0 && x < w.map.w && y < w.map.h;

export type FlagOrder = Extract<Command, { t: 'flag' }>;
/** Prime déjà posée que cet ordre viendrait grossir : même cible, ou deux explorations dont les cercles se touchent. */
export const flagLike = (w: World, slot: Slot, c: FlagOrder): Flag | undefined => w.s.flags.find((f) => f.owner === slot && f.kind === c.kind
  && (c.kind === 'explore' ? dist(f.x, f.y, c.x, c.y) < RULES.exploreRadius * 2 : c.target !== 0 && f.target === c.target));

export function canFlag(w: World, slot: Slot, c: FlagOrder): Verdict {
  const p = w.player(slot), team = w.team(slot);
  if (!p.alive || (c.kind !== 'attack' && c.kind !== 'explore' && c.kind !== 'defend') || !Number.isInteger(c.gold)) return no('invalid');
  if (c.gold < RULES.flagMin || c.gold > RULES.flagMax) return no('invalid', 'amount');
  if (c.kind === 'explore') {
    if (!inMap(w, c.x, c.y)) return no('target');
    // On paie la découverte : sur un sol connu, ce serait de l'or et de l'expérience sans quitter la guilde.
    if (w.sight(team, c.x, c.y) !== 0) return no('target', 'known');
    if (!flagTile(w, slot, c.x, c.y)) return no('target', 'unreachable');
  } else {
    const u = w.units.get(c.target), b = u ? undefined : w.buildings.get(c.target);
    if (c.kind === 'attack') {
      if (!u && !b) return no('target');
      if (w.ally((u ?? b)!.owner, slot) || (b && solid(b))) return no('target');
      if (u ? u.inside !== 0 || w.sight(team, u.x, u.y) !== 2 : w.sightOf(team, b!) === 0) return no('fog');
    } else if (c.target !== 0) {
      if (!u && !b) return no('target');
      // Un autel n'est à personne : on le garde pour s'en emparer.
      if (!w.ally((u ?? b)!.owner, slot) && !(b && solid(b))) return no('target');
    } else {
      if (!inMap(w, c.x, c.y)) return no('target');
      if (w.sight(team, c.x, c.y) === 0) return no('fog');
      if (!flagTile(w, slot, c.x, c.y)) return no('target', 'unreachable');
    }
  }
  if (!flagLike(w, slot, c) && w.s.flags.reduce((n, f) => n + (f.owner === slot ? 1 : 0), 0) >= RULES.flagsPerPlayer) return no('limit');
  return p.gold < c.gold ? no('gold') : OK;
}
/** Tuile praticable la plus proche d'une prime posée au sol, si les héros peuvent y aller depuis le palais. */
export function flagTile(w: World, slot: Slot, x: number, y: number): { x: number; y: number } | null {
  const f = w.grid.nearestFree(x, y, RULES.exploreRadius - 1), palace = w.palace(slot);
  if (!f || !palace) return null;
  const d = w.door(palace, 0);
  return w.grid.connected(f.x, f.y, Math.floor(d.x), Math.floor(d.y)) ? f : null;
}

export function incomePerMinute(w: World, slot: Slot): number {
  const p = w.player(slot);
  if (!p.alive) return 0;
  let direct = forestIncome(w, slot) + (p.bot?.level === 4 ? RULES.tyrantGoldPerMinute : 0), taxed = 0;
  let caravans = 0, stops = 0, route = 0;
  for (const b of w.s.buildings) {
    if (!done(b) || b.owner < 0) continue;
    const r = bDef(b).role;
    if ((r === 'post' || r === 'market') && w.ally(b.owner, slot)) {
      stops++;
      const c = w.palace(slot);
      if (c) route += Math.abs(c.x - b.x) + Math.abs(c.y - b.y);
    }
    if (b.owner !== slot) continue;
    if (r === 'palace') direct += buildingIncome(w, b); else taxed += buildingIncome(w, b);
    if (r === 'unique' && p.race === 'human') caravans = 1;
  }
  if (caravans && stops) direct += (600 / RULES.caravanEveryTicks) * Math.max(RULES.caravanMinGold, (route / stops) * 0.8 * RULES.caravanGoldPerTile) * realmMod(w, slot, 'caravan');
  direct += realmMod(w, slot, 'goldPerMinute');
  for (const u of w.s.units) if (u.owner === slot && u.hero?.item && u.hp > 0) direct += sheetOf(u).goldPerMinute;
  return Math.round(direct + taxed * (p.race === 'human' ? RULES.humanTaxBonus : 1) * realmMod(w, slot, 'tax'));
}

export function power(w: World, slot: Slot): number {
  let n = 0;
  for (const u of w.s.units) if (u.owner === slot && u.hp > 0) n += strength(u);
  for (const b of w.s.buildings) if (b.owner === slot && b.hp > 0) n += buildingStrength(b) * 0.5;
  return Math.round(n);
}
