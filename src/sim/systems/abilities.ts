/** Capacités des héros, monstres et invocations. */
import { ABILITIES, LESSON_OF, RULES, UNITS } from '../content/index.ts';
import { NEUTRAL, type AbilityDef, type Building, type DamageType, type EffectKind, type ProjectileKind, type Slot, type Unit } from '../types.ts';
import { attackTicks, shoot, splash, strike, targetable, vsWalls } from './combat.ts';
import { heroGold, heroXp } from './death.ts';
import { addEffect, healUnit } from './effects.ts';
import { realmMod, sheetOf, type Sheet } from './mods.ts';
import { halt } from './move.ts';
import { setCd } from './relics.ts';
import { bCx, bCy, bDef, effectMul, has, levelMul, monsterGrowth, unitDef } from './stats.ts';
import { dist } from './spatial.ts';
import type { World } from './world.ts';

const near: Unit[] = [], hitList: Unit[] = [];

/** Une zone presque aussi large que la portée part du lanceur (cri, onde), sinon de la cible ; un tireur, lui, vise toujours sa cible. */
const selfCentred = (u: Unit, a: AbilityDef, r: number): boolean => r >= a.range * 0.65 && (a.trigger !== 'enemyCluster' || !unitDef(u).attack?.projectile);
/** Portée réelle : une arme qui porte plus loin emmène ses tirs avec elle, et un pouvoir d'objet s'adapte à l'arme de son porteur. */
function reachOf(u: Unit, a: AbilityDef, gift: boolean): number {
  const m = sheetOf(u);
  if (gift && (a.trigger === 'enemyInRange' || a.trigger === 'enemyCluster' || a.trigger === 'enemyBuilding')) return Math.max(a.range, (unitDef(u).attack?.range ?? 0) + m.range + 0.3);
  return a.range > 2 && m.range > 0 ? a.range + m.range : a.range;
}
const radiusOf = (a: AbilityDef): number => ('radius' in a.effect ? a.effect.radius : 0);

/** Soigneurs : classes qui suivent les autres pour les aider. */
export const isHealer = (u: Unit): boolean => unitDef(u).abilities.some((id) => ABILITIES[id]!.trigger === 'allyHurt');

/** Sa guilde lui a-t-elle appris cette compétence de classe ? */
export function taught(w: World, u: Unit, id: AbilityDef['id']): boolean {
  const l = LESSON_OF.get(id);
  return l === undefined || u.owner < 0 || w.player(u.owner).research.includes(l.id);
}
function ready(w: World, u: Unit, m: Sheet, i: number, a: AbilityDef): boolean {
  const h = u.hero;
  if (h) return h.level >= a.minLevel && (i < m.own ? (h.abilityCd[i] ?? 0) <= 0 && taught(w, u, a.id) : !h.extraCd.some((c) => c[0] === a.id && c[1] > 0));
  // Les autres unités n'ont pas de compteur : une fenêtre par période, décalée selon l'id, au rythme des attaques.
  return u.cooldown <= 0 && (w.tick + u.id * 37) % a.cooldown < (unitDef(u).attack?.cooldown ?? 10);
}

function foesNear(w: World, u: Unit, x: number, y: number, r: number): number {
  let n = 0;
  for (const o of w.near(x, y, r, near)) if (!w.ally(o.owner, u.owner) && targetable(w, o, u.x, u.y)) n++;
  return n;
}
/** Allié le plus mal en point à portée. */
function hurtAlly(w: World, u: Unit, a: AbilityDef): Unit | undefined {
  let best: Unit | undefined, low = 0.72;
  for (const o of w.near(u.x, u.y, a.range, near)) {
    if (!w.ally(o.owner, u.owner) || o.maxHp <= 0) continue;
    if (a.effect.k === 'status' && has(o, a.effect.status, w.tick)) continue;
    // Priorité aux héros : on ne gaspille pas un soin sur un squelette.
    const f = o.hp / o.maxHp + (o.hero ? 0 : 0.2);
    if (f < low) { low = f; best = o; }
  }
  return best;
}

/** Essaie de déclencher une capacité pendant un combat. `d` = distance à la cible. Rend true si l'action du tick est prise. */
export function useAbility(w: World, u: Unit, tu: Unit | undefined, tb: Building | undefined, d: number): boolean {
  const m = sheetOf(u);
  for (let i = 0; i < m.kit.length; i++) {
    const a = m.kit[i]!;
    if (!ready(w, u, m, i, a)) continue;
    const r = radiusOf(a), range = reachOf(u, a, i >= m.own);
    let target: Unit | undefined = tu, ok = false;
    switch (a.trigger) {
      case 'enemyInRange': ok = tu !== undefined && d <= range && !(a.effect.k === 'status' && a.effect.on !== 'enemy' && has(u, a.effect.status, w.tick)); break;
      case 'enemyCluster': ok = tu !== undefined && d <= (selfCentred(u, a, r) ? r : range)
        && (foesNear(w, u, selfCentred(u, a, r) ? u.x : tu.x, selfCentred(u, a, r) ? u.y : tu.y, r) >= 2 || (unitDef(tu).radius >= 0.6 && a.effect.k === 'damage')); break;
      case 'selfHurt': ok = u.hp < u.maxHp * 0.55 && tu !== undefined && d <= Math.max(a.range, 3); break;
      case 'engage': ok = tu !== undefined && d > 2.2 && d <= a.range; break;
      case 'enemyBuilding': ok = tb !== undefined && d <= range; break;
      case 'corpseNear': case 'allyHurt': break;
    }
    // Cloué au sol, on ne charge pas.
    if (ok && a.effect.k === 'charge' && (has(u, 'root', w.tick) || !(tu && w.grid.lineClear(u.x, u.y, tu.x, tu.y)))) ok = false;
    if (ok) { cast(w, u, m, i, a, target, tb); return true; }
    target = undefined;
  }
  return false;
}

/** Capacités de soutien, tentées même hors combat (soin, bouclier, relever un mort). */
export function useSupport(w: World, u: Unit): boolean {
  const h = u.hero;
  if (!h) return false;
  const m = sheetOf(u);
  for (let i = 0; i < m.kit.length; i++) {
    const a = m.kit[i]!;
    if ((a.trigger !== 'allyHurt' && a.trigger !== 'corpseNear') || !ready(w, u, m, i, a)) continue;
    if (a.trigger === 'allyHurt') {
      const t = hurtAlly(w, u, a);
      if (t) { cast(w, u, m, i, a, t, undefined); return true; }
    } else {
      let j = -1, best = a.range;
      w.s.corpses.forEach((c, k) => { const d = dist(u.x, u.y, c.x, c.y); if (d < best) { best = d; j = k; } });
      if (j < 0) continue;
      const c = w.s.corpses.splice(j, 1)[0]!;
      cast(w, u, m, i, a, undefined, undefined, c.x, c.y);
      return true;
    }
  }
  return false;
}

const SHOT: Record<DamageType, ProjectileKind> = { blade: 'arrow', pierce: 'arrow', blunt: 'cannonball', siege: 'cannonball', magic: 'magic' };
/** L'image du projectile suit celle de l'arme du lanceur, sauf pour les explosions. */
function shotKind(u: Unit, a: AbilityDef, type: DamageType): ProjectileKind {
  if (a.id === 'fireball' || a.id === 'fire_breath') return 'fireball';
  return type === 'siege' ? 'cannonball' : unitDef(u).attack?.projectile ?? SHOT[type];
}

function onUnits(w: World, u: Unit, x: number, y: number, r: number, side: 'enemy' | 'ally', fn: (o: Unit) => void): void {
  hitList.length = 0;
  for (const o of w.near(x, y, r, near)) if ((side === 'ally') === w.ally(o.owner, u.owner)) hitList.push(o);
  for (const o of [...hitList]) fn(o);
}

function cast(w: World, u: Unit, m: Sheet, i: number, a: AbilityDef, tu: Unit | undefined, tb: Building | undefined, px = u.x, py = u.y): void {
  const e = a.effect, d = unitDef(u), r = radiusOf(a), extra = i >= m.own;
  if (u.hero) { if (extra) setCd(u.hero, a.id, a.cooldown); else u.hero.abilityCd[i] = a.cooldown; }
  if (d.attack) u.cooldown = Math.max(u.cooldown, Math.round(attackTicks(w, u, d.attack) * 0.7));
  const mul = levelMul(u.type, u.hero) * effectMul(u, w.tick) * (u.owner < 0 ? monsterGrowth(w.tick) : 1), hit = mul * m.dmg;
  let own = selfCentred(u, a, r) || (!tu && !tb);
  // Un pouvoir appris ou offert atteint toujours ce qui l'a déclenché : le blessé au bord du cercle, le mur que l'on frappe.
  if (extra && own && r > 0 && (tb || (tu && a.trigger === 'allyHurt' && dist(u.x, u.y, tu.x, tu.y) > r))) own = false;
  const n = tb ? bDef(tb).size : 0, wx = tb && extra ? Math.max(tb.x + 0.5, Math.min(tb.x + n - 0.5, u.x)) : tb ? tb.x + 1 : 0, wy = tb && extra ? Math.max(tb.y + 0.5, Math.min(tb.y + n - 0.5, u.y)) : tb ? tb.y + 1 : 0;
  const x = own ? px : tu ? tu.x : wx, y = own ? py : tu ? tu.y : wy;
  w.emit({ t: 'ability', src: u.id, ability: a.id, x, y, radius: r });
  apply(e, r);
  for (const o of a.also ?? []) apply(o, 'radius' in o ? o.radius : 0);

  function apply(e: AbilityDef['effect'], r: number): void { switch (e.k) {
    case 'damage':
      if (r > 0 && own) splash(w, u.x, u.y, r, e.amount * hit, e.type, u.owner, u.id, vsWalls(u), 0);
      else if (tu && (a.range > 2 || dist(u.x, u.y, tu.x, tu.y) > 3)) shoot(w, u, shotKind(u, a, e.type), tu.id, tu.x, tu.y, e.amount * hit, e.type, r);
      else if (tb && r > 0) splash(w, x, y, r, e.amount * hit, e.type, u.owner, u.id, m.vsBuilding, tb.id);
      else strike(w, u, e.amount * hit, e.type, tu, tb, m.vsBuilding);
      break;
    case 'heal':
      if (r > 0) onUnits(w, u, own ? u.x : x, own ? u.y : y, r, 'ally', (o) => aid(w, u, o, healUnit(w, o, e.amount * mul) * RULES.healXp)); else if (tu) aid(w, u, tu, healUnit(w, tu, e.amount * mul) * RULES.healXp);
      break;
    case 'status': status(w, u, e, tu, own ? u.x : x, own ? u.y : y); if (e.on === 'ally' && e === a.effect) aid(w, u, tu ?? u, RULES.aidXp); break;
    case 'summon':
      for (let k = 0, lasting = realmMod(w, u.owner, 'summonTime'); k < e.count; k++) {
        const f = w.grid.nearestFree(px, py) ?? { x: Math.floor(px), y: Math.floor(py) };
        const s = w.addUnit(e.unit, u.owner, f.x + 0.5, f.y + 0.5, 0);
        s.expireAt = w.tick + Math.round(e.ticks * lasting);
      }
      break;
    case 'charge':
      if (!tu) break;
      {
        // Bond jusqu'au contact : l'interpolation du rendu en fait une ruée d'un dixième de seconde.
        const dd = dist(u.x, u.y, tu.x, tu.y), gap = UNITS[tu.type]!.radius + d.radius + 0.2, k = Math.max(0, (dd - gap) / Math.max(0.01, dd));
        const nx = u.x + (tu.x - u.x) * k, ny = u.y + (tu.y - u.y) * k;
        if (!w.grid.isBlocked(Math.floor(nx), Math.floor(ny))) { u.x = nx; u.y = ny; }
        u.path = [];
        addEffect(w, tu, 'stun', 1, e.stun, u.owner);
        strike(w, u, e.amount * hit, 'blade', tu, undefined, 1);
      }
      break;
    case 'drain': {
      const got = strike(w, u, e.amount * hit, 'magic', tu, tb, 0.5 * m.vsBuilding);
      healUnit(w, u, got);
      break;
    }
    case 'steal': rob(w, u, (tu ?? tb)?.owner ?? NEUTRAL, e.gold); break;
    case 'blink': blink(w, u, e.range); break;
  } }
}
/** Aider les siens fait grandir : sans cela, un soigneur resterait un débutant toute la partie. Se soigner soi-même ne compte pas. */
const aid = (w: World, u: Unit, o: Unit, xp: number): void => { if (o !== u) heroXp(w, u, xp); };
/** L'or change de poche : celui d'un royaume s'il en a, sinon la monnaie qui traîne chez un monstre. */
function rob(w: World, u: Unit, from: Slot, gold: number): void {
  if (from < 0) { heroGold(u, Math.round(gold / 2)); return; }
  const p = w.player(from), n = Math.min(gold, Math.floor(p.gold));
  p.gold -= n;
  heroGold(u, n);
}
/** Vers le palais, à défaut vers sa guilde ; reste sur place si rien n'est libre. */
function blink(w: World, u: Unit, range: number): void {
  const b = w.palace(u.owner) ?? w.buildings.get(u.home);
  if (!b) return;
  const tx = bCx(b), ty = bCy(b), d = dist(u.x, u.y, tx, ty), k = d > 0 ? Math.min(range, Math.max(0, d - 3)) / d : 0;
  const f = w.grid.nearestFree(u.x + (tx - u.x) * k, u.y + (ty - u.y) * k);
  if (!f || dist(f.x + 0.5, f.y + 0.5, tx, ty) >= d) return;
  u.x = u.px = f.x + 0.5; u.y = u.py = f.y + 0.5;
  halt(u); u.target = 0; u.thinkAt = w.tick + 1;
}

function status(w: World, u: Unit, e: { status: EffectKind; mag: number; ticks: number; radius: number; on: 'enemy' | 'ally' | 'self' }, tu: Unit | undefined, x: number, y: number): void {
  if (e.on === 'self') { addEffect(w, u, e.status, e.mag, e.ticks, u.owner); return; }
  if (e.radius <= 0) { if (tu) addEffect(w, tu, e.status, e.mag, e.ticks, u.owner); return; }
  onUnits(w, u, x, y, e.radius, e.on, (o) => addEffect(w, o, e.status, e.mag, big(o, e.status) ? Math.ceil(e.ticks / 2) : e.ticks, u.owner));
}
/** Les géants résistent en partie aux entraves. */
const big = (o: Unit, k: EffectKind): boolean => unitDef(o).radius >= 0.6 && (k === 'stun' || k === 'fear' || k === 'root');
