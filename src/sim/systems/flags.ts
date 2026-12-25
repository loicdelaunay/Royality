/** Primes : suivi des cibles, contributions, paiement. */
import { RULES } from '../content/index.ts';
import type { EntityId, Flag, Unit } from '../types.ts';
import { heroGold, heroXp } from './death.ts';
import { countRoyal } from './royal.ts';
import { dist, distToBuilding } from './spatial.ts';
import { bCx, bCy } from './stats.ts';
import type { World } from './world.ts';

/** Une exploration entamée se clôt à la prochaine échéance si plus personne n'est en route ; le reste est rendu. */
const EXPLORE_CHECK = 300;
export const EXPLORERS = 3;
const DEFEND_EVERY = 20;

/** Un héros a blessé une cible mise à prix par son royaume. */
export function creditFlags(w: World, victim: EntityId, src: EntityId, points: number): void {
  if (w.s.flags.length === 0) return;
  let hero: Unit | undefined;
  for (const f of w.s.flags) {
    if (f.kind !== 'attack' || f.target !== victim) continue;
    hero ??= w.units.get(src);
    if (!hero?.hero || hero.owner !== f.owner) continue;
    const s = f.shares.find((o) => o[0] === src);
    if (s) s[1] += points; else f.shares.push([src, points]);
  }
}

/** Ce que chaque héros a déjà gagné sur une cible encore debout : ses dégâts, rapportés à tout ce qu'il fallait abattre. */
function earned(w: World, f: Flag): { u: Unit; part: number }[] {
  const t = f.kind === 'attack' ? w.units.get(f.target) ?? w.buildings.get(f.target) : undefined;
  if (!t) return [];
  const whole = f.shares.reduce((n, s) => n + s[1], Math.max(0, t.hp));
  return f.shares.map(([id, n]) => ({ u: w.units.get(id), part: Math.floor((f.gold * n) / Math.max(1, whole)) })).filter((o): o is { u: Unit; part: number } => o.u !== undefined && o.part > 0);
}
/** Or rendu si l'on retire cette prime. */
export const flagRefund = (w: World, f: Flag): number => f.gold - earned(w, f).reduce((n, o) => n + o.part, 0);
/** Or de la prime remis à un héros. */
function hand(w: World, f: Flag, u: Unit, gold: number): void { heroGold(u, gold); countRoyal(w, f.owner, 'bounties', gold); }
/** Prime retirée par son auteur : les héros gardent ce qu'ils ont gagné, sinon on les ferait travailler pour rien. */
export function withdraw(w: World, f: Flag): void {
  const back = flagRefund(w, f);
  for (const o of earned(w, f)) hand(w, f, o.u, o.part);
  w.flags.delete(f.id);
  w.s.flags = w.s.flags.filter((o) => o !== f);
  w.refund(f.owner, back);
}

function finish(w: World, f: Flag, paid: number): void {
  w.flags.delete(f.id);
  w.refund(f.owner, f.gold);
  f.gold = 0;
  w.emit({ t: 'flagDone', id: f.id, slot: f.owner, kind: f.kind, x: f.x, y: f.y, paid });
  if (paid > 0) { w.player(f.owner).stats.flagsPaid++; w.alert(f.owner, 'flagDone', f.x, f.y, f.kind); }
}

/** La cible est tombée : la prime d'attaque est partagée selon les dégâts ; sans héros méritant, elle est rendue. */
export function closeFlagsOn(w: World, target: EntityId, x: number, y: number, killed: boolean): void {
  if (!w.s.flags.some((f) => f.target === target)) return;
  for (const f of w.s.flags) {
    if (f.target !== target || !w.flags.has(f.id)) continue;
    f.x = x; f.y = y;
    let paid = 0;
    if (f.kind === 'attack' && killed) {
      const alive = f.shares.map(([id, n]) => ({ u: w.units.get(id), n })).filter((o): o is { u: Unit; n: number } => o.u !== undefined && o.n > 0);
      const total = alive.reduce((a, o) => a + o.n, 0), pot = f.gold;
      let top = alive[0];
      for (const o of alive) {
        const part = Math.floor((pot * o.n) / total);
        hand(w, f, o.u, part); heroXp(w, o.u, 10 + pot / 20);
        paid += part;
        if (o.n > top!.n) top = o;
      }
      if (top) { hand(w, f, top.u, pot - paid); paid = pot; f.gold = 0; }
    }
    finish(w, f, paid);
  }
  w.s.flags = w.s.flags.filter((f) => w.flags.has(f.id));
}

/** Distance d'un héros à la prime (bord du bâtiment si elle est posée dessus). */
export function flagDistance(w: World, f: Flag, x: number, y: number): number {
  const b = f.target !== 0 ? w.buildings.get(f.target) : undefined;
  return b ? distToBuilding(x, y, b) : dist(x, y, f.x, f.y);
}

const near: Unit[] = [];
export function tickFlags(w: World): void {
  const list = w.s.flags;
  if (list.length === 0) return;
  for (let i = 0; i < list.length; i++) {
    const f = list[i]!;
    if (f.target !== 0) {
      const u = w.units.get(f.target), b = u ? undefined : w.buildings.get(f.target);
      if (u) { f.x = u.x; f.y = u.y; } else if (b) { f.x = bCx(b); f.y = bCy(b); } else { finish(w, f, 0); continue; }
    }
    if (f.kind === 'explore') tickExplore(w, f);
    else if (f.kind === 'defend' && (w.tick + f.id) % DEFEND_EVERY === 0) tickDefend(w, f);
  }
  if (list.some((f) => !w.flags.has(f.id))) w.s.flags = w.s.flags.filter((f) => w.flags.has(f.id));
}

/** Chacun des trois premiers arrivés reçoit un tiers ; `shares` garde ce que chacun a touché. */
function tickExplore(w: World, f: Flag): void {
  for (const u of w.near(f.x, f.y, RULES.exploreRadius, near)) {
    if (!u.hero || u.owner !== f.owner || f.shares.length >= EXPLORERS || f.shares.some((s) => s[0] === u.id)) continue;
    const part = Math.floor(f.gold / (EXPLORERS - f.shares.length));
    f.shares.push([u.id, part]);
    f.gold -= part;
    hand(w, f, u, part); heroXp(w, u, 12);
    if (u.target === f.id) { u.target = 0; u.activity = 'idle'; u.thinkAt = w.tick + 5; }
    w.speak(u, 'explore', 0.5);
  }
  if (f.shares.length === 0) return;
  const over = f.shares.length >= EXPLORERS || f.gold <= 0;
  if (over || ((w.tick - f.bornAt) % EXPLORE_CHECK === 0 && !w.followers.has(f.id))) finish(w, f, f.shares.reduce((a, s) => a + s[1], 0));
}

/** Goutte à goutte : chaque héros présent touche sa part toutes les 2 s, tant qu'il reste de l'or. */
function tickDefend(w: World, f: Flag): void {
  const b = f.target !== 0 ? w.buildings.get(f.target) : undefined;
  const r = RULES.defendRadius + (b ? 2 : 0), drip = Math.max(1, Math.round((RULES.defendGoldPerSecond * DEFEND_EVERY) / 10));
  for (const u of w.near(f.x, f.y, r, near)) {
    if (!u.hero || u.owner !== f.owner || f.gold <= 0) continue;
    const v = Math.min(drip, f.gold);
    f.gold -= v; hand(w, f, u, v);
    const s = f.shares.find((o) => o[0] === u.id);
    if (s) s[1] += v; else f.shares.push([u.id, v]);
  }
  if (f.gold <= 0) finish(w, f, f.shares.reduce((a, s) => a + s[1], 0));
}
