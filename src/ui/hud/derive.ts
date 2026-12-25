/** Fiches d'affichage tirées de la simulation : objets neufs et plats, comparables, sans référence à l'état. */
import { t } from '../../i18n/index.ts';
import type { ISim, Verdict } from '../../sim/api.ts';
import { armorOf, levelMul } from '../../sim/systems/stats.ts';
import { ABILITIES, BUILD_MENU, BUILDINGS, RESEARCH, RULES, SHOP, SPELLS, SPELLS_BY_RACE, UNITS, XP_TABLE, buildingId } from '../../sim/content/index.ts';
import type { Activity, Building, BuildingRole, EntityId, Flag, FlagKind, QueueItem, RaceId, RejectReason, Slot, Unit } from '../../sim/types.ts';
import { num, ratio } from './format.ts';
import { incomeOf, upgradeGains } from './gains.ts';
import { buildingName, entityLabel, researchName, sanctumNeed, teamHex, unitLabel, unitName } from './names.ts';

// ───────────────────────────── Verrous ─────────────────────────────
export interface Lock { reason: RejectReason; text: string }
const lock = (v: Verdict, text: string): Lock | null => (v.ok ? null : { reason: v.reason, text });
const plain = (v: Verdict): string => (v.ok ? '' : v.detail === 'queued' ? t('hud.need.queued') : t(`hud.reject.${v.reason}`));

export function buildLock(sim: ISim, slot: Slot, type: string): Lock | null {
  const v = sim.canBuild(slot, type);
  const def = BUILDINGS[type];
  // Sans gisement libre connu, choisir le comptoir ne mènerait qu'à une visée rouge partout.
  if (def?.role === 'post' && (v.ok || v.reason === 'gold') && !sim.map.deposits.some((d) => sim.canPlace(slot, type, d.x, d.y).ok)) return { reason: 'placement', text: t('hud.need.deposit') };
  if (v.ok || !def) return null;
  if (v.reason === 'requirement') return lock(v, t('hud.need.palace', { n: def.palace }));
  if (v.reason === 'limit') return lock(v, t('hud.need.limit', { n: def.limit }));
  return lock(v, plain(v));
}
export function upgradeLock(sim: ISim, slot: Slot, b: Building): Lock | null {
  const v = sim.canUpgrade(slot, b.id);
  const up = BUILDINGS[b.type]?.upgrades[b.level - 1];
  if (v.ok || !up) return null;
  return lock(v, v.reason === 'requirement' ? t('hud.need.palace', { n: up.palace }) : plain(v));
}
export function recruitLock(sim: ISim, slot: Slot, b: Building): Lock | null {
  const v = sim.canRecruit(slot, b.id);
  if (v.ok) return null;
  return lock(v, v.reason === 'limit' ? t('hud.need.guildFull') : plain(v));
}
export function researchLock(sim: ISim, slot: Slot, b: Building, id: string): Lock | null {
  const v = sim.canResearch(slot, b.id, id);
  const r = RESEARCH[id];
  if (v.ok || !r) return null;
  if (v.reason === 'requirement' && b.level < r.level) return lock(v, t('hud.need.level', { n: r.level }));
  if (v.reason === 'requirement' && r.requires && !sim.player(slot).research.includes(r.requires)) return lock(v, t('hud.need.research', { name: researchName(r.requires) }));
  return lock(v, plain(v));
}

// ───────────────────────────── Construire ─────────────────────────────
export type BuildGroup = 'guilds' | 'trade' | 'power';
export const BUILD_GROUPS: readonly BuildGroup[] = ['guilds', 'trade', 'power'];
/** L'édifice propre à chaque race rejoint le commerce ou la puissance selon ce qu'il fait. */
export function groupOf(role: BuildingRole, race: RaceId): BuildGroup {
  if (role.startsWith('guild')) return 'guilds';
  if (role === 'tower' || role === 'sanctum') return 'power';
  if (role === 'unique') return race === 'dwarf' || race === 'elf' ? 'power' : 'trade';
  return 'trade';
}
export interface BuildCard { type: string; group: BuildGroup; cost: number; owned: number; limit: number; lock: Lock | null }
export function buildCards(sim: ISim, slot: Slot): BuildCard[] {
  const race = sim.player(slot).race;
  return BUILD_MENU.map((role) => {
    const type = buildingId(race, role);
    const def = BUILDINGS[type]!;
    const owned = sim.state.buildings.reduce((n, b) => n + (b.owner === slot && b.type === type ? 1 : 0), 0);
    return { type, group: groupOf(role, race), cost: def.cost, owned, limit: def.limit, lock: buildLock(sim, slot, type) };
  });
}

// ───────────────────────────── Sorts ─────────────────────────────
export interface SpellCard { id: string; cost: number; left: number; cooldown: number; sanctum: number; lock: Lock | null }
export function spellCards(sim: ISim, slot: Slot): SpellCard[] {
  const p = sim.player(slot);
  return SPELLS_BY_RACE[p.race].map((id) => {
    const def = SPELLS[id]!;
    const v = sim.canCast(slot, id);
    // Dixième de seconde près : assez fin pour l'anneau de recharge, assez grossier pour ne pas tout redessiner.
    const left = Math.max(0, (p.spellReady[id] ?? 0) - sim.state.tick);
    const text = v.ok ? '' : v.reason === 'requirement' ? sanctumNeed(p.race, def.sanctum) : t(`hud.reject.${v.reason}`);
    return { id, cost: def.cost, left, cooldown: def.cooldown, sanctum: def.sanctum, lock: lock(v, text) };
  });
}

// ───────────────────────────── Activité en clair ─────────────────────────────
const FLAG_OF: Partial<Record<Activity, FlagKind>> = { flagAttack: 'attack', flagExplore: 'explore', flagDefend: 'defend' };

/** La prime que suit ce héros : la cible peut être le drapeau lui-même, ou la proie qu'il désigne. */
export function flagFollowed(sim: ISim, u: Unit): { id: EntityId; gold: number } | null {
  const kind = FLAG_OF[u.activity];
  if (!kind) return null;
  const f = sim.flag(u.target) ?? sim.state.flags.find((x) => x.owner === u.owner && x.kind === kind && x.target !== 0 && x.target === u.target);
  if (f) return { id: f.id, gold: Math.floor(f.gold) };
  // En plein combat la cible change : on retient la prime du même genre la plus proche.
  let best: { id: EntityId; gold: number } | null = null, bestD = 15 * 15;
  for (const x of sim.state.flags) {
    if (x.kind !== kind || x.owner !== u.owner) continue;
    const d = (x.x - u.x) ** 2 + (x.y - u.y) ** 2;
    if (d < bestD) { bestD = d; best = { id: x.id, gold: Math.floor(x.gold) }; }
  }
  return best;
}

export function activityText(sim: ISim, u: Unit): string {
  const base = `hud.activity.${u.activity}`;
  const flag = flagFollowed(sim, u);
  if (FLAG_OF[u.activity]) return flag ? t(`${base}.gold`, { gold: num(flag.gold) }) : t(base);
  if (u.inside && (u.activity === 'rest' || u.activity === 'buyGear' || u.activity === 'buyPotion')) {
    const b = sim.building(u.inside);
    if (b) return t(`${base}.at`, { place: buildingName(b.type) });
  }
  if (u.activity === 'fight' || u.activity === 'hunt' || u.activity === 'raid' || u.activity === 'defendHome') {
    const name = entityLabel(sim, u.target), foe = u.activity === 'raid' ? sim.building(u.target)?.owner ?? -1 : -1;
    if (name && foe >= 0) return t(`${base}.of`, { target: name, owner: sim.player(foe).name });
    if (name) return t(`${base}.on`, { target: name });
  }
  return t(base);
}

// ───────────────────────────── Héros ─────────────────────────────
export interface HeroRow { id: EntityId; type: string; name: string; level: number; hp: number; activity: string; flag: boolean; inside: boolean }
export function heroRows(sim: ISim, slot: Slot): HeroRow[] {
  return sim.state.units.filter((u) => u.owner === slot && u.hero).map((u): HeroRow => ({
    id: u.id, type: u.type, name: unitLabel(u), level: u.hero!.level, hp: percent(u.hp, u.maxHp), activity: activityText(sim, u), flag: FLAG_OF[u.activity] !== undefined, inside: u.inside !== 0,
  })).sort((a, b) => b.level - a.level || a.id - b.id);
}
export interface DeadRow { id: EntityId; type: string; name: string; level: number; cost: number; lock: Lock | null; progress: number | null }
export function deadRows(sim: ISim, slot: Slot): DeadRow[] {
  const queued = new Map<string, number>();
  for (const b of sim.state.buildings) if (b.owner === slot) for (const q of b.queue) if (q.kind === 'resurrect') queued.set(q.what, queueRatio(q));
  return sim.player(slot).dead.map((d): DeadRow => {
    const v = sim.canResurrect(slot, d.id);
    return {
      id: d.id, type: d.type, name: d.hero.name, level: d.hero.level, cost: sim.resurrectCost(slot, d.id),
      lock: lock(v, !v.ok && v.reason === 'limit' && v.detail !== 'queued' ? t('hud.need.reviveFull') : plain(v)), progress: queued.get(String(d.id)) ?? null,
    };
  });
}
export const percent = (a: number, b: number): number => Math.round(ratio(a, b) * 100);
const queueRatio = (q: QueueItem): number => Math.round(ratio(q.ticksTotal - q.ticksLeft, q.ticksTotal) * 100);

// ───────────────────────────── Fiches de sélection ─────────────────────────────
export interface QueueVM { kind: QueueItem['kind']; what: string; label: string; done: number; left: number; paid: number }
export interface ActionVM { cost: number; lock: Lock | null; ticks: number }
export interface OwnerVM { name: string; hex: string; mine: boolean; ally: boolean; neutral: boolean }
export interface BuildingVM {
  k: 'building'; id: EntityId; type: string; role: BuildingRole; name: string; owner: OwnerVM; race: RaceId | null;
  level: number; maxLevel: number; hp: number; maxHp: number; site: number | null; gold: number; income: number; attack: string | null;
  queue: QueueVM[]; upgrade: (ActionVM & { gains: string }) | null; recruit: (ActionVM & { unit: string }) | null;
  roster: { heroes: { id: EntityId; type: string; name: string; level: number; hp: number }[]; queued: number; dead: number; capacity: number } | null;
  research: (ActionVM & { id: string; done: boolean; active: boolean })[];
  /** Héros à ressusciter (palais), et échoppe dont aucun article n'est encore en vente. */
  fallen: number; noStock: boolean;
  refund: number; demolish: boolean; repairing: boolean; flag: { id: EntityId; gold: number } | null;
  /** Hors de vue : la fiche montre le dernier état connu. */
  stale: boolean;
}
export interface UnitVM {
  k: 'unit'; id: EntityId; type: string; name: string; className: string; role: string; owner: OwnerVM; hp: number; maxHp: number;
  activity: string; gold: number; bounty: number; flag: { id: EntityId; gold: number } | null; damage: string | null; armor: number;
  hero: null | {
    level: number; xp: number; weapon: number; gear: number; potions: number; trinket: boolean; kills: number;
    greed: number; courage: number; curiosity: number; loyalty: number; abilities: { id: string; ready: boolean; minLevel: number }[]; home: EntityId;
  };
}
export interface FlagVM { k: 'flag'; id: EntityId; kind: FlagKind; gold: number; target: string; owner: OwnerVM; followers: { id: EntityId; type: string; name: string }[]; lonely: Lonely }
export type SelectionVM = BuildingVM | UnitVM | FlagVM;

function ownerOf(sim: ISim, me: Slot, slot: Slot): OwnerVM {
  const p = slot >= 0 ? sim.player(slot) : null;
  return { name: p?.name ?? '', hex: teamHex(sim, slot), mine: slot === me, ally: p !== null && slot !== me && sim.isAlly(me, slot), neutral: p === null };
}
const attackText = (min: number, max: number): string => `${min}\u2013${max}`;

/** Prime déjà posée par le joueur sur cette entité. */
const flagOn = (sim: ISim, me: Slot, id: EntityId): { id: EntityId; gold: number } | null => {
  const f = sim.state.flags.find((x) => x.owner === me && x.target === id);
  return f ? { id: f.id, gold: Math.floor(f.gold) } : null;
};

function buildingVM(sim: ISim, me: Slot, b: Building, stale: boolean): BuildingVM {
  const def = sim.buildingDef(b);
  const owner = ownerOf(sim, me, b.owner);
  const up = def.upgrades[b.level - 1];
  const maxHp = def.hp[b.level - 1] ?? b.hp;
  const done = b.progress >= 1;
  const atk = def.attack?.[b.level - 1];
  const roster = owner.mine && def.recruits && done ? sim.guildRoster(b.id) : null;
  const recruit = def.recruits ? UNITS[def.recruits] : undefined;
  const spent = def.upgrades.slice(0, b.level - 1).reduce((n, u) => n + u.cost, def.cost);
  return {
    k: 'building', id: b.id, type: b.type, role: def.role, name: buildingName(b.type), owner, race: def.race,
    level: b.level, maxLevel: def.hp.length, hp: Math.ceil(b.hp), maxHp, site: done ? null : Math.floor(b.progress * 100),
    gold: owner.mine ? Math.floor(b.gold) : 0, income: incomeOf(b.type, b.level), attack: atk ? attackText(atk.min, atk.max) : null,
    queue: owner.mine ? b.queue.map((q): QueueVM => ({ kind: q.kind, what: q.what, label: queueLabel(sim, me, b, q), done: queueRatio(q), left: Math.ceil(q.ticksLeft / 10) * 10, paid: q.paid })) : [],
    upgrade: owner.mine && done && up ? { cost: up.cost, ticks: up.ticks, lock: upgradeLock(sim, me, b), gains: upgradeGains(sim.player(me).race, b.type, b.level + 1) } : null,
    recruit: owner.mine && done && recruit ? { unit: recruit.id, cost: recruit.cost ?? 0, ticks: recruit.recruitTicks ?? 0, lock: recruitLock(sim, me, b) } : null,
    roster: roster ? {
      heroes: roster.heroes.map((u) => ({ id: u.id, type: u.type, name: unitLabel(u), level: u.hero?.level ?? 1, hp: percent(u.hp, u.maxHp) })),
      queued: roster.queued, dead: roster.dead, capacity: roster.capacity,
    } : null,
    research: owner.mine && done ? (def.research ?? []).map((id) => ({
      id, cost: RESEARCH[id]?.cost ?? 0, ticks: RESEARCH[id]?.ticks ?? 0, lock: researchLock(sim, me, b, id),
      done: sim.player(me).research.includes(id), active: b.queue.some((q) => q.kind === 'research' && q.what === id),
    })) : [],
    fallen: owner.mine && def.role === 'palace' ? sim.player(me).dead.length : 0,
    noStock: owner.mine && done && (def.research?.length ?? 0) > 0 && !def.research!.some((r) => sim.player(me).research.includes(r)),
    refund: Math.floor(done ? spent * RULES.demolishRefund : def.cost), demolish: owner.mine && def.playerBuilt,
    repairing: owner.mine && done && b.hp < maxHp - 1, flag: flagOn(sim, me, b.id), stale,
  };
}
function queueLabel(sim: ISim, me: Slot, b: Building, q: QueueItem): string {
  if (q.kind === 'recruit') return unitName(q.what);
  if (q.kind === 'research') return researchName(q.what);
  if (q.kind === 'upgrade') return t('hud.queue.upgrade', { n: b.level + 1 });
  return sim.player(me).dead.find((d) => String(d.id) === q.what)?.hero.name ?? t('hud.queue.resurrect');
}

function unitVM(sim: ISim, me: Slot, u: Unit, all: boolean): UnitVM {
  const def = sim.unitDef(u);
  const owner = ownerOf(sim, me, u.owner);
  const h = u.hero;
  const next = h ? XP_TABLE[h.level] : undefined;
  const from = h ? XP_TABLE[h.level - 1] ?? 0 : 0;
  // Niveau et arme comptent : ce sont les dégâts que le joueur a payés, pas ceux d'une recrue.
  const force = levelMul(u.type, h) * (h ? 1 + h.weapon * SHOP.weaponBonus : 1);
  return {
    k: 'unit', id: u.id, type: u.type, name: unitLabel(u), className: unitName(u.type), role: def.role, owner, hp: Math.ceil(u.hp), maxHp: Math.round(u.maxHp),
    activity: !owner.neutral && (owner.mine || owner.ally || all) ? activityText(sim, u) : '', gold: owner.mine ? Math.floor(u.gold) : 0, bounty: def.bounty,
    flag: flagOn(sim, me, u.id), damage: def.attack ? attackText(Math.round(def.attack.min * force), Math.round(def.attack.max * force)) : null, armor: armorOf(u, 'blade'),
    hero: h ? {
      level: h.level, xp: next === undefined ? 100 : percent(h.xp - from, next - from), weapon: h.weapon, gear: h.armor, potions: h.potions, trinket: h.trinket > 0, kills: h.kills,
      greed: h.greed, courage: h.courage, curiosity: h.curiosity, loyalty: h.loyalty, home: owner.mine ? u.home : 0,
      abilities: def.abilities.map((id, i) => ({ id, minLevel: ABILITIES[id]?.minLevel ?? 1, ready: h.level >= (ABILITIES[id]?.minLevel ?? 1) && (h.abilityCd[i] ?? 0) <= 0 })),
    } : null,
  };
}

/** `all` : un spectateur a le droit de tout savoir. `last` : bâtiment hors de vue, tel qu'on l'a vu pour la dernière fois. */
export function selectionVM(sim: ISim, me: Slot, id: EntityId | null, all = false, last?: Building): SelectionVM | null {
  if (id === null) return null;
  const b = last ?? sim.building(id);
  if (b) return buildingVM(sim, me, b, last !== undefined);
  const u = sim.unit(id);
  if (u) return unitVM(sim, me, u, all);
  const f = sim.flag(id);
  if (!f) return null;
  return {
    k: 'flag', id: f.id, kind: f.kind, gold: Math.floor(f.gold), target: f.target ? entityLabel(sim, f.target) : '', owner: ownerOf(sim, me, f.owner),
    followers: followersOf(sim, f.id, f.owner), lonely: lonely(sim, f),
  };
}
export function followersOf(sim: ISim, flag: EntityId, owner: Slot): { id: EntityId; type: string; name: string }[] {
  return sim.state.units.filter((u) => u.owner === owner && u.hero && FLAG_OF[u.activity] && flagFollowed(sim, u)?.id === flag).map((u) => ({ id: u.id, type: u.type, name: unitLabel(u) }));
}

// ───────────────────────────── Primes et royaumes ─────────────────────────────
/** Une prime que personne ne suit : pourquoi (clé `hud.flags.*`). Le détail du calcul appartient aux héros ; le remède, lui, est toujours le même. */
export type Lonely = 'noHero' | 'thinking' | 'nobody';
function lonely(sim: ISim, f: Flag): Lonely {
  if (!sim.state.units.some((u) => u.owner === f.owner && u.hero)) return 'noHero';
  return sim.state.tick - f.bornAt < 80 ? 'thinking' : 'nobody';
}
export interface FlagRow { id: EntityId; kind: FlagKind; gold: number; target: string; followers: number; lonely: Lonely }
export function flagRows(sim: ISim, me: Slot): FlagRow[] {
  return sim.state.flags.filter((f) => f.owner === me).map((f) => ({
    id: f.id, kind: f.kind, gold: Math.floor(f.gold), target: f.target ? entityLabel(sim, f.target) : '', followers: followersOf(sim, f.id, me).length, lonely: lonely(sim, f),
  }));
}
export interface KingdomRow { slot: Slot; name: string; hex: string; race: RaceId; team: number; alive: boolean; mine: boolean; ally: boolean; bot: number | null; takenOver: boolean; heroes: number; palace: number }
export function kingdomRows(sim: ISim, me: Slot): KingdomRow[] {
  const cfg = sim.state.config.players;
  return sim.state.players.map((p) => ({
    slot: p.slot, name: p.name, hex: teamHex(sim, p.slot), race: p.race, team: p.team, alive: p.alive, mine: p.slot === me, ally: p.slot !== me && sim.isAlly(me, p.slot),
    bot: p.bot?.level ?? null, takenOver: p.bot !== null && cfg[p.slot]?.bot === null,
    heroes: p.alive ? sim.state.units.reduce((n, u) => n + (u.owner === p.slot && u.hero ? 1 : 0), 0) : 0, palace: p.alive ? sim.palaceLevel(p.slot) : 0,
  }));
}
