/** Combat : attaques, projectiles, dégâts. */
import { RULES, SHOP, siegeFervor } from '../content/index.ts';
import type { AttackDef, Building, DamageType, EntityId, Projectile, ProjectileKind, Slot, Unit } from '../types.ts';
import { destroyBuilding, killUnit } from './death.ts';
import { creditFlags } from './flags.ts';
import { sheetOf, wallOf } from './mods.ts';
import { approach, faceTo, type Move } from './move.ts';
import { immune, solid } from './npc.ts';
import { creditQuest } from './quests.ts';
import { dist, distToBuilding } from './spatial.ts';
import { armorOf, bCx, bCy, bDef, effectMul, has, levelMul, mag, monsterGrowth, reduce, unitDef } from './stats.ts';
import { useAbility } from './abilities.ts';
import type { World } from './world.ts';

/** Tuiles par tick. */
const SPEED: Record<ProjectileKind, number> = { arrow: 1.3, bolt: 1.4, leaf: 1.2, bone: 1.1, magic: 1, rune: 1, fireball: 0.9, cannonball: 0.8 };
const VS_BUILDING: Record<DamageType, number> = { blade: 0.5, pierce: 0.35, blunt: 0.6, magic: 0.5, siege: 1.3 };

/** Peut-on viser cette unité depuis ce point ? (dans un bâtiment ou protégée par une mission : non ; camouflée : seulement de près) */
export function targetable(w: World, u: Unit | undefined, x: number, y: number): u is Unit {
  if (!u || u.hp <= 0 || u.inside !== 0 || immune(w, u.id)) return false;
  return u.effects.length === 0 || !has(u, 'cloak', w.tick) || dist(u.x, u.y, x, y) <= 2;
}

/** Dégâts après effets de la cible et armure. Rend les PV retirés. `src` = id de l'attaquant (0 = sort, zone). */
export function damageUnit(w: World, u: Unit, raw: number, type: DamageType, slot: Slot, src: EntityId): number {
  if (u.hp <= 0 || u.inside !== 0 || immune(w, u.id)) return 0;
  const t = w.tick;
  let v = reduce(raw, armorOf(u, type));
  if (u.effects.length) v *= (1 - Math.min(0.9, mag(u, 'shield', t))) * (1 + mag(u, 'curse', t) / 2);
  const dmg = Math.max(1, Math.round(v));
  const real = Math.min(dmg, u.hp);
  u.hp -= dmg; u.hurtAt = t;
  w.emit({ t: 'hit', dst: u.id, dmg, x: u.x, y: u.y, dmgType: type, owner: u.owner });
  if (w.s.quests.length > 0) creditQuest(w, u.id, slot, real);
  if (src !== 0) { creditFlags(w, u.id, src, real); retaliate(w, u, src); }
  if (u.hp <= 0) killUnit(w, u, slot, src);
  return real;
}
/** Une unité frappée réagit tout de suite au lieu d'attendre sa prochaine réflexion. */
function retaliate(w: World, u: Unit, src: EntityId): void {
  if (u.thinkAt > w.tick + 2 && !has(u, 'stun', w.tick) && !has(u, 'fear', w.tick)) u.thinkAt = w.tick + 1 + (u.id % 2);
  const d = unitDef(u);
  if (d.role === 'hero' || !d.attack || u.activity === 'fight' || u.activity === 'raid') return;
  const a = w.units.get(src);
  if (a && !w.ally(a.owner, u.owner) && dist(a.x, a.y, u.x, u.y) < 11) { u.activity = 'fight'; u.target = a.id; }
}

export function damageBuilding(w: World, b: Building, raw: number, type: DamageType, slot: Slot, src: EntityId): number {
  if (b.hp <= 0 || solid(b) || immune(w, b.id)) return 0;
  const t = w.tick, d = bDef(b);
  // Un chantier est fragile, un bâtiment fini a son armure.
  const fervor = b.owner >= 0 && slot >= 0 ? siegeFervor(t) : 1;
  const dmg = Math.max(1, Math.round(reduce(raw * fervor, type === 'magic' ? 0 : d.armor)));
  const real = Math.min(dmg, b.hp);
  const calm = t - b.hurtAt > 150;
  b.hp -= dmg; b.hurtAt = t;
  const x = bCx(b), y = bCy(b);
  w.emit({ t: 'hit', dst: b.id, dmg, x, y, dmgType: type, owner: b.owner });
  if (b.owner >= 0 && calm) {
    const palace = d.role === 'palace';
    w.alert(b.owner, palace ? 'palaceAttacked' : 'buildingAttacked', x, y, b.type, palace ? 100 : 150);
    for (const p of w.s.players) if (p.slot !== b.owner && p.alive && p.team === w.team(b.owner)) w.alert(p.slot, 'allyAttacked', x, y, b.type, 300);
  }
  if (w.s.quests.length > 0) creditQuest(w, b.id, slot, real);
  if (src !== 0) { creditFlags(w, b.id, src, real); if (b.owner < 0) wakeLair(w, b, src); }
  if (b.hp <= 0) destroyBuilding(w, b, slot, src);
  return real;
}

/** On frappe leur maison : les monstres du coin accourent. */
function wakeLair(w: World, b: Building, src: EntityId): void {
  const foe = w.units.get(src);
  if (!foe || (w.tick + b.id) % 5 !== 0) return;
  for (const u of w.own(b.owner)) {
    if (u.home !== b.id || u.hp <= 0 || u.activity === 'fight' || u.activity === 'raid' || dist(u.x, u.y, bCx(b), bCy(b)) > 13) continue;
    u.activity = 'fight'; u.target = src; u.path = [];
  }
}

/** Multiplicateur de dégâts d'une unité : niveau, arme, effets, croissance des monstres. */
export function attackMul(w: World, u: Unit): number {
  return levelMul(u.type, u.hero) * (u.hero ? 1 + u.hero.weapon * SHOP.weaponBonus : 1) * effectMul(u, w.tick) * (u.owner < 0 ? monsterGrowth(w.tick) : 1) * sheetOf(u).dmg;
}

function launch(w: World, kind: ProjectileKind, owner: Slot, src: EntityId, sx: number, sy: number, dst: EntityId, tx: number, ty: number, damage: number, dmgType: DamageType, splash: number): void {
  const p: Projectile = {
    id: w.s.nextId++, kind, owner, src, dst, x: sx, y: sy, tx, ty, firedAt: w.tick,
    hitsAt: w.tick + Math.max(1, Math.ceil(dist(sx, sy, tx, ty) / SPEED[kind])), damage, dmgType, splash,
  };
  w.s.projectiles.push(p);
  w.emit({ t: 'projectile', id: p.id });
}
/** Projectile lancé par une capacité. */
export function shoot(w: World, u: Unit, kind: ProjectileKind, dst: EntityId, tx: number, ty: number, damage: number, type: DamageType, splash: number): void {
  launch(w, kind, u.owner, u.id, u.x, u.y, dst, tx, ty, damage, type, splash);
}

/** Vol de vie : celui des morts-vivants, au corps à corps seulement, et celui des édits et des objets, à toute distance. */
export function leech(u: Unit | undefined, dealt: number, close: boolean): void {
  if (!u || dealt <= 0 || u.hp <= 0) return;
  const d = unitDef(u), k = (close && u.hero && d.race === 'undead' && d.attack!.range <= 2 ? RULES.undeadLifesteal : 0) + sheetOf(u).lifesteal;
  if (k > 0) u.hp = Math.min(u.maxHp, u.hp + Math.max(1, Math.round(dealt * k)));
}
/** Dégâts immédiats, vol de vie compris. */
export function strike(w: World, u: Unit, raw: number, type: DamageType, tu: Unit | undefined, tb: Building | undefined, vsBuilding: number): number {
  const dealt = tu ? damageUnit(w, tu, raw, type, u.owner, u.id) : tb ? damageBuilding(w, tb, raw * vsBuilding, type, u.owner, u.id) : 0;
  leech(u, dealt, true);
  return dealt;
}

export type Engagement = 'gone' | Move | 'hit';
/** Attaque la cible, ou s'en approche. 'gone' = cible morte, cachée ou invalide. */
export function engage(w: World, u: Unit, target: EntityId): Engagement {
  const a = unitDef(u).attack;
  if (!a) return 'gone';
  const tu = w.units.get(target), tb = tu ? undefined : w.buildings.get(target);
  if (tu ? !targetable(w, tu, u.x, u.y) || w.ally(tu.owner, u.owner) : !tb || w.ally(tb.owner, u.owner) || solid(tb) || immune(w, tb.id)) return 'gone';
  const reach = a.range + sheetOf(u).range;
  const tr = tu ? unitDef(tu).radius : 0;
  const d = tu ? dist(u.x, u.y, tu.x, tu.y) - tr : distToBuilding(u.x, u.y, tb!);
  if (useAbility(w, u, tu, tb, d)) return 'hit';
  // Marge de portée : une cible qui recule d'un pas pendant l'attaque ne fait pas trépigner l'attaquant.
  if (d <= reach + (u.path.length === 0 ? 0.2 : 0)) {
    u.path = [];
    if (tu) faceTo(u, tu.x, tu.y); else faceTo(u, bCx(tb!), bCy(tb!));
    if (u.cooldown <= 0) attack(w, u, a, tu, tb);
    return 'hit';
  }
  if (tu) return approach(w, u, tu.x, tu.y, 0, 0, reach + tr - 0.1);
  const s = bDef(tb!).size;
  return approach(w, u, tb!.x, tb!.y, s, s, reach);
}

export function attackTicks(w: World, u: Unit, a: AttackDef): number {
  const quick = sheetOf(u).haste;
  return u.effects.length || quick !== 1 ? Math.max(3, Math.round(a.cooldown / ((1 + mag(u, 'rage', w.tick) / 2) * quick))) : a.cooldown;
}
/** Coefficient d'une unité contre les murs, édits et objet compris. */
export const vsWalls = (u: Unit): number => (unitDef(u).attack?.vsBuilding ?? 0.5) * sheetOf(u).vsBuilding;
function attack(w: World, u: Unit, a: AttackDef, tu: Unit | undefined, tb: Building | undefined): void {
  u.cooldown = attackTicks(w, u, a);
  const dst = tu ? tu.id : tb!.id, raw = w.int(a.min, a.max) * attackMul(w, u);
  w.emit({ t: 'attack', src: u.id, dst, ranged: a.projectile !== undefined });
  if (!a.projectile) { strike(w, u, raw, a.type, tu, tb, vsWalls(u)); return; }
  // On vise le point du mur le plus proche, pour que les tirs ne convergent pas tous au centre.
  const n = tb ? bDef(tb).size : 0;
  const tx = tu ? tu.x : Math.max(tb!.x + 0.3, Math.min(tb!.x + n - 0.3, u.x)), ty = tu ? tu.y : Math.max(tb!.y + 0.3, Math.min(tb!.y + n - 0.3, u.y));
  launch(w, a.projectile, u.owner, u.id, u.x, u.y, dst, tx, ty, raw, a.type, a.splash ?? 0);
}

const units: Unit[] = [], blds: Building[] = [];
/** Tours, palais et canons : la cible la plus proche, visible, en préférant les unités qui se battent. */
export function fireBuilding(w: World, b: Building, a: AttackDef): void {
  const x = bCx(b), y = bCy(b), m = wallOf(b), reach = a.range + m.range + bDef(b).size / 2, team = w.team(b.owner);
  if ((w.tick + b.id) % 2 !== 0) return;
  let best: Unit | undefined, score = Infinity;
  for (const u of w.near(x, y, reach, units)) {
    if (w.ally(u.owner, b.owner) || !targetable(w, u, x, y) || w.sight(team, u.x, u.y) !== 2) continue;
    const s = dist(x, y, u.x, u.y) + (unitDef(u).attack ? 0 : 3) + (a.splash ? -unitDef(u).radius * 2 : 0);
    if (s < score) { score = s; best = u; }
  }
  let tb: Building | undefined;
  if (!best && a.vsBuilding) {
    for (const o of w.nearBuildings(x, y, reach, blds)) {
      if (w.ally(o.owner, b.owner) || bDef(o).role === 'quest' || w.sightOf(team, o) === 0) continue;
      const s = distToBuilding(x, y, o);
      if (s < score) { score = s; tb = o; }
    }
  }
  if (!best && !tb) return;
  b.cooldown = a.cooldown;
  const dst = best ? best.id : tb!.id;
  w.emit({ t: 'attack', src: b.id, dst, ranged: true });
  launch(w, a.projectile ?? 'arrow', b.owner, b.id, x, y, dst, best ? best.x : bCx(tb!), best ? best.y : bCy(tb!), w.int(a.min, a.max) * m.dmg, a.type, a.splash ?? 0);
}

/** Coefficient contre les bâtiments : celui du tireur s'il est connu, sinon selon le type de dégâts. */
function vsBuildingOf(w: World, p: Projectile): number {
  const u = w.units.get(p.src);
  if (u) return vsWalls(u);
  const b = w.buildings.get(p.src);
  return (b && bDef(b).attack?.[b.level - 1]?.vsBuilding) ?? VS_BUILDING[p.dmgType];
}

export function tickProjectiles(w: World): void {
  const t = w.tick, list = w.s.projectiles;
  if (list.length === 0) return;
  let landed = false;
  for (let i = 0; i < list.length; i++) {
    const p = list[i]!;
    if (p.hitsAt > t) continue;
    landed = true;
    const tu = w.units.get(p.dst), tb = tu ? undefined : w.buildings.get(p.dst);
    if (p.splash <= 0) {
      const dealt = tu ? damageUnit(w, tu, p.damage, p.dmgType, p.owner, p.src) : tb ? damageBuilding(w, tb, p.damage * vsBuildingOf(w, p), p.dmgType, p.owner, p.src) : 0;
      leech(w.units.get(p.src), dealt, false);
      continue;
    }
    const x = tu ? tu.x : p.tx, y = tu ? tu.y : p.ty;
    splash(w, x, y, p.splash, p.damage, p.dmgType, p.owner, p.src, vsBuildingOf(w, p), p.dst);
  }
  if (landed) w.s.projectiles = w.s.projectiles.filter((p) => p.hitsAt > t);
}

/** Dégâts de zone aux ennemis ; la cible visée prend tout, les autres 75 %. Le lanceur boit sa part. */
export function splash(w: World, x: number, y: number, r: number, dmg: number, type: DamageType, slot: Slot, src: EntityId, vsBuilding: number, main: EntityId, side = 0.75): number {
  let n = 0;
  for (const u of w.near(x, y, r + 0.3, [])) if (!w.ally(u.owner, slot)) n += damageUnit(w, u, dmg * (u.id === main || main === 0 ? 1 : side), type, slot, src);
  for (const b of w.nearBuildings(x, y, r, [])) if (!w.ally(b.owner, slot)) n += damageBuilding(w, b, dmg * vsBuilding * (b.id === main || main === 0 ? 1 : side), type, slot, src);
  if (src !== 0) leech(w.units.get(src), n, false);
  return n;
}
