/** Changements de modificateurs en cours de partie. Les PV suivent leur nouveau maximum : la proportion restante ne bouge pas. */
import type { AbilityId, ItemId, ModKey, Slot, Unit } from '../types.ts';
import { modVar, sheetOf } from './mods.ts';
import { bMaxHp, done, maxHpOf } from './stats.ts';
import type { World } from './world.ts';

function setMax(u: Unit, max: number): void {
  if (max === u.maxHp) return;
  u.hp = Math.max(1, Math.min(max, Math.round((u.hp * max) / u.maxHp)));
  u.maxHp = max;
}
/** Exécute `change` (édits ou réglages de ce camp), puis remet à jour fiches, PV des troupes et des murs. */
export function retune(w: World, slot: Slot, change: () => void): void {
  const us = w.s.units.filter((u) => u.owner === slot && u.hp > 0), was = us.map((u) => sheetOf(u).hp);
  const bs = w.s.buildings.filter((b) => b.owner === slot && b.hp > 0), max = bs.map(bMaxHp);
  change();
  w.renew(slot);
  us.forEach((u, i) => {
    const now = sheetOf(u).hp;
    // Un monstre garde la croissance de son jour de naissance : on ne corrige que le rapport.
    if (now !== was[i]) setMax(u, u.hero ? maxHpOf(u.type, u.hero, now) : Math.max(1, Math.round((u.maxHp * now) / was[i]!)));
  });
  bs.forEach((b, i) => {
    const now = bMaxHp(b);
    if (now === max[i]) return;
    const hp = (b.hp * now) / max[i]!;
    b.hp = done(b) ? Math.max(1, Math.round(hp)) : hp;
  });
}
/** Donne un objet à un héros, ou le lui retire (null). Rend l'ancien. */
export function equip(w: World, u: Unit, item: ItemId | null): ItemId | null {
  const h = u.hero!, old = h.item;
  h.item = item;
  w.rebind(u);
  setMax(u, maxHpOf(u.type, h, sheetOf(u).hp));
  return old;
}
/** Un héros apprend sa maîtrise. */
export function learn(w: World, u: Unit, ability: AbilityId): void {
  u.hero!.mastery = ability; u.hero!.masteryBy = 0;
  w.rebind(u);
}
/** Règle un camp en pleine mission (voir `modVar`). 0 efface le réglage. */
export function setMod(w: World, slot: Slot, k: ModKey, v: number, who = ''): void {
  const vars = w.s.scenario?.vars;
  if (vars && (vars[modVar(slot, k, who)] ?? 0) !== v) retune(w, slot, () => { vars[modVar(slot, k, who)] = v; });
}
