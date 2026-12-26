/**
 * Offensive : quand le rapport de force est bon, un seul rival, une cible à la fois, des avant-postes au palais.
 * Une grosse prime rassemble les héros ; une seconde fait tomber la tour qui les gêne.
 */
import { BUILDINGS, siegeFervor } from '../sim/content/index.ts';
import type { BuildingRole, Flag, Slot, Unit } from '../sim/types.ts';
import type { Sighting, War } from './memory.ts';
import { callToArms, mustered, strikeCamp } from './rally.ts';
import { warChest } from './steward.ts';
import { bCx, bCy, dist, midX, midY, roleOf, strength, type Realm } from './realm.ts';

/** Intérêt d'une cible, avant distance et danger. */
const PRIZE: Partial<Record<BuildingRole, number>> = {
  palace: 34, guild1: 24, guild2: 24, guild3: 24, guild4: 26, unique: 22, wonder: 30, sanctum: 20, post: 24, market: 18, forge: 16, tower: 10, inn: 9, house: 5, graveyard: 1,
};
const REST = 900;

export function wage(r: Realm, busy: boolean): void {
  const w = r.mem.war;
  if (w) press(r, w); else if (!busy) declare(r);
}

/** Forces utiles aux côtés des nôtres : l'allié compte à moitié, davantage s'il attaque déjà ce rival. */
function allies(r: Realm, foe: Slot): number {
  let n = 0;
  for (const u of r.allyHeroes) if (r.fit(u)) n += strength(u);
  return n * (joint(r, foe) ? 0.8 : 0.35);
}
/** Un allié a-t-il mis à prix quelque chose chez ce rival ? (ses drapeaux nous sont visibles) */
const joint = (r: Realm, foe: Slot): boolean => r.state.flags.some((f) => f.owner !== r.slot && r.sim.isAlly(f.owner, r.slot) && f.kind === 'attack' && r.sim.building(f.target)?.owner === foe);

/** Rapport de force contre un rival, 1 = égalité. */
export function odds(r: Realm, foe: Slot): number { return (r.army() + allies(r, foe)) / (r.might(foe) + stronghold(r, foe) / siegeFervor(r.tick)); }
/** Ce que valent la garde du palais et ses tours, même quand on ne les a pas encore vues. */
function stronghold(r: Realm, foe: Slot): number {
  const p = r.knownOf(foe).find((k) => roleOf(k.type) === 'palace');
  return 90 + (p ? p.level * 25 + r.batteries(midX(p), midY(p), 9, p.id) * 0.6 : 40);
}

function chooseFoe(r: Realm): Slot | null {
  let best: Slot | null = null, score = -Infinity;
  const homes = [r.palace, ...r.allied.filter((b) => roleOf(b.type) === 'palace')];
  for (const foe of r.enemies()) {
    const known = r.knownOf(foe);
    if (known.length === 0) continue;
    // Même calcul chez tous les alliés : ils tombent d'accord sans se parler.
    let far = 0;
    for (const h of homes) { let d = 999; for (const k of known) d = Math.min(d, dist(midX(k), midY(k), bCx(h), bCy(h))); far += d; }
    const s = -far / homes.length - r.might(foe) * 0.03 + (joint(r, foe) ? 25 : 0) + (known.some((k) => roleOf(k.type) === 'palace') ? 8 : 0);
    if (s > score) { score = s; best = foe; }
  }
  return best;
}

function declare(r: Realm): void {
  const { prof, mem, tick } = r;
  // Un objectif disputé se joue en une minute ou deux : la guerre attendra bien jusque-là.
  if (mem.quest && tick - mem.quest.since < 900) return;
  if (tick < prof.warFrom || tick < mem.peaceUntil) return;
  const foe = chooseFoe(r);
  if (foe === null) return;
  let ready = 0;
  for (const u of r.heroes) if (r.fit(u)) ready++;
  const fervor = siegeFervor(tick) - 1, company = joint(r, foe) ? 0.7 : 1, ratio = odds(r, foe);
  // La ferveur de siège use les murs à mesure que la partie dure : ce qui était téméraire à 10 min devient raisonnable à 25.
  if (ratio < prof.odds * r.w.odds * company * Math.max(0.65, 1 - fervor * 0.22)) return;
  // Face à un rival à genoux, on n'attend ni la troupe au complet ni le trésor de guerre.
  const rout = prof.tactics && ratio > 2.6;
  if (ready < Math.max(4, prof.warband * company * (rout ? 0.7 : 1) - fervor * 2)) return;
  const chest = rout ? 200 : warChest(r);
  if (r.gold < chest) { if (mem.armingUntil < tick - 1200) mem.armingUntil = tick + 900; if (tick < mem.armingUntil || r.gold < 150) return; }
  mem.armingUntil = 0;
  mem.war = { foe, since: tick, target: 0, force: r.army(), rally: null, gainAt: tick };
  const first = prof.rally && !rout ? pickTarget(r, mem.war) : null;
  if (first) callToArms(r, mem.war, first); else press(r, mem.war);
  // Un allié humain ne lit pas dans nos pensées : on lui montre où l'on frappe.
  const goal = mem.war && mem.known.find((k) => k.id === mem.war!.target);
  if (goal && r.state.players.some((p) => p.alive && !p.bot && p.slot !== r.slot && r.sim.isAlly(p.slot, r.slot))) r.order({ t: 'ping', x: midX(goal), y: midY(goal) });
}

function press(r: Realm, w: War): void {
  const { mem, prof, tick } = r, army = r.army();
  if (!r.state.players[w.foe]!.alive) { peace(r, 200); return; }
  if (w.rally) {
    const m = mustered(r, w);
    if (m === 'wait') return;
    strikeCamp(r, w);
    if (m === 'no') { peace(r, 500); return; }
    w.since = tick; w.force = army;
  }
  const flag = r.flags.find((f) => f.kind === 'attack' && f.target === w.target);
  const target = mem.known.find((k) => k.id === w.target);
  // Déroute : on rappelle tout le monde et on se refait. Mais tant qu'une bande tient le mur, on ne lâche rien.
  if (tick - w.since > 200 && army < w.force * 0.42 && (!target || besiegers(r, target) < (prof.tactics ? 2 : 3))) { peace(r, REST); return; }
  if (w.target !== 0 && !target) { w.target = 0; w.gainAt = tick; w.force = Math.max(army, w.force * 0.8); }
  if (target && flag) {
    if (r.sim.building(target.id) && r.tick - r.sim.building(target.id)!.hurtAt < 60 && r.sight(midX(target), midY(target)) === 2) w.gainAt = tick;
    uphold(r, w, target, flag);
    if (tick - w.gainAt > 1300) { r.order({ t: 'flagRemove', id: flag.id }, -flag.gold); peace(r, REST); }
    return;
  }
  // Drapeau refusé ou retiré : la cible n'existe plus, ce qu'on croyait savoir était périmé.
  if (target && !flag && w.gainAt < tick) mem.known = mem.known.filter((k) => k !== target);
  const next = pickTarget(r, w);
  if (!next) { peace(r, 500); return; }
  const purse = Math.floor((r.gold * Math.min(0.9, prof.bounty + 0.25)) / 50) * 50;
  const gold = Math.max(100, Math.min(roleOf(next.type) === 'palace' ? 1000 : 450, purse));
  if (r.gold < gold) { if (tick - w.gainAt > 900) peace(r, 500); return; }
  w.target = next.id; w.gainAt = tick + 1;
  r.order({ t: 'flag', kind: 'attack', x: midX(next), y: midY(next), target: next.id, gold }, gold);
}

/** Des nôtres encore debout au pied de la cible. */
function besiegers(r: Realm, k: Sighting): number {
  let n = 0;
  for (const u of r.heroes) if (u.inside === 0 && u.hp > u.maxHp * 0.3 && dist(u.x, u.y, midX(k), midY(k)) < 13) n++;
  return n;
}
/** Nombre de bâtiments connus que cette tour protège. */
function covers(r: Realm, t: Sighting): number {
  let n = 0;
  for (const k of r.knownOf(t.owner)) if (k.id !== t.id && roleOf(k.type) !== 'house' && dist(midX(k), midY(k), midX(t), midY(t)) < 9) n++;
  return Math.min(4, n);
}
function pickTarget(r: Realm, w: War): Sighting | null {
  const px = bCx(r.palace), py = bCy(r.palace), late = r.tick / 600, fervor = siegeFervor(r.tick) - 1;
  // Pendant une campagne, on repart de là où se trouve la troupe.
  let ax = px, ay = py, n = 0;
  for (const u of r.heroes) if (u.activity === 'flagAttack' || u.activity === 'raid') { if (n === 0) { ax = 0; ay = 0; } ax += u.x; ay += u.y; n++; }
  if (n > 0) { ax /= n; ay /= n; }
  const force = r.army() + allies(r, w.foe);
  let best: Sighting | null = null, score = -Infinity;
  for (const k of r.knownOf(w.foe)) {
    const role = roleOf(k.type), x = midX(k), y = midY(k), d = dist(x, y, ax, ay);
    if (!r.prof.tactics) { const s = -d + (role === 'palace' ? late - 12 : 0); if (s > score) { score = s; best = k; } continue; }
    // Ce qu'il faudra affronter sur place : ses murs armés, sa garde, et la moitié de sa troupe, le reste étant ailleurs.
    const local = r.batteries(x, y, 8.5) + r.might(w.foe) * 0.5 + (role === 'palace' ? 60 + k.level * 30 : 0), edge = (force * (1 + fervor * 0.5)) / Math.max(40, local);
    let s = (PRIZE[role] ?? 10) - d * 0.3 - Math.max(0, 1.7 - edge) * 30;
    if (role === 'palace') s += Math.min(40, Math.max(0, edge - 1.7) * 30) + fervor * 14;
    else if (role === 'tower') s += covers(r, k) * 5;
    const seen = r.sim.building(k.id);
    if (seen && r.sight(x, y) === 2) s += (1 - seen.hp / BUILDINGS[k.type]!.hp[k.level - 1]!) * 18;
    if (s > score) { score = s; best = k; }
  }
  return best;
}

/** Entretient le siège : renfort de prime si la troupe boude, tour gênante, chef ennemi. */
function uphold(r: Realm, w: War, target: Sighting, flag: Flag): void {
  const { prof, tick } = r, x = midX(target), y = midY(target), age = tick - flag.bornAt;
  let sworn = 0, able = 0;
  for (const u of r.heroes) { if (!r.fit(u)) continue; able++; if (u.target === flag.id || (u.activity === 'fight' && dist(u.x, u.y, x, y) < 14)) sworn++; }
  if (prof.coax && age > 100 && sworn < able * 0.55 && flag.gold < (roleOf(target.type) === 'palace' ? 1600 : 700) && r.gold > 250 && tick % 60 < prof.reflex * 12) {
    const gold = r.gold > 900 ? 150 : 100;
    r.order({ t: 'flagAdd', id: flag.id, gold }, gold);
  }
  if (!prof.tactics || sworn < 3 || r.gold < 300) return;
  const extra = r.flags.filter((f) => f.kind === 'attack' && f.id !== flag.id);
  if (extra.length >= 2) return;
  if (!extra.some((f) => r.sim.building(f.target))) {
    let tower: Sighting | null = null, near = 8;
    for (const k of r.knownOf(w.foe)) {
      if (k.id === target.id || !BUILDINGS[k.type]!.attack || roleOf(k.type) === 'palace') continue;
      const d = dist(midX(k), midY(k), x, y);
      if (d < near) { near = d; tower = k; }
    }
    if (tower && r.sim.building(tower.id)) { r.order({ t: 'flag', kind: 'attack', x: midX(tower), y: midY(tower), target: tower.id, gold: 150 }, 150); return; }
  }
  if (extra.some((f) => r.sim.unit(f.target))) return;
  let chief: Unit | null = null, top = 60;
  for (const u of r.foes) {
    if (!u.hero || u.owner !== w.foe || dist(u.x, u.y, x, y) > 9) continue;
    const s = strength(u);
    if (s > top) { top = s; chief = u; }
  }
  if (chief) r.order({ t: 'flag', kind: 'attack', x: chief.x, y: chief.y, target: chief.id, gold: 100 }, 100);
}

/** Fin de campagne : les primes non gagnées rentrent au trésor. */
export function peace(r: Realm, rest: number): void {
  for (const f of r.flags) {
    if (f.kind !== 'attack') continue;
    const b = r.sim.building(f.target);
    if (b && b.owner >= 0 && !r.out.some((c) => c.t === 'flagRemove' && c.id === f.id)) r.order({ t: 'flagRemove', id: f.id }, -f.gold);
  }
  if (r.mem.war?.rally) strikeCamp(r, r.mem.war);
  r.mem.war = null;
  r.mem.peaceUntil = r.tick + rest;
}
