/** Vérifications communes à toutes les cartes, fixes ou aléatoires. Rend la liste des défauts (vide = carte valide). */
import { BUILDINGS, LAIRS } from '../../src/sim/content/index.ts';
import { fairness, measure } from '../../src/sim/map/measure.ts';
import { PathGrid } from '../../src/sim/path.ts';
import { Terrain, type MapData } from '../../src/sim/types.ts';

const BUILDABLE = new Set<number>([Terrain.Grass, Terrain.Dirt, Terrain.Road]);
const hyp = (dx: number, dy: number): number => Math.sqrt(dx * dx + dy * dy);

export function defects(m: MapData): string[] {
  const out: string[] = [], { w, h, terrain } = m, n = m.starts.length;
  const say = (s: string): void => { if (out.length < 12) out.push(s); };
  const land = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && BUILDABLE.has(terrain[y * w + x]!);
  if (terrain.length !== w * h || terrain.some((t) => t > 6)) say('terrain invalide');

  // Palais 4x4 et 9 tuiles constructibles tout autour.
  m.starts.forEach((s, k) => {
    for (let y = s.y - 11; y < s.y + 11; y++) for (let x = s.x - 11; x < s.x + 11; x++) {
      const dx = Math.max(s.x - 2 - x - 0.5, 0, x + 0.5 - s.x - 2), dy = Math.max(s.y - 2 - y - 0.5, 0, y + 0.5 - s.y - 2);
      if (hyp(dx, dy) < 9 && !land(x, y)) say(`départ ${k} : tuile ${x},${y} non constructible`);
    }
  });

  // Emprises plates, une tuile de tour, sans chevauchement.
  const used = new Set<number>();
  const claim = (x: number, y: number, size: number, what: string): void => {
    for (let ty = y - 1; ty <= y + size; ty++) for (let tx = x - 1; tx <= x + size; tx++) {
      if (!land(tx, ty)) say(`${what} en ${x},${y} : sol non constructible`);
      const inside = tx >= x && tx < x + size && ty >= y && ty < y + size, i = ty * w + tx;
      if (inside && used.has(i)) say(`${what} en ${x},${y} : chevauchement`);
      if (inside) used.add(i);
    }
  };
  m.starts.forEach((s) => claim(s.x - 2, s.y - 2, 4, 'palais'));
  m.deposits.forEach((d) => claim(d.x, d.y, 2, 'gisement'));
  m.lairs.forEach((l) => claim(l.x, l.y, BUILDINGS[l.type]!.size, 'tanière'));

  // Gisement sûr à 9-14 tuiles, gisements disputés, tanières ni trop près ni toutes trop loin.
  const middle = (p: { x: number; y: number }, size: number): [number, number] => [p.x + size / 2, p.y + size / 2];
  const lairs = m.lairs.map((l) => ({ l, c: middle(l, BUILDINGS[l.type]!.size) }));
  m.starts.forEach((s, k) => {
    const d = m.deposits.map((p) => { const [x, y] = middle(p, 2); return hyp(x - s.x, y - s.y); }).sort((a, b) => a - b);
    if (d[0]! < 9 || d[0]! > 14) say(`départ ${k} : gisement sûr à ${d[0]!.toFixed(1)}`);
    const t = lairs.map(({ c }) => hyp(c[0] - s.x, c[1] - s.y));
    if (Math.min(...t) < 12) say(`départ ${k} : tanière à ${Math.min(...t).toFixed(1)}`);
    const first = Math.min(...t.filter((_, i) => lairs[i]!.l.tier === 1));
    if (first > 21) say(`départ ${k} : première tanière à ${first.toFixed(1)}`);
  });
  const contested = m.deposits.length / n - 1;
  if (contested < 1 || contested > 3 || !Number.isInteger(contested)) say(`${m.deposits.length} gisements pour ${n}`);
  if (m.lairs.some((l) => LAIRS[l.type]?.tier !== l.tier)) say('tier incohérent');
  const reach = (tier: number): number => {
    const r = lairs.filter(({ l }) => l.tier === tier).map(({ c }) => hyp(c[0] - w / 2, c[1] - h / 2));
    return r.length ? r.reduce((a, b) => a + b, 0) / r.length : -1;
  };
  if (reach(1) <= reach(2) || reach(3) < 0 || reach(3) > 2 || reach(1) <= reach(3)) say('les tanières ne durcissent pas vers le centre');

  // Accessibilité réelle, palais et tanières posés. Être relié est transitif : si le palais 0 atteint tout, y compris
  // chaque rival, alors tous atteignent tout (les clairières de départ sont d'un seul tenant, vérifié plus haut).
  const grid = new PathGrid(w, h, terrain);
  m.starts.forEach((s) => grid.setBlocked(s.x - 2, s.y - 2, 4, true));
  m.lairs.forEach((l) => grid.setBlocked(l.x, l.y, BUILDINGS[l.type]!.size, true));
  const s0 = m.starts[0]!;
  const go = (x: number, y: number, size: number, what: string): void => {
    if (!grid.findPath(s0.x, s0.y, { x, y, w: size, h: size }, 0.75)) say(`${what} ${x},${y} inaccessible`);
  };
  m.starts.slice(1).forEach((o) => go(o.x - 2, o.y - 2, 4, 'rival'));
  m.deposits.forEach((d) => go(d.x, d.y, 2, 'gisement'));
  m.lairs.forEach((l) => go(l.x, l.y, BUILDINGS[l.type]!.size, 'tanière'));
  // Aucune tuile franchissable orpheline : une unité ne peut ni y apparaître ni y viser un point impossible.
  const bare = new PathGrid(w, h, terrain);
  for (let i = 0; i < terrain.length; i++) if (!bare.isBlocked(i % w, Math.floor(i / w)) && !bare.connected(s0.x, s0.y, i % w, Math.floor(i / w))) { say(`poche isolée en ${i % w},${Math.floor(i / w)}`); break; }

  // Équité : écarts relatifs des distances à pied, des forêts et du terrain à bâtir.
  const reports = measure(m), f = fairness(reports);
  const limit = (name: string, v: number, max: number): void => { if (v > max) say(`équité ${name} : ${v.toFixed(2)} > ${max}`); };
  limit('gisement sûr', f.firstDeposit, 0.32);
  limit('gisement disputé', f.secondDeposit, 0.25);
  limit('première tanière', f.firstLair, 0.3);
  limit('rival le plus proche', f.nearestRival, 0.15);
  limit('centre', f.centre, 0.3);
  limit('terrain à bâtir', f.buildable, 0.12);
  // À 5 ou 6 sur une petite carte, les clairières se touchent : il ne reste que la bordure pour les arbres.
  const woods = (w * h) / n < 1100 ? 8 : 40;
  if (Math.min(...reports.map((r) => r.forest)) < woods) say(`forêt : ${reports.map((r) => r.forest).join('/')}`);
  return out;
}

/** Empreinte FNV-1a de tout ce que contient la carte. */
export function fingerprint(m: MapData): string {
  let h = 0x811c9dc5;
  const mix = (v: number): void => { h = Math.imul(h ^ (v & 255), 0x01000193); h = Math.imul(h ^ ((v >> 8) & 255), 0x01000193); };
  m.terrain.forEach(mix);
  for (const p of [...m.starts, ...m.deposits, ...m.lairs]) { mix(p.x); mix(p.y); }
  for (const l of m.lairs) for (let i = 0; i < l.type.length; i++) mix(l.type.charCodeAt(i));
  return (h >>> 0).toString(16).padStart(8, '0');
}
