/** Capacités des héros, monstres et invocations. */
import { ABILITIES, UNITS } from '../content/index.ts';
import type { AbilityDef, Building, DamageType, EffectKind, ProjectileKind, Unit } from '../types.ts';
import { attackTicks, shoot, splash, strike, targetable } from './combat.ts';
import { addEffect, healUnit } from './effects.ts';
import { effectMul, has, levelMul, monsterGrowth, unitDef } from './stats.ts';
import { dist } from './spatial.ts';
import type { World } from './world.ts';

const near: Unit[] = [], hitList: Unit[] = [];

/** Une zone presque aussi large que la portée part du lanceur (cri, onde), sinon de la cible ; un tireur, lui, vise toujours sa cible. */
const selfCentred = (u: Unit, a: AbilityDef, r: number): boolean => r >= a.range * 0.65 && (a.trigger !== 'enemyCluster' || (unitDef(u).attack?.range ?? 0) <= 2);
const radiusOf = (a: AbilityDef): number => ('radius' in a.effect ? a.effect.radius : 0);

/** Soigneurs : classes qui suivent les autres pour les aider. */
export const isHealer = (u: Unit): boolean => unitDef(u).abilities.some((id) => ABILITIES[id]!.trigger === 'allyHurt');

function ready(w: World, u: Unit, i: number, a: AbilityDef): boolean {
  if (u.hero) return u.hero.level >= a.minLevel && (u.hero.abilityCd[i] ?? 0) <= 0;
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
  const ids = unitDef(u).abilities;
  for (let i = 0; i < ids.length; i++) {
    const a = ABILITIES[ids[i]!]!;
    if (!ready(w, u, i, a)) continue;
    const r = radiusOf(a);
    let target: Unit | undefined = tu, ok = false;
    switch (a.trigger) {
      case 'enemyInRange': ok = tu !== undefined && d <= a.range && !(a.effect.k === 'status' && a.effect.on !== 'enemy' && has(u, a.effect.status, w.tick)); break;
      case 'enemyCluster': ok = tu !== undefined && d <= (selfCentred(u, a, r) ? r : a.range)
        && (foesNear(w, u, selfCentred(u, a, r) ? u.x : tu.x, selfCentred(u, a, r) ? u.y : tu.y, r) >= 2 || (unitDef(tu).radius >= 0.6 && a.effect.k === 'damage')); break;
      case 'selfHurt': ok = u.hp < u.maxHp * 0.55 && tu !== undefined && d <= Math.max(a.range, 3); break;
      case 'engage': ok = tu !== undefined && d > 2.2 && d <= a.range; break;
      case 'enemyBuilding': ok = tb !== undefined && d <= a.range; break;
      case 'corpseNear': case 'allyHurt': break;
    }
    if (ok && a.effect.k === 'charge' && !(tu && w.grid.lineClear(u.x, u.y, tu.x, tu.y))) ok = false;
    if (ok) { cast(w, u, i, a, target, tb); return true; }
    target = undefined;
  }
  return false;
}

/** Capacités de soutien, tentées même hors combat (soin, bouclier, relever un mort). */
export function useSupport(w: World, u: Unit): boolean {
  const h = u.hero;
  if (!h) return false;
  const ids = unitDef(u).abilities;
  for (let i = 0; i < ids.length; i++) {
    const a = ABILITIES[ids[i]!]!;
    if ((a.trigger !== 'allyHurt' && a.trigger !== 'corpseNear') || !ready(w, u, i, a)) continue;
    if (a.trigger === 'allyHurt') {
      const t = hurtAlly(w, u, a);
      if (t) { cast(w, u, i, a, t, undefined); return true; }
    } else {
      let j = -1, best = a.range;
      w.s.corpses.forEach((c, k) => { const d = dist(u.x, u.y, c.x, c.y); if (d < best) { best = d; j = k; } });
      if (j < 0) continue;
      const c = w.s.corpses.splice(j, 1)[0]!;
      cast(w, u, i, a, undefined, undefined, c.x, c.y);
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

function cast(w: World, u: Unit, i: number, a: AbilityDef, tu: Unit | undefined, tb: Building | undefined, px = u.x, py = u.y): void {
  const e = a.effect, d = unitDef(u), r = radiusOf(a);
  if (u.hero) u.hero.abilityCd[i] = a.cooldown;
  if (d.attack) u.cooldown = Math.max(u.cooldown, Math.round(attackTicks(w, u, d.attack) * 0.7));
  const mul = levelMul(u.type, u.hero) * effectMul(u, w.tick) * (u.owner < 0 ? monsterGrowth(w.tick) : 1);
  const own = selfCentred(u, a, r) || (!tu && !tb);
  const x = own ? px : tu ? tu.x : tb!.x + 1, y = own ? py : tu ? tu.y : tb!.y + 1;
  w.emit({ t: 'ability', src: u.id, ability: a.id, x, y, radius: r });
  switch (e.k) {
    case 'damage':
      if (r > 0 && own) splash(w, u.x, u.y, r, e.amount * mul, e.type, u.owner, u.id, d.attack?.vsBuilding ?? 0.5, 0);
      else if (a.range > 2 && tu) shoot(w, u, shotKind(u, a, e.type), tu.id, tu.x, tu.y, e.amount * mul, e.type, r);
      else strike(w, u, e.amount * mul, e.type, tu, tb, 1);
      break;
    case 'heal':
      if (r > 0) onUnits(w, u, own ? u.x : x, own ? u.y : y, r, 'ally', (o) => healUnit(w, o, e.amount * mul)); else if (tu) healUnit(w, tu, e.amount * mul);
      break;
    case 'status': status(w, u, e, tu, own ? u.x : x, own ? u.y : y); break;
    case 'summon':
      for (let k = 0; k < e.count; k++) {
        const f = w.grid.nearestFree(px, py) ?? { x: Math.floor(px), y: Math.floor(py) };
        const s = w.addUnit(e.unit, u.owner, f.x + 0.5, f.y + 0.5, 0);
        s.expireAt = w.tick + e.ticks;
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
        strike(w, u, e.amount * mul, 'blade', tu, undefined, 1);
      }
      break;
    case 'drain': {
      const got = strike(w, u, e.amount * mul, 'magic', tu, tb, 0.5);
      healUnit(w, u, got);
      break;
    }
  }
}

function status(w: World, u: Unit, e: { status: EffectKind; mag: number; ticks: number; radius: number; on: 'enemy' | 'ally' | 'self' }, tu: Unit | undefined, x: number, y: number): void {
  if (e.on === 'self') { addEffect(w, u, e.status, e.mag, e.ticks, u.owner); return; }
  if (e.radius <= 0) { if (tu) addEffect(w, tu, e.status, e.mag, e.ticks, u.owner); return; }
  onUnits(w, u, x, y, e.radius, e.on, (o) => addEffect(w, o, e.status, e.mag, big(o, e.status) ? Math.ceil(e.ticks / 2) : e.ticks, u.owner));
}
/** Les géants résistent en partie aux entraves. */
const big = (o: Unit, k: EffectKind): boolean => unitDef(o).radius >= 0.6 && (k === 'stun' || k === 'fear' || k === 'root');
