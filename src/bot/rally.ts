/** Rassemblement avant l'assaut : des héros qui arrivent un par un meurent un par un. */
import { Terrain, type Building } from '../sim/types.ts';
import type { Sighting, War } from './memory.ts';
import { bCx, bCy, dist, midX, midY, roleOf, type Realm } from './realm.ts';

/** Prime de chacun des deux drapeaux de ralliement, et patience avant de partir avec ceux qui sont là. */
const CALL = 150, PATIENCE = 420, NEAR = 9;

/** Point de ralliement : sur le chemin de la cible, exploré, hors de portée des tours connues, au plus près de l'ennemi. */
function musterPoint(r: Realm, goal: Sighting): { x: number; y: number } {
  const tx = midX(goal), ty = midY(goal);
  let home: Building = r.palace, best = dist(bCx(home), bCy(home), tx, ty);
  for (const b of r.mine) {
    const role = roleOf(b.type), d = dist(bCx(b), bCy(b), tx, ty);
    if (role !== 'house' && role !== 'graveyard' && b.progress >= 1 && d < best) { best = d; home = b; }
  }
  const hx = bCx(home), hy = bCy(home), ux = (hx - tx) / Math.max(1, best), uy = (hy - ty) / Math.max(1, best);
  for (let k = 14; k < best - 3; k += 2) {
    const x = Math.floor(tx + ux * k), y = Math.floor(ty + uy * k), t = r.map.terrain[y * r.map.w + x];
    if (r.sight(x, y) === 0 || t === Terrain.Water || t === Terrain.Rock || t === Terrain.Forest || r.sim.buildingAt(x, y)) continue;
    if (r.batteries(x, y, 10.5) === 0) return { x: x + 0.5, y: y + 0.5 };
  }
  // Pas de coin tranquille en route : on se retrouve devant notre bâtiment le plus avancé.
  return { x: hx - ux * 3.5, y: hy - uy * 3.5 };
}

export function callToArms(r: Realm, w: War, goal: Sighting): void {
  const p = musterPoint(r, goal);
  w.rally = [p.x, p.y];
  for (const o of [-1.5, 1.5]) if (r.gold >= CALL) r.order({ t: 'flag', kind: 'defend', x: p.x + o, y: p.y - o, target: 0, gold: CALL }, CALL);
}

/** Tout le monde est là, ou l'heure a tourné : 'go' à l'assaut, 'no' on renonce, 'wait' sinon. */
export function mustered(r: Realm, w: War): 'go' | 'no' | 'wait' {
  const [x, y] = w.rally!;
  let here = 0, able = 0;
  for (const u of r.heroes) { if (!r.fit(u)) continue; able++; if (u.inside === 0 && dist(u.x, u.y, x, y) < NEAR) here++; }
  const age = r.tick - w.since;
  if (here >= 4 && here >= able * 0.7) return 'go';
  if (age < PATIENCE) return 'wait';
  return here >= Math.max(3, able * 0.4) ? 'go' : 'no';
}
/** Lève le camp : l'or non distribué rentre au trésor. */
export function strikeCamp(r: Realm, w: War): void {
  for (const f of r.flags) if (f.kind === 'defend' && f.target === 0 && w.rally && dist(f.x, f.y, w.rally[0], w.rally[1]) < 4) r.order({ t: 'flagRemove', id: f.id }, -f.gold);
  w.rally = null;
}
