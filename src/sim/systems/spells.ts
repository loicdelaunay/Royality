/** Sorts du souverain. */
import { SPELLS } from '../content/index.ts';
import type { Building, SpellDef, Slot, Unit } from '../types.ts';
import { damageBuilding, damageUnit } from './combat.ts';
import { raiseUnit } from './death.ts';
import { addEffect, addZone, healUnit } from './effects.ts';
import { realmMod } from './mods.ts';
import { dist } from './spatial.ts';
import { bCx, bCy, bMaxHp } from './stats.ts';
import type { World } from './world.ts';

export const corpsesNear = (w: World, x: number, y: number, r: number): number => {
  let n = 0;
  for (const c of w.s.corpses) if (dist(c.x, c.y, x, y) <= r) n++;
  return n;
};

/** Rayon d'un sort de zone, édits compris ; un sort sur une seule cible n'en a pas. */
export const spellRadius = (w: World, slot: Slot, sp: SpellDef): number => (sp.radius > 0 ? sp.radius + realmMod(w, slot, 'spellRadius') : 0);
/** Exécute un sort déjà validé et payé. */
export function castSpell(w: World, slot: Slot, sp: SpellDef, x: number, y: number, target: number): void {
  const e = sp.effect, rad = spellRadius(w, slot, sp), power = realmMod(w, slot, 'spellPower'), lasting = realmMod(w, slot, 'summonTime');
  const tu = sp.aim === 'unit' ? w.units.get(target) : undefined, tb = sp.aim === 'unit' || sp.aim === 'building' ? w.buildings.get(target) : undefined;
  if (tu) { x = tu.x; y = tu.y; } else if (tb) { x = bCx(tb); y = bCy(tb); }
  w.emit({ t: 'spell', slot, spell: sp.id, x, y, radius: rad });
  const units: Unit[] = rad > 0 ? w.near(x, y, rad, []) : tu ? [tu] : [];
  switch (e.k) {
    case 'damage': {
      const blds: Building[] = rad > 0 ? w.nearBuildings(x, y, rad, []) : tb ? [tb] : [];
      for (const u of units) if (!w.ally(u.owner, slot)) damageUnit(w, u, e.amount * power, e.type, slot, 0);
      for (const b of blds) if (!w.ally(b.owner, slot)) damageBuilding(w, b, e.amount * power * e.vsBuilding, e.type, slot, 0);
      break;
    }
    case 'heal': for (const u of units) if (w.ally(u.owner, slot)) healUnit(w, u, e.amount * power); break;
    case 'status': for (const u of units) if (w.ally(u.owner, slot) === (e.on === 'ally')) addEffect(w, u, e.status, e.mag, e.ticks, slot); break;
    // La brume cache ou ne cache pas : sa force ne se dose pas.
    case 'zone': addZone(w, e.zone, slot, x, y, rad, e.zone === 'fog' ? e.mag : e.mag * power, e.ticks); break;
    case 'reveal': addZone(w, 'sanctify', slot, x, y, rad, 0, e.ticks); break;
    case 'summon':
      for (let i = 0; i < e.count; i++) {
        // En couronne autour du point, sans fonction trigonométrique.
        const [ox, oy] = RING[i % RING.length]!, k = Math.max(0.6, rad * 0.6);
        const f = w.grid.nearestFree(x + ox * k, y + oy * k) ?? { x: Math.floor(x), y: Math.floor(y) };
        const s = w.addUnit(e.unit, slot, f.x + 0.5, f.y + 0.5, 0);
        s.expireAt = w.tick + Math.round(e.ticks * lasting);
      }
      break;
    case 'raise': {
      let n = 0;
      w.s.corpses = w.s.corpses.filter((c) => {
        if (n >= e.max || dist(c.x, c.y, x, y) > rad) return true;
        n++;
        raiseUnit(w, slot, e.unit, c.x, c.y, e.ticks);
        return false;
      });
      break;
    }
    case 'recall': {
      const home = w.palace(slot);
      if (!home) break;
      for (const u of units) {
        if (u.owner !== slot || !u.hero) continue;
        const p = w.door(home, u.id);
        w.placeAt(u, p.x, p.y);
        u.activity = 'idle'; u.target = 0; u.thinkAt = w.tick + 3;
      }
      break;
    }
    case 'repair': if (tb) tb.hp = Math.min(bMaxHp(tb), tb.hp + e.amount * power); break;
  }
}
const RING: readonly (readonly [number, number])[] = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7]];
export const spellDef = (id: string): SpellDef | undefined => (Object.prototype.hasOwnProperty.call(SPELLS, id) ? SPELLS[id] : undefined);
