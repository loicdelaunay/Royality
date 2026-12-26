/** Les envies d'un héros et leur score (0..100 environ). Chaque fonction propose au plus quelques options. */
import { LAIRS, RULES, SHOP } from '../content/index.ts';
import type { Activity, Building, EntityId, Flag, Unit } from '../types.ts';
import { isHealer } from './abilities.ts';
import { targetable } from './combat.ts';
import { EXPLORERS, flagDistance } from './flags.ts';
import { realmMod, sheetOf } from './mods.ts';
import { flagTile } from './rules.ts';
import { balance, besieger } from './senses.ts';
import { dist, distToBuilding } from './spatial.ts';
import { bCx, bCy, bDef, bMaxHp, done, has, strength, unitDef } from './stats.ts';
import { refuge, type Mind } from './heroThink.ts';
import type { World } from './world.ts';

const add = (m: Mind, a: Activity, target: EntityId, s: number, x = -1, y = -1): void => { m.options.push({ a, target, x, y, s }); };
/** Le royaume commence à lorgner chez les voisins après ce délai. */
const RAID_FROM = 3600;
/** En dessous de ce score, une prime est jugée indigne. */
const FLAG_FLOOR = 27;

export function wishes(m: Mind): void {
  fight(m);
  rest(m);
  shop(m);
  flags(m);
  defend(m);
  hunt(m);
  loot(m);
  legend(m);
  explore(m);
  raid(m);
  follow(m);
  stroll(m);
}

/** Peut-il gagner ? Rend une pénalité de danger, ou null si c'est de la folie. Déjà engagé, il s'accroche davantage. */
function dare(m: Mind, target: EntityId, x: number, y: number, extraFriend: number, courage = 1, r = 7): number | null {
  const { w, u } = m;
  if (u.target === target) courage *= 1.35;
  const b = balance(w, x, y, r, u.owner, u.id);
  // Les renforts annoncés sont souvent déjà sur place : on ne les compte pas deux fois.
  const mine = m.power * (0.4 + 0.6 * m.frac) + Math.max(b.friend, extraFriend) + 0.3 * Math.min(b.friend, extraFriend);
  const odds = b.foe / Math.max(1, mine), bold = m.bold * courage;
  if (odds > bold) return null;
  return Math.max(0, odds - 0.4) * 22 * (1.25 - u.hero!.courage / 100);
}
/** Part de murs déjà abattue, 0..1. */
const cracked = (b: Building | undefined): number => (b ? 1 - Math.max(0, b.hp) / bMaxHp(b) : 0);
/** Compagnons à moins de r, qui viendraient sans doute aider. */
function company(m: Mind, r: number): { n: number; power: number } {
  const { w, u } = m;
  let n = 0, power = 0;
  for (const o of w.own(u.owner)) {
    if (!o.hero || o.id === u.id || o.hp < o.maxHp * 0.4 || o.inside !== 0 || dist(o.x, o.y, u.x, u.y) > r) continue;
    n++; power += strength(o);
  }
  return { n, power };
}

// ───────────── Combat immédiat ─────────────
function fight(m: Mind): void {
  const { w, u } = m, h = u.hero!;
  if (m.foes.length === 0) return;
  const cur = u.activity, focused = cur.startsWith('flag') || cur === 'rest' || cur === 'buyGear' || cur === 'buyPotion' || cur === 'goHome' || cur === 'raid' || cur === 'guard' || cur === 'loot';
  // Pendant un siège, on nettoie d'abord les défenseurs avant de retourner taper sur les murs.
  const siege = cur === 'raid' || (cur === 'flagAttack' && w.buildings.has(w.flags.get(u.target)?.target ?? 0));
  const reach = siege ? 6 : focused ? 4 : unitDef(u).sight + 1;
  const odds = m.foePower / Math.max(1, m.power * (0.4 + 0.6 * m.frac) + m.friendPower);
  let best: Unit | undefined, score = -Infinity;
  for (const o of m.foes) {
    const d = dist(o.x, o.y, u.x, u.y), od = unitDef(o);
    const ot = o.target !== 0 && o.target !== u.id ? w.units.get(o.target) : undefined;
    const bullying = ot !== undefined && w.ally(ot.owner, u.owner) && od.attack !== null;
    if (d > reach && o !== m.attacker && !bullying) continue;
    const s = 12 - d * 2.4 + (o.id === m.attacker?.id ? 9 : 0) + (bullying ? 2 + h.loyalty * 0.05 : 0) + (1 - o.hp / o.maxHp) * 5
      + (o.id === u.target ? 4 : 0) + (od.attack ? 0 : (o.activity === 'repair' ? 0 : -5) + Math.min(8, o.gold * h.greed * 0.002)) + (od.role === 'hero' ? 2 : 0);
    if (s > score) { score = s; best = o; }
  }
  if (!best) return;
  const struck = m.attacker !== undefined;
  if (odds > m.bold * (struck ? 1.6 : 1) && !(struck && m.closestD < 2)) return;
  add(m, 'fight', best.id, 60 + score * 1.2 + h.courage * 0.08 + (struck ? 14 : 0) + (siege && unitDef(best).attack ? 18 : 0) - Math.max(0, odds - 0.6) * 12);
}

// ───────────── Se soigner, se reposer, payer l'impôt ─────────────
function rest(m: Mind): void {
  const { w, u } = m, h = u.hero!, undead = w.player(u.owner).race === 'undead';
  // Les morts-vivants ne se reposent que contraints et forcés.
  if (m.frac < (undead ? 0.5 : 0.68)) {
    const b = refuge(m, !undead);
    if (b) add(m, 'rest', b.id, 27 + (1 - m.frac) * 76 - distToBuilding(u.x, u.y, b) * 0.2);
  }
  if (m.home && h.untaxed >= 45 && done(m.home)) {
    add(m, 'goHome', m.home.id, Math.min(36, 8 + h.untaxed * 0.12) + h.loyalty * 0.08 - distToBuilding(u.x, u.y, m.home) * 0.22);
  }
}

// ───────────── Achats ─────────────
/** Prix payé par ce héros : les édits de son royaume négocient pour lui. */
export const shopPrice = (w: World, u: Unit, base: number): number => Math.round(base * realmMod(w, u.owner, 'shopPrice', u.type));
export type Purchase = 'potion' | 'trinket' | 'weapon' | 'armor';
const tag = (w: World, u: Unit, base: number | undefined): number | undefined => (base === undefined ? undefined : shopPrice(w, u, base));
/** Ce qu'il achèterait dans ce bâtiment, le plus utile d'abord. */
export function purchaseAt(w: World, u: Unit, b: Building): { what: Purchase; price: number } | null {
  const h = u.hero!, known = w.player(b.owner).research, role = bDef(b).role;
  if (role === 'forge') {
    const wp = tag(w, u, SHOP.weapon[h.weapon]), ar = tag(w, u, SHOP.armor[h.armor]);
    const canW = wp !== undefined && known.includes(`weapon${h.weapon + 1}`) && u.gold >= wp, canA = ar !== undefined && known.includes(`armor${h.armor + 1}`) && u.gold >= ar;
    if (canW && (!canA || h.weapon <= h.armor)) return { what: 'weapon', price: wp };
    return canA ? { what: 'armor', price: ar } : null;
  }
  if (role !== 'market') return null;
  const drink = shopPrice(w, u, SHOP.potion), gem = shopPrice(w, u, SHOP.trinket);
  if (h.trinket === 0 && known.includes('trinkets') && u.gold >= gem + drink) return { what: 'trinket', price: gem };
  return h.potions < SHOP.maxPotions && known.includes('potions') && u.gold >= drink ? { what: 'potion', price: drink } : null;
}
function shop(m: Mind): void {
  const { w, u } = m, h = u.hero!;
  if (unitDef(u).titan) return;
  if (u.gold < shopPrice(w, u, SHOP.potion)) return;
  for (const b of w.ownBuildings(u.owner)) {
    const r = bDef(b).role;
    if ((r !== 'market' && r !== 'forge') || !done(b)) continue;
    const p = purchaseAt(w, u, b);
    if (!p) continue;
    const d = distToBuilding(u.x, u.y, b) * 0.3;
    if (p.what === 'potion') add(m, 'buyPotion', b.id, 36 - h.potions * 9 + (100 - h.courage) * 0.08 - d);
    else add(m, 'buyGear', b.id, 44 + Math.min(10, (u.gold / p.price) * 3) - d);
  }
}

// ───────────── Primes ─────────────
function flags(m: Mind): void {
  const { w, u } = m, h = u.hero!;
  let mocked = false;
  for (const f of w.s.flags) {
    if (f.owner !== u.owner) continue;
    const s = flagScore(m, f);
    if (s === null) continue;
    const cur = u.target === f.id;
    if (s < FLAG_FLOOR - (cur ? 8 : 0)) {
      // Une prime indigne se refuse avec panache.
      if (!mocked && s > 5 && w.tick - f.bornAt < 400 && m.closestD > 6) { mocked = true; w.speak(u, 'flagRefuse', 0.05 + (100 - h.loyalty) * 0.0012); }
      continue;
    }
    add(m, f.kind === 'attack' ? 'flagAttack' : f.kind === 'explore' ? 'flagExplore' : 'flagDefend', f.id, s);
  }
}
/** Attrait = or x cupidité ÷ distance, pondéré par le danger et la loyauté. null = impossible ou trop dangereux. */
export function flagScore(m: Mind, f: Flag): number | null {
  const { w, u } = m, h = u.hero!;
  if (f.gold <= 0 || (f.kind === 'explore' && f.shares.some((s) => s[0] === u.id))) return null;
  const c = w.followers.get(f.id), mine = u.target === f.id ? 1 : 0, others = Math.max(0, (c?.n ?? 0) - mine);
  if (f.kind === 'explore' && others >= EXPLORERS + 1 - f.shares.length && !mine) return null;
  if (f.kind === 'defend' && others >= 4 && !mine) return null;
  const d = flagDistance(w, f, u.x, u.y);
  const cut = f.kind === 'attack' ? 0.18 : f.kind === 'defend' ? 0.1 : 0;
  const purse = Math.min(f.gold, f.kind === 'defend' ? 400 : 9999) / (1 + cut * others);
  const lure = purse * (0.5 + h.greed / 100) * sheetOf(u).flagPull;
  let s = (92 * lure) / (lure + 105) + h.loyalty * 0.12 - d * 0.34;
  if (f.kind === 'explore') s += h.curiosity * 0.1;
  const crowd = company(m, 18), help = Math.max(0, (c?.power ?? 0) - (mine ? m.power : 0)) + crowd.power * 0.45;
  // Une grosse prime rend téméraire, des murs déjà lézardés aussi ; à plusieurs, on ose davantage.
  const crack = f.kind === 'attack' ? cracked(w.buildings.get(f.target)) : 0;
  s += crack * 14;
  const danger = dare(m, f.id, f.x, f.y, help, (1 + f.gold / 700 + crack * 0.5) * (f.kind === 'defend' ? 1.6 : 1));
  if (danger === null) return null;
  s -= danger;
  if (m.frac < 0.55) s -= (0.55 - m.frac) * 90;
  if (f.kind === 'explore' && !flagTile(w, u.owner, f.x, f.y)) return null;
  if (f.kind === 'attack') {
    const t = w.units.get(f.target);
    if (t && !targetable(w, t, u.x, u.y)) return null;
  }
  // À deux pas du but, on ne se laisse plus distraire.
  return mine && d < 6 ? s + 10 : s;
}

// ───────────── Défendre les siens ─────────────
function defend(m: Mind): void {
  const { w, u } = m, h = u.hero!;
  for (const p of w.s.players) {
    if (!p.alive || !w.ally(p.slot, u.owner)) continue;
    for (const b of w.ownBuildings(p.slot)) {
      if (w.tick - b.hurtAt > 60) continue;
      const d = distToBuilding(u.x, u.y, b);
      // Déjà sur place face à l'ennemi : c'est l'envie de se battre qui prend le relais.
      if (d > 45 || (d < 8 && m.foes.length > 0 && u.activity === 'fight')) continue;
      const foe = besieger(w, u, b);
      if (!foe) continue;
      // Arrivé au pied du mur, c'est l'assaillant lui-même qu'il vise, fût-il de l'autre côté.
      const palace = bDef(b).role === 'palace', there = d < 4, goal = there ? foe.id : b.id;
      const danger = dare(m, goal, bCx(b), bCy(b), company(m, 15).power * 0.5, palace ? 2 : 1.35);
      if (danger === null) continue;
      add(m, there ? 'fight' : 'defendHome', goal, 26 + h.loyalty * 0.4 + (palace ? 20 : 0) + (b.id === u.home ? 14 : 0) + (p.slot === u.owner ? 0 : -14) - d * 0.5 - danger);
    }
  }
}

// ───────────── Chasser ─────────────
function hunt(m: Mind): void {
  const { w, u } = m, h = u.hero!, team = w.team(u.owner);
  const base = 17 + h.courage * 0.27 - (m.frac < 0.6 ? (0.6 - m.frac) * 80 : 0);
  let best: Unit | undefined, score = -Infinity;
  for (const o of w.own(-1)) {
    if (o.hp <= 0) continue;
    const d = dist(o.x, o.y, u.x, u.y);
    if (d > 26 || w.sight(team, o.x, o.y) !== 2) continue;
    const s = base + Math.min(20, unitDef(o).bounty * 0.17) - d * 0.75 + (o.id === u.target ? 3 : 0);
    if (s > score && w.grid.connected(Math.floor(u.x), Math.floor(u.y), Math.floor(o.x), Math.floor(o.y))) { score = s; best = o; }
  }
  if (best) {
    const danger = dare(m, best.id, best.x, best.y, 0);
    if (danger !== null) add(m, 'hunt', best.id, score - danger);
  }
  // Une tanière est un gros morceau : seul et débutant, on la laisse aux primes et aux bandes.
  const friends = company(m, 14);
  if (h.level < 2 && friends.n < 2 && u.activity !== 'hunt') return;
  let lair: Building | undefined;
  score = -Infinity;
  for (const b of w.ownBuildings(-1)) {
    const d = distToBuilding(u.x, u.y, b);
    if (d > 34 || !LAIRS[b.type] || w.sightOf(team, b) === 0) continue;
    const s = base - 15 + h.greed * 0.04 + LAIRS[b.type]!.reward * 0.012 - d * 0.6 + (b.id === u.target ? 3 : 0);
    if (s > score) { score = s; lair = b; }
  }
  if (lair) {
    const danger = dare(m, lair.id, bCx(lair), bCy(lair), friends.power * 0.4, 0.95, 9);
    if (danger !== null) add(m, 'hunt', lair.id, score - danger + Math.min(9, friends.n * 2.5) + h.level * 1.2);
  }
}

// ───────────── Légendes ─────────────
/** Un objet légendaire traîne par terre : le ramasser fait battre les cœurs, surtout les plus cupides. */
function loot(m: Mind): void {
  if (unitDef(m.u).titan) return;
  const { w, u } = m, h = u.hero!, team = w.team(u.owner);
  for (const o of w.s.drops) {
    const d = dist(o.x, o.y, u.x, u.y);
    if (d > 32 || (o.last !== u.owner && w.sight(team, o.x, o.y) !== 2) || !w.grid.connected(Math.floor(u.x), Math.floor(u.y), Math.floor(o.x), Math.floor(o.y))) continue;
    const danger = d < 3 ? 0 : dare(m, o.id, o.x, o.y, 0, 1.3);
    if (danger !== null) add(m, 'loot', o.id, 48 + h.greed * 0.3 + (h.item ? -8 : 0) + (d < 4 ? 14 : 0) - d * 0.8 - danger);
  }
}
/** Objectifs disputés : petite envie d'y aller sans être payé, si l'on est curieux ou brave et pas trop seul. */
function legend(m: Mind): void {
  const { w, u } = m, h = u.hero!;
  if (w.s.quests.length === 0 || m.frac < 0.7) return;
  for (const q of w.s.quests) {
    const t = w.units.get(q.target), x = t ? t.x : q.x, y = t ? t.y : q.y, d = dist(x, y, u.x, u.y);
    if (d > 45 || (t && !targetable(w, t, u.x, u.y))) continue;
    const altar = q.kind === 'altar', friends = company(m, 16);
    const danger = dare(m, q.target, x, y, friends.power * 0.7, altar ? 1.1 : 0.95, 9);
    if (danger === null) continue;
    const s = 12 + (h.curiosity + h.courage) * 0.13 + Math.min(12, friends.n * 3) + (altar && d < RULES.altarRadius + 2 ? 10 : 0) - d * 0.4 - danger;
    add(m, altar ? 'guard' : 'hunt', q.target, s);
  }
}

// ───────────── Explorer ─────────────
function explore(m: Mind): void {
  const { w, u } = m, h = u.hero!, grid = w.vision.grid(w.team(u.owner)), W = w.map.w;
  if (m.frac < 0.7) return;
  if (u.activity === 'explore' && u.dx >= 0 && grid[Math.floor(u.dy) * W + Math.floor(u.dx)] === 0) {
    add(m, 'explore', 0, 14 + h.curiosity * 0.34, u.dx, u.dy);
    return;
  }
  let bx = -1, by = -1, score = -Infinity;
  for (let i = 0; i < 7; i++) {
    const R = i < 4 ? 16 : 34;
    const x = Math.floor(u.x) + w.int(-R, R), y = Math.floor(u.y) + w.int(-R, R);
    if (x < 1 || y < 1 || x >= W - 1 || y >= w.map.h - 1 || grid[y * W + x] !== 0 || w.grid.isBlocked(x, y)) continue;
    if (!w.grid.connected(Math.floor(u.x), Math.floor(u.y), x, y)) continue;
    const s = 14 + h.curiosity * 0.34 - dist(x, y, u.x, u.y) * 0.4;
    if (s > score) { score = s; bx = x; by = y; }
  }
  if (bx >= 0) add(m, 'explore', 0, score, bx + 0.5, by + 0.5);
}

// ───────────── Piller ─────────────
function raid(m: Mind): void {
  const { w, u } = m, h = u.hero!, team = w.team(u.owner);
  if (w.tick < RAID_FROM || m.frac < 0.75) return;
  const friends = company(m, 13);
  // Jamais seul : il faut des compagnons, ou déjà un nom.
  if (friends.n < 2 && h.level < 6 && u.activity !== 'raid') return;
  let best: Building | undefined, score = -Infinity;
  for (const p of w.s.players) {
    if (!p.alive || w.ally(p.slot, u.owner)) continue;
    for (const b of w.ownBuildings(p.slot)) {
      const d = distToBuilding(u.x, u.y, b);
      if (d > 80 || w.sightOf(team, b) === 0) continue;
      const s = -d * 0.3 + Math.min(8, b.gold * 0.04) + (b.id === u.target ? 4 : 0) - (bDef(b).attack ? 6 : 0) + cracked(b) * 14;
      if (s > score) { score = s; best = b; }
    }
  }
  if (!best) return;
  const danger = dare(m, best.id, bCx(best), bCy(best), friends.power * 0.8, 0.9 + cracked(best) * 0.4, 9);
  if (danger === null) return;
  const late = Math.min(14, ((w.tick - RAID_FROM) / 600) * 0.8);
  add(m, 'raid', best.id, 4 + h.greed * 0.12 + h.courage * 0.14 + late + Math.min(10, friends.n * 2.5) + h.level + score - danger);
}

// ───────────── Accompagner ─────────────
const BUSY: ReadonlySet<Activity> = new Set<Activity>(['fight', 'hunt', 'raid', 'flagAttack', 'flagExplore', 'flagDefend', 'explore', 'defendHome']);
function follow(m: Mind): void {
  const { w, u } = m, h = u.hero!;
  if (!isHealer(u)) return;
  let best: Unit | undefined, score = -Infinity;
  for (const o of w.own(u.owner)) {
    if (!o.hero || o.id === u.id || o.hp <= 0 || o.inside !== 0 || !BUSY.has(o.activity) || isHealer(o)) continue;
    const d = dist(o.x, o.y, u.x, u.y);
    if (d > 30) continue;
    const s = 33 + h.loyalty * 0.14 + o.hero.level - d * 0.5 + (o.activity.startsWith('flag') || o.activity === 'raid' ? 5 : 0) + (o.id === u.target ? 4 : 0);
    if (s > score) { score = s; best = o; }
  }
  if (best) add(m, 'follow', best.id, score);
}

// ───────────── Flâner ─────────────
function stroll(m: Mind): void {
  const { w, u } = m;
  if (u.activity === 'wander' && u.dx >= 0) { add(m, 'wander', 0, 11, u.dx, u.dy); return; }
  if (u.activity === 'idle' && !has(u, 'fear', w.tick) && w.rand() < 0.8) {
    w.speak(u, 'idle', 0.012);
    add(m, 'idle', 0, 11);
    return;
  }
  const c = m.home ?? w.palace(u.owner);
  if (!c) { add(m, 'idle', 0, 10); return; }
  const f = w.grid.nearestFree(bCx(c) + w.int(-6, 6), bCy(c) + w.int(-6, 6), 5);
  if (f) add(m, 'wander', 0, 12, f.x + 0.5, f.y + 0.5); else add(m, 'idle', 0, 10);
}
