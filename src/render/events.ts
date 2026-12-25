/** Traduit les événements de la sim en gestes et en effets, seulement là où le joueur peut les voir. */
import { UNITS } from '../sim/content/index.ts';
import type { SimEvent } from '../sim/types.ts';
import type { Buildings } from './buildings.ts';
import { dust } from './buildings.ts';
import { colorOf, isMine, type Ctx } from './ctx.ts';
import { DECAL } from './fx/decals.ts';
import type { Effects } from './fx/effects.ts';
import type { Objects } from './fx/objects.ts';
import { castSpell, useAbility } from './fx/spells.ts';
import type { Speech } from './speech.ts';
import type { Units } from './units.ts';
import { clamp01, easeOutBounce } from './util.ts';

export interface Systems { units: Units; buildings: Buildings; objects: Objects; fx: Effects; speech: Speech }

const seen = (c: Ctx, x: number, y: number): boolean => (c.reveal || c.fog.visible(x, y)) && c.cam.sees(x, y, 3, 4);

export function handleEvent(c: Ctx, s: Systems, e: SimEvent): void {
  const { units, buildings, fx } = s;
  switch (e.t) {
    case 'attack': units.attacked(c, e.src, e.dst, e.ranged); break;
    case 'hit': {
      if (!seen(c, e.x, e.y)) break;
      s.speech.fight();
      units.hit(e.dst);
      const u = units.views.get(e.dst), b = u ? undefined : buildings.views.get(e.dst);
      if (b) fx.hit(c, b.ax + (Math.random() - 0.5) * b.size * 0.4, b.ay + (Math.random() - 0.5) * b.size * 0.4, 0.5 + Math.random() * 0.9, e.dmg, e.dmgType, true);
      else fx.hit(c, u ? u.x : e.x, u ? u.y : e.y, u ? u.h + u.tall * 0.45 : 0.5, e.dmg, e.dmgType, false);
      break;
    }
    case 'heal': { const v = units.views.get(e.dst); if (v?.onScreen && v.vis > 0.5) fx.heal(c, v.x, v.y, e.amount > 15 ? 4 : 1); break; }
    case 'ability': if (seen(c, e.x, e.y)) { units.casting(e.src); useAbility(c, fx, e.ability, e.src, e.x, e.y, e.radius); } break;
    // Un sort de souverain se voit même hors du champ de vision de l'équipe qui le lance.
    case 'spell': if ((isMine(c, e.slot) || c.reveal || c.fog.visible(e.x, e.y)) && c.cam.sees(e.x, e.y, 5, 9)) castSpell(c, fx, e.spell, e.slot, e.x, e.y, e.radius); break;
    case 'unitDied': { const v = units.died(c, e.id, e.face); if (v?.onScreen) fx.death(c, e.type, e.owner, v.x, v.y, (UNITS[e.type]?.radius ?? 0) >= 0.6); break; }
    case 'unitSpawned': {
      const u = c.sim.unit(e.id);
      if (u && u.inside === 0 && seen(c, u.x, u.y)) { const q = fx.at(c, u.x, u.y, 0.15); q.spread = 0.25; q.speed = 0.7; q.up = 0.5; q.drag = 2; q.size = 0.26; q.grow = 1.6; q.life = 0.55; c.parts.emit('puffWhite', 4); }
      break;
    }
    case 'buildingPlaced': { const b = c.sim.building(e.id); if (b && seen(c, b.x + 1, b.y + 1)) dust(c, b.x + c.sim.buildingDef(b).size / 2, b.y + c.sim.buildingDef(b).size / 2, 1.2); break; }
    case 'buildingDone':
    case 'buildingUpgraded': {
      if (e.t === 'buildingDone') buildings.completed(e.id); else buildings.upgraded(e.id);
      const v = buildings.views.get(e.id);
      if (!v || !v.seen || !v.onScreen) break;
      dust(c, v.x + v.size / 2, v.y + v.size / 2, v.size * 0.6);
      if (e.owner >= 0) fx.confetti(c, v.ax, v.ay, 1.2, 10 + v.size * 8, 1.1);
      if (e.t === 'buildingUpgraded') fx.shock(c, v.x + v.size / 2, v.y + v.size / 2, v.size * 1.2, [0.95, 0.78, 0.3], 0.6);
      break;
    }
    case 'buildingDestroyed':
      buildings.destroyed(c, e.id, e.x, e.y, e.type);
      if (seen(c, e.x, e.y)) { c.cam.shake(e.type.endsWith('_palace') ? 0.45 : 0.12); fx.word(c, 'crack', e.x + 1, e.y + 1, 2.2, e.type.endsWith('_palace') ? 1.8 : 1.1, true); }
      break;
    case 'gold': if (isMine(c, e.slot) ? c.cam.sees(e.x, e.y, 1, 2) : seen(c, e.x, e.y)) fx.gold(c, e.x, e.y, e.amount, e.slot === c.slot); break;
    case 'levelUp': { const v = units.views.get(e.id); if (v?.onScreen && v.vis > 0.5) fx.levelUp(c, e.id, v.x, v.y); break; }
    case 'speech': s.speech.say(c, units, e.id, e.kind, e.n); break;
    case 'flagDone':
      if (!isMine(c, e.slot) && !c.reveal) break;
      if (c.cam.sees(e.x, e.y, 1, 2)) { fx.gold(c, e.x, e.y, Math.max(1, e.paid), e.slot === c.slot); fx.confetti(c, e.x, e.y, 0.8, 14); }
      break;
    case 'ping': if (isMine(c, e.slot)) ping(c, fx, e.slot, e.x, e.y); break;
    case 'eliminated': {
      const p = c.sim.state.players[e.slot], start = p ? c.map.starts[c.sim.state.config.players[e.slot]?.start ?? -1] : undefined;
      if (start && seen(c, start.x, start.y)) { fx.boom(c, start.x, start.y, 3, true); fx.boom(c, start.x + 1, start.y - 1, 2, false); }
      break;
    }
    case 'victory':
      if (e.team !== c.team) break;
      for (let i = 0; i < 9; i++) fx.play(0.05, (k, t) => { if (t < 0.02) fx.confetti(k, k.cam.x + (Math.random() - 0.5) * 9, k.cam.y + (Math.random() - 0.5) * 9, 1.5, 36, 1.5); }, i * 0.35);
      break;
    default: break;
  }
}

function ping(c: Ctx, fx: Effects, slot: number, x: number, y: number): void {
  const col = colorOf(c, slot);
  fx.play(2.4, (k, t) => {
    for (let i = 0; i < 3; i++) { const q = (t * 1.1 - i * 0.33) % 1; if (q > 0 && t < 2) k.decals.put(DECAL.shock, x, y, 2.6, 2.6, 0, q, 0, col[0], col[1], col[2], 1); }
    const s = 0.95 * clamp01((2.4 - t) * 4), h = 1.4 * (1 - easeOutBounce(clamp01(t / 0.5)));
    k.over.put(k.atlas.get('bang'), x, y, 0.75 + h + Math.abs(Math.sin(t * 5)) * 0.12, s, s, 0, 0, 1, 1, 1, 1);
  });
}
