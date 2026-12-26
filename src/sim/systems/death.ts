/** Morts, écroulements, récompenses, élimination. */
import { LAIRS, MAX_HERO_LEVEL, RULES, XP_TABLE } from '../content/index.ts';
import { NEUTRAL, type Building, type EntityId, type Slot, type Unit } from '../types.ts';
import { closeFlagsOn } from './flags.ts';
import { ensureGraveyard, refreshMaxHp } from './kingdom.ts';
import { realmMod, sheetOf } from './mods.ts';
import { rebirth, spill, spillRealm } from './relics.ts';
import { countRoyal, endRoyal } from './royal.ts';
import { bCx, bCy, bDef, done, unitDef } from './stats.ts';
import type { World } from './world.ts';

const FIGHTING: ReadonlySet<string> = new Set(['fight', 'hunt', 'raid', 'flagAttack', 'flagDefend', 'defendHome', 'follow']);
const DEAD_MAX = 24;

/** L'or tombe dans la bourse du héros, et comptera pour l'impôt de guilde. */
export function heroGold(u: Unit, amount: number): void {
  if (!u.hero || amount <= 0) return;
  u.gold += amount; u.hero.untaxed += amount;
}
export function heroXp(w: World, u: Unit, amount: number): void {
  const h = u.hero;
  if (!h || amount <= 0) return;
  h.xp += Math.round(amount * sheetOf(u).xp);
  while (h.level < MAX_HERO_LEVEL && h.xp >= XP_TABLE[h.level]!) {
    h.level++;
    refreshMaxHp(u);
    w.emit({ t: 'levelUp', id: u.id, level: h.level });
    w.speak(u, 'levelUp', 0.8);
  }
}

const near: Unit[] = [];
/** Partage or et XP entre les héros du camp vainqueur qui se battaient là. `beast` : butin de monstre, que certains édits et réglages arrondissent. */
export function reward(w: World, victim: EntityId, x: number, y: number, slot: Slot, src: EntityId, gold: number, xp: number, beast = false): void {
  if (slot < 0) return;
  const team: Unit[] = [];
  for (const u of w.near(x, y, 9, near)) if (u.hero && w.ally(u.owner, slot) && (u.id === src || u.target === victim || FIGHTING.has(u.activity))) team.push(u);
  const killer = w.units.get(src);
  if (killer?.hero && !team.includes(killer)) team.push(killer);
  if (team.length === 0) return;
  const each = Math.floor(gold / team.length), rest = Math.floor(gold) - each * team.length;
  const lead = killer?.hero ? killer : team[0]!;
  const share = (xp * (1 + 0.15 * (team.length - 1))) / team.length;
  for (const u of team) { const part = each + (u === lead ? rest : 0); heroGold(u, beast ? Math.round(part * sheetOf(u).heroGold) : part); heroXp(w, u, share); }
}

/** Âmes : chaque mort près d'un héros ou d'un bâtiment mort-vivant rapporte de l'or à son royaume. */
function harvestSouls(w: World, x: number, y: number): void {
  for (const p of w.s.players) {
    if (!p.alive || p.race !== 'undead') continue;
    let close = false, well = 1;
    for (const b of w.ownBuildings(p.slot)) {
      if (!done(b)) continue;
      if (bDef(b).role === 'unique') well = RULES.soulWellBonus + (b.level - 1) * 0.4;
      if (!close && Math.abs(bCx(b) - x) <= RULES.soulRadius && Math.abs(bCy(b) - y) <= RULES.soulRadius) close = true;
    }
    if (!close) close = w.near(x, y, RULES.soulRadius, near).some((u) => u.owner === p.slot && u.hero !== null);
    if (close) w.pay(p.slot, RULES.soulGold * well * realmMod(w, p.slot, 'soul'), x, y);
  }
}

/** Le cimetière est plein : on oublie le moins précieux, jamais un héros dont la résurrection est payée. */
function forget(w: World, slot: Slot): void {
  const p = w.player(slot), paid = new Set<string>();
  for (const b of w.s.buildings) if (b.owner === slot) for (const q of b.queue) if (q.kind === 'resurrect') paid.add(q.what);
  let worst = -1, least = Infinity;
  p.dead.forEach((d, i) => {
    const h = d.hero, v = h.level * 3 + h.weapon + h.armor + h.trinket;
    if (v < least && !paid.has(String(d.id))) { least = v; worst = i; }
  });
  if (worst >= 0) p.dead.splice(worst, 1);
}

export function killUnit(w: World, u: Unit, slot: Slot, src: EntityId): void {
  if (u.hero?.item && rebirth(w, u)) return;
  const d = unitDef(u), x = u.x, y = u.y, foe = slot >= 0 && !w.ally(slot, u.owner);
  w.dropUnit(u);
  w.emit({ t: 'unitDied', id: u.id, type: u.type, owner: u.owner, x, y, face: u.face, killer: slot });
  if (d.role !== 'summon') w.s.corpses.push({ x, y, at: w.tick, type: u.type });
  const killer = w.units.get(src);
  if (foe) {
    w.player(slot).stats.unitsKilled++;
    if (killer?.hero) { killer.hero.kills++; if (d.role !== 'summon') w.speak(killer, 'kill', d.role === 'hero' ? 0.6 : 0.12); }
    const lv = u.hero ? u.hero.level - 1 : 0;
    // La sacoche d'un collecteur ou d'une caravane passe au tueur ; abattu par une tour, elle est perdue.
    if (killer && (d.role === 'collector' || d.role === 'caravan')) heroGold(killer, u.gold);
    reward(w, u.id, x, y, slot, src, d.bounty + lv * 10, d.xp + lv * 15, u.owner < 0);
    if (u.owner < 0) countRoyal(w, slot, 'slay', 1);
  }
  if (u.owner >= 0) {
    const p = w.player(u.owner);
    if (u.hero) {
      p.stats.heroesLost++;
      spill(w, u);
      // Un colosse ne tient pas au cimetière.
      if (!d.titan) p.dead.push({ id: u.id, type: u.type, hero: u.hero, gold: u.gold, diedAt: w.tick });
      if (p.dead.length > DEAD_MAX) forget(w, u.owner);
      w.alert(u.owner, 'heroDied', x, y, u.hero.name);
      if (!d.titan) ensureGraveyard(w, u.owner);
    } else if (d.role === 'collector' || d.role === 'caravan') w.alert(u.owner, 'collectorKilled', x, y, u.type, 50);
  }
  closeFlagsOn(w, u.id, x, y, true);
  if (d.role === 'summon') return;
  harvestSouls(w, x, y);
  if (!foe || src === 0 || !w.player(slot).alive) return;
  const luck = (w.player(slot).race === 'undead' ? RULES.undeadRaiseChance : 0) + realmMod(w, slot, 'raise');
  if (luck > 0 && w.rand() < luck) raiseUnit(w, slot, 'sum_skeleton', x, y, RULES.undeadRaiseTicks);
}
/** Relève une unité temporaire à l'endroit d'un cadavre. */
export function raiseUnit(w: World, slot: Slot, type: string, x: number, y: number, ticks: number): Unit {
  const f = w.grid.nearestFree(x, y) ?? { x: Math.floor(x), y: Math.floor(y) };
  const inTile = Math.floor(x) === f.x && Math.floor(y) === f.y;
  const s = w.addUnit(type, slot, inTile ? x : f.x + 0.5, inTile ? y : f.y + 0.5, 0);
  s.expireAt = w.tick + Math.round(ticks * realmMod(w, slot, 'summonTime'));
  return s;
}

/** Écroulement. `slot` = responsable (NEUTRAL pour un monstre, la mort subite ou une démolition). */
export function destroyBuilding(w: World, b: Building, slot: Slot, src: EntityId, silent = false): void {
  const d = bDef(b), x = bCx(b), y = bCy(b), lair = LAIRS[b.type];
  // Tout le monde sort avant que le toit ne tombe.
  for (const u of w.s.units) if (u.inside === b.id && u.hp > 0) { w.leave(u); u.activity = 'idle'; u.target = 0; u.thinkAt = w.tick + 1; }
  w.dropBuilding(b);
  w.emit({ t: 'buildingDestroyed', id: b.id, type: b.type, owner: b.owner, x, y, level: b.level, killer: slot });
  for (const u of w.s.units) if (u.home === b.id && u.hero) u.home = 0;
  if (silent) { closeFlagsOn(w, b.id, x, y, false); return; }
  const foe = slot >= 0 && !w.ally(slot, b.owner);
  if (foe) {
    w.player(slot).stats.buildingsRazed++;
    const loot = lair ? lair.reward : Math.floor(b.gold + d.cost * 0.1 * b.progress);
    reward(w, b.id, x, y, slot, src, loot, lair ? lair.tier * 70 : 40, lair !== undefined);
    if (lair) countRoyal(w, slot, 'raze', 1);
  }
  if (b.owner >= 0) w.player(b.owner).stats.buildingsLost++;
  closeFlagsOn(w, b.id, x, y, true);
  if (d.role === 'palace' && b.owner >= 0) eliminate(w, b.owner, slot);
}

/** Le royaume disparaît : bâtiments, unités et primes. */
export function eliminate(w: World, slot: Slot, by: Slot): void {
  const p = w.player(slot);
  if (!p.alive) return;
  p.alive = false; p.eliminatedAt = w.tick; p.dead = [];
  w.emit({ t: 'eliminated', slot, by });
  p.edict = null;
  endRoyal(w, slot);
  spillRealm(w, slot);
  for (const b of [...w.s.buildings]) if (b.owner === slot && b.hp > 0) destroyBuilding(w, b, NEUTRAL, 0, true);
  for (const u of w.s.units) {
    if (u.owner !== slot || u.hp <= 0) continue;
    const { x, y } = u;
    w.dropUnit(u);
    if (u.inside === 0) w.emit({ t: 'unitDied', id: u.id, type: u.type, owner: slot, x, y, face: u.face, killer: NEUTRAL });
    closeFlagsOn(w, u.id, x, y, false);
  }
  w.s.flags = w.s.flags.filter((f) => { if (f.owner === slot) w.flags.delete(f.id); return f.owner !== slot; });
  w.s.zones = w.s.zones.filter((z) => z.owner !== slot);
  w.s.projectiles = w.s.projectiles.filter((q) => q.owner !== slot);
}

/** Victoire : une seule équipe encore debout ; -2 si les derniers palais tombent ensemble. */
export function checkVictory(w: World): void {
  const s = w.s;
  if (s.winner !== -1 || s.players.every((p) => p.alive)) return;
  const teams = new Set(s.players.filter((p) => p.alive).map((p) => p.team));
  if (teams.size > 1) return;
  s.winner = teams.size === 1 ? [...teams][0]! : -2;
  w.emit({ t: 'victory', team: s.winner });
}
