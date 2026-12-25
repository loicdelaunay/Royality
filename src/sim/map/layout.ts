/**
 * Placement équitable des points d'intérêt d'une carte aléatoire. On raisonne pour le royaume 0 ; chaque site existe
 * en n copies tournées, si bien que tous les royaumes ont par construction les mêmes distances.
 */
import type { BiomeId } from '../types.ts';
import { pick, rand, type RngState } from '../rng.ts';
import type { LairSite, Site } from './compose.ts';
import { add, dist, len, mul, polar, rotate, type Vec } from './geom.ts';

export interface Layout {
  n: number;
  half: number;
  /** Angle du royaume 0, en tours, et distance des palais au centre. */
  turn: number;
  radius: number;
  start: Vec;
  safe: Vec;
  /** Gisements disputés : le premier est à mi-chemin de deux voisins, le second sur la route du centre. */
  contested: Vec[];
  lairs: LairSite[];
  boss: string;
}

const TIER1 = ['lair_burrow', 'lair_goblin'] as const;
const TIER2: Record<BiomeId, readonly string[]> = {
  meadow: ['lair_camp', 'lair_nest', 'lair_camp'],
  snow: ['lair_camp', 'lair_crypt', 'lair_camp'],
  desert: ['lair_crypt', 'lair_camp', 'lair_crypt'],
  swamp: ['lair_nest', 'lair_crypt', 'lair_nest'],
};
/** Une tanière n'est jamais plus près d'un palais (SPEC : 12) ; la marge absorbe l'arrondi à la grille. */
const LAIR_MIN = 13;

export class LayoutError extends Error {}

export function makeLayout(rng: RngState, size: number, n: number, biome: BiomeId): Layout {
  const half = size / 2, area = (size * size) / n, tight = area < 1100;
  const turn = pickTurn(rng, n);
  const copies = (p: Vec): Vec[] => Array.from({ length: n }, (_, k) => rotate(p, k / n));
  const inside = (p: Vec, margin: number): boolean => copies(p).every((q) => {
    const m = Math.max(Math.abs(q.x), Math.abs(q.y));
    const x2 = q.x * q.x, y2 = q.y * q.y;
    return m <= half - margin && Math.sqrt(Math.sqrt(x2 * x2 + y2 * y2)) <= half - margin + 1.5;
  });

  // Le plus loin possible du centre, sans dépasser une traversée raisonnable entre voisins.
  let radius = half;
  while (radius > 10 && !inside(polar(turn, radius), 13.2)) radius -= 0.25;
  const chord = 2 * polar(1 / (2 * n), 1).y;
  radius = Math.min(radius, 78 / chord) - (area > 1400 ? rand(rng) * 2.5 : 0);
  const start = polar(turn, radius), starts = copies(start);

  const toStarts = (p: Vec): number => Math.min(...starts.map((s) => dist(p, s)));
  const taken: { at: Vec; gap: number }[] = [];
  const take = (at: Vec, gap: number): void => { for (const q of copies(at)) taken.push({ at: q, gap }); };
  // Deux copies voisines d'un même site sont à 2 r sin(π/n) l'une de l'autre.
  const free = (p: Vec, gap: number): boolean => len(p) * chord >= gap * 2 && taken.every((t) => dist(p, t.at) >= t.gap + gap);
  /** Meilleur tirage parmi `tries` ; `slack` croît de 0 à 1 quand rien ne convient, pour les petites cartes bondées. */
  const search = (draw: () => Vec, ok: (p: Vec, slack: number) => boolean, score: (p: Vec) => number, gap: number, margin: number): Vec | null => {
    for (let slack = 0; slack <= 1; slack += 0.25) {
      let best: Vec | null = null, top = -Infinity;
      for (let i = 0; i < 90; i++) {
        const p = draw();
        if (!ok(p, slack) || !free(p, gap * (1 - 0.3 * slack)) || !inside(p, margin - slack)) continue;
        const v = score(p) + rand(rng) * 5;
        if (v > top) { top = v; best = p; }
      }
      if (best) { take(best, gap); return best; }
    }
    return null;
  };
  const need = (p: Vec | null, what: string): Vec => { if (!p) throw new LayoutError(what); return p; };
  const around = (c: Vec, a: number, b: number) => (): Vec => add(c, polar(rand(rng), a + (b - a) * Math.sqrt(rand(rng))));

  taken.push({ at: { x: 0, y: 0 }, gap: radius < 22 ? 4.6 : 6 });
  const safe = need(search(around(start, 9.6, 13), (p, slack) => toStarts(p) >= 10.8 - 1.2 * slack && ownBy(p, starts, 4), (p) => len(p) * 0.12, 4.2, 4.2), 'gisement sûr');

  const mid = turn + 1 / (2 * n);
  const weakLair = (outside: number): Vec => need(search(
    tight ? (): Vec => add(polar(mid, half * (0.7 + 0.35 * rand(rng))), polar(rand(rng), 3 * rand(rng))) : around(start, 14.4, 17.5),
    (p, slack) => toStarts(p) >= LAIR_MIN + 1.2 * (1 - slack) && (slack > 0.5 || len(p) > outside), (p) => len(p) * 0.2, 4, 4.8), 'première tanière');
  // Petite carte bondée : la seule place à 12 tuiles de tout le monde est entre deux voisins, côté bord. On la réserve d'abord.
  let first = tight ? weakLair(0) : null;

  // À égale distance de deux voisins, sur la bissectrice ; pour 2 joueurs, de part et d'autre de la ligne des palais.
  const near = Math.max(8, radius * 0.42), far = half * 1.25;
  const middle = need(search(() => add(polar(mid, near + (far - near) * rand(rng)), polar(rand(rng), 1.2 * rand(rng))),
    (p, slack) => toStarts(p) >= 15 - 3 * slack, (p) => -Math.abs(len(p) - radius * 0.72) * 0.3, 4.2, 5), 'gisement disputé');
  const contested = [middle];

  const lairs: LairSite[] = [];
  const tier2 = area < 3400 ? 1 : area < 6000 ? 2 : 3, tier1 = area < 1250 ? 1 : area < 6000 ? 2 : 3;
  // Les gardiens du gisement disputé bornent le rayon des tanières faibles, qui restent plus à l'extérieur.
  const guard = search(around(middle, 6.5, 9.5), (p, slack) => toStarts(p) >= Math.max(LAIR_MIN + 1, 18 - 4 * slack) && len(p) < Math.min(radius * (1 + 0.25 * slack), first ? len(first) : half), (p) => -len(p) * 0.2, 4.4, 5.2);
  if (guard) lairs.push({ at: guard, type: pick(rng, TIER2[biome]) });
  first ??= weakLair(guard ? len(guard) : 0);
  const home = first;
  const kinds = rand(rng) < 0.5 ? TIER1 : ([TIER1[1], TIER1[0]] as const);
  lairs.push({ at: first, type: kinds[0] });
  for (let i = 1; i < tier1; i++) {
    const p = search(around(start, 15, i === 1 ? 24 : 34), (q, slack) => toStarts(q) >= LAIR_MIN + 1 && ownBy(q, starts, 1) && dist(q, home) >= 13 - 5 * slack && (slack > 0.8 || len(q) > (guard ? len(guard) : 0)), (q) => len(q) * 0.15, 4, 4.8);
    if (p) lairs.push({ at: p, type: kinds[i % 2]! });
  }
  if (area >= 1500) {
    // Second gisement disputé : sur le chemin du centre, que tout le monde convoite.
    const lo = 9, hi = Math.max(lo + 2, radius - 15);
    const p = search(() => add(mul(polar(turn, 1), lo + (hi - lo) * rand(rng)), polar(turn + 0.25, (rand(rng) - 0.5) * 9)), (q) => toStarts(q) >= 14.5, (q) => -Math.abs(len(q) - radius * 0.45) * 0.3, 4.2, 5);
    if (p) contested.push(p);
  }
  for (let i = 1; i < tier2; i++) {
    const p = search(around({ x: 0, y: 0 }, 12, half * 1.1), (q) => toStarts(q) >= 21, (q) => -Math.abs(toStarts(q) - 27) * 0.5, 6, 6);
    if (p) lairs.push({ at: p, type: TIER2[biome][i % 3]! });
  }
  if (area >= 6000) {
    // Grands espaces à deux ou trois : une mine de plus, loin de tout, récompense l'exploration.
    const p = search(around({ x: 0, y: 0 }, radius * 0.5, half * 1.2), (q) => toStarts(q) >= 24, (q) => toStarts(q) * 0.2, 5, 6);
    if (p) contested.push(p);
  }
  // Promesse faite au joueur : plus on approche du centre, plus les tanières sont dangereuses.
  const mean = (weak: boolean): number => {
    const r = lairs.filter((x) => TIER1.some((t) => t === x.type) === weak).map((x) => len(x.at));
    return r.reduce((a, b) => a + b, 0) / Math.max(1, r.length);
  };
  if (mean(true) < mean(false) + 1) throw new LayoutError('ordre des tanières');
  const boss = size >= 96 && rand(rng) < (size >= 128 ? 0.7 : 0.3) ? 'lair_dragon' : 'lair_cave';
  return { n, half, turn, radius, start, safe, contested, lairs, boss };
}

/** Le royaume 0 est le plus proche, avec au moins `lead` tuiles d'avance. */
function ownBy(p: Vec, starts: readonly Vec[], lead: number): boolean {
  const own = dist(p, starts[0]!);
  return starts.slice(1).every((s) => dist(p, s) >= own + lead);
}

/** À 2 et 4 joueurs on vise les coins, sinon n'importe quel angle convient. */
function pickTurn(rng: RngState, n: number): number {
  if (n === 2) return 0.625 + (rand(rng) - 0.5) * 0.11 + (rand(rng) < 0.5 ? 0 : 0.25);
  if (n === 4) return 0.625 + (rand(rng) - 0.5) * 0.12;
  return rand(rng);
}

export const deposits = (l: Layout): Site[] => [{ at: l.safe }, ...l.contested.map((at) => ({ at }))];
