/**
 * Modificateurs : édits du royaume, objet porté, réglages de mission. Tout se déduit de l'état : les livres et les fiches
 * ci-dessous n'en sont qu'une mise en forme rapide, refaite dès qu'un édit, un objet ou un réglage change (world.ts).
 * On ne modifie donc jamais `doctrines`, `hero.item`, `hero.mastery` ou un réglage en cours de partie sans passer par tune.ts.
 */
import { ABILITIES, ADDITIVE_MODS, BUILDINGS, DOCTRINES, ITEMS, UNITS } from '../content/index.ts';
import type { AbilityDef, AbilityId, Building, BuildingRole, DoctrineId, ItemId, ModKey, Slot, Unit, UnitTypeId } from '../types.ts';
import type { World } from './world.ts';

interface Entry {
  v: number;
  who: readonly string[] | null;
  /** Réglage de mission : sans `who`, il touche toutes les unités du camp et pas seulement ses héros. */
  wide: boolean;
  ability: AbilityId | null;
}
/** Ce que les modificateurs changent à une unité. */
export interface Sheet {
  readonly item: ItemId | null;
  readonly mastery: AbilityId | null;
  readonly hp: number; readonly dmg: number; readonly speed: number; readonly haste: number; readonly vsBuilding: number;
  readonly xp: number; readonly flagPull: number; readonly heroGold: number;
  readonly armor: number; readonly resist: number; readonly range: number; readonly lifesteal: number; readonly regen: number;
  /** Or par minute dû à l'objet seul : celui des édits est versé une fois, par le palais. */
  readonly goldPerMinute: number;
  /** Capacités : `own` premières de sa classe, puis celles des édits, la maîtrise, et celle de l'objet. */
  readonly kit: readonly AbilityDef[];
  readonly own: number;
}
/** Idem pour un bâtiment. */
export interface Wall { readonly hp: number; readonly dmg: number; readonly range: number; readonly cost: number }

const neutral = (k: ModKey): number => (ADDITIVE_MODS.has(k) ? 0 : 1);
/** Un facteur ne descend jamais à zéro : ni gratuité, ni immobilité. */
const LEAST = 0.05;

/** Édits et réglages d'un camp, rangés par clé. */
export class Book {
  readonly source: readonly DoctrineId[] | null;
  readonly length: number;
  readonly notes: string;
  private readonly entries = new Map<ModKey, Entry[]>();
  private readonly totals = new Map<string, number>();
  private readonly sheets = new Map<string, Sheet>();
  private readonly walls = new Map<BuildingRole, Wall>();

  constructor(doctrines: readonly DoctrineId[] | null, notes: string) {
    this.source = doctrines; this.length = doctrines?.length ?? 0; this.notes = notes;
    for (const id of doctrines ?? []) for (const m of DOCTRINES[id]?.mods ?? []) this.add(m.k, { v: m.v, who: m.who ?? null, wide: false, ability: m.ability ?? null });
    for (const n of notes ? notes.split(';') : []) {
      const [key, v] = n.split('='), [k, who] = key!.split('.');
      this.add(k as ModKey, { v: Number(v), who: who ? who.split('+') : null, wide: true, ability: null });
    }
  }
  private add(k: ModKey, e: Entry): void {
    const l = this.entries.get(k);
    if (l) l.push(e); else this.entries.set(k, [e]);
  }
  private fold(k: ModKey, ok: (e: Entry) => boolean, item: ItemId | null = null): number {
    const sum = ADDITIVE_MODS.has(k);
    let n = sum ? 0 : 1;
    for (const e of this.entries.get(k) ?? []) if (ok(e)) n = sum ? n + e.v : n * (1 + e.v);
    for (const m of (item && ITEMS[item]?.mods) || []) if (m.k === k) n = sum ? n + m.v : n * (1 + m.v);
    return sum ? n : Math.max(LEAST, n);
  }

  /** Total pour une clé ; `who` = classe d'unité ou rôle de bâtiment. */
  total(k: ModKey, who?: string): number {
    if (!this.entries.has(k)) return neutral(k);
    const key = `${k}/${who ?? ''}`;
    let n = this.totals.get(key);
    if (n === undefined) this.totals.set(key, n = this.fold(k, (e) => !e.who || (who !== undefined && e.who.includes(who))));
    return n;
  }
  sheet(type: UnitTypeId, item: ItemId | null, mastery: AbilityId | null = null): Sheet {
    const key = `${type}/${item ?? ''}/${mastery ?? ''}`;
    let s = this.sheets.get(key);
    if (!s) this.sheets.set(key, s = this.write(type, item, mastery));
    return s;
  }
  private write(type: UnitTypeId, item: ItemId | null, mastery: AbilityId | null): Sheet {
    const d = UNITS[type]!, ok = (e: Entry): boolean => (e.who ? e.who.includes(type) || e.who.includes(d.role) : e.wide || d.role === 'hero');
    const of = (k: ModKey): number => this.fold(k, ok, item);
    const extra = (this.entries.get('ability') ?? []).filter((e) => e.ability && ok(e)).map((e) => e.ability!), gift = item && ITEMS[item]?.ability;
    if (mastery) extra.push(mastery);
    if (gift) extra.push(gift);
    return {
      item, mastery, hp: of('hp'), dmg: of('dmg'), speed: of('speed'), haste: of('haste'), vsBuilding: of('vsBuilding'), xp: of('xp'), flagPull: of('flagPull'), heroGold: of('heroGold'),
      armor: of('armor'), resist: of('resist'), range: of('range'), lifesteal: of('lifesteal'), regen: of('regen'), goldPerMinute: this.fold('goldPerMinute', () => false, item),
      kit: [...d.abilities, ...extra].map((id) => ABILITIES[id]!), own: d.abilities.length,
    };
  }
  wall(role: BuildingRole): Wall {
    let s = this.walls.get(role);
    if (!s) this.walls.set(role, s = { hp: this.total('buildingHp', role), dmg: this.total('towerDmg', role), range: this.total('towerRange', role), cost: this.total('buildCost', role) });
    return s;
  }
}

// ───────────── Fiches attachées ─────────────
const BLANK = new Book(null, '');
const SHEETS = new WeakMap<Unit, Sheet>(), WALLS = new WeakMap<Building, Wall>();
/** Fiche d'une unité ; neutre pour un objet étranger au monde (aperçus, tests d'interface). */
export const sheetOf = (u: Unit): Sheet => SHEETS.get(u) ?? BLANK.sheet(u.type, u.hero?.item ?? null, u.hero?.mastery ?? null);
export const wallOf = (b: Building): Wall => WALLS.get(b) ?? BLANK.wall(BUILDINGS[b.type]!.role);
/** Réservé à World : rattache une unité ou un bâtiment au livre de son camp. */
export const bindUnit = (u: Unit, book: Book): void => { SHEETS.set(u, book.sheet(u.type, u.hero?.item ?? null, u.hero?.mastery ?? null)); };
export const bindWall = (b: Building, book: Book): void => { WALLS.set(b, book.wall(BUILDINGS[b.type]!.role)); };

// ───────────── Réglages de mission ─────────────
/**
 * Nom du compteur de mission (`scenario.vars`) qui règle `k` pour un camp : même sens et même échelle que les édits (+0.3 = +30 %).
 * `slot` -1 = les monstres. `who` : classes, rôles d'unité ('hero', 'guard', 'summon'...) ou de bâtiment, séparés par « + ».
 */
export const modVar = (slot: Slot, k: ModKey, who = ''): string => `mod.${slot}.${k}${who ? `.${who}` : ''}`;
/** Réglages d'un camp, dans un ordre fixe : `clé[.qui]=valeur;...` */
export function notesOf(vars: Readonly<Record<string, number>> | undefined, slot: Slot): string {
  if (!vars) return '';
  const head = `mod.${slot}.`;
  return Object.keys(vars).filter((k) => k.startsWith(head) && vars[k] !== 0).sort().map((k) => `${k.slice(head.length)}=${vars[k]}`).join(';');
}

// ───────────── Lecture ─────────────
/** Total d'un royaume pour une clé : facteur (1 = neutre) ou somme (0 = neutre) selon ADDITIVE_MODS. `who` = classe ou rôle. */
export const realmMod = (w: World, slot: Slot, k: ModKey, who?: string): number => w.book(slot).total(k, who);
/** Idem pour un héros : édits de son royaume et objet porté. */
export function heroMod(w: World, u: Unit, k: ModKey): number {
  const n = realmMod(w, u.owner, k, u.type), m = (u.hero?.item && ITEMS[u.hero.item]?.mods.find((o) => o.k === k)?.v) || 0;
  return ADDITIVE_MODS.has(k) ? n + m : n * (1 + m);
}
/** Capacités ajoutées à celles de sa classe (édits, maîtrise, objet). */
export const extraAbilities = (_w: World, u: Unit): readonly AbilityId[] => { const s = sheetOf(u); return s.kit.slice(s.own).map((a) => a.id); };
