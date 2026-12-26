/**
 * Colosse de fin de livre (m12 le Grand Pâté, m20 la Grande Gomme) : il marche de palais en palais ; à certains seuils de PV il se retire
 * derrière des bâtiments neutres et reste intouchable tant qu'il en reste un debout. Acteurs `boss` et `leak0..`, compteur `phase`.
 */
import { addEffect } from '../../systems/effects.ts';
import { halt } from '../../systems/move.ts';
import { protect } from '../../systems/npc.ts';
import { bCx, bCy } from '../../systems/stats.ts';
import type { Slot, Unit } from '../../types.ts';
import { ME, type Pack, type Stage } from '../stage.ts';

export interface Boss {
  type: string;
  /** Bâtiment derrière lequel il se retire, et où on le pose autour de lui. */
  leak: string; around: readonly (readonly [number, number])[];
  /** Fractions de PV où il se retire. */
  phases: readonly number[];
  /** Cuirasse : part des coups qu'elle absorbe, phase après phase. Un peu moins en Héroïque, où le reste suffit. */
  crust: readonly number[]; ease: number;
  /** Ordre de marche selon la phase : le premier palais encore debout. */
  march(phase: number): readonly Slot[];
  /** Gardiens de chaque bâtiment, par retraite (0, 1...). */
  guard(i: number): Pack;
  /** En marche, il sème ; retiré, chaque bâtiment envoie une bande. Ticks entre deux, et contenu selon la phase. */
  dripEvery: number; drip(phase: number): Pack;
  hiccupEvery: number; hiccup(phase: number): Pack;
  /** Primes des alliés : sur un bâtiment, sur lui. */
  price: readonly [number, number];
}
const leakName = (j: number): string => `leak${j}`;
const leaksOf = (k: Stage, b: Boss): string[] => b.around.map((_, j) => leakName(j)).filter((n) => k.alive(n));

/** Il entre en scène. */
export function emerge(k: Stage, b: Boss, from: string): void {
  k.say('boss'); k.show('boss'); k.reveal(k.spot(from), 8, 8);
  k.wave(from, { [b.type]: 1 }, { tag: 'boss', to: b.march(0)[0]! });
  k.cast('boss', k.get('boss.a')); k.note('boss');
}
/** Il se retire : ses bâtiments sortent de terre autour de lui, et plus rien ne l'atteint tant qu'ils tiennent. */
export function retreat(k: Stage, b: Boss, i: number): void {
  const u = k.unit('boss')!;
  u.hp = Math.max(u.hp, Math.round(u.maxHp * b.phases[i]!));
  protect(k.s.vars, u.id, true);
  halt(u);
  b.around.forEach(([dx, dy], j) => {
    const f = k.w.grid.nearestFree(u.x + dx, u.y + dy) ?? { x: u.x, y: u.y }, name = leakName(j);
    k.cast(name, k.place(b.leak, f.x, f.y, 3).id);
    k.post(name, b.guard(i));
    k.reveal(f, 4, 10);
  });
  k.set('phase', i + 1); k.note(`phase${i + 1}`);
}
/** À chaque tick. Le colosse avance de palais en palais ; retiré, il reste cloué sur place. */
export function lead(k: Stage, b: Boss): void {
  const u = k.unit('boss');
  if (!u) return;
  const leaks = leaksOf(k, b), phase = k.get('phase'), alive = k.w.s.players.filter((p) => p.alive && p.team === 0).map((p) => p.slot);
  if (k.tick % 10 === 0) addEffect(k.w, u, 'shield', b.crust[phase]! - (k.heroic ? b.ease : 0), 15, -1);
  if (leaks.length === 0 && k.since('boss') % b.dripEvery === b.dripEvery - 1) k.wave({ x: u.x, y: u.y }, b.drip(phase));
  if (leaks.length > 0 && k.since(`phase${phase}`) % b.hiccupEvery === b.hiccupEvery - 1) leaks.forEach((n, i) => {
    const o = k.building(n)!, turn = Math.floor(k.since(`phase${phase}`) / b.hiccupEvery) + i;
    k.wave({ x: bCx(o), y: bCy(o) + 2.5 }, b.hiccup(phase), { to: alive[turn % alive.length]! });
  });
  if (leaks.length > 0) {
    if (k.tick % 10 === 0) addEffect(k.w, u, 'root', 1, 15, -1);
    const o = k.building(leaks[0]!)!;
    k.mark('boss', { x: bCx(o), y: bCy(o) }, o.id);
  } else {
    protect(k.s.vars, u.id, false);
    k.markActor('boss', 'boss');
  }
  if (k.tick % 20 === 0 && u.activity !== 'fight') chase(k, b, u);
  // Les alliés mettent sa tête à prix, ou celle de ses bâtiments.
  if (k.tick % 50 === 0) for (const slot of alive) {
    if (slot === ME) continue;
    if (leaks.length > 0) for (const n of leaks) { const o = k.building(n)!; k.bounty(slot, 'attack', bCx(o), bCy(o), o.id, b.price[0]); }
    else k.bounty(slot, 'attack', u.x, u.y, u.id, b.price[1]);
  }
}
function chase(k: Stage, b: Boss, u: Unit): void {
  const slot = b.march(k.get('phase')).find((s) => k.w.player(s).alive), h = slot === undefined ? undefined : k.w.palace(slot);
  if (h && (u.activity !== 'raid' || u.target !== h.id)) { halt(u); u.activity = 'raid'; u.target = h.id; }
}
