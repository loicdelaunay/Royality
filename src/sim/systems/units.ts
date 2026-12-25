/** Boucle des unités : temps de recharge, réflexion, action, selon le rôle. */
import { tickMastery } from './mastery.ts';
import type { HeroData, Unit } from '../types.ts';
import { actBuilder, actCaravan, actCollector, actGuard, actSummon, thinkBuilder, thinkCollector, thinkGuard, thinkSummon } from './civilians.ts';
import { actHero } from './heroAct.ts';
import { thinkHero } from './heroThink.ts';
import { actMonster, thinkMonster } from './monsters.ts';
import { halt, runFrom, separate } from './move.ts';
import { actNpc } from './npc.ts';
import { has, unitDef } from './stats.ts';
import type { World } from './world.ts';

/** Peur : il court à l'opposé de l'ennemi le plus proche. */
function panic(w: World, u: Unit): void {
  let best: Unit | undefined, d = 100;
  for (const o of w.near(u.x, u.y, 9, scratch)) {
    if (w.ally(o.owner, u.owner)) continue;
    const e = (o.x - u.x) * (o.x - u.x) + (o.y - u.y) * (o.y - u.y);
    if (e < d) { d = e; best = o; }
  }
  if (best) runFrom(w, u, best.x, best.y);
}
const scratch: Unit[] = [];
/** Recharges d'objets et d'édits ; une recharge finie s'efface. */
function cool(h: HeroData): void {
  for (const c of h.extraCd) c[1]--;
  if (h.extraCd.some((c) => c[1] <= 0)) h.extraCd = h.extraCd.filter((c) => c[1] > 0);
}

export function tickUnits(w: World): void {
  const t = w.tick, list = w.s.units;
  for (let i = 0; i < list.length; i++) {
    const u = list[i]!;
    if (u.hp <= 0) continue;
    const d = unitDef(u);
    if (u.expireAt !== 0 && t >= u.expireAt) {
      w.dropUnit(u);
      w.emit({ t: 'unitDied', id: u.id, type: u.type, owner: u.owner, x: u.x, y: u.y, face: u.face, killer: -1 });
      continue;
    }
    if (u.cooldown > 0) u.cooldown--;
    if (u.hero) {
      for (let k = 0; k < u.hero.abilityCd.length; k++) if (u.hero.abilityCd[k]! > 0) u.hero.abilityCd[k]!--;
      if (u.hero.extraCd.length > 0) cool(u.hero);
      if (u.hero.mastery === null) tickMastery(w, u);
    }
    if (u.effects.length > 0) {
      if (has(u, 'stun', t)) continue;
      if (has(u, 'fear', t)) { panic(w, u); if (u.activity !== 'flee') { u.activity = 'flee'; u.target = 0; halt(u); } continue; }
    }
    if (u.activity === 'flee' && (d.role === 'guard' || d.role === 'monster' || d.role === 'summon' || d.role === 'npc')) u.activity = d.role === 'guard' ? 'guard' : 'idle';
    const think = t >= u.thinkAt;
    switch (d.role) {
      case 'hero': if (think) thinkHero(w, u); actHero(w, u); break;
      case 'monster': if (think) thinkMonster(w, u); actMonster(w, u); break;
      case 'summon': if (think) thinkSummon(w, u); actSummon(w, u); break;
      case 'guard': if (think) thinkGuard(w, u); actGuard(w, u); break;
      case 'builder': if (think) thinkBuilder(w, u); actBuilder(w, u); break;
      case 'collector': if (think) thinkCollector(w, u); actCollector(w, u); break;
      case 'caravan': actCaravan(w, u); break;
      case 'npc': actNpc(w, u); break;
    }
  }
  separate(w);
}
