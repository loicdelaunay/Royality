/** Objets légendaires : trésor, porteurs, objets à terre, seconde vie, or de l'oie. */
import type { Verdict } from '../api.ts';
import { ITEMS, RULES, UNITS } from '../content/index.ts';
import type { AbilityId, Drop, EntityId, HeroData, ItemId, Slot, Unit } from '../types.ts';
import { halt } from './move.ts';
import { sheetOf } from './mods.ts';
import { no } from './rules.ts';
import { dist } from './spatial.ts';
import { equip } from './tune.ts';
import type { World } from './world.ts';

/** Le temps de voir l'objet tomber avant que quelqu'un ne marche dessus. */
const FALL = 8;
/** Un objet que l'on vient de ramasser ne sert pas dans la seconde. */
const WARMUP = 30;
/** Clé de recharge de la plume du phénix dans `extraCd`. */
const REBIRTH = 'rebirth';

// ───────────── Trésor ─────────────
/** Un objet arrive au trésor d'un royaume. */
export function gainItem(w: World, slot: Slot, item: ItemId, x: number, y: number): void {
  if (!w.s.itemsSeen.includes(item)) w.s.itemsSeen.push(item);
  w.player(slot).relics.push(item);
  w.emit({ t: 'itemGained', slot, item, x, y });
  w.alert(slot, 'itemGained', x, y, item);
}
export function canGive(w: World, slot: Slot, item: ItemId, hero: EntityId): Verdict {
  const p = w.player(slot), u = w.units.get(hero);
  if (!p.alive || !p.relics.includes(item)) return no('invalid');
  return u && u.owner === slot && u.hero && u.hp > 0 && !UNITS[u.type]!.titan ? { ok: true } : no('target');
}
/** Du trésor au héros ; ce qu'il portait revient au trésor. À n'appeler qu'après `canGive`. */
export function giveItem(w: World, slot: Slot, item: ItemId, hero: EntityId): void {
  const p = w.player(slot), u = w.units.get(hero)!;
  p.relics.splice(p.relics.indexOf(item), 1);
  const old = wear(w, u, item, 0);
  if (old) p.relics.push(old);
}
const powerOf = (item: ItemId): AbilityId | null => (ITEMS[item]!.passive === 'rebirth' ? REBIRTH : ITEMS[item]!.ability);
const cdOf = (h: HeroData, id: AbilityId): number => h.extraCd.find((c) => c[0] === id)?.[1] ?? 0;
export function setCd(h: HeroData, id: AbilityId, ticks: number): void {
  const c = h.extraCd.find((o) => o[0] === id);
  if (c) c[1] = ticks; else if (ticks > 0) h.extraCd.push([id, ticks]);
}
/** Le pouvoir d'un objet garde sa recharge en changeant de mains dans un même royaume : se le passer ne le recharge pas. */
function wear(w: World, u: Unit, item: ItemId, warmup: number): ItemId | null {
  const id = powerOf(item);
  if (id) {
    let cd = warmup;
    for (const o of w.s.units) if (o.owner === u.owner && o.hero) cd = Math.max(cd, cdOf(o.hero, id));
    for (const d of w.player(u.owner).dead) cd = Math.max(cd, cdOf(d.hero, id) - (w.tick - d.diedAt));
    setCd(u.hero!, id, cd);
  }
  const old = equip(w, u, item);
  w.emit({ t: 'itemGiven', slot: u.owner, item, hero: u.id });
  w.speak(u, 'item', 1, true);
  return old;
}

// ───────────── À terre ─────────────
export function dropItem(w: World, item: ItemId, x: number, y: number, last: Slot): Drop {
  const f = w.grid.nearestFree(x, y), same = f && Math.floor(x) === f.x && Math.floor(y) === f.y;
  const d: Drop = { id: w.s.nextId++, item, x: f && !same ? f.x + 0.5 : x, y: f && !same ? f.y + 0.5 : y, at: w.tick, last };
  w.s.drops.push(d);
  w.emit({ t: 'itemDropped', id: d.id, item, x: d.x, y: d.y });
  return d;
}
/** Le porteur est mort : son objet tombe à ses pieds. */
export function spill(w: World, u: Unit): void {
  const item = u.hero?.item;
  if (!item) return;
  u.hero!.item = null;
  dropItem(w, item, u.x, u.y, u.owner);
  w.alert(u.owner, 'itemDropped', u.x, u.y, item);
}
const RING: readonly (readonly [number, number])[] = [[3, 0], [-3, 0], [0, 3], [0, -3], [2.2, 2.2], [-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2]];
/** Royaume éliminé : tout ce qu'il possédait tombe autour de son palais. */
export function spillRealm(w: World, slot: Slot): void {
  const p = w.player(slot), at = w.map.starts[w.s.config.players[slot]!.start]!;
  const items = [...p.relics];
  for (const u of w.s.units) if (u.owner === slot && u.hero?.item) { items.push(u.hero.item); u.hero.item = null; }
  p.relics = [];
  items.forEach((item, i) => { const [ox, oy] = RING[i % RING.length]!; dropItem(w, item, at.x + ox, at.y + oy, slot); });
}
const near: Unit[] = [];
function tickDrops(w: World): void {
  const s = w.s, kept: Drop[] = [];
  for (const d of s.drops) {
    // Un objet de mission (inconnu du catalogue) ne regarde que sa mission.
    if (w.tick - d.at < FALL || !ITEMS[d.item]) { kept.push(d); continue; }
    let u: Unit | undefined, far = Infinity;
    for (const o of w.near(d.x, d.y, RULES.dropRadius, near)) {
      if (UNITS[o.type]!.titan) continue;
      const e = o.hero ? dist(o.x, o.y, d.x, d.y) : Infinity;
      if (e < far || (e === far && u && o.id < u.id)) { far = e; u = o; }
    }
    if (u) {
      // Les mains pleines, il l'envoie au trésor de son royaume.
      if (u.hero!.item) gainItem(w, u.owner, d.item, d.x, d.y); else wear(w, u, d.item, WARMUP);
      continue;
    }
    if (w.tick - d.at < RULES.dropReturnTicks) { kept.push(d); continue; }
    const back = d.last >= 0 && w.player(d.last).alive ? d.last : -1;
    if (back >= 0) w.player(back).relics.push(d.item);
    w.emit({ t: 'itemReturned', slot: back, item: d.item, x: d.x, y: d.y });
  }
  if (kept.length !== s.drops.length) s.drops = kept;
}

// ───────────── Plume du phénix, oie aux œufs d'or ─────────────
/** Seconde vie : le porteur se relève sur place. Rend false s'il doit mourir. */
export function rebirth(w: World, u: Unit): boolean {
  const h = u.hero;
  if (!h?.item || ITEMS[h.item]?.passive !== 'rebirth' || cdOf(h, REBIRTH) > 0) return false;
  setCd(h, REBIRTH, RULES.rebirthTicks);
  u.hp = Math.max(1, Math.round(u.maxHp * RULES.rebirthHp));
  u.effects = []; u.activity = 'idle'; u.target = 0; u.thinkAt = w.tick + 5;
  halt(u);
  w.emit({ t: 'rebirth', id: u.id, x: u.x, y: u.y });
  return true;
}
const LAY_EVERY = 60;
/** L'or du porteur tombe par petits tas ; la somme sur une minute est exacte. */
function tickGoose(w: World): void {
  if (w.tick % LAY_EVERY !== 0) return;
  const k = (w.tick / LAY_EVERY) % (600 / LAY_EVERY), per = 600 / LAY_EVERY;
  for (const u of w.s.units) {
    const g = u.hero && u.hp > 0 ? sheetOf(u).goldPerMinute : 0;
    if (g > 0) w.pay(u.owner, Math.floor((g * (k + 1)) / per) - Math.floor((g * k) / per), u.inside === 0 ? u.x : -1, u.y);
  }
}
export function tickRelics(w: World): void {
  if (w.s.drops.length > 0) tickDrops(w);
  tickGoose(w);
}
