/** Traduit les événements de la sim en gestes et en effets, seulement là où le joueur peut les voir. */
import { facesBlank } from '../assets/book.ts';
import { BUILDINGS, UNITS } from '../sim/content/index.ts';
import type { SimEvent } from '../sim/types.ts';
import type { Buildings } from './buildings.ts';
import { dust } from './buildings.ts';
import { colorOf, isMine, type Ctx } from './ctx.ts';
import { shavings } from './fx/blank.ts';
import { blankArrives, blankDies, blankEnds, blankTakes } from './fx/blankFx.ts';
import { DECAL } from './fx/decals.ts';
import type { Effects } from './fx/effects.ts';
import type { Objects } from './fx/objects.ts';
import { burst } from './fx/kit.ts';
import { proclaim, rebirth, splat } from './fx/legendFx.ts';
import { GOLD_COLOR } from './fx/numbers.ts';
import type { Quests } from './fx/quests.ts';
import type { Relics } from './fx/relics.ts';
import { castSpell, useAbility } from './fx/spells.ts';
import { CHIPS, titanFalls, titanRises } from './fx/titanFx.ts';
import type { Speech } from './speech.ts';
import { isGrand, type Units } from './units.ts';
import { clamp01, easeOutBounce } from './util.ts';

export interface Systems { units: Units; buildings: Buildings; objects: Objects; fx: Effects; speech: Speech; relics: Relics; quests: Quests }

const seen = (c: Ctx, x: number, y: number): boolean => (c.reveal || c.fog.visible(x, y)) && c.cam.sees(x, y, 3, 4);

export function handleEvent(c: Ctx, s: Systems, e: SimEvent): void {
  const { units, buildings, fx } = s;
  switch (e.t) {
    case 'attack': units.attacked(c, e.src, e.dst, e.ranged); heavyBlow(s, e.src); break;
    case 'hit': {
      if (!seen(c, e.x, e.y)) break;
      s.speech.fight();
      units.hit(e.dst);
      const u = units.views.get(e.dst), b = u ? undefined : buildings.views.get(e.dst);
      if (b) fx.hit(c, b.ax + (Math.random() - 0.5) * b.size * 0.4, b.ay + (Math.random() - 0.5) * b.size * 0.4, 0.5 + Math.random() * 0.9, e.dmg, e.dmgType, true);
      else fx.hit(c, u ? u.x : e.x, u ? u.y : e.y, u ? u.h + u.tall * 0.45 : 0.5, e.dmg, e.dmgType, false);
      if (u?.blank && Math.random() < 0.5) shavings(c, u.x, u.y, u.h + u.tall * 0.4, 2);
      break;
    }
    case 'heal': { const v = units.views.get(e.dst); if (v?.onScreen && v.vis > 0.5) fx.heal(c, v.x, v.y, e.amount > 15 ? 4 : 1); break; }
    case 'ability': if (seen(c, e.x, e.y)) { units.casting(e.src); useAbility(c, fx, e.ability, e.src, e.x, e.y, e.radius); } break;
    // Un sort de souverain se voit même hors du champ de vision de l'équipe qui le lance.
    case 'spell': if ((isMine(c, e.slot) || c.reveal || c.fog.visible(e.x, e.y)) && c.cam.sees(e.x, e.y, 5, 9)) castSpell(c, fx, e.spell, e.slot, e.x, e.y, e.radius); break;
    case 'unitDied': {
      const v = units.died(c, e.id, e.face), large = (UNITS[e.type]?.radius ?? 0) >= 0.6;
      if (!v?.onScreen) break;
      if (v.titan) titanFalls(c, fx, v.titan, v.x, v.y, e.face < 0 ? 1 : -1, colorOf(c, e.owner));
      else if (e.type === 'blank_boss') blankEnds(fx, v.x, v.y);
      else if (v.blank) blankDies(c, fx, v.x, v.y, e.type === 'blank_eraser');
      else fx.death(c, e.type, e.owner, v.x, v.y, large);
      break;
    }
    case 'unitSpawned': {
      const u = c.sim.unit(e.id);
      const race = UNITS[e.type]?.titan ? UNITS[e.type]!.race : null;
      if (u && race) {
        const home = c.sim.building(u.home), half = home ? c.sim.buildingDef(home).size / 2 : 0, from = home ? { x: home.x + half, y: home.y + half } : { x: u.x, y: u.y };
        units.arrive(e.id, from);
        if (seen(c, u.x, u.y) || seen(c, from.x, from.y)) titanRises(c, fx, race, from, u.x, u.y, colorOf(c, e.owner));
        break;
      }
      if (u && e.type === 'blank_boss') { units.arrive(e.id); if (seen(c, u.x, u.y)) blankArrives(c, fx, u.x, u.y); break; }
      if (u && isGrand(e.type)) { units.arrive(e.id); if (seen(c, u.x, u.y)) entrance(c, fx, e.type === 'ink_boss', u.x, u.y); break; }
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
    case 'buildingDestroyed': {
      const erased = e.killer < 0 && e.owner >= 0 && facesBlank(c.sim.state.scenario?.id);
      buildings.destroyed(c, e.id, e.x, e.y, e.type, erased);
      if (erased && seen(c, e.x, e.y)) blankTakes(c, fx, e.x, e.y, BUILDINGS[e.type]?.size ?? 2);
      if (e.type === 'quest_altar') break;
      if (e.type === 'quest_chest') { if (c.cam.sees(e.x, e.y, 3, 5)) chestBursts(c, fx, e.x, e.y); break; }
      if (seen(c, e.x, e.y)) { c.cam.shake(e.type.endsWith('_palace') ? 0.45 : 0.12); fx.word(c, 'crack', e.x + 1, e.y + 1, 2.2, e.type.endsWith('_palace') ? 1.8 : 1.1, true); }
      break;
    }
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
    // ── Légendes ──
    case 'edictDone': {
      const v = buildings.views.get(c.sim.state.players[e.slot]?.palace ?? 0);
      if (v && v.seen && v.onScreen) proclaim(fx, v.ax, v.ay, v.top, colorOf(c, e.slot));
      break;
    }
    case 'itemDropped': if (seen(c, e.x, e.y)) s.relics.dropped(c, fx, e.x, e.y); break;
    case 'mastered': { const v = units.views.get(e.id); if (v?.onScreen && v.vis > 0.5) fx.levelUp(c, e.id, v.x, v.y); break; }
    case 'itemGiven': { const u = c.sim.unit(e.hero); if (u) s.relics.given(c, fx, e.slot, e.item, e.hero, seen(c, u.x, u.y)); break; }
    case 'itemGained': if (e.item) s.relics.gained(c, fx, e.slot, e.item, e.x, e.y, seen(c, e.x, e.y)); break;
    case 'itemReturned': s.relics.returned(c, fx, e.slot, e.item, e.x, e.y, seen(c, e.x, e.y)); break;
    case 'rebirth': if (seen(c, e.x, e.y)) { units.casting(e.id); rebirth(c, fx, e.x, e.y); } break;
    case 'questStarted': if (c.cam.sees(e.x, e.y, 3, 6)) s.quests.started(c, fx, e.kind, e.x, e.y); break;
    case 'questEnded': if (c.cam.sees(e.x, e.y, 3, 6)) s.quests.ended(c, fx, e.slot, e.x, e.y); break;
    case 'objective': {
      const o = e.status === 'done' ? c.sim.state.scenario?.objectives.find((q) => q.id === e.id) : undefined;
      if (o && o.x >= 0 && c.cam.sees(o.x, o.y, 1, 3)) { fx.confetti(c, o.x, o.y, 1.4, 30, 1.4); fx.rays(o.x, o.y, 2.4, 12, 1.2, GOLD_COLOR); }
      break;
    }
    case 'victory':
      if (e.team !== c.team) break;
      for (let i = 0; i < 9; i++) fx.after(i * 0.35, (k) => { fx.confetti(k, k.cam.x + (Math.random() - 0.5) * 9, k.cam.y + (Math.random() - 0.5) * 9, 1.5, 36, 1.5); });
      break;
    default: break;
  }
}

/** Un coup de colosse se sent dans la table : poussière et éclats devant lui, à l'instant où il porte. */
function heavyBlow(s: Systems, id: number): void {
  const v = s.units.views.get(id);
  if (!v?.titan || !v.onScreen || v.vis < 0.5) return;
  const race = v.titan;
  s.fx.after(0.15, (k) => {
    const x = v.x + v.dirX * 1.9, y = v.y + v.dirY * 1.9;
    k.cam.shake(0.1); s.fx.shock(k, x, y, 1.9, [0.66, 0.53, 0.37], 0.4); burst(k, s.fx, 'puffWhite', x, y, 1, 6, 0.42, 1, 0, 0.8); burst(k, s.fx, CHIPS[race], x, y, 0.9, 4, 0.28, 3.6, 10, 0.9);
  });
}
function ping(c: Ctx, fx: Effects, slot: number, x: number, y: number): void {
  const col = colorOf(c, slot);
  fx.play(2.4, (k, t) => {
    for (let i = 0; i < 3; i++) { const q = (t * 1.1 - i * 0.33) % 1; if (q > 0 && t < 2) k.decals.put(DECAL.shock, x, y, 2.6, 2.6, 0, q, 0, col[0], col[1], col[2], 1); }
    const s = 0.95 * clamp01((2.4 - t) * 4), h = 1.4 * (1 - easeOutBounce(clamp01(t / 0.5)));
    k.over.put(k.atlas.get('bang'), x, y, 0.75 + h + Math.abs(Math.sin(t * 5)) * 0.12, s, s, 0, 0, 1, 1, 1, 1);
  });
}

/** Une bête tombe du ciel et fait trembler la table ; le Grand Pâté, lui, monte de sa flaque. */
function entrance(c: Ctx, fx: Effects, ink: boolean, x: number, y: number): void {
  if (ink) {
    splat(c, fx, x, y, 4.4, 16); c.cam.shake(0.25);
    for (let i = 0; i < 4; i++) fx.after(i * 0.3, (k) => { fx.shock(k, x, y, 3 + i, [0.25, 0.29, 0.38], 0.7); burst(k, fx, 'inkDrop', x, y, 2.4, 12, 0.4, 5, 11, 1.2); });
    fx.after(1, (k) => { fx.word(k, 'splat', x, y, 5, 2.2, true); k.cam.shake(0.45); });
    return;
  }
  fx.play(0.42, (k, t) => k.decals.put(DECAL.blot, x, y, 0.4 + t * 3.4, 0.4 + t * 3.4, 0, 0, 0, 0.17, 0.13, 0.09, 0.4 * (t / 0.42)));
  fx.after(0.42, (k) => { k.cam.shake(0.38); dust(k, x, y, 2.6); fx.shock(k, x, y, 4, GOLD_COLOR, 0.8); fx.shock(k, x, y, 2.6, [0.66, 0.53, 0.37], 0.5); fx.word(k, 'boom', x, y, 3.6, 1.8, true); });
  fx.play(5, (k, t) => { if (t > 0.42) k.decals.put(DECAL.image, x, y, 2.4, 2.4, x, 0, 0, 0.34, 0.25, 0.18, 0.85 * clamp01(5 - t), k.atlas.get('crack')); });
}
/** Le coffre cède : planches, pièces et lumière. */
function chestBursts(c: Ctx, fx: Effects, x: number, y: number): void {
  c.cam.shake(0.26); fx.word(c, 'crack', x, y, 2.6, 1.7, true); fx.shock(c, x, y, 3.6, GOLD_COLOR, 0.7);
  burst(c, fx, 'splinter', x, y, 1.1, 16, 0.42, 5.5, 11, 1.4); burst(c, fx, 'coin', x, y, 1, 18, 0.3, 5, 10, 1.4); burst(c, fx, 'star', x, y, 1, 8, 0.4, 4, 9, 1.1); burst(c, fx, 'puffWhite', x, y, 1.4, 9, 0.5, 0.9, 0, 1);
}
