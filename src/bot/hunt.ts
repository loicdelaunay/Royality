/** Chasse aux tanières : une prime sur la plus gênante que nos héros peuvent vraiment nettoyer. */
import { LAIRS, RULES, UNITS } from '../sim/content/index.ts';
import { monsterGrowth } from '../sim/systems/stats.ts';
import type { UnitDef } from '../sim/types.ts';
import type { Sighting } from './memory.ts';
import { shun, shunned } from './memory.ts';
import { bCx, bCy, dist, midX, midY, type Realm } from './realm.ts';
import { threatensVein } from './steward.ts';

function defStrength(d: UnitDef): number {
  const a = d.attack;
  return a ? Math.sqrt((((a.min + a.max) * 5) / a.cooldown) * d.hp * (1 + 0.06 * d.armor)) * (a.range > 2 ? 1.2 : 1) : 0;
}
/** Force de la bande d'une tanière connue, au pire. */
function lairPower(r: Realm, type: string): number {
  const l = LAIRS[type]!;
  let s = 0;
  for (const id of l.spawns) s += defStrength(UNITS[id]!);
  const many = r.state.config.options.monsters === 'high' ? 1.5 : r.state.config.options.monsters === 'low' ? 0.65 : 1;
  return (s / l.spawns.length) * l.max * many * monsterGrowth(r.tick);
}
const PATIENCE = 700;

export function hunt(r: Realm): void {
  const { prof, tick, w } = r;
  const active = r.flags.filter((f) => f.kind === 'attack' && (r.sim.building(f.target)?.owner ?? 0) < 0);
  for (const f of active) {
    if (tick - f.bornAt < PATIENCE || r.heroes.some((u) => u.target === f.id)) continue;
    if (prof.coax && f.gold < 250 && r.gold > 150) r.order({ t: 'flagAdd', id: f.id, gold: 50 }, 50);
    else { r.order({ t: 'flagRemove', id: f.id }, -f.gold); shun(r.mem, `l${f.target}`, tick + 2400); }
  }
  const army = r.army();
  if (active.length >= (prof.tactics && army > 700 ? 2 : 1) || r.heroes.length < 2 || r.mem.war) return;
  const px = bCx(r.palace), py = bCy(r.palace), reach = 24 + tick / 500;
  let best: Sighting | null = null, score = 0;
  for (const k of r.mem.known) {
    // Autels et coffres sont neutres aussi, mais ce ne sont pas des tanières.
    if (k.owner >= 0 || !LAIRS[k.type] || shunned(r.mem, `l${k.id}`)) continue;
    const x = midX(k), y = midY(k), d = dist(x, y, px, py), p = lairPower(r, k.type), info = LAIRS[k.type]!;
    if (d > reach || army < p * (prof.tactics ? w.huntOdds : 1.8) || r.flags.some((f) => f.target === k.id)) continue;
    const s = 30 - d * 0.6 + info.reward * 0.02 + (threatensVein(r, x, y) ? 14 : 0) - (p / Math.max(1, army)) * 12;
    if (s > score) { score = s; best = k; }
  }
  if (!best) return;
  const tier = LAIRS[best.type]!.tier, gold = Math.max(1, Math.round([0, w.hunt1, w.hunt2, w.hunt3][tier]! / RULES.flagStep)) * RULES.flagStep;
  if (r.gold < gold + (prof.tactics ? 120 : 350)) return;
  if (!r.sim.building(best.id)) { r.mem.known = r.mem.known.filter((k) => k !== best); return; }
  r.order({ t: 'flag', kind: 'attack', x: midX(best), y: midY(best), target: best.id, gold }, gold);
}
