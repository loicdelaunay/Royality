/** Vie des bâtiments : chantiers, files, revenus, tours, maisons, particularités de race. */
import { BUILDINGS, LAIRS, MAX_HERO_LEVEL, RULES, siegeFervor, UNITS, XP_TABLE } from '../content/index.ts';
import { HERO_NAMES } from '../content/names.ts';
import { Terrain, type Building, type EntityId, type HeroData, type QueueItem, type Slot, type Unit } from '../types.ts';
import { canPlaceAuto } from './placement.ts';
import { fireBuilding } from './combat.ts';
import { realmMod, sheetOf, wallOf } from './mods.ts';
import { bCx, bCy, bDef, bMaxHp, done, maxHpOf } from './stats.ts';
import { tickLair } from './monsters.ts';
import type { World } from './world.ts';

export type CivilRole = 'collector' | 'builder' | 'caravan';

export function spawnCivil(w: World, slot: Slot, role: CivilRole, home?: Building): Unit {
  const p = w.player(slot), h = home ?? w.palace(slot)!;
  const u = w.addUnit(`${p.race}_${role}`, slot, bCx(h), bCy(h), h.id);
  if (role !== 'caravan') { u.inside = h.id; u.activity = 'idle'; } else { const d = w.door(h, u.id); w.placeAt(u, d.x, d.y); }
  return u;
}
export function spawnGuard(w: World, slot: Slot): Unit {
  const h = w.palace(slot)!;
  const u = w.addUnit(`${w.player(slot).race}_guard`, slot, bCx(h), bCy(h), h.id);
  const d = w.door(h, u.id);
  w.placeAt(u, d.x, d.y);
  u.activity = 'guard';
  return u;
}

/** Nom de classe encore libre dans ce royaume, vivants et morts compris. */
function heroName(w: World, slot: Slot, type: string): string {
  const list = HERO_NAMES[type] ?? [UNITS[type]!.id], from = w.int(0, list.length - 1);
  const used = new Set<string>();
  for (const u of w.s.units) if (u.owner === slot && u.hero) used.add(u.hero.name);
  for (const d of w.player(slot).dead) used.add(d.hero.name);
  for (let i = 0; i < list.length; i++) { const n = list[(from + i) % list.length]!; if (!used.has(n)) return n; }
  return list[from]!;
}
/** Crée un héros à la porte de sa guilde. */
export function spawnHero(w: World, guild: Building): Unit {
  const type = bDef(guild).recruits!, d = UNITS[type]!, tr = d.traits!;
  const level = Math.min(MAX_HERO_LEVEL, 1 + Math.round(realmMod(w, guild.owner, 'startLevel', type)));
  const vary = (v: number): number => Math.max(0, Math.min(100, v + w.int(-14, 14)));
  const hero: HeroData = {
    name: heroName(w, guild.owner, type), level, xp: XP_TABLE[level - 1]!, weapon: 0, armor: 0, potions: 0, trinket: 0, kills: 0,
    greed: vary(tr.greed), courage: vary(tr.courage), curiosity: vary(tr.curiosity), loyalty: vary(tr.loyalty),
    abilityCd: d.abilities.map(() => 0), untaxed: 0, item: null, extraCd: [], mastery: null, masteryBy: 0,
  };
  const at = w.door(guild, w.s.nextId);
  const u = w.addUnit(type, guild.owner, at.x, at.y, guild.id, hero);
  w.player(guild.owner).stats.heroesRecruited++;
  w.speak(u, 'recruited', 1, true);
  return u;
}

// ───────────── Chantiers ─────────────
/** Avance un chantier d'un nombre de ticks de travail ; les PV suivent, dégâts subis conservés. */
export function advanceSite(w: World, b: Building, ticks: number): void {
  const d = bDef(b), dp = Math.min(1 - b.progress, ticks / Math.max(1, d.buildTicks * realmMod(w, b.owner, 'buildTime', d.role)));
  b.progress += dp;
  b.hp = Math.min(bMaxHp(b), b.hp + dp * d.hp[0]! * wallOf(b).hp * 0.9);
  if (b.progress < 1 - 1e-9) return;
  b.progress = 1;
  b.hp = Math.round(b.hp);
  w.touchBuildings(b.owner);
  w.emit({ t: 'buildingDone', id: b.id, type: b.type, owner: b.owner });
  if (d.playerBuilt) {
    w.player(b.owner).stats.buildingsBuilt++;
    w.alert(b.owner, 'buildDone', bCx(b), bCy(b), b.type);
  }
}
/** Un bâtisseur travaille un tick : le premier compte plein, les suivants à moitié. */
export function workOn(w: World, b: Building): void {
  const n = w.siteWork.get(b.id) ?? 0;
  if (n >= RULES.buildersMaxPerSite) return;
  w.siteWork.set(b.id, n + 1);
  const k = n === 0 ? 1 : RULES.extraBuilderBonus;
  if (b.progress < 1) advanceSite(w, b, k);
  // Sous le feu, on répare tête baissée et bien moins vite : sinon deux bâtisseurs annulent un siège.
  else b.hp = Math.min(bMaxHp(b), b.hp + RULES.repairPerTick * k * realmMod(w, b.owner, 'repair', bDef(b).role) * (w.tick - b.hurtAt < 80 ? 0.4 : 1) / siegeFervor(w.tick));
}
/** En mort subite, les palais ne se réparent plus : la partie doit finir. */
export const repairable = (w: World, b: Building): boolean =>
  done(b) && b.hp < bMaxHp(b) && !(bDef(b).role === 'palace' && w.tick >= RULES.suddenDeathTick);

export function levelUp(w: World, b: Building): void {
  const before = bMaxHp(b);
  b.level++;
  b.hp = Math.min(bMaxHp(b), b.hp + bMaxHp(b) - before);
  // `timer2` compte la croissance des bâtiments elfes ; ailleurs il sert à autre chose.
  if (w.player(b.owner).race === 'elf' && bDef(b).role !== 'palace') b.timer2 = 0;
  w.touchBuildings(b.owner);
  w.emit({ t: 'buildingUpgraded', id: b.id, type: b.type, owner: b.owner, level: b.level });
  w.alert(b.owner, 'upgradeDone', bCx(b), bCy(b), b.type);
}

// ───────────── Files ─────────────
function completeItem(w: World, b: Building, q: QueueItem): void {
  const p = w.player(b.owner), x = bCx(b), y = bCy(b);
  if (q.kind === 'recruit') {
    const u = spawnHero(w, b);
    if (UNITS[u.type]!.titan) for (const o of w.s.players) { if (o.alive) w.alert(o.slot, 'titanRisen', u.x, u.y, u.type); }
    else w.alert(b.owner, 'recruitDone', u.x, u.y, u.type);
  } else if (q.kind === 'upgrade') levelUp(w, b);
  else if (q.kind === 'research') {
    if (!p.research.includes(q.what)) p.research.push(q.what);
    w.alert(b.owner, 'researchDone', x, y, q.what);
  } else {
    const i = p.dead.findIndex((d) => String(d.id) === q.what);
    if (i < 0) { w.refund(b.owner, q.paid); return; }
    const [d] = p.dead.splice(i, 1);
    const hero = d!.hero;
    hero.untaxed = 0;
    const at = w.door(b, d!.id);
    const u = w.addUnit(d!.type, b.owner, at.x, at.y, homeFor(w, b.owner, d!.type), hero, d!.id);
    u.hp = Math.max(1, Math.round(u.maxHp * 0.8));
    w.speak(u, 'resurrected', 1, true);
    w.alert(b.owner, 'resurrectDone', at.x, at.y, hero.name);
  }
}
/** Places d'une guilde, édits compris ; 0 pour tout autre bâtiment. */
export function roomOf(w: World, b: Building): number {
  const d = bDef(b), n = d.capacity?.[b.level - 1] ?? 0;
  // Jamais deux colosses, quels que soient les édits.
  return n > 0 && d.recruits && !d.summit ? n + Math.round(realmMod(w, b.owner, 'capacity', d.recruits)) : n;
}
const places = (w: World, b: Building): number => roomOf(w, b) - (w.homeCount.get(b.id) ?? 0);
/** Guilde d'attache d'un héros. La sienne est tombée, ou déborde alors qu'une autre a de la place : il déménage. */
export function lodge(w: World, u: Unit): Building | undefined {
  const cur = w.buildings.get(u.home), home = cur && done(cur) ? cur : undefined;
  if (home && places(w, home) >= 0) return home;
  const to = w.buildings.get(homeFor(w, u.owner, u.type));
  if (home && (!to || places(w, to) <= 0)) return home;
  u.home = to?.id ?? 0;
  if (home) w.homeCount.set(home.id, w.homeCount.get(home.id)! - 1);
  if (to) w.homeCount.set(to.id, (w.homeCount.get(to.id) ?? 0) + 1);
  return to;
}
/** Guilde de ce type avec une place libre (la moins pleine), 0 si aucune. */
export function homeFor(w: World, slot: Slot, type: string): EntityId {
  let best = 0, room = -999;
  for (const b of w.s.buildings) {
    if (b.owner !== slot || !done(b) || bDef(b).recruits !== type) continue;
    const r = places(w, b);
    if (r > room) { room = r; best = b.id; }
  }
  return best;
}

// ───────────── Revenus ─────────────
/** Part entière d'un montant par minute tombant à la seconde `sec` : la somme sur une minute est exacte. */
export const perSecond = (perMin: number, sec: number): number => Math.floor((perMin * (sec + 1)) / 60) - Math.floor((perMin * sec) / 60);

export function buildingIncome(w: World, b: Building): number {
  const d = bDef(b), v = d.income?.[b.level - 1] ?? 0;
  if (v === 0 || b.owner < 0) return v;
  return Math.round((d.role === 'post' && w.player(b.owner).race === 'dwarf' ? v * RULES.dwarfPostMultiplier : v) * realmMod(w, b.owner, 'income', d.role));
}
/** Or par minute des forêts elfes, édits compris. */
export const forestIncome = (w: World, slot: Slot): number => (w.player(slot).race === 'elf' ? Math.floor(forests(w, slot) * realmMod(w, slot, 'forest')) : 0);
/** Chaque tuile proche d'un bâtiment compte une fois, double près de l'Arbre-Mère. */
function forests(w: World, slot: Slot): number {
  const memo = w.forest[slot];
  if (memo !== null && memo !== undefined) return memo;
  const { w: W, h: H, terrain } = w.map, seen = new Uint8Array(W * H), R = RULES.elfForestRadius;
  let n = 0;
  for (const b of w.s.buildings) {
    if (b.owner !== slot || !done(b)) continue;
    const size = bDef(b).size, v = bDef(b).role === 'unique' ? 2 : 1;
    for (let y = Math.max(0, b.y - R); y < Math.min(H, b.y + size + R); y++) {
      for (let x = Math.max(0, b.x - R); x < Math.min(W, b.x + size + R); x++) {
        const i = y * W + x;
        if (terrain[i] !== Terrain.Forest || seen[i]! >= v) continue;
        const dx = Math.max(b.x - x - 0.5, 0, x + 0.5 - b.x - size), dy = Math.max(b.y - y - 0.5, 0, y + 0.5 - b.y - size);
        if (dx * dx + dy * dy > R * R) continue;
        n += v - seen[i]!; seen[i] = v;
      }
    }
  }
  return (w.forest[slot] = Math.min(RULES.elfForestCap, Math.floor(n * RULES.elfForestGold)));
}

function income(w: World, b: Building, sec: number): void {
  const d = bDef(b), v = perSecond(buildingIncome(w, b), sec);
  if (d.role !== 'palace') { b.gold += v; return; }
  const p = w.player(b.owner);
  w.pay(b.owner, v + perSecond(forestIncome(w, b.owner), sec) + (p.bot?.level === 4 ? perSecond(RULES.tyrantGoldPerMinute, sec) : 0) + perSecond(realmMod(w, b.owner, 'goldPerMinute'), sec));
}

// ───────────── Palais ─────────────
function tickPalace(w: World, b: Building): void {
  const slot = b.owner, lv = b.level - 1;
  let col = 0, bld = 0, grd = 0;
  for (const u of w.own(slot)) {
    if (u.home !== b.id || u.hp <= 0) continue;
    const r = UNITS[u.type]!.role;
    if (r === 'collector') col++; else if (r === 'builder') bld++; else if (r === 'guard') grd++;
  }
  const needB = bld < RULES.builders[lv]!, needC = col < RULES.collectors[lv]! + realmMod(w, slot, 'collectors');
  if (needB || needC) {
    b.timer -= 10;
    if (b.timer <= 0) { spawnCivil(w, slot, needB ? 'builder' : 'collector'); b.timer = 150; }
  } else b.timer = 150;
  if (grd < RULES.guards[lv]! + realmMod(w, slot, 'guards')) {
    b.timer2 -= 10;
    if (b.timer2 <= 0) { spawnGuard(w, slot); b.timer2 = RULES.guardRespawnTicks; }
  } else b.timer2 = RULES.guardRespawnTicks;
  if (w.tick >= 100 && (w.tick + slot * 70) % RULES.houseEveryTicks < 10) growHouse(w, b);
}
function growHouse(w: World, palace: Building): void {
  let houses = 0, others = 0;
  for (const b of w.ownBuildings(palace.owner)) {
    const r = bDef(b).role;
    if (r === 'house') houses++; else if (bDef(b).playerBuilt) others++;
  }
  if (houses >= RULES.houses[palace.level - 1]! + realmMod(w, palace.owner, 'houses') + Math.floor(others / 4)) return;
  autoPlace(w, palace, `${w.player(palace.owner).race}_house`, 4, 11, 24);
}
/** Pose un bâtiment spontané (maison, cimetière) autour du palais. */
export function autoPlace(w: World, palace: Building, type: string, rMin: number, rMax: number, tries: number): Building | null {
  const n = BUILDINGS[type]!.size;
  for (let i = 0; i < tries; i++) {
    const ox = w.int(-rMax, rMax), oy = w.int(-rMax, rMax);
    if (Math.max(Math.abs(ox), Math.abs(oy)) < rMin) continue;
    const x = palace.x + 2 + ox - (n >> 1), y = palace.y + 2 + oy - (n >> 1);
    if (!canPlaceAuto(w, palace.owner, type, x, y)) continue;
    const b = w.addBuilding(type, palace.owner, x, y, false);
    w.emit({ t: 'buildingPlaced', id: b.id, type, owner: b.owner });
    return b;
  }
  return null;
}
export function ensureGraveyard(w: World, slot: Slot): void {
  const palace = w.palace(slot), type = `${w.player(slot).race}_graveyard`;
  if (!palace || w.ownBuildings(slot).some((b) => b.type === type)) return;
  autoPlace(w, palace, type, 4, 9, 40) ?? autoPlace(w, palace, type, 4, 16, 60);
}

// ───────────── Bâtiments uniques ─────────────
const units: Unit[] = [], near: Building[] = [];
function tickUnique(w: World, b: Building): void {
  const race = w.player(b.owner).race, x = bCx(b), y = bCy(b);
  if (race === 'elf' && w.tick % 10 === 0) {
    // Arbre-Mère : soin lent autour de lui.
    const k = b.level === 1 ? 0.012 : 0.02;
    for (const u of w.near(x, y, 9, units)) if (w.ally(u.owner, b.owner) && u.hp < u.maxHp) u.hp = Math.min(u.maxHp, u.hp + Math.max(1, Math.round(u.maxHp * k)));
    for (const o of w.nearBuildings(x, y, 9, near)) if (w.ally(o.owner, b.owner) && repairable(w, o)) o.hp = Math.min(bMaxHp(o), o.hp + 4 * b.level);
  } else if (race === 'undead') {
    // Puits des Âmes : un squelette de garde de temps en temps.
    if (--b.timer > 0) return;
    b.timer = 400;
    if ((w.homeCount.get(b.id) ?? 0) >= 2 + b.level) return;
    const at = w.door(b, w.s.nextId);
    const u = w.addUnit('sum_skeleton', b.owner, at.x, at.y, b.id);
    u.expireAt = w.tick + Math.round(1500 * realmMod(w, b.owner, 'summonTime'));
  } else if (race === 'human') {
    if (--b.timer > 0) return;
    b.timer = RULES.caravanEveryTicks;
    sendCaravan(w, b);
  }
}
/** Prochain comptoir ou marché, à soi ou allié, à tour de rôle (`timer2` = dernier visité). */
function sendCaravan(w: World, b: Building): void {
  let first: Building | undefined, next: Building | undefined;
  for (const o of w.s.buildings) {
    const r = bDef(o).role;
    if ((r !== 'post' && r !== 'market') || !done(o) || !w.ally(o.owner, b.owner)) continue;
    first ??= o;
    if (o.id > b.timer2) { next = o; break; }
  }
  const to = next ?? first;
  if (!to) return;
  b.timer2 = to.id;
  const u = spawnCivil(w, b.owner, 'caravan', b);
  u.activity = 'travel'; u.target = to.id;
}

// ───────────── Boucle ─────────────
export function tickBuildings(w: World): void {
  const t = w.tick, second = t % 10 === 0, sec = Math.floor(t / 10) % 60;
  const list = w.s.buildings;
  for (let i = 0; i < list.length; i++) {
    const b = list[i]!;
    if (b.hp <= 0) continue;
    const d = bDef(b);
    if (LAIRS[b.type]) { tickLair(w, b); continue; }
    if (b.owner < 0) continue;
    if (b.progress < 1) { if (!d.playerBuilt) advanceSite(w, b, 1); continue; }
    const q = b.queue[0];
    if (q && --q.ticksLeft <= 0) { b.queue.shift(); completeItem(w, b, q); }
    if (d.attack) { if (b.cooldown > 0) b.cooldown--; else fireBuilding(w, b, d.attack[b.level - 1]!); }
    if (d.role === 'unique') tickUnique(w, b);
    if (w.player(b.owner).race === 'elf') growElf(w, b, second);
    if (!second) continue;
    income(w, b, sec);
    if (d.role === 'palace') tickPalace(w, b);
  }
}
/** Bois vivant : régénération, et montée de niveau gratuite mais très lente (sauf le palais). */
function growElf(w: World, b: Building, second: boolean): void {
  const d = bDef(b);
  if (second && repairable(w, b)) b.hp = Math.min(bMaxHp(b), b.hp + RULES.elfRegen * realmMod(w, b.owner, 'repair', d.role));
  const up = d.upgrades[b.level - 1];
  if (!up || d.role === 'palace' || up.palace > (w.palace(b.owner)?.level ?? 0) || b.queue.some((q) => q.kind === 'upgrade')) return;
  if (++b.timer2 >= RULES.elfGrowTicks / realmMod(w, b.owner, 'grow', d.role)) { b.timer2 = 0; levelUp(w, b); }
}

/** Recalcule les PV maximum d'un héros après un niveau ou un achat, en conservant les dégâts subis. */
export function refreshMaxHp(u: Unit): void {
  const m = maxHpOf(u.type, u.hero, sheetOf(u).hp);
  u.hp = Math.min(m, u.hp + Math.max(0, m - u.maxHp));
  u.maxHp = m;
}
