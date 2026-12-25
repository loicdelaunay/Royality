/** Plateau de tournage : une vraie partie, dont on retouche l'état avant de filmer. */
import { resumeSolo } from '../../src/game/session.ts';
import type { GameSession, GameView } from '../../src/game/contracts.ts';
import { createGameView } from '../../src/render/view.ts';
import { BUILDINGS, HEROES_BY_RACE, UNITS, buildingId } from '../../src/sim/content/index.ts';
import { createSim } from '../../src/sim/sim.ts';
import { Terrain, type Building, type BuildingRole, type Flag, type HeroData, type MapData, type MapSpec, type RaceId, type SimEvent, type SimState, type Slot, type Unit, type UnitTypeId } from '../../src/sim/types.ts';

const NAMES = ['Tancrède le Tardif', 'Dame Isaure', 'Gontran', 'Pétronille', 'Barnabé', 'Radegonde'];

/** Fiche d'un héros aguerri, prête à jouer. */
export const heroSheet = (type: UnitTypeId, id: number): HeroData => ({ name: NAMES[id % NAMES.length]!, level: 3 + (id % 5), xp: 0, weapon: 2, armor: 2, potions: 2, trinket: 1, kills: 0, greed: 90, courage: 98, curiosity: 40, loyalty: 95, abilityCd: UNITS[type]!.abilities.map((_, i) => 5 + ((id * 7 + i * 13) % 25)), untaxed: 0, item: null, extraCd: [], mastery: null, masteryBy: 0 });

/** Retouches possibles avant tournage, sur l'état JSON d'une partie. */
export class Stage {
  readonly s: SimState;
  readonly map: MapData;
  private readonly used: Uint8Array;
  constructor(s: SimState, map: MapData) {
    this.s = s; this.map = map; this.used = new Uint8Array(map.w * map.h);
    for (const b of s.buildings) this.mark(b.x, b.y, BUILDINGS[b.type]!.size);
  }
  private mark(x: number, y: number, n: number): void {
    for (let j = -1; j <= n; j++) for (let i = -1; i <= n; i++) if (x + i >= 0 && y + j >= 0 && x + i < this.map.w && y + j < this.map.h) this.used[(y + j) * this.map.w + x + i] = 1;
  }
  open(x: number, y: number, n: number): boolean {
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = x + i, b = y + j, t = this.map.terrain[b * this.map.w + a];
      if (a < 0 || b < 0 || a >= this.map.w || b >= this.map.h || this.used[b * this.map.w + a] || (t !== Terrain.Grass && t !== Terrain.Dirt && t !== Terrain.Road)) return false;
    }
    return true;
  }
  palace(slot: Slot): Building { return this.s.buildings.find((b) => b.id === this.s.players[slot]!.palace)!; }
  /** Première place libre en spirale autour d'un point. */
  spot(cx: number, cy: number, n: number, r0 = 0): { x: number; y: number } {
    for (let r = r0; r < 30; r++) for (let q = 0; q < Math.max(1, r * 8); q++) {
      const a = (q / Math.max(1, r * 8)) * Math.PI * 2 + 0.4, x = Math.round(cx + Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * r);
      if (this.open(x, y, n)) return { x, y };
    }
    return { x: cx, y: cy };
  }
  build(slot: Slot, role: BuildingRole, cx: number, cy: number, over: Partial<Building> = {}): Building {
    const type = buildingId(this.s.players[slot]!.race, role), def = BUILDINGS[type]!, at = this.spot(Math.round(cx), Math.round(cy), def.size), level = over.level ?? 1;
    this.mark(at.x, at.y, def.size);
    const b: Building = { id: this.s.nextId++, type, owner: slot, x: at.x, y: at.y, hp: def.hp[level - 1]!, level, progress: 1, gold: 0, queue: [], cooldown: 0, hurtAt: -9999, timer: 0, timer2: 0, bornAt: this.s.tick, ref: -1, ...over };
    this.s.buildings.push(b);
    return b;
  }
  unit(slot: Slot, type: UnitTypeId, x: number, y: number, over: Partial<Unit> = {}): Unit {
    const def = UNITS[type]!, id = this.s.nextId++;
    const hero = def.role === 'hero' ? heroSheet(type, id) : null;
    const u: Unit = { id, type, owner: slot, x, y, px: x, py: y, face: 1, hp: def.hp, maxHp: def.hp, activity: 'idle', target: 0, dx: -1, dy: -1, path: [], cooldown: id % 9, thinkAt: 0, effects: [], home: 0, inside: 0, gold: 0, expireAt: 0, hurtAt: -9999, hero, ...over };
    this.s.units.push(u);
    return u;
  }
  /** Terrain dégagé loin des palais, pour une bataille en rase campagne. */
  field(n: number, away: number): { x: number; y: number } {
    const w = this.map.w, h = this.map.h;
    for (let r = 0; r < w / 2; r++) for (let q = 0; q < Math.max(1, r * 8); q++) {
      const a = (q / Math.max(1, r * 8)) * Math.PI * 2, x = Math.round(w / 2 - n / 2 + Math.cos(a) * r), y = Math.round(h / 2 - n / 2 + Math.sin(a) * r);
      if (this.s.players.every((_, i) => { const p = this.palace(i); return Math.sqrt((p.x - x) ** 2 + (p.y - y) ** 2) > away; }) && this.open(x, y, n)) return { x: x + n / 2, y: y + n / 2 };
    }
    return { x: w / 2, y: h / 2 };
  }
  /** Troupe en rangs lâches autour d'un point. */
  troop(slot: Slot, types: readonly UnitTypeId[], n: number, cx: number, cy: number, spread = 1.1, over: Partial<Unit> = {}): Unit[] {
    const cols = Math.ceil(Math.sqrt(n * 1.6)), all: Unit[] = [];
    for (let i = 0; i < n; i++) {
      const c = i % cols, r = Math.floor(i / cols), a = (c - (cols - 1) / 2) * spread, b = (r - 1) * spread;
      all.push(this.unit(slot, types[i % types.length]!, cx + a * 0.7 + b * 0.7 + ((i * 37) % 10) * 0.03, cy - a * 0.7 + b * 0.7 + ((i * 53) % 10) * 0.03, over));
    }
    return all;
  }
  flag(slot: Slot, kind: Flag['kind'], x: number, y: number, target: number, gold: number): Flag {
    const f: Flag = { id: this.s.nextId++, owner: slot, kind, x, y, target, gold, bornAt: this.s.tick, shares: [] };
    this.s.flags.push(f);
    return f;
  }
  heroes(slot: Slot): readonly UnitTypeId[] { return HEROES_BY_RACE[this.s.players[slot]!.race]; }
}

export interface SetOptions { map: MapSpec; races: RaceId[]; colors: number[]; seed?: number; warp?: number; calm?: () => number; dress: (s: Stage) => void }
/** Caméra d'un plan : du point A au point B, à une distance donnée en tuiles (11 = gros plan, 34 = plan large). */
export interface Move { from: [x: number, y: number, dist: number]; to: [x: number, y: number, dist: number]; dur: number }
/** Réglages privés de la caméra : le film s'approche plus que ne le permet le jeu. */
interface Rig { dist: number; targetDist: number }

export class Play {
  readonly view: GameView;
  readonly session: GameSession;
  private last = 0;
  private readonly box: HTMLElement;
  /** Événements ajoutés à ceux de la partie (sorts, bulles), servis à l'image suivante. */
  private readonly extra: SimEvent[];
  private constructor(view: GameView, session: GameSession, box: HTMLElement, extra: SimEvent[]) { this.view = view; this.session = session; this.box = box; this.extra = extra; }

  static async open(film: HTMLElement, o: SetOptions): Promise<Play> {
    const sim = createSim({
      seed: o.seed ?? 11, map: o.map, options: { startGold: 5000, monsters: 'low', fog: false },
      players: o.races.map((race, slot) => ({ slot, name: `Royaume ${slot + 1}`, race, color: o.colors[slot]!, team: slot, start: slot, bot: null })),
    });
    for (let i = 0; i < (o.warp ?? 5); i++) sim.step([]);
    sim.drainEvents();
    const s = JSON.parse(sim.snapshot()) as SimState, stage = new Stage(s, sim.map);
    s.units = s.units.filter((u) => u.owner >= 0);
    o.dress(stage);
    s.buildings.sort((a, b) => a.id - b.id); s.units.sort((a, b) => a.id - b.id);
    const session = resumeSolo(JSON.stringify({ v: 1, slot: 0, sim: JSON.stringify(s) }));
    const extra: SimEvent[] = [], live = session.sim, drain = live.drainEvents.bind(live);
    // Un géant frappé par dix héros clignoterait sans arrêt : on ne garde qu'une partie de ses coups. Les bulles sont dirigées.
    let hits = 0;
    live.drainEvents = () => [...drain().filter((e) => e.t !== 'speech').filter((e) => e.t !== 'hit' || e.dst !== o.calm?.() || hits++ % 16 === 0), ...extra.splice(0)];
    const box = document.createElement('div');
    box.className = 'game'; box.style.cssText = 'position:absolute;inset:0;width:1920px;height:1080px'; film.append(box);
    const view = await createGameView(box, session, { quality: 'high' });
    return new Play(view, session, box, extra);
  }
  say(e: SimEvent): void { this.extra.push(e); }
  /** Avance la partie jusqu'à `t` par pas d'une image, caméra comprise. */
  to(t: number, move: Move, before?: (t: number) => void, after?: (t: number) => void): void {
    const step = 1 / 30, gl = (this.view as unknown as { renderer?: { render: (...a: unknown[]) => void } }).renderer, draw = gl?.render;
    while (this.last < t - 1e-6) {
      this.last += step;
      // En sautant loin dans le plan, seules les dernières images sont dessinées.
      if (gl && draw) gl.render = this.last < t - 1.5 * step ? () => {} : draw;
      before?.(this.last);
      const x = Math.min(1, this.last / move.dur), e = x * x * (3 - 2 * x), c = this.view.camera;
      const rig = c as unknown as Rig;
      rig.dist = rig.targetDist = move.from[2] + (move.to[2] - move.from[2]) * e;
      c.centerOn(move.from[0] + (move.to[0] - move.from[0]) * e, move.from[1] + (move.to[1] - move.from[1]) * e, false);
      const alpha = this.session.advance(step * 1000);
      after?.(this.last);
      this.view.frame(step * 1000, alpha);
    }
    if (gl && draw) gl.render = draw;
  }
  close(): void { this.view.dispose(); this.session.dispose(); this.box.remove(); }
}
