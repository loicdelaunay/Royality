/** Défense : repère l'endroit menacé, met les assaillants à prix, protège les alliés, aide un voisin ruiné. */
import { BUILDINGS, RULES } from '../sim/content/index.ts';
import type { Building, Unit } from '../sim/types.ts';
import { questing } from './legends.ts';
import { avoidVein } from './sites.ts';
import { bCx, bCy, buildingPower, dist, roleOf, strength, type Realm } from './realm.ts';

export interface Alarm { b: Building; threat: number; help: number; foes: Unit[]; own: boolean }
/** Ce que vaut un bâtiment à nos yeux, pour choisir lequel défendre. */
const WORTH: Partial<Record<string, number>> = { palace: 5, sanctum: 2, unique: 2, market: 1.7, forge: 1.7, post: 1.4, tower: 1, inn: 1, house: 0.6, graveyard: 0.4 };

/** Le bâtiment le plus menacé, à moi d'abord, puis chez un allié. */
export function alarm(r: Realm): Alarm | null {
  let best: Alarm | null = null, score = 0;
  for (const b of [...r.mine, ...r.allied]) {
    if (r.tick - b.hurtAt > 70) continue;
    const x = bCx(b), y = bCy(b), own = b.owner === r.slot, foes: Unit[] = [];
    let threat = 0, help = 0;
    for (const u of r.foes) if (dist(u.x, u.y, x, y) < 10) { threat += strength(u); foes.push(u); }
    for (const u of r.beasts) if (dist(u.x, u.y, x, y) < 8) { threat += strength(u); foes.push(u); }
    if (threat === 0) continue;
    for (const u of [...r.heroes, ...r.allyHeroes, ...r.guards]) if (u.inside === 0 && dist(u.x, u.y, x, y) < 12) help += strength(u);
    for (const t of r.mine) if (BUILDINGS[t.type]!.attack && dist(bCx(t), bCy(t), x, y) < 8) help += buildingPower(t);
    const role = roleOf(b.type), s = threat * (WORTH[role] ?? 1.5) * (own ? 1 : 0.5);
    if (s > score) { score = s; best = { b, threat, help, foes, own }; }
  }
  return best;
}

export function defend(r: Realm, a: Alarm | null): void {
  const { prof, mem, tick } = r;
  tidy(r);
  if (!a) return;
  const x = bCx(a.b), y = bCy(a.b), role = roleOf(a.b.type);
  if (a.own && !mem.scars.some((s) => tick - s[2] < 150 && dist(s[0], s[1], x, y) < 6)) mem.scars.push([Math.round(x), Math.round(y), tick]);
  if (role === 'post' && a.own && a.threat > a.help * 2) avoidVein(r, a.b.x, a.b.y, 1500);
  if (!prof.guard || a.help > a.threat * r.w.guard) return;
  // Les héros loyaux accourent d'eux-mêmes. Une prime de garde les clouerait sur place : on la réserve aux heures graves.
  const grave = a.threat > a.help && (role === 'palace' || a.threat > 400) && role !== 'house' && role !== 'graveyard';
  if (grave && r.gold >= 100 && !r.flags.some((f) => f.kind === 'defend' && dist(f.x, f.y, x, y) < 7)) {
    const gold = Math.min(200, Math.max(RULES.flagMin, Math.floor((r.gold * 0.4) / 50) * 50));
    r.order({ t: 'flag', kind: 'defend', x, y, target: a.b.id, gold }, gold);
  }
  // Le chef des assaillants mis à prix : tout le monde se retourne contre lui.
  if (!prof.tactics || r.gold < 150 || r.flags.some((f) => f.kind === 'attack' && !questing(r, f) && r.sim.unit(f.target))) return;
  let chief: Unit | null = null, top = 0;
  for (const u of a.foes) {
    if (u.owner < 0 || !u.hero) continue;
    const s = strength(u) * (1.4 - (0.6 * u.hp) / u.maxHp);
    if (s > top) { top = s; chief = u; }
  }
  if (chief) {
    const gold = role === 'palace' || a.threat > 350 ? 150 : 100;
    r.order({ t: 'flag', kind: 'attack', x: chief.x, y: chief.y, target: chief.id, gold }, gold);
  }
}
/** Le calme revenu, on récupère les primes de garde et les têtes hors d'atteinte. */
function tidy(r: Realm): void {
  for (const f of r.flags) {
    if (questing(r, f)) continue;
    if (f.kind === 'defend') {
      if (f.target === 0) continue;
      const b = r.sim.building(f.target);
      if (r.tick - f.bornAt > 250 && (!b || r.tick - b.hurtAt > 220)) r.order({ t: 'flagRemove', id: f.id }, -f.gold);
    } else if (f.kind === 'attack') {
      const u = r.sim.unit(f.target);
      if (u && r.tick - f.bornAt > 300 && r.sight(u.x, u.y) !== 2) r.order({ t: 'flagRemove', id: f.id }, -f.gold);
    }
  }
}

/** Un allié à sec et le trésor plein : on partage. */
export function support(r: Realm): void {
  if (r.prof.pace > 3 || r.tick - r.mem.giftAt < 900 || r.gold < 1100) return;
  for (const p of r.state.players) {
    if (p.slot === r.slot || !p.alive || !r.sim.isAlly(p.slot, r.slot) || p.gold > 180) continue;
    const troops = r.allyHeroes.reduce((n, u) => n + (u.owner === p.slot ? 1 : 0), 0);
    if (troops >= r.heroes.length) continue;
    const gold = Math.min(600, Math.floor((r.gold - 700) / 100) * 100);
    r.mem.giftAt = r.tick;
    r.order({ t: 'gift', to: p.slot, gold }, gold);
    return;
  }
}
