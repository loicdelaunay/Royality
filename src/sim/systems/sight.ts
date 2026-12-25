/** Brouillard : sources de vision par équipe, recalculées à tour de rôle toutes les 5 ticks. */
import type { Building } from '../types.ts';
import type { SightSource } from '../vision.ts';
import { bCx, bCy, bDef, done, unitDef } from './stats.ts';
import type { World } from './world.ts';

const EVERY = 5, QUEST_SIGHT = 5.5;

export function updateSight(w: World, team: number): void {
  const s = w.s;
  if (s.config.options.fog) {
    const src: SightSource[] = [];
    for (const p of s.players) {
      if (p.team !== team || !p.alive) continue;
      for (const b of s.buildings) if (b.owner === p.slot && b.hp > 0) src.push({ x: bCx(b), y: bCy(b), r: done(b) ? bDef(b).sight : 3 });
      for (const u of s.units) if (u.owner === p.slot && u.hp > 0 && u.inside === 0) src.push({ x: Math.round(u.x * 2) / 2, y: Math.round(u.y * 2) / 2, r: unitDef(u).sight });
      for (const z of s.zones) if (z.owner === p.slot && z.kind === 'sanctify') src.push({ x: z.x, y: z.y, r: z.radius });
    }
    // Un objectif disputé se voit de partout ; la bête, là où elle est.
    for (const q of s.quests) { const b = w.units.get(q.target); src.push({ x: Math.round((b?.x ?? q.x) * 2) / 2, y: Math.round((b?.y ?? q.y) * 2) / 2, r: QUEST_SIGHT }); }
    const flat: number[] = [];
    for (const c of src) flat.push(c.x, c.y, c.r);
    w.sightSources[team] = flat;
    w.vision.update(team, src);
  }
  s.explored[team] = w.vision.exploredRle(team);
}

const near: Building[] = [];
/** « Ennemi en vue » : un héros adverse visible rôde près de chez nous. */
function watch(w: World, slot: number): void {
  const team = w.team(slot);
  for (const u of w.s.units) {
    if (!u.hero || u.inside !== 0 || w.ally(u.owner, slot) || w.sight(team, u.x, u.y) !== 2) continue;
    if (w.nearBuildings(u.x, u.y, 9, near).some((b) => b.owner === slot)) { w.alert(slot, 'enemySighted', u.x, u.y, u.type, 600); return; }
  }
}

export function tickSight(w: World): void {
  for (const p of w.s.players) if (p.alive && (w.tick + p.slot * 5) % 30 === 0) watch(w, p.slot);
  if (!w.s.config.options.fog) return;
  w.teams.forEach((t, i) => { if (w.tick % EVERY === i % EVERY) updateSight(w, t); });
}
