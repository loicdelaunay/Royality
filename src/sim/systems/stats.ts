/** Valeurs dérivées des unités : effets, niveau, équipement. Fonctions pures de l'état. */
import { RULES, SHOP, UNITS, BUILDINGS } from '../content/index.ts';
import type { Building, BuildingDef, DamageType, EffectKind, HeroData, Unit, UnitDef, UnitTypeId } from '../types.ts';
import { sheetOf, wallOf } from './mods.ts';

export const unitDef = (u: Unit): UnitDef => UNITS[u.type]!;
export const bDef = (b: Building): BuildingDef => BUILDINGS[b.type]!;
/** PV maximum, édits compris. */
export const bMaxHp = (b: Building): number => { const d = bDef(b); return Math.round((d.hp[b.level - 1] ?? d.hp[d.hp.length - 1]!) * wallOf(b).hp); };
export const bCx = (b: Building): number => b.x + bDef(b).size / 2;
export const bCy = (b: Building): number => b.y + bDef(b).size / 2;
export const done = (b: Building): boolean => b.hp > 0 && b.progress >= 1;
/** PV d'un chantier intact à ce stade d'avancement. */
export const siteHp = (d: BuildingDef, progress: number): number => Math.max(1, Math.round(d.hp[0]! * 0.1)) + progress * d.hp[0]! * 0.9;
/** Or rendu par une démolition, file comprise. Un chantier rend son prix actuel, moins la part que l'ennemi en a abattue. */
export function razeRefund(b: Building): number {
  const d = bDef(b), m = wallOf(b), cost = Math.round(d.cost * m.cost);
  return Math.floor(b.queue.reduce((n, q) => n + q.paid, 0)
    + (b.progress < 1 ? Math.round(cost * Math.min(1, b.hp / (siteHp(d, b.progress) * m.hp))) : cost * RULES.demolishRefund));
}

export function mag(u: Unit, kind: EffectKind, tick: number): number {
  let m = 0;
  for (const e of u.effects) if (e.kind === kind && e.until > tick && e.mag > m) m = e.mag;
  return m;
}
export function has(u: Unit, kind: EffectKind, tick: number): boolean {
  for (const e of u.effects) if (e.kind === kind && e.until > tick) return true;
  return false;
}

export const levelMul = (type: UnitTypeId, hero: HeroData | null): number => (hero ? 1 + (UNITS[type]!.growth ?? 0) * (hero.level - 1) : 1);
/** `mul` : modificateur 'hp' de sa fiche. */
export const maxHpOf = (type: UnitTypeId, hero: HeroData | null, mul = 1): number =>
  Math.round(UNITS[type]!.hp * levelMul(type, hero) * (hero && hero.trinket > 0 ? 1.15 : 1) * mul);

/** Les monstres se renforcent doucement : +4 % par minute après 5 min, plafonné à +100 %. */
export const monsterGrowth = (tick: number): number => 1 + Math.min(1, (Math.max(0, tick - 3000) / 600) * 0.04);

/** Multiplicateur de dégâts dû aux effets (bénédiction, rage, malédiction). */
export function effectMul(u: Unit, tick: number): number {
  if (u.effects.length === 0) return 1;
  return (1 + mag(u, 'bless', tick)) * (1 + mag(u, 'rage', tick)) * Math.max(0.1, 1 - mag(u, 'curse', tick));
}
export function armorOf(u: Unit, type: DamageType): number {
  const d = unitDef(u), m = sheetOf(u);
  return type === 'magic' ? d.resist + m.resist : d.armor + (u.hero ? u.hero.armor * SHOP.armorBonus : 0) + m.armor;
}
export const reduce = (dmg: number, armor: number): number => (dmg * 100) / (100 + 6 * armor);

/** Force de combat approximative : racine de (dégâts par seconde x PV effectifs). Sert à jauger un danger. */
export function strength(u: Unit): number {
  const d = unitDef(u), a = d.attack;
  if (!a) return 0;
  const h = u.hero, m = sheetOf(u);
  const dps = ((a.min + a.max) * 5 * levelMul(u.type, h) * (h ? 1 + h.weapon * SHOP.weaponBonus : 1)) / a.cooldown * m.dmg * m.haste;
  const ehp = Math.max(0, u.hp) * (1 + 0.06 * (d.armor + (h ? h.armor * SHOP.armorBonus : 0) + m.armor));
  // Un pouvoir appris ou offert pèse un peu plus que son chiffre.
  return Math.sqrt(dps * ehp) * (a.range > 2 ? 1.2 : 1) * (1 + 0.08 * (m.kit.length - m.own));
}
/** Danger que représente un bâtiment armé. */
export function buildingStrength(b: Building): number {
  const a = bDef(b).attack;
  if (!a || !done(b)) return 0;
  const x = a[b.level - 1]!;
  return Math.sqrt((((x.min + x.max) * 5) / x.cooldown) * wallOf(b).dmg * 420) * (x.splash ? 1.3 : 1);
}
