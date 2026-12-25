/** Générateur de cartes aléatoires : un placement équitable, puis un paysage composé de grands gestes lisibles. */
import { nextU32, pick, rand, seedRng, type RngState } from '../rng.ts';
import { Terrain, type BiomeId, type MapData, type MapSize } from '../types.ts';
import { compose, type Plan, type Track } from './compose.ts';
import { add, arc, dist, len, polar, rotate, spline, vec, type Vec } from './geom.ts';
import { deposits, LayoutError, makeLayout, type Layout } from './layout.ts';
import { fairness, measure } from './measure.ts';
import { onLand, over, type Sketch } from './sketch.ts';

const { Grass, Dirt, Water, Rock, Forest } = Terrain;
export const SIZES: Record<MapSize, number> = { small: 64, medium: 96, large: 128 };
const O = vec(0, 0);

type Heart = 'lake' | 'crater' | 'grove' | 'plaza';
type Border = 'river' | 'ridge' | 'woods' | 'open';
interface Mood {
  heart: readonly Heart[];
  border: readonly Border[];
  /** Taches de relief : répétitions = probabilité. */
  patches: readonly number[];
  rim: (v: number) => number;
  edge: number;
}
const MOODS: Record<BiomeId, Mood> = {
  meadow: { heart: ['lake', 'grove', 'plaza', 'crater'], border: ['river', 'woods', 'ridge', 'river'], patches: [Forest, Forest, Forest, Rock, Water], rim: (v) => (v > 0.3 ? Rock : Forest), edge: Forest },
  snow: { heart: ['crater', 'lake', 'plaza'], border: ['ridge', 'ridge', 'woods', 'river'], patches: [Rock, Rock, Forest, Forest, Water], rim: (v) => (v > 0.35 ? Forest : Rock), edge: Rock },
  desert: { heart: ['lake', 'crater', 'plaza', 'plaza'], border: ['ridge', 'open', 'ridge', 'river'], patches: [Rock, Rock, Rock, Forest, Dirt], rim: (v) => (v > 0.75 ? Forest : Rock), edge: Rock },
  swamp: { heart: ['lake', 'grove', 'plaza'], border: ['river', 'woods', 'open'], patches: [Water, Water, Forest, Forest, Rock], rim: (v) => (v > 0 ? Forest : Water), edge: Water },
};

/** Essais successifs jusqu'à une carte irréprochable ; à défaut, la plus équitable. */
export function generateMap(seed: number, biome: BiomeId, size: MapSize, players: number): MapData {
  const w = SIZES[size], rng = seedRng((seed >>> 0) ^ Math.imul(w * 8 + players, 0x9e3779b1) ^ Math.imul(biome.length * 131 + biome.charCodeAt(0), 0x85ebca6b));
  let best: MapData | null = null, bestGap = Infinity;
  for (let attempt = 0, built = 0; attempt < 200 && built < 3; attempt++) {
    const sub = nextU32(rng);
    let plan: Plan;
    try { plan = makePlan(seedRng(sub), sub, biome, w, players); } catch (e) { if (e instanceof LayoutError) continue; throw e; }
    built++;
    const map = compose({ ...plan, seed: sub });
    const f = fairness(measure(map));
    const gap = (f.reachable ? 0 : 10) + Math.max(f.firstDeposit, f.secondDeposit, f.firstLair, f.nearestRival, f.centre) + Math.max(0, f.buildable - 0.05);
    if (gap < bestGap) { best = map; bestGap = gap; }
    // Sur une grande carte un essai coûte cher et les écarts pèsent moins : on s'arrête un peu plus tôt.
    if (gap <= (w >= 128 ? 0.25 : 0.22)) break;
  }
  if (!best) throw new Error('génération de carte impossible');
  return { ...best, seed: seed >>> 0 };
}

function makePlan(rng: RngState, seed: number, biome: BiomeId, size: number, n: number): Plan {
  const l = makeLayout(rng, size, n, biome), mood = MOODS[biome];
  const border: Border = roomForBorder(l) ? pick(rng, mood.border) : 'open';
  // Trois rivières ou plus ont besoin d'un lac où se rejoindre.
  const heart: Heart = border === 'river' && n > 2 ? 'lake' : pick(rng, mood.heart);
  const core = Math.max(6.4, Math.min(15, l.radius * 0.36));
  const middle = l.contested[0]!, inner = l.contested[1];
  const tracks: Track[] = [{ to: O, kind: 'road' }];
  // Entre voisins trop serrés, une route de plus ne ferait que paver le centre.
  // La copie précédente du gisement est celle que le royaume 0 partage avec son autre voisin.
  if (len(middle) > core + 3) tracks.push({ to: middle, kind: 'road' }, { to: rotate(middle, -1 / n), kind: 'road' });
  tracks.push({ to: l.safe, kind: 'trail' });
  if (inner) tracks.push({ to: inner, kind: 'trail' });
  return {
    id: 'random', size, n, biome, seed, start: l.start, edge: mood.edge,
    deposits: deposits(l), lairs: [...l.lairs, { at: O, type: l.boss, once: true }], tracks,
    draw: (s) => paint(s, rng, l, mood, biome, heart, border, core),
  };
}

/** Une frontière dessinée doit laisser respirer les deux palais qu'elle sépare. */
const roomForBorder = (l: Layout): boolean => dist(l.start, rotate(l.start, 1 / l.n)) >= 33;

function paint(s: Sketch, rng: RngState, l: Layout, mood: Mood, biome: BiomeId, heart: Heart, border: Border, core: number): void {
  const { n, half, turn } = l, area = (half * half * 4) / n;
  // Plus la carte est grande, plus les motifs sont larges : l'œil doit saisir la composition, pas des confettis.
  const grain = Math.sqrt(32 / half);
  if (biome === 'swamp') s.weave(0.13 * grain, 0.44, onLand(Water));
  s.weave(0.085 * grain, 0.7, onLand(Dirt));
  if (biome !== 'desert') s.weave(0.14 * grain, biome === 'swamp' ? 0.85 : 0.72, onLand(Forest));
  s.rim(1.5 + half / 48, 1.4 + half / 40, n === 2 || n === 4, mood.rim);

  // Frontière entre voisins, du cœur de la carte jusqu'au bord.
  const mid = turn + 1 / (2 * n), from = heart === 'plaza' ? core + 1 : core - 1.5, sway = Math.min(7, l.radius * 0.17);
  if (border !== 'open') {
    const k = n === 2 && border === 'river' && (heart === 'plaza' || heart === 'grove') ? 0 : from;
    const line = [polar(mid, k)];
    const end = half * 1.6, bends = Math.max(3, Math.round(half / 14));
    const flip = rand(rng) < 0.5 ? 1 : -1;
    for (let i = 1; i <= bends; i++) {
      const r = k + ((end - k) * i) / bends;
      line.push(add(polar(mid, r), polar(mid + 0.25, (i % 2 === 0 ? flip : -flip) * sway * (0.5 + rand(rng) * 0.5))));
    }
    const path = spline(line), fat = 0.85 + rand(rng) * 0.35;
    if (border === 'river') s.stroke(path, (t) => (2 + t * 1.6) * fat, Water, { rough: 0.8 });
    else if (border === 'ridge') s.stroke(path, (t) => (2.4 + t * 2.6) * fat, Rock, { rough: 1.6 });
    else s.stroke(path, (t) => (3 + t * 2.4) * fat, onLand(Forest), { rough: 2 });
  }

  heartOf(s, rng, heart, core, n, turn, mid);

  // Bois en croissant contre la clairière de chaque palais : la dot des elfes, et un abri pour tous.
  const sites = [l.safe, ...l.contested, ...l.lairs.map((x) => x.at)];
  const woods = biome === 'desert' ? 1 : 2;
  for (let i = 0, done = 0; i < 40 && done < woods; i++) {
    const a = rand(rng), span = 0.05 + rand(rng) * 0.05, c = add(l.start, polar(a, 16));
    if (outside(c, half - 3) || crowded(s, sites, c, 6.5) || dist(c, O) < core + 4) continue;
    s.stroke(arc(l.start, 15.8, a - span, a + span, 6), 2.6, onLand(Forest), { rough: 1.2 });
    done++;
  }

  // Reliefs isolés : peu nombreux, assez gros pour se lire d'en haut, toujours à l'écart des points d'intérêt.
  const wanted = Math.max(2, Math.min(8, Math.round(area / 480))), big = Math.min(4.4, half / 15);
  const placed: { at: Vec; r: number }[] = [];
  for (let i = 0, done = 0; i < 160 && done < wanted; i++) {
    const r = 2.2 + rand(rng) * big, at = polar(rand(rng), Math.sqrt(rand(rng)) * half * 1.15);
    const starts = Math.min(...Array.from({ length: n }, (_, k) => dist(at, s.copy(l.start, k))));
    if (outside(at, half - 2) || starts < 13 + r || len(at) < core + 5 + r || crowded(s, sites, at, r + 3.4)) continue;
    if (placed.some((p) => crowded(s, [p.at], at, p.r + r + 2.6))) continue;
    const code = pick(rng, mood.patches), stretch = 1.2 + rand(rng) * 1.3, a = rand(rng);
    if (code === Rock) ridgeLet(s, rng, at, r, a);
    else s.blob(at, code === Water ? r * 1.05 : r, onLand(code), { stretch, turn: a, rough: r * 0.35 });
    placed.push({ at, r });
    done++;
  }
}

/** Petit massif : un trait courbe plutôt qu'une boule. */
function ridgeLet(s: Sketch, rng: RngState, at: Vec, r: number, a: number): void {
  const d = polar(a, r * 1.1), side = polar(a + 0.25, (rand(rng) - 0.5) * r * 1.4);
  s.stroke(spline([vec(at.x - d.x, at.y - d.y), add(at, side), add(at, d)]), (t) => r * (0.55 + 0.9 * t * (1 - t)), onLand(Rock), { rough: r * 0.3 });
}

const outside = (p: Vec, half: number): boolean => Math.max(Math.abs(p.x), Math.abs(p.y)) > half;
const crowded = (s: Sketch, sites: readonly Vec[], p: Vec, gap: number): boolean => {
  for (const q of sites) for (let k = 0; k < s.n; k++) if (dist(s.copy(q, k), p) < gap) return true;
  return false;
};

function heartOf(s: Sketch, rng: RngState, heart: Heart, core: number, n: number, turn: number, mid: number): void {
  const wide = core + 1.5;
  if (heart === 'lake') {
    s.blob(O, wide, Water, { rough: 1.2 });
    s.blob(O, Math.max(4.6, wide * 0.5), over(Grass, Water, Rock, Forest), { rough: 0.7, repeat: false });
  } else if (heart === 'crater') {
    // Un mur par frontière, ouvert face à chaque royaume.
    const gap = 0.5 / n - 2.4 / (6.2832 * wide);
    s.blob(O, wide, over(Dirt, Grass, Forest, Water), { rough: 1, repeat: false });
    s.stroke(arc(O, wide, mid - gap, mid + gap, 7), 1.7 + rand(rng), Rock, { rough: 0.8 });
  } else if (heart === 'grove') {
    s.blob(O, wide + 1.5, onLand(Forest), { rough: 1.6 });
    s.blob(O, Math.max(4.6, wide * 0.55), over(Grass, Forest, Rock), { rough: 0.8, repeat: false });
  } else {
    // Esplanade : quelques pierres dressées en cercle entre les routes.
    s.blob(O, core * 0.8, onLand(Dirt), { rough: 1.2, repeat: false });
    s.blob(polar(mid, core), 1.5, Rock, { rough: 0.5 });
    if (n < 4) s.blob(polar(turn + 0.28 / n, core), 1.4, Rock, { rough: 0.5 });
  }
}
