/** Monstres : tanières, rôde, raids. */
import { LAIRS, RULES } from '../content/index.ts';
import type { Building, Point, Unit } from '../types.ts';
import { engage } from './combat.ts';
import { approach, approachPoint, halt } from './move.ts';
import { lairOf } from './quests.ts';
import { nearestFoe, nearestFoeBuilding } from './senses.ts';
import { dist, distToBuilding } from './spatial.ts';
import { bCx, bCy, bDef, unitDef } from './stats.ts';
import { healUnit } from './effects.ts';
import type { World } from './world.ts';

const ROAM = 7, LEASH = 14, AGGRO = 5.5;

export function lairMax(w: World, b: Building): number {
  return Math.max(1, Math.round(LAIRS[b.type]!.max * RULES.monsterMul[w.s.config.options.monsters]));
}

export function tickLair(w: World, b: Building): void {
  const info = LAIRS[b.type]!, n = w.homeCount.get(b.id) ?? 0;
  // Une tanière attaquée se vide plus vite de ses habitants.
  if (b.timer > 0) b.timer -= w.tick - b.hurtAt < 50 ? 2 : 1;
  if (b.timer <= 0 && n < lairMax(w, b)) {
    b.timer = Math.round(info.everyTicks * (0.85 + w.rand() * 0.3));
    const at = w.door(b, w.s.nextId), type = info.spawns[w.int(0, info.spawns.length - 1)]!;
    const u = w.addUnit(type, -1, at.x, at.y, b.id);
    u.activity = 'wander';
  }
  if (--b.timer2 > 0) return;
  b.timer2 = RULES.raidEveryTicks + w.int(0, 300);
  if (n > 0) raid(w, b);
}

/** Envoie la bande vers le bâtiment de royaume le plus proche. */
function raid(w: World, lair: Building): void {
  let best: Building | undefined, d = Infinity;
  const x = bCx(lair), y = bCy(lair);
  for (const b of w.s.buildings) {
    if (b.owner < 0 || b.hp <= 0) continue;
    const e = distToBuilding(x, y, b);
    if (e < d) { d = e; best = b; }
  }
  if (!best) return;
  let sent = 0;
  for (const u of w.own(-1)) {
    if (u.home !== lair.id || u.hp <= 0) continue;
    u.activity = 'raid'; u.target = best.id; u.thinkAt = w.tick + 1 + (u.id % 5);
    halt(u); sent++;
  }
  if (sent > 0) w.alert(best.owner, 'monsterRaid', x, y, lair.type, 100);
}

/** Cible de raid suivante quand la première est tombée : un bâtiment proche, sinon retour au bercail. */
export function nextPrey(w: World, u: Unit): void {
  const b = nearestFoeBuilding(w, u, 12);
  if (b) { u.activity = 'raid'; u.target = b.id; halt(u); return; }
  u.target = 0;
  if (w.buildings.has(u.home)) { u.activity = 'goHome'; halt(u); return; }
  // Sans tanière ni proie, il erre là où il se trouve.
  if (u.activity === 'wander' && u.dx >= 0) return;
  const f = w.rand() < 0.3 ? w.grid.nearestFree(u.x + w.int(-9, 9), u.y + w.int(-9, 9), 4) : null;
  halt(u);
  if (f) { u.activity = 'wander'; u.dx = f.x + 0.5; u.dy = f.y + 0.5; } else u.activity = 'idle';
}

export function thinkMonster(w: World, u: Unit): void {
  u.thinkAt = w.tick + 8 + (u.id % 4);
  // En mission, un raid peut aussi viser quelqu'un.
  if (u.activity === 'raid') { if (!w.buildings.has(u.target) && !w.units.has(u.target)) nextPrey(w, u); return; }
  // Une bête légendaire n'a pas de tanière : elle rôde autour du lieu de son objectif.
  const den = w.buildings.get(u.home), beat = den || u.home === 0 ? undefined : lairOf(w, u);
  const home = den ? { x: bCx(den), y: bCy(den) } : beat && { x: beat.x, y: beat.y };
  const away = home ? dist(u.x, u.y, home.x, home.y) : 0;
  // Trop loin de chez lui, il rentre sans se laisser provoquer, sauf si on le frappe.
  if (u.activity === 'goHome' && away > ROAM && w.tick - u.hurtAt > 20) return;
  const foe = nearestFoe(w, u, Math.min(AGGRO, unitDef(u).sight));
  if (foe && (!home || dist(foe.x, foe.y, home.x, home.y) < LEASH)) { u.activity = 'fight'; u.target = foe.id; return; }
  if (u.activity === 'fight') {
    const t = w.units.get(u.target);
    if (t && dist(t.x, t.y, u.x, u.y) < 9 && away < LEASH + 3) return;
    if (!home) { nextPrey(w, u); return; }
    if (beat) { roam(w, u, home); return; }
    u.activity = 'goHome'; u.target = 0; halt(u);
    return;
  }
  if (!home) { nextPrey(w, u); return; }
  // Un bâtiment posé sous le nez de la tanière finit par agacer.
  const b = nearestFoeBuilding(w, u, 4.5);
  if (b && !beat && w.tick % 3 === 0) { u.activity = 'raid'; u.target = b.id; halt(u); return; }
  if (u.activity === 'wander' && u.dx >= 0) return;
  if (w.rand() < 0.75 && away <= ROAM) { u.activity = 'idle'; return; }
  roam(w, u, home);
}
/** Se promène autour de chez lui. */
function roam(w: World, u: Unit, home: Point): void {
  const f = w.grid.nearestFree(home.x + (w.rand() * 2 - 1) * ROAM * 0.8, home.y + (w.rand() * 2 - 1) * ROAM * 0.8, 4);
  if (!f) return;
  u.activity = 'wander'; u.target = 0; u.path = []; u.dx = f.x + 0.5; u.dy = f.y + 0.5;
}

const TIRED = 0.03;
export function actMonster(w: World, u: Unit): void {
  switch (u.activity) {
    case 'fight': {
      const e = engage(w, u, u.target);
      if (e === 'gone' || e === 'stuck') { u.activity = 'idle'; u.target = 0; halt(u); u.thinkAt = Math.min(u.thinkAt, w.tick + 2); }
      return;
    }
    case 'raid': {
      // Une victime sur le chemin passe avant le mur, sans oublier l'objectif.
      const foe = (w.tick + u.id) % 5 === 0 || u.cooldown === 0 ? nearestFoe(w, u, w.tick - u.hurtAt < 12 ? 7 : 3.5) : undefined;
      if (foe && engage(w, u, foe.id) !== 'gone') return;
      const e = engage(w, u, u.target);
      if (e === 'gone' || e === 'stuck') nextPrey(w, u);
      return;
    }
    case 'goHome': {
      const home = w.buildings.get(u.home);
      if (!home) { u.activity = 'idle'; return; }
      const s = bDef(home).size;
      if (approach(w, u, home.x, home.y, s, s, 3) !== 'moving') { u.activity = 'idle'; halt(u); }
      break;
    }
    case 'wander': if (approachPoint(w, u, 0.5) !== 'moving') { u.activity = 'idle'; halt(u); } break;
    default: break;
  }
  // Au repos près de sa tanière, un monstre se remet lentement.
  if ((w.tick + u.id) % 10 === 0 && u.hp < u.maxHp && w.tick - u.hurtAt > 80) healUnit(w, u, u.maxHp * TIRED, false);
}
