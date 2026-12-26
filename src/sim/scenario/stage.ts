/**
 * Régisseur d'une mission : tout ce que ses règles peuvent lire et faire. Il n'a aucune mémoire à lui, tout est dans
 * `ScenarioState` (compteurs, acteurs, objectifs) : on peut le recréer à chaque tick et reprendre une sauvegarde.
 */
import { BUILDINGS, LESSONS, MASTERY_LEVEL, UNITS, XP_TABLE } from '../content/index.ts';
import type { Vec } from '../map/geom.ts';
import { addZone } from '../systems/effects.ts';
import { refreshMaxHp, spawnHero } from '../systems/kingdom.ts';
import { halt } from '../systems/move.ts';
import { dropItem } from '../systems/relics.ts';
import { dist, distToBuilding } from '../systems/spatial.ts';
import { bCx, bCy, bDef, bMaxHp, done } from '../systems/stats.ts';
import type { World } from '../systems/world.ts';
import { NEUTRAL, Terrain, type Building, type BuildingRole, type Drop, type EntityId, type Flag, type FlagKind, type ItemId, type ObjectiveState, type ScenarioConfig, type ScenarioState, type SimEvent, type Slot, type Unit, type UnitTypeId, type ZoneKind } from '../types.ts';
import { clock, crowd } from './difficulty.ts';
import { spotOf } from './maps/index.ts';

export const SEC = 10;
/** Le joueur humain : emplacement 0, équipe 0. */
export const ME: Slot = 0;
export type Pack = Readonly<Partial<Record<UnitTypeId, number>>>;
/** Héros offerts au départ : guilde d'attache, combien, à quel niveau. */
export type Squad = readonly (readonly [BuildingRole, number, number])[];
/** Bâtiments d'un royaume déjà installé : rôle, écart au centre du palais, niveau. */
export type Layout = readonly (readonly [BuildingRole, number, number, number])[];

/** Un lieu de mission cherche sa place très loin s'il le faut : une base bondée ne doit jamais l'empêcher de naître. */
const SEARCH = 40;
const scratch: Unit[] = [];
const isSolid = (t: number): boolean => t === Terrain.Water || t === Terrain.Rock || t === Terrain.Forest;

export class Stage {
  readonly w: World;
  readonly c: ScenarioConfig;
  readonly s: ScenarioState;
  constructor(w: World, c: ScenarioConfig, s: ScenarioState) { this.w = w; this.c = c; this.s = s; }

  get tick(): number { return this.w.tick; }
  /** En Héroïque, quelques coups de pouce compensent ce que ×1,3 en PV et en dégâts a d'exponentiel dans les sièges. */
  get heroic(): boolean { return this.c.difficulty === 'heroic'; }
  /** Durée en ticks, allongée ou raccourcie selon la difficulté. */
  limit(seconds: number): number { return clock(this.c.difficulty, seconds * SEC); }
  /** Événements de ce tick. */
  news(): readonly SimEvent[] { return this.w.recent(); }

  // ───────────── Compteurs ─────────────
  get(k: string): number { return this.s.vars[k] ?? 0; }
  set(k: string, v: number): void { this.s.vars[k] = v; }
  add(k: string, n = 1): number { return (this.s.vars[k] = this.get(k) + n); }
  /** Note l'heure d'un événement, une seule fois. */
  note(k: string): void { this.s.vars[`at.${k}`] ??= this.tick; }
  /** Ticks depuis cet événement, -1 s'il n'a pas eu lieu. */
  since(k: string): number { const t = this.s.vars[`at.${k}`]; return t === undefined ? -1 : this.tick - t; }

  // ───────────── Lieux et acteurs ─────────────
  spot(name: string): Vec { return spotOf(this.s.id, name); }
  cast(name: string, id: EntityId): void { this.s.actors[name] = id; }
  idOf(name: string): EntityId { return this.s.actors[name] ?? 0; }
  unit(name: string): Unit | undefined { return this.w.units.get(this.idOf(name)); }
  building(name: string): Building | undefined { return this.w.buildings.get(this.idOf(name)); }
  alive(name: string): boolean { return this.unit(name) !== undefined || this.building(name) !== undefined; }
  /** Bâtiment posé par la carte à cet endroit (tanière, Encrier). */
  mapped(name: string): Building {
    const p = this.spot(name), b = this.w.buildings.get(this.w.occ[Math.floor(p.y) * this.w.map.w + Math.floor(p.x)]!);
    if (!b) throw new Error(`rien à ${this.s.id}.${name}`);
    this.cast(name, b.id);
    return b;
  }

  // ───────────── Objectifs ─────────────
  goal(id: string): ObjectiveState { return this.s.objectives.find((o) => o.id === id)!; }
  isOpen(id: string): boolean { return this.goal(id).status === 'active'; }
  isDone(id: string): boolean { return this.goal(id).status === 'done'; }
  private turn(o: ObjectiveState, to: ObjectiveState['status']): void {
    if (o.status === to || o.status === 'done' || o.status === 'failed') return;
    o.status = to;
    this.w.emit({ t: 'objective', id: o.id, status: to });
  }
  show(id: string): void { this.turn(this.goal(id), 'active'); }
  done(id: string): void { const o = this.goal(id); if (o.status === 'active' || o.status === 'hidden') { o.have = Math.max(o.have, o.need); this.turn(o, 'done'); } }
  fail(id: string): void { this.turn(this.goal(id), 'failed'); }
  /** Avancement ; réussi dès qu'il atteint le but. */
  have(id: string, n: number): void {
    const o = this.goal(id);
    if (o.status !== 'active') return;
    o.have = n;
    if (n >= o.need) this.done(id);
  }
  /** Compteur affiché sans jamais conclure de lui-même. */
  gauge(id: string, n: number): void { const o = this.goal(id); if (o.status === 'active') o.have = n; }
  /** Repère de l'objectif sur la carte. */
  mark(id: string, p: Vec | null, target: EntityId = 0): void { const o = this.goal(id); o.x = p ? p.x : -1; o.y = p ? p.y : -1; o.target = target; }
  markActor(id: string, name: string): void {
    const u = this.unit(name), b = u ? undefined : this.building(name);
    this.mark(id, u ? { x: u.x, y: u.y } : b ? { x: bCx(b), y: bCy(b) } : null, u || b ? this.idOf(name) : 0);
  }
  say(id: string): void { this.w.emit({ t: 'dialog', key: `${this.s.id}.${id}` }); }

  // ───────────── Royaumes ─────────────
  heroes(slot: Slot = ME): Unit[] { return this.w.s.units.filter((u) => u.owner === slot && u.hero !== null && u.hp > 0); }
  topLevel(slot: Slot = ME): number { return this.heroes(slot).reduce((n, u) => Math.max(n, u.hero!.level), 0); }
  count(role: BuildingRole, slot: Slot = ME): number { return this.w.s.buildings.reduce((n, b) => n + (b.owner === slot && done(b) && bDef(b).role === role ? 1 : 0), 0); }
  fullHp(b: Building): number { return bMaxHp(b); }
  /** Endort une IA (elle ne donne plus d'ordres) ou la réveille avec le réglage prévu. */
  rouse(slot: Slot, awake: boolean): void { const c = this.w.s.config.players[slot]!.bot; this.w.player(slot).bot = awake && c ? { ...c } : null; }
  gift(slot: Slot, gold: number): void { const h = this.w.palace(slot); this.w.pay(slot, gold, h ? bCx(h) : -1, h ? bCy(h) : -1); }

  /** Pose un bâtiment achevé, centré au plus près de (x, y), sans boucher de passage. */
  raise(slot: Slot, role: BuildingRole, x: number, y: number, level = 1): Building {
    const race = this.w.player(slot).race, type = `${race}_${role}`;
    const vein = role === 'post' ? this.vein(x, y) : -1, at = vein >= 0 ? this.w.map.deposits[vein]! : this.site(BUILDINGS[type]!.size, x, y);
    const b = this.w.addBuilding(type, slot, at.x, at.y, true, vein);
    if (level > 1) { b.level = level; b.hp = bMaxHp(b); this.w.touchBuildings(slot); }
    this.school(slot, BUILDINGS[type]!.summit ? undefined : BUILDINGS[type]!.recruits, level);
    return b;
  }
  /** Établit un royaume : niveau du palais, et bâtiments achevés autour de lui. */
  settle(slot: Slot, palace: number, layout: Layout): void {
    const h = this.w.palace(slot)!, c = this.w.map.starts[this.w.s.config.players[slot]!.start]!;
    h.level = palace; h.hp = bMaxHp(h);
    this.w.touchBuildings(slot);
    for (const [role, dx, dy, level] of layout) this.raise(slot, role, c.x + dx, c.y + dy, level);
  }
  /** Lieu neutre ou tanière posé en cours de mission. */
  place(type: string, x: number, y: number, tier = -1): Building {
    const at = this.site(BUILDINGS[type]!.size, x, y), b = this.w.addBuilding(type, NEUTRAL, at.x, at.y, true, tier);
    this.w.emit({ t: 'buildingPlaced', id: b.id, type, owner: NEUTRAL });
    // Ceux qui passaient par là cherchent un autre chemin.
    for (const u of this.w.near(x, y, 5, scratch)) halt(u);
    return b;
  }
  /** Gisement libre le plus proche, -1 si aucun. */
  private vein(x: number, y: number): number {
    let best = -1, far = Infinity;
    this.w.map.deposits.forEach((d, i) => {
      const e = dist(d.x + 1, d.y + 1, x, y);
      if (e < far && this.w.occ[d.y * this.w.map.w + d.x] === 0) { far = e; best = i; }
    });
    return best;
  }
  /** Coin haut-gauche d'une place libre de n x n avec deux tuiles de tour, la plus proche de ce centre ; à défaut, plus serrée. */
  private site(n: number, x: number, y: number): Vec {
    const cx = Math.round(x - n / 2), cy = Math.round(y - n / 2);
    for (const gap of [2, 1, 0]) {
      let best: Vec | null = null, far = Infinity;
      for (let r = 0; r <= SEARCH && r * r <= far; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r || i * i + j * j >= far || !this.clear(cx + i, cy + j, n, gap)) continue;
        far = i * i + j * j; best = { x: cx + i, y: cy + j };
      }
      if (best) return best;
    }
    throw new Error(`pas de place en ${x},${y} dans ${this.s.id}`);
  }
  private clear(x: number, y: number, n: number, gap: number): boolean {
    const { map, occ, depositAt } = this.w;
    for (let ty = y - gap; ty < y + n + gap; ty++) for (let tx = x - gap; tx < x + n + gap; tx++) {
      const i = ty * map.w + tx, inside = tx >= x && tx < x + n && ty >= y && ty < y + n;
      if (tx < 1 || ty < 1 || tx >= map.w - 1 || ty >= map.h - 1 || occ[i] !== 0 || isSolid(map.terrain[i]!)) return false;
      if (inside && (map.terrain[i] === Terrain.Ford || depositAt.has(i))) return false;
    }
    return true;
  }
  /** Héros déjà aguerris, logés dans les guildes debout. `gear` = palier d'arme et d'armure. */
  enroll(slot: Slot, squad: Squad, gear = 0): Unit[] {
    const out: Unit[] = [];
    for (const [role, n, level] of squad) {
      const halls = this.w.s.buildings.filter((b) => b.owner === slot && b.hp > 0 && bDef(b).role === role);
      for (let i = 0; i < n && halls.length > 0; i++) {
        const u = spawnHero(this.w, halls[i % halls.length]!), h = u.hero!;
        h.level = level; h.xp = XP_TABLE[level - 1]!; h.weapon = gear; h.armor = gear; h.potions = 1;
        refreshMaxHp(u); u.hp = u.maxHp;
        // Un ancien n'arrive pas ignorant : il sait ce que son niveau suppose.
        this.school(slot, u.type, level >= MASTERY_LEVEL ? 3 : level >= 4 ? 2 : 1);
        out.push(u);
      }
    }
    return out;
  }

  /** Leçons déjà suivies par une classe, jusqu'à ce palier. */
  private school(slot: Slot, unit: UnitTypeId | undefined, tier: number): void {
    const known = this.w.player(slot).research;
    for (const l of (unit && LESSONS[unit]) || []) if (l.level <= tier && !known.includes(l.id)) known.push(l.id);
  }
  /** Édits déjà proclamés et recherches déjà faites à l'ouverture. À appeler avant d'enrôler. */
  versed(slot: Slot, edicts: readonly string[], ...studies: readonly string[]): void { this.w.player(slot).doctrines.push(...edicts); this.w.player(slot).research.push(...studies); }
  /** Colosse debout d'un royaume. */
  titan(slot: Slot = ME): Unit | undefined { return this.w.s.units.find((u) => u.owner === slot && u.hp > 0 && UNITS[u.type]!.titan === true); }
  /** Réveille un colosse à l'heure dite, depuis son monument posé au décor, avec l'alerte à tous. Rien si le monument n'est plus. */
  awaken(actor: string): Unit | undefined {
    const b = this.building(actor);
    if (!b || !done(b)) return undefined;
    const u = spawnHero(this.w, b);
    for (const p of this.w.s.players) if (p.alive) this.w.alert(p.slot, 'titanRisen', u.x, u.y, u.type);
    return u;
  }
  /** Bâtiments achevés qui comptent : ni maisons ni cimetière, qui poussent seuls. */
  standing(slot: Slot = ME): number { return this.w.ownBuildings(slot).reduce((n, b) => n + (done(b) && !['house', 'graveyard'].includes(bDef(b).role) ? 1 : 0), 0); }

  // ───────────── Monstres ─────────────
  /** Bâtiment de l'équipe du joueur le plus proche ; maisons et cimetière seulement à défaut. */
  prey(x: number, y: number, slot = -1): Building | undefined {
    let best: Building | undefined, far = Infinity;
    for (const b of this.w.s.buildings) {
      if (b.owner < 0 || b.hp <= 0 || (slot >= 0 ? b.owner !== slot : this.w.team(b.owner) !== this.w.team(ME))) continue;
      const role = bDef(b).role, e = distToBuilding(x, y, b) + (role === 'house' || role === 'graveyard' ? 12 : 0);
      if (e < far) { far = e; best = b; }
    }
    return best;
  }
  /**
   * Bande de monstres lancée depuis un lieu. `to` : acteur visé (bâtiment ou personnage), ou emplacement de royaume, ou rien (le plus proche).
   * `tag` : retrouve la bande plus tard (`left`) grâce à ses identifiants, qui se suivent. `exact` : même nombre à tous les réglages.
   */
  wave(from: string | Vec, pack: Pack, o: { to?: string | Slot; tag?: string; exact?: boolean } = {}): number {
    const p = typeof from === 'string' ? this.spot(from) : from, first = this.w.s.nextId;
    const goal = typeof o.to === 'string' ? this.unit(o.to) ?? this.building(o.to) ?? this.prey(p.x, p.y) : this.prey(p.x, p.y, o.to);
    let i = 0;
    for (const type of Object.keys(pack)) {
      const n = pack[type]!;
      for (let k = 0; n > 0 && k < (o.exact ? n : crowd(this.c.difficulty, n)); k++) this.monster(type, p, i++, goal);
    }
    if (o.tag) { this.set(`${o.tag}.a`, first); this.set(`${o.tag}.b`, this.w.s.nextId - 1); }
    return i;
  }
  private monster(type: UnitTypeId, p: Vec, i: number, goal: Building | Unit | undefined): Unit {
    // Rangs serrés autour du lieu : 0, puis anneaux de 6, 12...
    const ring = i === 0 ? 0 : i <= 6 ? 1 : i <= 18 ? 2 : 3, k = i === 0 ? 0 : i <= 6 ? i - 1 : i <= 18 ? i - 7 : i - 19;
    const [ox, oy] = HEX[(k * (ring === 1 ? 2 : 1)) % 12]!, f = this.w.grid.nearestFree(p.x + ox * ring * 1.1, p.y + oy * ring * 1.1, 8) ?? { x: Math.floor(p.x), y: Math.floor(p.y) };
    const u = this.w.addUnit(type, NEUTRAL, f.x + 0.5, f.y + 0.5, 0);
    if (goal) { u.activity = 'raid'; u.target = goal.id; }
    return u;
  }
  /** Gardiens attachés à un bâtiment : ils rôdent autour sans jamais partir en raid. */
  post(name: string, pack: Pack): void {
    const b = this.building(name)!, p = { x: bCx(b), y: bCy(b) + bDef(b).size / 2 + 1 };
    let i = 0;
    for (const type of Object.keys(pack)) for (let k = 0; k < pack[type]!; k++) { const u = this.monster(type, p, i++, undefined); u.home = b.id; u.activity = 'wander'; }
  }
  /** Monstres encore debout d'une bande. */
  left(tag: string): number {
    const a = this.get(`${tag}.a`), b = this.get(`${tag}.b`);
    return a === 0 ? 0 : this.w.s.units.reduce((n, u) => n + (u.id >= a && u.id <= b && u.owner < 0 && u.hp > 0 ? 1 : 0), 0);
  }
  /** Les monstres de mission désœuvrés repartent à l'assaut : aucune bande ne se perd dans un coin de la carte. */
  drive(): void {
    for (const u of this.w.own(NEUTRAL)) {
      if (u.home !== 0 || u.hp <= 0 || (u.activity !== 'idle' && u.activity !== 'wander')) continue;
      const b = this.prey(u.x, u.y);
      if (b) { halt(u); u.activity = 'raid'; u.target = b.id; }
    }
  }
  /** Lance sur une unité les monstres de mission qui sont près d'elle. */
  sic(name: string, r: number): void {
    const t = this.unit(name);
    if (t) for (const u of this.w.near(t.x, t.y, r, scratch)) if (u.owner < 0 && u.home === 0 && u.activity === 'raid' && UNITS[u.type]!.role === 'monster') { halt(u); u.activity = 'fight'; u.target = t.id; }
  }

  // ───────────── Primes, zones, objets ─────────────
  /** Prime offerte par la mission à un royaume IA : elle ne lui coûte rien. Une seule par cible ou par lieu. */
  bounty(slot: Slot, kind: FlagKind, x: number, y: number, target: EntityId, gold: number): void {
    const { s } = this.w;
    if (!this.w.player(slot).alive || s.flags.some((f) => f.owner === slot && f.kind === kind && (target ? f.target === target : dist(f.x, f.y, x, y) < 4))) return;
    const f: Flag = { id: s.nextId++, owner: slot, kind, x, y, target, gold, bornAt: this.tick, shares: [] };
    s.flags.push(f);
    this.w.flags.set(f.id, f);
    this.w.emit({ t: 'flagPlaced', id: f.id, slot });
  }
  zone(kind: ZoneKind, owner: Slot, p: Vec, radius: number, mag: number, seconds: number): void { addZone(this.w, kind, owner, p.x, p.y, radius, mag, seconds * SEC); }
  /** Montre un lieu au joueur : il restera exploré. */
  reveal(p: Vec, radius: number, seconds = 4): void { this.zone('sanctify', ME, p, radius, 0, seconds); }
  drop(item: ItemId, p: Vec): Drop { return dropItem(this.w, item, p.x, p.y, -1); }
}
/** Douze directions, sans trigonométrie. */
const HEX: readonly (readonly [number, number])[] = [[1, 0], [0.87, 0.5], [0.5, 0.87], [0, 1], [-0.5, 0.87], [-0.87, 0.5], [-1, 0], [-0.87, -0.5], [-0.5, -0.87], [0, -1], [0.5, -0.87], [0.87, -0.5]];
