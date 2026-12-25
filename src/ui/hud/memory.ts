/**
 * Bâtiments des autres tels qu'on les a vus pour la dernière fois. Le rendu garde affichée la dernière image d'un bâtiment
 * hors de vue, même rasé depuis : la fiche doit raconter la même chose que l'image, ni plus (espionnage) ni moins.
 */
import type { ISim } from '../../sim/api.ts';
import type { Building, EntityId, Slot } from '../../sim/types.ts';

export class Sightings {
  private readonly seen = new Map<EntityId, Building>();

  /** Relit ce qui est visible, oublie ce dont on constate l'absence. `all` : spectateur, tout est visible. */
  update(sim: ISim, me: Slot, all: boolean): void {
    if (all) { this.seen.clear(); return; }
    const team = sim.player(me).team;
    for (const b of sim.state.buildings) if (this.foreign(sim, me, b) && inSight(sim, team, b)) this.seen.set(b.id, { ...b, queue: [] });
    for (const b of this.seen.values()) if (!sim.building(b.id) && inSight(sim, team, b)) this.seen.delete(b.id);
  }
  /** Dernier état connu d'un bâtiment qu'on ne voit plus ; undefined si le bâtiment est connu au présent. */
  stale(sim: ISim, me: Slot, id: EntityId, all: boolean): Building | undefined {
    const old = this.seen.get(id);
    if (!old || all) return undefined;
    return sim.building(id) && inSight(sim, sim.player(me).team, old) ? undefined : old;
  }
  private foreign(sim: ISim, me: Slot, b: Building): boolean { return b.owner !== me && !(b.owner >= 0 && sim.isAlly(me, b.owner)); }
}

function inSight(sim: ISim, team: number, b: Building): boolean {
  const n = sim.buildingDef(b).size;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (sim.isVisible(team, b.x + x, b.y + y)) return true;
  return false;
}
