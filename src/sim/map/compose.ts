/**
 * Transforme un plan (points d'intérêt + relief dessiné) en carte jouable : dégage les emplacements, trace les routes,
 * nettoie les miettes de terrain et garantit que tout est accessible à pied. Commun aux cartes fixes et au générateur.
 */
import { BUILDINGS, LAIRS } from '../content/buildings.ts';
import { Terrain, type BiomeId, type MapData, type Point } from '../types.ts';
import { areas, flood } from './flood.ts';
import { add, dist, polar, spline, type Vec } from './geom.ts';
import { noise } from './noise.ts';
import { isLand, isWalkable, Sketch } from './sketch.ts';

const { Grass, Dirt, Road, Water, Rock, Forest, Ford } = Terrain;

export interface Site { at: Vec; /** Un seul exemplaire (centre de la carte) au lieu d'un par royaume. */ once?: boolean }
export interface LairSite extends Site { type: string }
export interface Place extends Site { r: number }
export interface Track {
  /** Tracé explicite ; sinon la route cherche seule son chemin depuis le palais jusqu'à `to`. */
  line?: Vec[];
  to?: Vec;
  /** Route pavée ou simple sentier de terre. */
  kind: 'road' | 'trail';
}
export interface Plan {
  id: string;
  size: number;
  n: number;
  biome: BiomeId;
  seed: number;
  /** Centre du palais du royaume 0, origine au centre de la carte. */
  start: Vec;
  deposits: Site[];
  lairs: LairSite[];
  /** Autres palais, un exemplaire chacun : cartes de campagne sans symétrie. */
  guests?: readonly Vec[];
  /** Lieux de mission (autel, halte, camp) : disque de rayon `r` dégagé et accessible à pied. */
  places?: readonly Place[];
  tracks: Track[];
  /** Code de la bordure quand il faut la refermer. */
  edge: number;
  draw(s: Sketch): void;
}

/** Rayon dégagé : 9 tuiles constructibles au-delà des 2 du palais, plus l'arrondi au bord. */
const CLEAR = 12.3;
/** Forêt garantie à moins de 18 tuiles de chaque palais : de quoi faire vivre un royaume elfe partout. */
const WOODS_MIN = 78;

export function compose(p: Plan): MapData {
  const s = new Sketch(p.size, p.n, p.seed);
  p.draw(s);
  clearSites(s, p);
  layTracks(s, p);
  dress(s, p);
  evenWoods(s, p);
  tidy(s, p.edge);
  const map = place(s, p);
  connect(s, map, p);
  return map;
}

const sizeOf = (type: string): number => BUILDINGS[type]!.size;
const toGrass = (t: number): number => (t === Water || t === Rock || t === Forest || t === Ford ? Grass : -1);

function clearSites(s: Sketch, p: Plan): void {
  s.blob(p.start, CLEAR + 0.5, toGrass, { rough: 0.5 });
  for (const d of p.deposits) s.blob(d.at, 3.7, toGrass, { rough: 0.9, repeat: !d.once });
  for (const l of p.lairs) s.blob(l.at, sizeOf(l.type) / 2 + 2.7, toGrass, { rough: 1, repeat: !l.once });
  for (const g of p.guests ?? []) s.blob(g, CLEAR + 0.5, toGrass, { rough: 0.5, repeat: false });
  for (const c of p.places ?? []) s.blob(c.at, c.r + 0.8, toGrass, { rough: 0.7, repeat: !c.once });
}

/** Où une route aime passer : elle contourne le relief, mais peut percer un col ou franchir une rivière. */
function roadCost(s: Sketch, p: Plan): (i: number) => number {
  const { size, half, terrain: t } = s, seed = s.nextSeed();
  // Lacets et abords de tanière ne dépendent pas des routes déjà posées : calculés une fois pour tous les tracés.
  const sway = new Uint8Array(t.length);
  for (let i = 0; i < t.length; i++) sway[i] = Math.round((noise((i % size) * 0.13, Math.floor(i / size) * 0.13, seed) + 1) * 4);
  for (const l of p.lairs) for (let k = 0; !l.once && k < s.n; k++) {
    const c = s.copy(l.at, k), x0 = Math.round(c.x + half - 3.5), y0 = Math.round(c.y + half - 3.5);
    for (let y = Math.max(0, y0); y < Math.min(size, y0 + 7); y++) for (let x = Math.max(0, x0); x < Math.min(size, x0 + 7); x++) sway[y * size + x] = 100;
  }
  return (i) => {
    const code = t[i]!, w = sway[i]!;
    if (code === Water) return 40 + w;
    if (code === Rock) return 62 + w;
    if (code === Forest) return 30 + w;
    if (code === Ford) return 8;
    let c = (code === Road ? 5 : 11) + w;
    // Garder ses distances avec le relief : les lacets restent lisibles et les berges intactes.
    for (const j of [i - 2, i + 2, i - 2 * size, i + 2 * size]) if (j >= 0 && j < t.length && !isWalkable(t[j]!)) c += 4;
    return c;
  };
}

function layTracks(s: Sketch, p: Plan): void {
  const h = s.half, tile = (v: Vec): number => Math.floor(v.y + h) * s.size + Math.floor(v.x + h);
  const enter = p.tracks.some((t) => t.to) ? roadCost(s, p) : null;
  for (const t of p.tracks) {
    let line = t.line ?? [];
    if (t.to && enter) {
      // Recalculé à chaque tracé : une route déjà posée attire les suivantes, qui la suivent au lieu de la doubler.
      const auto = flood(s.size, [tile(p.start)], enter, tile(t.to));
      const raw: Vec[] = [];
      for (let i = tile(t.to); i >= 0; i = auto.from[i]!) raw.push({ x: (i % s.size) + 0.5 - h, y: Math.floor(i / s.size) + 0.5 - h });
      raw.reverse();
      line = raw.filter((_, i) => i === 0 || i === raw.length - 1 || (i % 4 === 0 && i < raw.length - 2));
      line[0] = p.start;
      line[line.length - 1] = t.to;
    }
    carve(s, spline(line), t.kind === 'road');
  }
}

/** Creuse un passage confortable puis pose la chaussée ; l'eau traversée devient un gué. */
function carve(s: Sketch, line: readonly Vec[], road: boolean): void {
  s.stroke(line, road ? 2.3 : 1.9, (t) => (t === Rock || t === Forest ? Grass : -1), { rough: 0.7 });
  s.stroke(line, road ? 1.5 : 1.3, (t) => (t === Water ? Ford : -1), { rough: 0.2 });
  s.stroke(line, road ? 1 : 0.82, (t) => (t === Water || t === Ford ? Ford : road ? Road : t === Road ? -1 : Dirt), { rough: 0.12 });
}

/** Habillage : places de terre battue, orées boisées au pied des roches, berges, quelques bosquets libres. */
function dress(s: Sketch, p: Plan): void {
  s.blob(p.start, 4.3, (t) => (isLand(t) ? Dirt : -1), { rough: 0.9 });
  for (const d of p.deposits) s.blob(d.at, 2.3, (t) => (t === Grass ? Dirt : -1), { rough: 0.8, repeat: !d.once });
  for (const l of p.lairs) s.blob(l.at, sizeOf(l.type) / 2 + 1.4, (t) => (t === Grass ? Dirt : -1), { rough: 1.1, repeat: !l.once });
  for (const g of p.guests ?? []) s.blob(g, 4.3, (t) => (isLand(t) ? Dirt : -1), { rough: 0.9, repeat: false });
  for (const c of p.places ?? []) s.blob(c.at, c.r * 0.7, (t) => (t === Grass ? Dirt : -1), { rough: 0.6, repeat: !c.once });

  const { size, terrain, half } = s, seedA = s.nextSeed(), seedB = s.nextSeed();
  const sites = allSites(s, p);
  // Un bit par matière présente dans les 8 voisines, relevé avant de rien modifier.
  const around = new Uint8Array(terrain.length);
  for (let y = 1; y < size - 1; y++) for (let i = y * size + 1, end = i + size - 2; i < end; i++) {
    around[i] = (1 << terrain[i - 1]!) | (1 << terrain[i + 1]!) | (1 << terrain[i - size]!) | (1 << terrain[i + size]!)
      | (1 << terrain[i - size - 1]!) | (1 << terrain[i - size + 1]!) | (1 << terrain[i + size - 1]!) | (1 << terrain[i + size + 1]!);
  }
  const PATHS = (1 << Road) | (1 << Dirt) | (1 << Ford);
  s.each((cx, cy, old, i) => {
    if (old !== Grass) return -1;
    const near = around[i]!;
    // Orée : une frange d'arbres adoucit le pied des montagnes, par endroits, sans jamais toucher une route.
    if (near & (1 << Rock) && !(near & PATHS) && noise(cx * 0.19, cy * 0.19, seedA) > 0.15 && sites.every((q) => dist(q.at, { x: cx, y: cy }) > q.keep)) return Forest;
    return near & (1 << Water) && noise(cx * 0.21, cy * 0.21, seedB) > -0.1 ? Dirt : -1;
  });

  // Bosquets hors symétrie : trop petits pour avantager quelqu'un, assez pour que la carte ne paraisse pas tamponnée.
  const tries = Math.round((size * size) / 1000), seedC = s.nextSeed();
  for (let k = 0; k < tries; k++) {
    const at = { x: (noise(k * 1.7, 0.5, seedC) * 0.93) * half, y: (noise(k * 1.7, 9.5, seedC) * 0.93) * half };
    if (sites.some((q) => dist(q.at, at) < q.keep + 2) || roadWithin(s, at, 4)) continue;
    s.blob(at, 1.2 + (k % 3) * 0.35, (t) => (t === Grass ? (k % 5 === 0 ? Rock : Forest) : -1), { rough: 0.6, repeat: false });
  }
}

/**
 * La bordure carrée n'est pas à la même distance de chaque palais quand on est 3, 5 ou 6 : on plante quelques bosquets
 * chez les royaumes les moins boisés, sinon les Elfes y seraient nettement plus pauvres.
 */
function evenWoods(s: Sketch, p: Plan): void {
  const { size, half, terrain } = s, sites = allSites(s, p);
  const homes = [...Array.from({ length: s.n }, (_, k) => s.copy(p.start, k)), ...p.guests ?? []];
  const count = (c: Vec): number => {
    let n = 0;
    const x0 = Math.floor(c.x + half), y0 = Math.floor(c.y + half);
    for (let y = Math.max(0, y0 - 18); y < Math.min(size, y0 + 18); y++) for (let x = Math.max(0, x0 - 18); x < Math.min(size, x0 + 18); x++) {
      if (terrain[y * size + x] === Forest && dist(c, { x: x + 0.5 - half, y: y + 0.5 - half }) <= 18) n++;
    }
    return n;
  };
  const woods = homes.map(count), goal = Math.max(WOODS_MIN, ...woods.map((w) => w * 0.85));
  const wild = (t: number): boolean => t === Rock || t === Water;
  homes.forEach((home, k) => {
    for (let i = 0; i < 150 && woods[k]! < goal; i++) {
      // Pas d'or : les essais successifs se répartissent tout autour du palais.
      const at = add(home, polar(k * 0.17 + i * 0.381966, 13.4 + (i % 5) * 0.9));
      const m = Math.max(Math.abs(at.x), Math.abs(at.y)), here = s.at(at);
      if (m > half) continue;
      // Sur la bordure, la forêt remplace la roche ou l'eau ; ailleurs, un bosquet loin des routes et des sites.
      if (wild(here) && m > half - 9) s.blob(at, 2.6, (t) => (wild(t) ? Forest : -1), { rough: 0.8, repeat: false });
      else if (m < half - 3 && isLand(here) && sites.every((q) => dist(q.at, at) >= q.keep + (q.home ? 0.4 : 2.2)) && !roadWithin(s, at, 2, false)) {
        s.blob(at, 2.1, (t) => (t === Grass || t === Dirt ? Forest : -1), { rough: 0.8, repeat: false });
      } else continue;
      woods[k] = count(home);
    }
  });
}

function roadWithin(s: Sketch, c: Vec, r: number, dirt = true): boolean {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const t = s.at({ x: c.x + x, y: c.y + y });
    if (t === Road || t === Ford || (dirt && t === Dirt)) return true;
  }
  return false;
}

/** Tous les exemplaires d'un site, dans le repère centré. */
export const copies = (s: Sketch, c: Site): Vec[] => Array.from({ length: c.once ? 1 : s.n }, (_, k) => s.copy(c.at, k));

interface Kept { at: Vec; keep: number; home: boolean }
/** Tous les emplacements à tenir dégagés, avec leur rayon. */
function allSites(s: Sketch, p: Plan): Kept[] {
  const out: Kept[] = [];
  const put = (site: Site, keep: number, home = false): void => { for (let k = 0; k < (site.once ? 1 : s.n); k++) out.push({ at: s.copy(site.at, k), keep, home }); };
  put({ at: p.start }, CLEAR, true);
  for (const d of p.deposits) put(d, 3.2);
  for (const l of p.lairs) put(l, sizeOf(l.type) / 2 + 2);
  for (const g of p.guests ?? []) put({ at: g, once: true }, CLEAR, true);
  for (const c of p.places ?? []) put(c, c.r + 0.6);
  return out;
}

/** Arrondit les contours, retire les miettes et les gués inutiles, comble les poches minuscules, referme le bord. */
function tidy(s: Sketch, edge: number): void {
  const { size, terrain: t } = s, n = t.length;
  const around = [-size - 1, -size, -size + 1, -1, 1, size - 1, size, size + 1], seen = new Uint8Array(7);
  for (let pass = 0; pass < 2; pass++) {
    const old = t.slice();
    for (let y = 1; y < size - 1; y++) for (let x = 1; x < size - 1; x++) {
      const i = y * size + x, code = old[i]!;
      if (code === Road || code === Ford) continue;
      // Deux chaussées côte à côte n'en font qu'une.
      if (isLand(code) && ((old[i - 1] === Road && old[i + 1] === Road) || (old[i - size] === Road && old[i + size] === Road))) { t[i] = Road; continue; }
      let same = 0, solid = 0, bare = 0;
      seen.fill(0);
      for (const j of around) {
        const o = old[i + j]!;
        if (o === code) same++;
        if (!isWalkable(o)) { solid++; seen[o]!++; } else if (o !== Grass) bare++;
      }
      // Terre battue : ni grain isolé, ni trou d'herbe d'une tuile au milieu.
      if (code === Dirt) { if (bare <= 1 && solid < 4) t[i] = Grass; continue; }
      if (code === Grass && bare >= 6) { t[i] = Dirt; continue; }
      if (code === Grass ? solid >= 6 : same <= 2) {
        const best = seen.indexOf(Math.max(...seen));
        t[i] = solid >= 5 ? best : Grass;
      }
    }
  }
  const crumbs = areas(size, (i) => (isWalkable(t[i]!) ? 0 : t[i]!));
  for (let i = 0; i < n; i++) {
    const small = crumbs.sizes[crumbs.label[i]!]!;
    if (small > 0 && small < (t[i] === Water ? 7 : 3)) t[i] = t[i] === Water ? Dirt : Grass;
  }
  // Un gué ne se justifie qu'au contact de l'eau.
  const old = t.slice();
  for (let i = 0; i < n; i++) {
    if (old[i] !== Ford) continue;
    let wet = 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const x = (i % size) + dx, y = Math.floor(i / size) + dy;
      if (x >= 0 && y >= 0 && x < size && y < size && old[y * size + x] === Water) wet++;
    }
    if (wet < 2) t[i] = Dirt;
  }
  const fords = areas(size, (i) => (t[i] === Ford ? 1 : 0));
  for (let i = 0; i < n; i++) if (fords.label[i] !== 0 && fords.sizes[fords.label[i]!]! < 4) t[i] = Dirt;
  for (let k = 0; k < size; k++) for (const i of [k, n - 1 - k, k * size, k * size + size - 1]) if (isWalkable(t[i]!)) t[i] = edge;
}

/** Pose les points d'intérêt sur la grille et garantit une emprise plate avec une tuile de tour. */
function place(s: Sketch, p: Plan): MapData {
  const { size, half, terrain } = s;
  const starts: Point[] = [], deposits: Point[] = [], lairs: MapData['lairs'] = [];
  const corner = (c: Vec, w: number): Point => ({ x: Math.round(c.x + half - w / 2), y: Math.round(c.y + half - w / 2) });
  const flatten = (q: Point, w: number): void => {
    for (let y = q.y - 1; y <= q.y + w; y++) for (let x = q.x - 1; x <= q.x + w; x++) {
      const i = y * size + x;
      if (!isLand(terrain[i]!)) terrain[i] = Dirt;
    }
  };
  for (const c of [...Array.from({ length: s.n }, (_, k) => s.copy(p.start, k)), ...p.guests ?? []]) {
    const q = { x: Math.round(c.x + half), y: Math.round(c.y + half) };
    starts.push(q);
    // Le nettoyage a pu mordre d'une tuile sur la clairière : les 9 tuiles autour du palais sont garanties.
    for (let y = Math.max(1, q.y - 11); y < Math.min(size - 1, q.y + 11); y++) for (let x = Math.max(1, q.x - 11); x < Math.min(size - 1, q.x + 11); x++) {
      const dx = Math.max(q.x - 2 - x - 0.5, 0, x - 1.5 - q.x), dy = Math.max(q.y - 2 - y - 0.5, 0, y - 1.5 - q.y);
      if (dx * dx + dy * dy < 81 && !isLand(terrain[y * size + x]!)) terrain[y * size + x] = Grass;
    }
  }
  // Même promesse pour les lieux de mission : tout le disque est praticable.
  for (const c of p.places ?? []) for (const at of copies(s, c)) {
    const cx = at.x + half, cy = at.y + half;
    for (let y = Math.max(1, Math.floor(cy - c.r)); y < Math.min(size - 1, cy + c.r); y++) for (let x = Math.max(1, Math.floor(cx - c.r)); x < Math.min(size - 1, cx + c.r); x++) {
      if (dist({ x: x + 0.5, y: y + 0.5 }, { x: cx, y: cy }) <= c.r && !isLand(terrain[y * size + x]!)) terrain[y * size + x] = Dirt;
    }
  }
  for (const d of p.deposits) for (let k = 0; k < (d.once ? 1 : s.n); k++) {
    const q = corner(s.copy(d.at, k), 2);
    flatten(q, 2);
    deposits.push(q);
  }
  for (const l of p.lairs) for (let k = 0; k < (l.once ? 1 : s.n); k++) {
    const w = sizeOf(l.type), q = corner(s.copy(l.at, k), w);
    flatten(q, w);
    lairs.push({ ...q, type: l.type, tier: LAIRS[l.type]!.tier });
  }
  return { id: p.id, w: size, h: size, biome: p.biome, seed: p.seed >>> 0, terrain, starts, deposits, lairs };
}

/** Réparation : perce un sentier vers tout point d'intérêt ou grand espace isolé, comble les petites poches. */
function connect(s: Sketch, m: MapData, p: Plan): void {
  const { size, terrain: t } = s, home = m.starts[0]!, h = home.y * size + home.x;
  const goals = [...m.starts, ...m.deposits, ...m.lairs, ...(p.places ?? []).flatMap((c) => copies(s, c).map((q) => ({ x: Math.floor(q.x + s.half), y: Math.floor(q.y + s.half) })))].map((q) => q.y * size + q.x);
  for (let guard = 0; guard < 24; guard++) {
    const { label, sizes } = areas(size, (i) => (isWalkable(t[i]!) ? 1 : 0));
    const main = label[h]!;
    let lost = goals.find((i) => label[i] !== main) ?? -1;
    for (let i = 0; i < t.length && lost < 0; i++) if (label[i] !== 0 && label[i] !== main && sizes[label[i]!]! > 70) lost = i;
    if (lost < 0) {
      for (let i = 0; i < t.length; i++) if (label[i] !== 0 && label[i] !== main) t[i] = neighbourSolid(t, size, i);
      return;
    }
    const { from } = flood(size, [h], (i) => {
      const x = i % size, y = (i - x) / size;
      return x < 1 || y < 1 || x >= size - 1 || y >= size - 1 ? 0 : isWalkable(t[i]!) ? 2 : t[i] === Rock ? 30 : 20;
    });
    for (let i = lost; i >= 0; i = from[i]!) {
      for (const j of [i, i + 1, i + size, i + size + 1]) {
        const x = j % size, y = (j - x) / size;
        if (x > 0 && y > 0 && x < size - 1 && y < size - 1 && !isWalkable(t[j]!)) t[j] = t[j] === Water ? Ford : Dirt;
      }
    }
  }
}

function neighbourSolid(t: Uint8Array, size: number, i: number): number {
  for (let r = 1; r < 9; r++) for (const j of [i - r, i + r, i - r * size, i + r * size]) if (j >= 0 && j < t.length && !isWalkable(t[j]!)) return t[j]!;
  return Rock;
}
