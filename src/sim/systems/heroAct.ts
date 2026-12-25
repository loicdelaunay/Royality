/** Corps des héros : exécute à chaque tick l'activité choisie par heroThink.ts. */
import { RULES, SHOP } from '../content/index.ts';
import type { Building, Flag, Unit } from '../types.ts';
import { useSupport } from './abilities.ts';
import { engage } from './combat.ts';
import { healUnit } from './effects.ts';
import { refreshMaxHp } from './kingdom.ts';
import { approach, approachPoint, halt, runFrom, type Move } from './move.ts';
import { flagDistance } from './flags.ts';
import { sheetOf } from './mods.ts';
import { solid } from './npc.ts';
import { flagTile } from './rules.ts';
import { besieger, nearestFoe } from './senses.ts';
import { dist, distToBuilding } from './spatial.ts';
import { bCx, bCy, bDef, done, strength } from './stats.ts';
import { purchaseAt, shopPrice } from './heroWishes.ts';
import { setActivity } from './heroThink.ts';
import type { World } from './world.ts';

const go = (w: World, u: Unit, b: Building, reach: number): Move => { const s = bDef(b).size; return approach(w, u, b.x, b.y, s, s, reach); };

/** Activité terminée : il réfléchit au tick suivant, sans passer par un « désœuvré » d'un dixième de seconde. */
function rethink(w: World, u: Unit): void { u.target = 0; halt(u); u.thinkAt = Math.min(u.thinkAt, w.tick + 1); }
/** Cible inaccessible : on souffle un peu avant d'y repenser, pour ne pas s'acharner. */
function giveUp(w: World, u: Unit): void { setActivity(w, u, 'idle', 0); halt(u); u.thinkAt = w.tick + 15; }

export function actHero(w: World, u: Unit): void {
  if (u.inside !== 0) { indoors(w, u); return; }
  if ((w.tick + u.id) % 10 === 0) {
    if (u.hero!.trinket > 0) healUnit(w, u, 1, false);
    // Régénération des édits et objets : la fraction s'accumule d'une seconde à l'autre.
    const g = sheetOf(u).regen, n = (w.tick + u.id) / 10, v = g > 0 ? Math.floor(g * (n + 1)) - Math.floor(g * n) : 0;
    if (v > 0) healUnit(w, u, v, false);
  }
  if (u.activity !== 'flee' && (w.tick + u.id) % 3 === 0 && u.cooldown <= 2) useSupport(w, u);
  switch (u.activity) {
    case 'fight': case 'hunt': assault(w, u, u.target); return;
    case 'raid': muster(w, u, u.target, undefined); return;
    case 'flagAttack': {
      const f = w.flags.get(u.target);
      if (f) muster(w, u, f.target, f); else rethink(w, u);
      return;
    }
    case 'flagExplore': case 'flagDefend': {
      const f = w.flags.get(u.target);
      if (!f) { rethink(w, u); return; }
      if (f.kind === 'explore') scout(w, u, f); else watch(w, u, f);
      return;
    }
    case 'defendHome': {
      const b = w.buildings.get(u.target);
      if (!b || w.tick - b.hurtAt > 90) { rethink(w, u); return; }
      const foe = go(w, u, b, 3) === 'arrived' ? besieger(w, u, b) : undefined;
      if (foe) setActivity(w, u, 'fight', foe.id);
      return;
    }
    case 'follow': {
      const o = w.units.get(u.target);
      if (!o || o.inside !== 0) { rethink(w, u); return; }
      const foe = o.activity === 'fight' || o.activity === 'flagAttack' || o.activity === 'raid' ? nearestFoe(w, u, 3) : undefined;
      if (foe) { engage(w, u, foe.id); return; }
      if (approach(w, u, o.x, o.y, 0, 0, 2.2) === 'stuck') giveUp(w, u);
      return;
    }
    case 'loot': {
      const d = w.s.drops.find((o) => o.id === u.target);
      if (!d) { rethink(w, u); return; }
      if (approach(w, u, d.x, d.y, 0, 0, 0.5) === 'stuck') giveUp(w, u);
      return;
    }
    case 'guard': { const q = w.s.quests.find((o) => o.target === u.target); if (q) stand(w, u, q.x, q.y, 0, dist(u.x, u.y, q.x, q.y)); else rethink(w, u); return; }
    case 'explore': case 'wander': case 'travel':
      if (approachPoint(w, u, 0.7) === 'moving') return;
      if (u.activity === 'wander') { setActivity(w, u, 'idle', 0); halt(u); } else rethink(w, u);
      return;
    case 'flee': escape(w, u); return;
    case 'rest': case 'buyPotion': case 'buyGear': case 'goHome': {
      const b = w.buildings.get(u.target);
      if (!b || !done(b)) { rethink(w, u); return; }
      const m = go(w, u, b, 0.95);
      if (m === 'arrived') enter(w, u, b); else if (m === 'stuck') giveUp(w, u);
      return;
    }
    default: return;
  }
}

function assault(w: World, u: Unit, target: number): void {
  const e = engage(w, u, target);
  if (e === 'gone') rethink(w, u); else if (e === 'stuck') giveUp(w, u);
}

/** Attaque en bande : le premier arrivé attend ses compagnons hors de portée au lieu de mourir en héros. */
function muster(w: World, u: Unit, target: number, f: Flag | undefined): void {
  const tu = w.units.get(target), tb = tu ? undefined : w.buildings.get(target);
  if (!tu && !tb) { rethink(w, u); return; }
  const d = tu ? dist(u.x, u.y, tu.x, tu.y) : distToBuilding(u.x, u.y, tb!);
  if (d > 9.5 && d < 13 && w.tick - u.hurtAt > 40 && awaiting(w, u, f, d)) { u.path = []; return; }
  assault(w, u, target);
}
/** Un compagnon qui vise la même chose est-il en chemin derrière, et a-t-on besoin de lui ? */
function awaiting(w: World, u: Unit, f: Flag | undefined, d: number): boolean {
  let late = false, near = strength(u);
  const x = f ? f.x : bCx(w.buildings.get(u.target)!), y = f ? f.y : bCy(w.buildings.get(u.target)!);
  for (const o of w.own(u.owner)) {
    if (o.id === u.id || !o.hero || o.hp <= 0 || o.inside !== 0) continue;
    const od = dist(o.x, o.y, x, y), sworn = o.activity === u.activity && o.target === u.target;
    // L'un des nôtres se bat déjà là-bas : attendre dehors, ce serait le regarder mourir.
    if (od < 9 && (sworn || o.activity === 'fight' || w.tick - o.hurtAt < 40)) return false;
    if (!sworn) continue;
    if (dist(o.x, o.y, u.x, u.y) < 6) near += strength(o);
    else if (od > d + 4 && od < d + 38) late = true;
  }
  if (!late) return false;
  let foe = 0;
  for (const o of w.near(x, y, 9, scratch)) if (!w.ally(o.owner, u.owner)) foe += strength(o);
  const b = f && f.target !== 0 ? w.buildings.get(f.target) : w.buildings.get(u.target);
  if (b && bDef(b).attack) foe += 90;
  return near < foe * 1.4;
}
const scratch: Unit[] = [];

function scout(w: World, u: Unit, f: Flag): void {
  const t = flagTile(w, u.owner, f.x, f.y);
  if (!t) { giveUp(w, u); return; }
  if (approach(w, u, t.x + 0.5, t.y + 0.5, 0, 0, 0.8) === 'stuck') giveUp(w, u);
}

function watch(w: World, u: Unit, f: Flag): void {
  const b = f.target !== 0 ? w.buildings.get(f.target) : undefined;
  // Un autel se garde de tout près : hors du cercle, on ne l'occupe pas.
  stand(w, u, f.x, f.y, b && !solid(b) ? bDef(b).size / 2 : 0, flagDistance(w, f, u.x, u.y));
}
/** Monte la garde : un poste fixe par héros autour du point, et on intercepte ce qui approche. */
function stand(w: World, u: Unit, x: number, y: number, half: number, away: number): void {
  if (away < RULES.defendRadius + 3 && (w.tick + u.id) % 4 === 0) {
    const foe = nearestFoe(w, u, 6);
    if (foe && dist(foe.x, foe.y, x, y) < RULES.defendRadius + 5) { setActivity(w, u, 'fight', foe.id); return; }
  }
  const [ox, oy] = POSTS[u.id % POSTS.length]!, p = w.grid.nearestFree(x + ox * (half + 1.5), y + oy * (half + 1.5), 4);
  if (p) approach(w, u, p.x + 0.5, p.y + 0.5, 0, 0, 0.6);
}
const POSTS: readonly (readonly [number, number])[] = [[0.7, 0.7], [1, 0], [0, 1], [-0.7, 0.7], [0.7, -0.7], [-1, 0], [0, -1], [-0.7, -0.7]];

function escape(w: World, u: Unit): void {
  const b = w.buildings.get(u.target);
  if (b && done(b)) {
    const m = go(w, u, b, 0.95);
    if (m === 'arrived') enter(w, u, b); else if (m === 'stuck') giveUp(w, u);
    return;
  }
  // Nulle part où aller : droit devant, loin du danger.
  const foe = nearestFoe(w, u, 9);
  if (foe) runFrom(w, u, foe.x, foe.y); else rethink(w, u);
}

// ───────────── À l'intérieur ─────────────
const BROWSE = 12;
function enter(w: World, u: Unit, b: Building): void {
  halt(u);
  u.inside = b.id; u.x = u.px = bCx(b); u.y = u.py = bCy(b);
  u.thinkAt = w.tick + BROWSE;
  if (u.activity === 'flee') u.activity = 'rest';
  const h = u.hero!, d = bDef(b);
  if (b.id === u.home && h.untaxed > 0) {
    const tax = Math.min(u.gold, Math.floor(h.untaxed * RULES.guildTax));
    u.gold -= tax; b.gold += tax; h.untaxed = 0;
  }
  // `target` reste sur l'auberge si la nuit est payée : c'est ce qui double le soin.
  if (d.role === 'inn' && u.activity === 'rest') {
    const night = shopPrice(w, u, SHOP.inn);
    if (u.gold >= night) { u.gold -= night; b.gold += night; u.target = b.id; } else u.target = 0;
  }
}
function indoors(w: World, u: Unit): void {
  const b = w.buildings.get(u.inside);
  if (!b) { w.leave(u); rethink(w, u); return; }
  if (u.activity === 'rest') {
    if ((w.tick + u.id) % 10 === 0) {
      const inn = bDef(b).role === 'inn' && u.target === b.id;
      healUnit(w, u, u.maxHp * RULES.guildHealPerSecond * (inn ? RULES.innHealMul : 1), false);
    }
    if (u.hp < u.maxHp * 0.96) return;
  } else if (w.tick < u.thinkAt) return;
  if (u.activity === 'buyGear' || u.activity === 'buyPotion') {
    if (buy(w, u, b)) { u.thinkAt = w.tick + 5; return; }
  }
  w.leave(u);
  setActivity(w, u, 'idle', 0);
  u.thinkAt = w.tick + 1;
}
/** Un achat à la fois ; rend true s'il a encore de quoi se laisser tenter. */
function buy(w: World, u: Unit, b: Building): boolean {
  const p = purchaseAt(w, u, b), h = u.hero!;
  if (!p) return false;
  u.gold -= p.price; b.gold += p.price;
  if (p.what === 'potion') h.potions++;
  else if (p.what === 'trinket') { h.trinket = 1; refreshMaxHp(u); }
  else if (p.what === 'weapon') h.weapon++;
  else h.armor++;
  return true;
}
