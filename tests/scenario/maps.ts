/** Vérifications d'une carte de campagne : les mêmes garanties d'accès que les cartes d'escarmouche, sans la symétrie. */
import { BUILDINGS, LAIRS } from '../../src/sim/content/index.ts';
import { PathGrid } from '../../src/sim/path.ts';
import { missionMap, spotNames, spotOf } from '../../src/sim/scenario/maps/index.ts';
import { Terrain, type ScenarioId } from '../../src/sim/types.ts';

const BUILDABLE = new Set<number>([Terrain.Grass, Terrain.Dirt, Terrain.Road]);
const hyp = (dx: number, dy: number): number => Math.sqrt(dx * dx + dy * dy);

/** Liste des défauts (vide = carte valide). */
export function defects(id: ScenarioId): string[] {
  const m = missionMap(id), out: string[] = [], { w, h, terrain } = m;
  const say = (s: string): void => { if (out.length < 12) out.push(s); };
  const land = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && BUILDABLE.has(terrain[y * w + x]!);
  if (terrain.length !== w * h || terrain.some((t) => t > 6)) say('terrain invalide');
  for (let k = 0; k < w; k++) for (const i of [k, w * h - 1 - k, k * w, k * w + w - 1]) if (BUILDABLE.has(terrain[i]!) || terrain[i] === Terrain.Ford) { say('bord ouvert'); break; }

  m.starts.forEach((s, k) => {
    for (let y = s.y - 11; y < s.y + 11; y++) for (let x = s.x - 11; x < s.x + 11; x++) {
      const dx = Math.max(s.x - 2 - x - 0.5, 0, x + 0.5 - s.x - 2), dy = Math.max(s.y - 2 - y - 0.5, 0, y + 0.5 - s.y - 2);
      if (hyp(dx, dy) < 9 && !land(x, y)) say(`départ ${k} : tuile ${x},${y} non constructible`);
    }
  });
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

  m.starts.forEach((s, k) => {
    const d = Math.min(...m.deposits.map((p) => hyp(p.x + 1 - s.x, p.y + 1 - s.y)));
    if (d < 9 || d > 14) say(`départ ${k} : gisement sûr à ${d.toFixed(1)}`);
    for (const l of m.lairs) { const n = BUILDINGS[l.type]!.size / 2, t = hyp(l.x + n - s.x, l.y + n - s.y); if (t < 12) say(`départ ${k} : tanière à ${t.toFixed(1)}`); }
  });
  if (m.lairs.some((l) => LAIRS[l.type]?.tier !== l.tier)) say('tier incohérent');

  // Palais et tanières posés, tout doit rester accessible à pied depuis le palais du joueur, lieux de mission compris.
  const grid = new PathGrid(w, h, terrain), s0 = m.starts[0]!;
  m.starts.forEach((s) => grid.setBlocked(s.x - 2, s.y - 2, 4, true));
  m.lairs.forEach((l) => grid.setBlocked(l.x, l.y, BUILDINGS[l.type]!.size, true));
  const go = (x: number, y: number, size: number, what: string): void => { if (!grid.findPath(s0.x, s0.y, { x, y, w: size, h: size }, 0.75)) say(`${what} ${x},${y} inaccessible`); };
  m.starts.slice(1).forEach((o) => go(o.x - 2, o.y - 2, 4, 'palais'));
  m.deposits.forEach((d) => go(d.x, d.y, 2, 'gisement'));
  m.lairs.forEach((l) => go(l.x, l.y, BUILDINGS[l.type]!.size, 'tanière'));
  // Un lieu peut désigner un palais ou une tanière : ceux-là viennent d'être vérifiés.
  for (const n of spotNames(id)) { const p = spotOf(id, n), x = Math.floor(p.x), y = Math.floor(p.y); if (land(x, y) && grid.isBlocked(x, y)) continue; go(x, y, 1, `lieu ${n}`); }
  const bare = new PathGrid(w, h, terrain);
  for (let i = 0; i < terrain.length; i++) if (!bare.isBlocked(i % w, Math.floor(i / w)) && !bare.connected(s0.x, s0.y, i % w, Math.floor(i / w))) { say(`poche isolée en ${i % w},${Math.floor(i / w)}`); break; }
  return out;
}
