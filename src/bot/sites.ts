/** Choix des emplacements : guildes vers le danger, commerces à l'abri, tours sur les voies d'approche, comptoirs sûrs d'abord. */
import { BUILDINGS, LAIRS, RULES, buildingId } from '../sim/content/index.ts';
import { gapRects } from '../sim/systems/spatial.ts';
import { Terrain, type Building, type BuildingRole } from '../sim/types.ts';
import { shun, shunned } from './memory.ts';
import { bCx, bCy, dist, midX, midY, roleOf, type Realm } from './realm.ts';

export interface Spot { x: number; y: number }
/** Rayon fouillé autour du point voulu, et emplacements essayés avant de renoncer. */
const REACH = 13, TRIES = 48;

/** Tuiles de forêt encore libres de tout bâtiment elfe, pour choisir une lisière rentable. */
function forestMap(r: Realm): Uint8Array {
  const { w, h, terrain } = r.map, R = RULES.elfForestRadius, out = new Uint8Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = terrain[i] === Terrain.Forest && r.vis[i]! > 0 ? 1 : 0;
  for (const b of r.mine) {
    const n = BUILDINGS[b.type]!.size;
    for (let y = Math.max(0, b.y - R); y < Math.min(h, b.y + n + R); y++) for (let x = Math.max(0, b.x - R); x < Math.min(w, b.x + n + R); x++) out[y * w + x] = 0;
  }
  return out;
}
function forestGain(map: Uint8Array, w: number, h: number, x: number, y: number, n: number): number {
  const R = RULES.elfForestRadius - 1;
  let c = 0;
  for (let ty = Math.max(0, y - R); ty < Math.min(h, y + n + R); ty += 2) for (let tx = Math.max(0, x - R); tx < Math.min(w, x + n + R); tx += 2) c += map[ty * w + tx]!;
  return c * 4;
}

/** Sol nu et exploré sur toute l'emprise ? (premier tri, `canPlace` a le dernier mot) */
function clear(r: Realm, x: number, y: number, n: number): number {
  const { w, h, terrain } = r.map;
  if (x < 1 || y < 1 || x + n > w - 1 || y + n > h - 1) return -1;
  let road = 0;
  for (let ty = y; ty < y + n; ty++) for (let tx = x; tx < x + n; tx++) {
    const i = ty * w + tx, t = terrain[i];
    if (r.vis[i] === 0 || (t !== Terrain.Grass && t !== Terrain.Dirt && t !== Terrain.Road)) return -1;
    if (t === Terrain.Road) road++;
  }
  return road;
}

/** Meilleur emplacement autour de (cx, cy) selon `taste` (plus haut = mieux). */
function search(r: Realm, role: BuildingRole, cx: number, cy: number, reach: number, taste: (mx: number, my: number, x: number, y: number) => number): Spot | null {
  const type = buildingId(r.me.race, role), n = BUILDINGS[type]!.size, { w } = r.map;
  const found: { x: number; y: number; s: number }[] = [];
  const around: Building[] = [...r.mine, ...r.allied];
  // Un comptoir a besoin de ses abords : on ne bâtit pas contre un gisement libre qu'on connaît.
  const veins = r.map.deposits.filter((d) => r.vis[d.y * w + d.x]! > 0);
  for (let y = Math.floor(cy - reach); y <= cy + reach; y++) {
    for (let x = Math.floor(cx - reach); x <= cx + reach; x++) {
      const road = clear(r, x, y, n);
      if (road < 0) continue;
      let gap = 9, near = 99;
      for (const b of around) {
        const g = gapRects(x, y, n, b.x, b.y, BUILDINGS[b.type]!.size);
        if (g < gap) gap = g;
        // La portée se compte depuis un bâtiment achevé.
        if (b.owner === r.slot && b.progress >= 1 && g < near) near = g;
      }
      if (gap < 1 || near > RULES.buildRange || veins.some((d) => gapRects(x, y, n, d.x, d.y, 2) < 2)) continue;
      // Deux tuiles entre deux murs : les héros se croisent sans bouchon. Et on ne bâtit pas sur la route.
      const s = taste(x + n / 2, y + n / 2, x, y) - (gap < 2 ? 6 : 0) - road * 0.9;
      found.push({ x, y, s });
    }
  }
  found.sort((a, b) => b.s - a.s || a.y - b.y || a.x - b.x);
  let tries = 0, last: Spot | null = null;
  for (const f of found) {
    // Des refus voisins ont souvent la même cause : on saute les emplacements collés au dernier refusé.
    if (last && Math.abs(f.x - last.x) + Math.abs(f.y - last.y) < 2) continue;
    if (++tries > TRIES) return null;
    if (r.sim.canPlace(r.slot, type, f.x, f.y).ok) return { x: f.x, y: f.y };
    last = f;
  }
  return null;
}

export function findSite(r: Realm, role: BuildingRole): Spot | null {
  if (role === 'post') return bestVein(r);
  const px = bCx(r.palace), py = bCy(r.palace), f = r.front(), elf = r.me.race === 'elf';
  if (role === 'tower') { const a = weakSpot(r); return search(r, role, a.x, a.y, 7, (x, y) => -dist(x, y, a.x, a.y) * 1.6 + ((x - a.cx) * f.x + (y - a.cy) * f.y) * 0.35); }
  const woods = elf ? forestMap(r) : null, size = BUILDINGS[buildingId(r.me.race, role)]!.size;
  const guild = role.startsWith('guild'), cannon = role === 'unique' && r.me.race === 'dwarf';
  // Les guildes montrent les dents, les commerces restent dans leur dos.
  const want = guild ? 8.5 : cannon ? 8 : role === 'inn' ? 7.5 : 6.5, outward = guild || cannon ? 0.75 : role === 'inn' ? 0.2 : -0.35;
  return search(r, role, px, py, REACH, (x, y, tx, ty) => {
    const d = dist(x, y, px, py);
    let s = -Math.abs(d - want) * (d < want ? 1.6 : 1) + ((x - px) * f.x + (y - py) * f.y) * outward;
    if (woods) s += Math.min(60, forestGain(woods, r.map.w, r.map.h, tx, ty, size)) * (role === 'unique' ? 0.12 : 0.09);
    for (const k of r.mem.known) if (k.owner < 0 && dist(midX(k), midY(k), x, y) < 10) s -= 5;
    return s;
  });
}

/** Où une tour serait la plus utile : là où ça brûle, puis les abords mal couverts du côté du danger. */
function weakSpot(r: Realm): { x: number; y: number; cx: number; cy: number } {
  const f = r.front(), px = bCx(r.palace), py = bCy(r.palace);
  let best = r.palace, score = -Infinity;
  for (const b of r.mine) {
    const role = roleOf(b.type);
    if (role === 'tower' || role === 'house' || role === 'graveyard') continue;
    const x = bCx(b), y = bCy(b);
    let cover = 0, burns = 0;
    for (const t of r.mine) if (roleOf(t.type) === 'tower' && dist(bCx(t), bCy(t), x, y) < 7) cover++;
    for (const s of r.mem.scars) if (dist(s[0], s[1], x, y) < 9) burns++;
    const s = Math.min(3, burns) * 5 - cover * 9 + (role === 'post' ? 4 : role === 'palace' ? 5 : 2) + ((x - px) * f.x + (y - py) * f.y) * 0.3;
    if (s > score) { score = s; best = b; }
  }
  const n = BUILDINGS[best.type]!.size / 2 + 2, cx = bCx(best), cy = bCy(best);
  // Un comptoir isolé se garde de partout ; le reste, du côté de l'ennemi.
  return { x: cx + f.x * n, y: cy + f.y * n, cx, cy };
}

/** Gisement libre et exploré le plus sûr : près de chez nous, loin des tanières et des murs ennemis. */
export function bestVein(r: Realm): Spot | null {
  const type = buildingId(r.me.race, 'post'), px = bCx(r.palace), py = bCy(r.palace);
  let best: Spot | null = null, score = -Infinity;
  for (const d of r.map.deposits) {
    if (r.vis[d.y * r.map.w + d.x] === 0 || shunned(r.mem, `v${d.x},${d.y}`)) continue;
    const s = veinWorth(r, d.x + 1, d.y + 1, px, py);
    if (s <= score || s < veinFloor(r)) continue;
    if (!r.sim.canPlace(r.slot, type, d.x, d.y).ok) continue;
    score = s; best = { x: d.x, y: d.y };
  }
  return best;
}
const veinFloor = (r: Realm): number => -26 - r.tick / 1200 - (r.prof.trade - 1) * 20;
function veinWorth(r: Realm, x: number, y: number, px: number, py: number): number {
  let s = -dist(x, y, px, py) * 0.7;
  for (const k of r.mem.known) {
    const d = dist(midX(k), midY(k), x, y);
    if (k.owner < 0) { const tier = LAIRS[k.type]?.tier ?? 1; if (d < 11) s -= (11 - d) * 1.1 * tier; }
    else if (d < 16) s -= (16 - d) * (roleOf(k.type) === 'palace' || roleOf(k.type) === 'tower' ? 2 : 1);
  }
  for (const c of r.mem.scars) if (dist(c[0], c[1], x, y) < 6) s -= 4;
  return s;
}
/** Comptoir perdu : on laisse refroidir l'endroit avant d'y retourner. */
export const avoidVein = (r: Realm, x: number, y: number, ticks: number): void => shun(r.mem, `v${x},${y}`, r.tick + ticks);
