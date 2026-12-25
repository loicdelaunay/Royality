/** Objets légendaires vus de l'interface : où ils sont, qui les porte, et à quel héros les confier. */
import type { ISim } from '../../sim/api.ts';
import { ABILITIES, ITEMS, RULES, UNITS } from '../../sim/content/index.ts';
import type { AbilityId, Drop, EntityId, ItemId, Slot, Unit, UnitDef } from '../../sim/types.ts';
import { percent } from './format.ts';
import { teamHex, unitLabel } from './names.ts';

export interface Bearer { id: EntityId; type: string; name: string; level: number; hex: string; owner: string }
/** Capacité d'un porteur : `left` = ticks avant qu'elle resserve (0 = prête), `total` = recharge complète. */
export interface PowerVM { id: AbilityId; left: number; total: number }
export interface RelicRow {
  item: ItemId;
  /** Au trésor, porté par un des nôtres, à terre, ou vu chez un autre royaume. */
  where: 'chest' | 'hero' | 'ground' | 'foe';
  bearer: Bearer | null; power: PowerVM | null;
  /** À terre : son identifiant, et le temps avant que le pigeon ne le rende. */
  drop: EntityId; left: number; mine: boolean;
}

const bearer = (sim: ISim, u: Unit): Bearer => ({ id: u.id, type: u.type, name: unitLabel(u), level: u.hero!.level, hex: teamHex(sim, u.owner), owner: sim.player(u.owner).name });
export function powerOf(u: Unit): PowerVM | null {
  const h = u.hero, item = h?.item ? ITEMS[h.item] : undefined, id = item?.passive === 'rebirth' ? 'rebirth' : item?.ability;
  if (!h || !id) return null;
  const left = h.extraCd.find(([a]) => a === id)?.[1] ?? 0;
  return { id, left: Math.ceil(left / 10) * 10, total: id === 'rebirth' ? RULES.rebirthTicks : ABILITIES[id]?.cooldown ?? 0 };
}

/** Un objet à terre se voit s'il est sous nos yeux, ou si c'est nous qui l'avons perdu : on sait où. */
export const dropKnown = (sim: ISim, slot: Slot, d: Drop, all: boolean): boolean => all || d.last === slot || sim.isVisible(sim.player(slot).team, d.x, d.y);

const ORDER = { chest: 0, ground: 1, hero: 2, foe: 3 } as const;
export function relicRows(sim: ISim, slot: Slot, all = false): RelicRow[] {
  const out: RelicRow[] = sim.player(slot).relics.map((item) => ({ item, where: 'chest', bearer: null, power: null, drop: 0, left: 0, mine: true }));
  for (const u of sim.state.units) {
    const item = u.hero?.item;
    if (!item) continue;
    const mine = u.owner === slot;
    if (!mine && !all && !sim.isAlly(slot, u.owner) && (u.inside !== 0 || !sim.isVisible(sim.player(slot).team, u.x, u.y))) continue;
    out.push({ item, where: mine ? 'hero' : 'foe', bearer: bearer(sim, u), power: powerOf(u), drop: 0, left: 0, mine });
  }
  // Un objet de mission (inconnu du catalogue) se suit par son objectif, pas au trésor.
  for (const d of sim.state.drops) if (ITEMS[d.item] && dropKnown(sim, slot, d, all)) out.push({ item: d.item, where: 'ground', bearer: null, power: null, drop: d.id, left: Math.max(0, Math.ceil((d.at + RULES.dropReturnTicks - sim.state.tick) / 10) * 10), mine: d.last === slot });
  return out.sort((a, b) => ORDER[a.where] - ORDER[b.where]);
}

// ───────────────────────────── À qui le confier ─────────────────────────────
/** Pourquoi ce héros : clé `hud.give.*`. */
export type Advice = 'front' | 'back' | 'walls' | 'care' | 'safe';
const melee = (d: UnitDef): number => ((d.attack?.range ?? 9) < 2 ? 1 : 0);
const tough = (d: UnitDef): number => Math.min(1, (d.hp * (1 + 0.06 * d.armor)) / 280);
const care = (d: UnitDef): number => (d.abilities.some((a) => { const e = ABILITIES[a]; return e?.trigger === 'allyHurt' || (e?.effect.k === 'status' && e.effect.on === 'ally'); }) ? 1 : 0);
/** Un soigneur a mieux à faire que d'aller au contact. */
const fight = (d: UnitDef): number => melee(d) * (1 - 0.45 * care(d));
const calm = (d: UnitDef): number => 1 - (d.traits?.courage ?? 50) / 100;
/** Goût d'un objet pour une classe, 0 à 1, et le mot qui l'explique. Une aide, pas une règle : le joueur choisit. */
const TASTE: Record<ItemId, readonly [Advice, (d: UnitDef) => number]> = {
  crown_storm: ['back', (d) => 1 - 0.6 * melee(d)],
  phoenix_feather: ['front', (d) => 0.5 * fight(d) + 0.5 * (d.traits?.courage ?? 50) / 100],
  titan_hammer: ['walls', (d) => Math.min(1, (d.attack?.vsBuilding ?? 0.5) / 1.35) * (0.4 + 0.6 * fight(d))],
  league_boots: ['front', (d) => 0.7 * fight(d) + 0.3 * tough(d)],
  mirror_shield: ['care', (d) => 0.6 * care(d) + 0.4 * tough(d)],
  spiral_tome: ['back', (d) => 1 - 0.7 * melee(d)],
  still_hourglass: ['front', (d) => 0.6 * fight(d) + 0.4 * tough(d)],
  dragon_egg: ['front', (d) => tough(d)],
  lost_banner: ['care', (d) => 0.7 * care(d) + 0.3 * tough(d)],
  golden_goose: ['safe', (d) => 0.7 * calm(d) + 0.3 * tough(d)],
  vampire_fang: ['front', (d) => 0.8 * fight(d) + 0.2 * tough(d)],
  avalanche_horn: ['front', (d) => 0.5 * fight(d) + 0.5 * tough(d)],
};
export interface Pick { id: EntityId; type: string; name: string; level: number; hp: number; item: ItemId | null; advice: Advice | null }
/** Héros vivants, du plus indiqué au moins indiqué. Seul le premier porte un conseil. */
export function heroPicks(sim: ISim, slot: Slot, item: ItemId): Pick[] {
  const [advice, taste] = TASTE[item] ?? ['front', tough];
  const score = (u: Unit): number => taste(UNITS[u.type]!) * 100 + u.hero!.level * 6 - (u.hero!.item ? 45 : 0);
  return sim.state.units.filter((u) => u.owner === slot && u.hero && u.hp > 0).map((u) => ({ u, s: score(u) })).sort((a, b) => b.s - a.s || a.u.id - b.u.id)
    .map(({ u }, i) => ({ id: u.id, type: u.type, name: unitLabel(u), level: u.hero!.level, hp: percent(u.hp, u.maxHp), item: u.hero!.item, advice: i === 0 && !u.hero!.item ? advice : null }));
}
