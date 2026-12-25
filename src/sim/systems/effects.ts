/** Effets temporaires sur les unités et zones au sol. */
import { RULES } from '../content/index.ts';
import type { Building, EffectKind, Slot, Unit, Zone, ZoneKind } from '../types.ts';
import { damageBuilding, damageUnit } from './combat.ts';
import { halt } from './move.ts';
import { has } from './stats.ts';
import type { World } from './world.ts';

const HARMFUL: ReadonlySet<EffectKind> = new Set<EffectKind>(['stun', 'root', 'slow', 'dot', 'curse', 'fear']);

/** Un même effet ne s'empile pas : on garde le plus fort et le plus long. */
export function addEffect(w: World, u: Unit, kind: EffectKind, m: number, ticks: number, src: Slot): void {
  if (u.hp <= 0 || (HARMFUL.has(kind) && u.inside !== 0)) return;
  const until = w.tick + ticks;
  const e = u.effects.find((o) => o.kind === kind);
  if (e) { e.mag = e.until > w.tick ? Math.max(e.mag, m) : m; e.until = Math.max(e.until, until); e.src = src; }
  else u.effects.push({ kind, mag: m, until, src });
  if (kind === 'stun' || kind === 'fear') { halt(u); u.thinkAt = Math.max(u.thinkAt, until); }
}

export function healUnit(w: World, u: Unit, amount: number, show = true): number {
  if (u.hp <= 0 || u.hp >= u.maxHp) return 0;
  const v = Math.min(u.maxHp - u.hp, Math.max(1, Math.round(amount * (has(u, 'bless', w.tick) ? 1.1 : 1))));
  u.hp += v;
  if (show) w.emit({ t: 'heal', dst: u.id, amount: v });
  return v;
}

export function tickEffects(w: World): void {
  const t = w.tick;
  for (const u of w.s.units) {
    if (u.hp <= 0 || u.effects.length === 0) continue;
    if ((t + u.id) % 10 === 0) {
      for (const e of [...u.effects]) {
        if (e.until <= t) continue;
        if (e.kind === 'regen') healUnit(w, u, e.mag);
        else if (e.kind === 'dot') damageUnit(w, u, e.mag, 'magic', e.src, 0);
        if (u.hp <= 0) break;
      }
      if (u.hp <= 0) continue;
    }
    if (u.effects.some((e) => e.until <= t)) u.effects = u.effects.filter((e) => e.until > t);
  }
}

export function addZone(w: World, kind: ZoneKind, owner: Slot, x: number, y: number, radius: number, m: number, ticks: number): Zone {
  const z: Zone = { id: w.s.nextId++, kind, owner, x, y, radius, mag: m, bornAt: w.tick, until: w.tick + ticks };
  w.s.zones.push(z);
  return z;
}

const units: Unit[] = [], blds: Building[] = [];
export function tickZones(w: World): void {
  const t = w.tick;
  for (const z of w.s.zones) {
    if (z.until <= t || (t - z.bornAt) % 10 !== 0) continue;
    if (z.kind === 'sanctify') continue;
    for (const u of w.near(z.x, z.y, z.radius, units)) {
      const friend = w.ally(u.owner, z.owner);
      if (friend) {
        if (z.kind === 'heal') healUnit(w, u, z.mag);
        else if (z.kind === 'fog') addEffect(w, u, 'cloak', z.mag, 13, z.owner);
      } else if (z.kind === 'plague') damageUnit(w, u, z.mag, 'magic', z.owner, 0);
      else if (z.kind === 'thorns') { damageUnit(w, u, z.mag, 'pierce', z.owner, 0); addEffect(w, u, 'slow', 0.45, 13, z.owner); }
      else if (z.kind === 'quake') { damageUnit(w, u, z.mag * 0.4, 'siege', z.owner, 0); addEffect(w, u, 'slow', 0.5, 13, z.owner); }
    }
    if (z.kind === 'quake' || z.kind === 'plague') {
      const k = z.kind === 'quake' ? 1 : 0.35;
      for (const b of w.nearBuildings(z.x, z.y, z.radius, blds)) if (!w.ally(b.owner, z.owner)) damageBuilding(w, b, z.mag * k, z.kind === 'quake' ? 'siege' : 'magic', z.owner, 0);
    }
  }
  if (w.s.zones.some((z) => z.until <= t)) w.s.zones = w.s.zones.filter((z) => z.until > t);
  if (w.s.corpses.length > 0 && t - w.s.corpses[0]!.at > RULES.corpseTicks) w.s.corpses = w.s.corpses.filter((c) => t - c.at <= RULES.corpseTicks);
}
