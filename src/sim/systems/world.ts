/**
 * Monde : l'état JSON plus tout ce qui s'en déduit (index, grille de chemins, visibilité, recensement).
 * Rien ici n'est sauvegardé : `attach` reconstruit tout depuis l'état, et `beginTick` refait le recensement.
 */
import { BUILDINGS, UNITS } from '../content/index.ts';
import { PathGrid } from '../path.ts';
import { nextU32, rand } from '../rng.ts';
import { NEUTRAL, type AlertKind, type Building, type BuildingTypeId, type EntityId, type Flag, type HeroData, type MapData, type PlayerState, type SimEvent, type SimState, type Slot, type SpeechKind, type Unit, type UnitTypeId } from '../types.ts';
import { Vision } from '../vision.ts';
import { bindUnit, bindWall, Book, notesOf, sheetOf, wallOf } from './mods.ts';
import { BuildingIndex, UnitIndex } from './spatial.ts';
import { bMaxHp, maxHpOf, monsterGrowth, siteHp, strength } from './stats.ts';

/** Nœuds de recherche de chemin autorisés par tick, toutes unités confondues. */
export const PATH_BUDGET = 5000;
const SPEECH_GAP = 120;

export interface Census { n: number; power: number }

export class World {
  readonly s: SimState;
  readonly map: MapData;
  readonly grid: PathGrid;
  readonly vision: Vision;
  readonly buildings = new Map<EntityId, Building>();
  readonly units = new Map<EntityId, Unit>();
  readonly flags = new Map<EntityId, Flag>();
  /** Identifiant du bâtiment sur chaque tuile, 0 = libre. */
  readonly occ: Int32Array;
  readonly teams: number[];
  /** Tuiles de gisement → index + 1. */
  readonly depositAt = new Map<number, number>();
  /** Dernières sources de vision par équipe [x, y, r, ...] : jointes à l'instantané pour retrouver le visible exact. */
  sightSources: Record<number, number[]> = {};

  events: SimEvent[] = [];
  pathBudget = PATH_BUDGET;
  /** Recensement du tick : habitants par bâtiment d'attache, suiveurs par prime, ouvriers par chantier. */
  readonly homeCount = new Map<EntityId, number>();
  readonly followers = new Map<EntityId, Census>();
  readonly siteWork = new Map<EntityId, number>();
  readonly unitsBy: Unit[][];
  readonly buildingsBy: Building[][];
  /** Forêts comptées par joueur elfe, refaites quand ses bâtiments changent. */
  readonly forest: (number | null)[];

  /** Modificateurs par camp, monstres d'abord (mods.ts). */
  private readonly books: Book[];
  /** Rang du premier événement du tick en cours. */
  private fresh = 0;
  private readonly uIndex: UnitIndex;
  private readonly bIndex: BuildingIndex;
  private bDirty = true;
  /** Dosage des bulles et alertes : hors état, n'influence que les événements. */
  private readonly speechAt = new Map<EntityId, number>();
  private readonly alertAt = new Map<string, number>();

  constructor(state: SimState, map: MapData) {
    this.s = state; this.map = map;
    this.grid = new PathGrid(map.w, map.h, map.terrain);
    this.occ = new Int32Array(map.w * map.h);
    this.teams = [...new Set(state.players.map((p) => p.team))].sort((a, b) => a - b);
    this.vision = new Vision(map.w, map.h, this.teams);
    this.uIndex = new UnitIndex(map.w, map.h);
    this.bIndex = new BuildingIndex(map.w, map.h);
    this.unitsBy = Array.from({ length: state.players.length + 1 }, () => []);
    this.buildingsBy = Array.from({ length: state.players.length + 1 }, () => []);
    this.forest = state.players.map(() => null);
    this.books = [new Book(null, ''), ...state.players.map(() => new Book(null, ''))];
    map.deposits.forEach((d, i) => {
      for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) this.depositAt.set((d.y + y) * map.w + d.x + x, i + 1);
    });
    for (const b of state.buildings) this.occupy(b, true);
    for (const b of state.buildings) this.buildings.set(b.id, b);
    for (const u of state.units) this.units.set(u.id, u);
    for (const f of state.flags) this.flags.set(f.id, f);
    for (let i = -1; i < state.players.length; i++) this.renew(i);
  }

  get tick(): number { return this.s.tick; }

  // ───────────── Hasard ─────────────
  rand(): number { return rand(this.s.rng); }
  int(min: number, max: number): number { return min + (nextU32(this.s.rng) % (max - min + 1)); }
  /** Tirage hors état (bulles, variantes) : ne consomme pas `state.rng`. */
  flavor(id: number, salt: number): number {
    let h = Math.imul(id ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(this.s.tick + salt * 7919, 0xc2b2ae35);
    h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 13;
    return h >>> 0;
  }

  // ───────────── Camps ─────────────
  team(slot: Slot): number { return slot < 0 ? -1 : this.s.players[slot]!.team; }
  ally(a: Slot, b: Slot): boolean { return a === b || (a >= 0 && b >= 0 && this.s.players[a]!.team === this.s.players[b]!.team); }
  player(slot: Slot): PlayerState { return this.s.players[slot]!; }
  palace(slot: Slot): Building | undefined { return slot < 0 ? undefined : this.buildings.get(this.s.players[slot]!.palace); }

  // ───────────── Modificateurs ─────────────
  /** Livre d'un camp (-1 = monstres), refait si ses édits ont changé. */
  book(slot: Slot): Book {
    const b = this.books[slot + 1]!, d = slot < 0 ? null : this.s.players[slot]!.doctrines;
    return b.source === d && b.length === (d?.length ?? 0) ? b : this.renew(slot);
  }
  /** Relit édits et réglages d'un camp, et redistribue les fiches. Ne touche pas à l'état : voir tune.ts. */
  renew(slot: Slot): Book {
    const s = this.s, b = new Book(slot < 0 ? null : s.players[slot]!.doctrines, notesOf(s.scenario?.vars, slot));
    this.books[slot + 1] = b;
    for (const u of s.units) if (u.owner === slot) bindUnit(u, b);
    for (const o of s.buildings) if (o.owner === slot) bindWall(o, b);
    return b;
  }
  /** Fiche d'un héros dont l'objet vient de changer. */
  rebind(u: Unit): void { bindUnit(u, this.book(u.owner)); }

  // ───────────── Recensement ─────────────
  beginTick(): void {
    const s = this.s;
    this.pathBudget = PATH_BUDGET;
    this.fresh = this.events.length;
    for (let i = -1; i < s.players.length; i++) { const b = this.book(i); if (s.scenario && notesOf(s.scenario.vars, i) !== b.notes) this.renew(i); }
    this.uIndex.rebuild(s.units);
    this.homeCount.clear(); this.followers.clear(); this.siteWork.clear();
    for (const l of this.unitsBy) l.length = 0;
    for (const u of s.units) {
      if (u.hp <= 0) continue;
      if (u.hero && u.hero.item !== sheetOf(u).item) this.rebind(u);
      this.unitsBy[u.owner + 1]!.push(u);
      if (u.home !== 0) this.homeCount.set(u.home, (this.homeCount.get(u.home) ?? 0) + 1);
      if (u.target !== 0 && (u.activity === 'flagAttack' || u.activity === 'flagExplore' || u.activity === 'flagDefend')) {
        const c = this.followers.get(u.target);
        if (c) { c.n++; c.power += strength(u); } else this.followers.set(u.target, { n: 1, power: strength(u) });
      }
    }
    this.refreshBuildings();
  }
  private refreshBuildings(): void {
    if (!this.bDirty) return;
    this.bDirty = false;
    this.bIndex.rebuild(this.s.buildings);
    for (const l of this.buildingsBy) l.length = 0;
    for (const b of this.s.buildings) if (b.hp > 0) this.buildingsBy[b.owner + 1]!.push(b);
  }
  /** Unités vivantes d'un camp au début du tick, dans l'ordre des ids. */
  own(slot: Slot): readonly Unit[] { return this.unitsBy[slot + 1]!; }
  ownBuildings(slot: Slot): readonly Building[] { this.refreshBuildings(); return this.buildingsBy[slot + 1]!; }
  near(x: number, y: number, r: number, out: Unit[]): Unit[] { return this.uIndex.query(x, y, r, out); }
  nearBuildings(x: number, y: number, r: number, out: Building[]): Building[] { this.refreshBuildings(); return this.bIndex.query(x, y, r, out); }

  // ───────────── Visibilité ─────────────
  sight(team: number, x: number, y: number): number {
    const tx = Math.floor(x), ty = Math.floor(y);
    if (team < 0) return 2;
    if (tx < 0 || ty < 0 || tx >= this.map.w || ty >= this.map.h) return 0;
    return this.vision.grid(team)[ty * this.map.w + tx]!;
  }
  /** Meilleure visibilité sur l'emprise d'un bâtiment. */
  sightOf(team: number, b: Building): number {
    const n = BUILDINGS[b.type]!.size;
    let m = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) m = Math.max(m, this.sight(team, b.x + x, b.y + y));
    return m;
  }

  // ───────────── Événements ─────────────
  emit(e: SimEvent): void { this.events.push(e); }
  /** Événements du tick en cours : pour les règles qui réagissent à ce qui vient d'arriver, sans dépendre de qui les lit dehors. */
  recent(): readonly SimEvent[] { return this.events.slice(this.fresh); }
  /** Alerte pour l'interface, au plus une du même genre tous les `gap` ticks. */
  alert(slot: Slot, kind: AlertKind, x: number, y: number, ref: string, gap = 0): void {
    if (slot < 0) return;
    if (gap > 0) {
      const k = `${slot}:${kind}`, last = this.alertAt.get(k);
      if (last !== undefined && this.s.tick - last < gap) return;
      this.alertAt.set(k, this.s.tick);
    }
    this.emit({ t: 'alert', slot, kind, x, y, ref });
  }
  /** Bulle de BD, au plus une toutes les 12 s par héros. */
  speak(u: Unit, kind: SpeechKind, prob = 1, force = false): void {
    if (!u.hero || u.inside !== 0) return;
    const last = this.speechAt.get(u.id);
    if (!force && last !== undefined && this.s.tick - last < SPEECH_GAP) return;
    const r = this.flavor(u.id, 1);
    if (prob < 1 && (r % 1000) / 1000 >= prob) return;
    this.speechAt.set(u.id, this.s.tick);
    this.emit({ t: 'speech', id: u.id, kind, n: this.flavor(u.id, 2) % 1000 });
  }

  // ───────────── Or ─────────────
  /** Verse au trésor. Avec une position, des pièces volent à l'écran. */
  pay(slot: Slot, amount: number, x = -1, y = -1): void {
    const n = Math.floor(amount);
    if (n <= 0 || slot < 0) return;
    const p = this.s.players[slot]!;
    if (!p.alive) return;
    p.gold += n; p.stats.goldEarned += n;
    if (x >= 0) this.emit({ t: 'gold', slot, amount: n, x, y });
  }
  spend(slot: Slot, amount: number): void {
    const p = this.s.players[slot]!;
    p.gold -= amount; p.stats.goldSpent += amount;
  }
  refund(slot: Slot, amount: number): void {
    const p = this.s.players[slot]!, n = Math.floor(amount);
    if (n <= 0 || !p.alive) return;
    p.gold += n; p.stats.goldSpent = Math.max(0, p.stats.goldSpent - n);
  }

  // ───────────── Entités ─────────────
  private occupy(b: Building, on: boolean): void {
    const n = BUILDINGS[b.type]!.size;
    for (let y = b.y; y < b.y + n; y++) for (let x = b.x; x < b.x + n; x++) this.occ[y * this.map.w + x] = on ? b.id : 0;
    this.grid.setBlocked(b.x, b.y, n, on);
    this.touchBuildings(b.owner);
  }
  /** À appeler quand un bâtiment apparaît, disparaît, s'achève ou change de niveau. */
  touchBuildings(owner: Slot): void {
    this.bDirty = true;
    if (owner >= 0) this.forest[owner] = null;
  }

  addBuilding(type: BuildingTypeId, owner: Slot, x: number, y: number, built: boolean, ref = -1): Building {
    const d = BUILDINGS[type]!;
    const b: Building = {
      id: this.s.nextId++, type, owner, x, y, hp: 1, level: 1,
      progress: built ? 1 : 0, gold: 0, queue: [], cooldown: 0, hurtAt: -9999, timer: 0, timer2: 0, bornAt: this.s.tick, ref,
    };
    bindWall(b, this.book(owner));
    b.hp = built ? bMaxHp(b) : siteHp(d, 0) * wallOf(b).hp;
    this.s.buildings.push(b);
    this.buildings.set(b.id, b);
    this.occupy(b, true);
    return b;
  }
  /** Retire le bâtiment des index ; le tableau est nettoyé en fin de tick. */
  dropBuilding(b: Building): void {
    b.hp = 0;
    this.buildings.delete(b.id);
    this.occupy(b, false);
  }

  addUnit(type: UnitTypeId, owner: Slot, x: number, y: number, home: EntityId, hero: HeroData | null = null, id = 0): Unit {
    const d = UNITS[type]!;
    const mul = this.book(owner).sheet(type, hero?.item ?? null).hp;
    const maxHp = d.role === 'monster' ? Math.round(d.hp * monsterGrowth(this.s.tick) * mul) : maxHpOf(type, hero, mul);
    const uid = id || this.s.nextId++;
    const u: Unit = {
      id: uid, type, owner, x, y, px: x, py: y, face: this.flavor(uid, 3) % 2 === 0 ? 1 : -1, hp: maxHp, maxHp,
      activity: 'idle', target: 0, dx: -1, dy: -1, path: [], cooldown: 0, thinkAt: this.s.tick + 1 + (uid % 8), effects: [],
      home, inside: 0, gold: 0, expireAt: 0, hurtAt: -9999, hero,
    };
    // Un héros ressuscité garde son id : on l'insère à sa place pour conserver l'ordre croissant.
    const list = this.s.units;
    let i = list.length;
    while (i > 0 && list[i - 1]!.id > uid) i--;
    if (i === list.length) list.push(u); else list.splice(i, 0, u);
    this.units.set(uid, u);
    this.rebind(u);
    if (home !== 0) this.homeCount.set(home, (this.homeCount.get(home) ?? 0) + 1);
    this.emit({ t: 'unitSpawned', id: uid, type, owner });
    return u;
  }
  dropUnit(u: Unit): void {
    u.hp = 0;
    this.units.delete(u.id);
  }

  /** Tuile de sortie d'un bâtiment, côté spectateur, avec un petit décalage propre à l'unité. */
  door(b: Building, id: number): { x: number; y: number } {
    const n = BUILDINGS[b.type]!.size;
    const side = id % 3;
    const p = this.grid.nearestFree(b.x + (side === 1 ? n : Math.floor(n / 2)), b.y + (side === 1 ? Math.floor(n / 2) : n), 12)
      ?? { x: b.x, y: b.y };
    return { x: p.x + 0.5 + ((id % 5) - 2) * 0.12, y: p.y + 0.5 + ((id % 7) - 3) * 0.08 };
  }
  placeAt(u: Unit, x: number, y: number): void { u.x = u.px = x; u.y = u.py = y; u.path = []; u.dx = -1; u.dy = -1; }
  leave(u: Unit): void {
    const b = this.buildings.get(u.inside);
    u.inside = 0;
    if (b) { const p = this.door(b, u.id); this.placeAt(u, p.x, p.y); }
    else { const f = this.grid.nearestFree(u.x, u.y); if (f) this.placeAt(u, f.x + 0.5, f.y + 0.5); }
  }

  endTick(): void {
    const s = this.s;
    if (s.units.some((u) => u.hp <= 0)) s.units = s.units.filter((u) => u.hp > 0);
    if (s.buildings.some((b) => b.hp <= 0)) s.buildings = s.buildings.filter((b) => b.hp > 0);
    if (s.tick % 600 === 0) for (const [id, t] of this.speechAt) if (s.tick - t > SPEECH_GAP * 4) this.speechAt.delete(id);
  }
}
export { NEUTRAL };
