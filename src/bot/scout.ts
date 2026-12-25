/** Exploration : primes juste au-delà de ce qu'on connaît, d'abord autour de chez soi, puis vers l'inconnu. */
import { LAIRS, RULES } from '../sim/content/index.ts';
import { Terrain, type Flag } from '../sim/types.ts';
import { shun, shunned } from './memory.ts';
import { questing } from './legends.ts';
import { bestVein } from './sites.ts';
import { bCx, bCy, dist, midX, midY, type Realm } from './realm.ts';

const cell = (x: number, y: number): string => `e${Math.floor(x / 5)},${Math.floor(y / 5)}`;
const RING: readonly (readonly [number, number])[] = [[3, 0], [0, 3], [-3, 0], [0, -3]];
const LOOK: readonly (readonly [number, number])[] = [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4], [4, 4], [-4, -4], [4, -4], [-4, 4], [8, 0], [-8, 0], [0, 8], [0, -8]];
/** Une prime d'exploration sans preneur après ce délai est relevée ou retirée. */
const PATIENCE = 350;

const chasers = (r: Realm, f: Flag): number => { let n = 0; for (const u of r.heroes) if (u.target === f.id && u.activity === 'flagExplore') n++; return n; };

export function scout(r: Realm): void {
  const { mem, prof, tick } = r;
  const mine = r.flags.filter((f) => f.kind === 'explore' && !questing(r, f));
  // Le drapeau demandé la dernière fois n'est pas là : l'ordre a été refusé, l'endroit est hors d'atteinte.
  if (mem.asked !== '') {
    if (!mine.some((f) => cell(f.x, f.y) === mem.asked)) shun(mem, mem.asked, tick + 6000);
    mem.asked = '';
  }
  for (const f of mine) {
    const age = tick - f.bornAt;
    if (age < PATIENCE || chasers(r, f) > 0) continue;
    // Déjà vu par quelqu'un d'autre, ou décidément trop dangereux : on reprend l'or.
    if (r.sight(f.x, f.y) !== 0 || f.gold >= 200 || age > PATIENCE * 4 || r.gold < 50) { r.order({ t: 'flagRemove', id: f.id }, -f.gold); shun(mem, cell(f.x, f.y), tick + 2400); }
    else if (prof.coax && age % 200 < prof.pace * 12) r.order({ t: 'flagAdd', id: f.id, gold: 50 }, 50);
  }
  // Un éclaireur seul ne revient pas : on attend d'être assez nombreux.
  if (r.heroes.length < 3 || mine.length >= prof.scouts || r.heroes.length <= mine.length) return;
  const lost = !knowsFoe(r), poor = r.count('post') < Math.min(3, prof.posts) && !bestVein(r);
  // Une fois l'ennemi trouvé et les gisements proches connus, la curiosité des héros suffit.
  if (mine.length > 0 && !poor && r.heroes.length <= mine.length * 2) return;
  if (!lost && !poor) return;
  const at = frontier(r, poor);
  if (!at) return;
  const d = dist(at.x, at.y, bCx(r.palace), bCy(r.palace));
  // Trois éclaireurs se partagent la prime ; le tiers non réclamé revient : 100 pièces en coûtent souvent 33.
  const gold = Math.min(200, (poor ? 100 : 50) + Math.floor(d / 28) * RULES.flagStep);
  if (r.gold < gold + (poor ? 0 : 60)) return;
  r.order({ t: 'flag', kind: 'explore', x: at.x, y: at.y, target: 0, gold }, gold);
  mem.asked = cell(at.x, at.y);
}
export const knowsFoe = (r: Realm): boolean => r.mem.known.some((k) => k.owner >= 0 && k.type.endsWith('_palace'));

/** Tuile inconnue juste derrière un sol praticable connu, là où il y a le plus à découvrir. */
function frontier(r: Realm, near: boolean): { x: number; y: number } | null {
  const { w, h, terrain } = r.map, { vis } = r, px = bCx(r.palace), py = bCy(r.palace);
  const f = r.front(), brave = r.army();
  let best: { x: number; y: number } | null = null, score = -Infinity;
  const lairs = r.mem.known.filter((k) => k.owner < 0);
  for (let y = 2; y < h - 2; y += 2) {
    for (let x = 2; x < w - 2; x += 2) {
      const t = terrain[y * w + x]!;
      if (vis[y * w + x] === 0 || t === Terrain.Water || t === Terrain.Rock || t === Terrain.Forest) continue;
      for (const [ox, oy] of RING) {
        const tx = x + ox, ty = y + oy;
        if (tx < 2 || ty < 2 || tx >= w - 2 || ty >= h - 2 || vis[ty * w + tx] !== 0) continue;
        let gain = 0;
        for (const [lx, ly] of LOOK) { const ax = tx + lx, ay = ty + ly; if (ax >= 0 && ay >= 0 && ax < w && ay < h && vis[ay * w + ax] === 0) gain++; }
        const d = dist(tx, ty, px, py);
        // Le tour du propriétaire d'abord (gisements), puis droit vers le milieu de la carte.
        let s = gain * 1.6 - (near ? Math.abs(d - 13) * 0.7 : d * 0.12) + ((tx - px) * f.x + (ty - py) * f.y) * (near ? 0.08 : 0.3);
        for (const k of lairs) { const e = dist(midX(k), midY(k), tx, ty); if (e < 9) s -= (9 - e) * (LAIRS[k.type]?.tier ?? 1) * (brave > 300 ? 0.6 : 1.5); }
        if (s > score && !shunned(r.mem, cell(tx, ty)) && !r.flags.some((o) => o.kind === 'explore' && dist(o.x, o.y, tx, ty) < 9)) { score = s; best = { x: tx + 0.5, y: ty + 0.5 }; }
      }
    }
  }
  return best;
}
