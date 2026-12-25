/**
 * Tête des héros : à chaque réflexion, toutes les envies possibles reçoivent un score, la meilleure l'emporte
 * si elle dépasse nettement l'activité en cours. Les envies sont calculées dans heroWishes.ts.
 */
import { SHOP } from '../content/index.ts';
import type { Activity, Building, EntityId, SpeechKind, Unit } from '../types.ts';
import { healUnit } from './effects.ts';
import { targetable } from './combat.ts';
import { homeFor } from './kingdom.ts';
import { halt } from './move.ts';
import { dist, distToBuilding } from './spatial.ts';
import { bDef, buildingStrength, done, has, strength, unitDef } from './stats.ts';
import { wishes } from './heroWishes.ts';
import type { World } from './world.ts';

export interface Wish { a: Activity; target: EntityId; x: number; y: number; s: number }
/** Ce que le héros perçoit et ressent, calculé une fois par réflexion. */
export interface Mind {
  w: World; u: Unit;
  frac: number;
  /** Rapport de force qu'il accepte : 1 = à égalité. */
  bold: number;
  power: number;
  /** Ennemis à portée de vue, et forces locales. */
  foes: Unit[]; foePower: number; friendPower: number;
  closest: Unit | undefined; closestD: number;
  /** Ennemi qui s'en prend à lui en ce moment. */
  attacker: Unit | undefined;
  home: Building | undefined;
  options: Wish[];
}
/** Inertie : une nouvelle envie doit battre l'actuelle d'autant. */
const INERTIA = 13;
const PURPOSEFUL: ReadonlySet<Activity> = new Set<Activity>(['flagAttack', 'flagExplore', 'flagDefend', 'rest', 'buyGear', 'buyPotion', 'goHome']);

const seen: Unit[] = [], blds: Building[] = [];
function perceive(w: World, u: Unit): Mind {
  const h = u.hero!, r = Math.max(7, unitDef(u).sight);
  let home = w.buildings.get(u.home);
  if (!home || !done(home)) { u.home = homeFor(w, u.owner, u.type); home = w.buildings.get(u.home); }
  const m: Mind = {
    w, u, frac: u.hp / u.maxHp, bold: 0.55 + h.courage * 0.0085 + h.level * 0.05, power: strength(u),
    foes: [], foePower: 0, friendPower: 0, closest: undefined, closestD: Infinity, attacker: undefined, home, options: [],
  };
  for (const o of w.near(u.x, u.y, r, seen)) {
    if (w.ally(o.owner, u.owner)) { if (o.id !== u.id && unitDef(o).attack) m.friendPower += strength(o); continue; }
    if (!targetable(w, o, u.x, u.y)) continue;
    const d = dist(o.x, o.y, u.x, u.y);
    m.foes.push(o); m.foePower += strength(o);
    if (d < m.closestD) { m.closestD = d; m.closest = o; }
    if (o.target === u.id && unitDef(o).attack && d < (unitDef(o).attack!.range > 2 ? 8 : 3) && (!m.attacker || d < dist(m.attacker.x, m.attacker.y, u.x, u.y))) m.attacker = o;
  }
  for (const b of w.nearBuildings(u.x, u.y, 9, blds)) {
    const a = bDef(b).attack?.[b.level - 1];
    if (!a || distToBuilding(u.x, u.y, b) > a.range) continue;
    if (w.ally(b.owner, u.owner)) m.friendPower += buildingStrength(b); else m.foePower += buildingStrength(b);
  }
  // Près de son palais, on se bat avec plus de cœur.
  const palace = w.palace(u.owner);
  if (palace && distToBuilding(u.x, u.y, palace) < 9) m.bold *= 1.5;
  if (has(u, 'rage', w.tick) || has(u, 'bless', w.tick)) m.bold *= 1.25;
  return m;
}

/** Seuil de fuite : un brave tient jusqu'à 18 % de ses PV, un prudent décroche vers 40 %. */
export const fleeAt = (courage: number): number => 0.5 - courage * 0.0034;

const SPEECH: Partial<Record<Activity, [SpeechKind, number]>> = {
  flagAttack: ['flagAccept', 0.8], flagExplore: ['flagAccept', 0.8], flagDefend: ['flagAccept', 0.8], explore: ['explore', 0.25],
  raid: ['raid', 0.35], defendHome: ['defend', 0.5], flee: ['flee', 0.75], rest: ['rest', 0.35], buyGear: ['shop', 0.5], buyPotion: ['shop', 0.3],
};
/** Change d'activité. Sans effet si rien ne change, pour ne pas perdre le chemin en cours. */
export function setActivity(w: World, u: Unit, a: Activity, target: EntityId, x = -1, y = -1): void {
  if (u.activity === a && u.target === target && (x < 0 || (Math.abs(u.dx - x) < 0.01 && Math.abs(u.dy - y) < 0.01))) return;
  const fresh = u.activity !== a || (a !== 'fight' && u.target !== target);
  u.activity = a; u.target = target; u.path = []; u.dx = x; u.dy = y;
  const s = SPEECH[a];
  if (fresh && s) w.speak(u, s[0], s[1]);
}

export function thinkHero(w: World, u: Unit): void {
  const t = w.tick, h = u.hero!;
  // À l'intérieur, `thinkAt` sert de minuterie de visite (heroAct.ts).
  if (u.inside !== 0) return;
  u.thinkAt = t + 7 + (u.id % 3);
  const m = perceive(w, u);
  const pressed = m.foes.length > 0 || t - u.hurtAt < 30;
  if (h.potions > 0 && m.frac < 0.45 && pressed) {
    h.potions--;
    healUnit(w, u, u.maxHp * SHOP.potionHeal);
    m.frac = u.hp / u.maxHp;
  }
  if (mustFlee(m, pressed)) { flee(m); return; }
  if (u.activity === 'flee' && m.foes.length > 0 && m.closestD < 7 && m.frac < 0.6 && u.target !== 0) return;

  wishes(m);
  let best: Wish | undefined;
  for (const o of m.options) {
    let s = o.s + (w.rand() - 0.5) * 5;
    if (o.a === u.activity && o.target === u.target) s += INERTIA;
    o.s = s;
    if (!best || s > best.s) best = o;
  }
  if (!best) return;
  setActivity(w, u, best.a, best.target, best.x, best.y);
}

function mustFlee(m: Mind, pressed: boolean): boolean {
  const { u, w } = m, h = u.hero!;
  if (!pressed) return false;
  const threat = m.closest && (m.closestD < 7 || m.attacker);
  if (m.frac < fleeAt(h.courage) && (threat || w.tick - u.hurtAt < 25)) return true;
  // Débordé : il décroche s'il est déjà entamé et que le combat est clairement perdu.
  return m.attacker !== undefined && m.frac < 0.7 && m.foePower > (m.power + m.friendPower) * m.bold * 1.7 && !PURPOSEFUL.has(u.activity);
}

/** Abri : le bâtiment ami le plus proche où entrer, en évitant de foncer à travers les ennemis. */
export function refuge(m: Mind, inn: boolean): Building | undefined {
  const { w, u } = m;
  let best: Building | undefined, score = Infinity;
  for (const b of w.ownBuildings(u.owner)) {
    if (!done(b)) continue;
    const r = bDef(b).role;
    const guild = r.startsWith('guild');
    if (!(guild || r === 'palace' || (r === 'inn' && inn))) continue;
    if (guild && b.id !== u.home && bDef(b).recruits !== u.type) continue;
    let s = distToBuilding(u.x, u.y, b) + (r === 'palace' ? 4 : 0) - (r === 'inn' ? 5 : 0) - (b.id === u.home ? 4 : 0) - (b.id === u.target ? 3 : 0);
    if (m.closest) {
      const c = m.closest, bx = b.x + 1.5 - u.x, by = b.y + 1.5 - u.y;
      if (bx * (c.x - u.x) + by * (c.y - u.y) > 0 && m.closestD < distToBuilding(u.x, u.y, b)) s += 6;
    }
    if (s < score) { score = s; best = b; }
  }
  return best;
}
function flee(m: Mind): void {
  const { w, u } = m;
  const b = refuge(m, w.player(u.owner).race !== 'undead');
  if (b) { setActivity(w, u, 'flee', b.id); return; }
  halt(u);
  setActivity(w, u, 'flee', 0);
}
