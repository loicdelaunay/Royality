/** Quête personnelle : un but à soi, remis à chaque royaume, et un objet légendaire à la clé. Deux réussites au plus par partie. */
import { LAIRS, MAX_HERO_LEVEL, RULES } from '../content/index.ts';
import type { PlayerState, RoyalQuestKind, Slot } from '../types.ts';
import { drawItem, releaseItem } from './quests.ts';
import { gainItem } from './relics.ts';
import { bCx, bCy, bDef, done } from './stats.ts';
import type { World } from './world.ts';

/** But à atteindre : première quête, puis seconde. */
const NEED: Record<RoyalQuestKind, readonly [number, number]> = {
  slay: [40, 60], raze: [2, 3], mentor: [5, 7], wealth: [5000, 9000], posts: [3, 4], bounties: [1200, 2500],
};
const KINDS: readonly RoyalQuestKind[] = ['slay', 'raze', 'mentor', 'wealth', 'posts', 'bounties'];

const posts = (w: World, slot: Slot): number => w.ownBuildings(slot).reduce((n, b) => n + (done(b) && bDef(b).role === 'post' ? 1 : 0), 0);
const topLevel = (w: World, slot: Slot): number => w.s.units.reduce((n, u) => (u.owner === slot && u.hero && u.hp > 0 ? Math.max(n, u.hero.level) : n), 0);

/**
 * Compteur d'une quête. Monstres, tanières et primes n'ont pas de total ailleurs dans l'état : `countRoyal` les décompte
 * directement dans `base`, à partir de 0.
 */
function counter(w: World, p: PlayerState, kind: RoyalQuestKind): number {
  return kind === 'mentor' ? topLevel(w, p.slot) : kind === 'wealth' ? p.stats.goldEarned : kind === 'posts' ? posts(w, p.slot) : 0;
}
export function countRoyal(w: World, slot: Slot, kind: 'slay' | 'raze' | 'bounties', n: number): void {
  const q = slot >= 0 ? w.player(slot).royalQuest : null;
  if (q?.kind === kind) q.base -= n;
}
export function royalProgress(w: World, slot: Slot): { have: number; need: number } | null {
  const p = w.player(slot), q = p.royalQuest;
  return q && p.alive ? { have: Math.max(0, Math.min(q.need, Math.floor(counter(w, p, q.kind) - q.base))), need: q.need } : null;
}

/** Une quête doit être faisable : on ne demande pas trois comptoirs sur une carte qui en offre deux. */
function feasible(w: World, slot: Slot, kind: RoyalQuestKind, need: number): boolean {
  const s = w.s, lairs = s.buildings.filter((b) => LAIRS[b.type]).length, alive = s.players.filter((p) => p.alive).length;
  if (kind === 'slay') return lairs > 0;
  if (kind === 'raze') return lairs >= need + 1;
  if (kind === 'mentor') return topLevel(w, slot) < need && need <= MAX_HERO_LEVEL;
  if (kind === 'posts') return posts(w, slot) < need && w.map.deposits.length >= need * Math.min(2, alive);
  return true;
}
function assign(w: World, p: PlayerState): void {
  const step = Math.min(1, p.royalsDone) as 0 | 1, open = KINDS.filter((k) => feasible(w, p.slot, k, NEED[k][step]));
  const kind = open[w.int(0, open.length - 1)]!, item = drawItem(w);
  p.royalAt = 0;
  if (item) p.royalQuest = { kind, need: NEED[kind][step], base: kind === 'wealth' ? p.stats.goldEarned : 0, bornAt: w.tick, item };
}
export function tickRoyal(w: World): void {
  for (const p of w.s.players) {
    if (!p.alive) continue;
    const q = p.royalQuest;
    if (!q) { if (p.royalAt > 0 && w.tick >= p.royalAt) assign(w, p); continue; }
    if (counter(w, p, q.kind) - q.base < q.need) continue;
    const h = w.palace(p.slot)!;
    p.royalQuest = null; p.royalsDone++;
    p.royalAt = p.royalsDone < RULES.royalMax ? w.tick + RULES.royalEveryTicks : 0;
    gainItem(w, p.slot, q.item, bCx(h), bCy(h));
  }
}
/** Un royaume tombe avec sa quête : l'objet promis pourra revenir ailleurs. */
export function endRoyal(w: World, slot: Slot): void {
  const p = w.player(slot);
  if (p.royalQuest) releaseItem(w, p.royalQuest.item);
  p.royalQuest = null; p.royalAt = 0;
}
