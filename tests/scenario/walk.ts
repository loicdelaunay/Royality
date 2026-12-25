/** Visite guidée des missions : on force la main au monde pour passer par chaque étape, sans dépendre du talent d'un bot. */
import type { ISim } from '../../src/sim/api.ts';
import { scenarioMatch } from '../../src/sim/scenario/index.ts';
import { spotOf } from '../../src/sim/scenario/maps/index.ts';
import { createSim } from '../../src/sim/sim.ts';
import { destroyBuilding, killUnit } from '../../src/sim/systems/death.ts';
import type { World } from '../../src/sim/systems/world.ts';
import type { CampaignDifficulty, ItemId, ObjectiveStatus, ScenarioId, Unit } from '../../src/sim/types.ts';
import { putBuilding, putHero, world } from '../sim/helpers.ts';

export class Walk {
  readonly sim: ISim;
  readonly w: World;
  readonly id: ScenarioId;
  readonly said: string[] = [];
  readonly turns: string[] = [];
  /** Bouclier de visite : palais et acteurs du joueur ne craignent rien, sauf quand l'étape le demande. */
  safe = true;
  private readonly nudges: (() => void)[] = [];
  constructor(id: ScenarioId, o: { difficulty?: CampaignDifficulty; relic?: ItemId | null; seed?: number } = {}) {
    this.id = id;
    this.sim = createSim(scenarioMatch({ id, difficulty: o.difficulty ?? 'normal', relic: o.relic ?? null }, 'Visite', o.seed ?? 11));
    this.w = world(this.sim);
    // Les coups de pouce se donnent PENDANT le tick : la mission doit en voir les événements comme de vrais.
    const w = this.w, begin = w.beginTick.bind(w);
    w.beginTick = (): void => { begin(); for (const f of this.nudges.splice(0)) f(); };
    // Les royaumes voisins regardent passer la visite, et leurs héros sont en congé.
    for (const p of this.sim.state.players) p.bot = null;
    for (const u of [...this.sim.state.units]) if (u.hero && !this.sim.isAlly(0, u.owner)) w.dropUnit(u);
    this.run(1);
  }
  run(ticks: number): this {
    for (let i = 0; i < ticks && this.sim.state.winner === -1; i++) {
      if (this.safe) for (const b of this.sim.state.buildings) if (b.owner === 0 || (b.owner > 0 && this.sim.isAlly(0, b.owner))) b.hp = Math.max(b.hp, 200);
      this.sim.step([]);
      for (const e of this.sim.drainEvents()) { if (e.t === 'dialog') this.said.push(e.key.slice(this.id.length + 1)); else if (e.t === 'objective') this.turns.push(`${e.id}=${e.status}`); }
    }
    return this;
  }
  /** Avance jusqu'à un tick donné de la partie. */
  at(seconds: number): this { return this.run(Math.max(0, seconds * 10 - this.sim.state.tick) + 1); }
  spot(name: string): { x: number; y: number } { return spotOf(this.id, name); }
  hero(x: number, y: number, slot = 0, level = 1): Unit { const u = putHero(this.sim, slot, 0, x, y, { level }); u.maxHp = u.hp = 5000; return u; }
  build(role: 'guild1' | 'market' | 'post' | 'forge', dx: number, dy: number): void { const s = this.sim.map.starts[0]!; putBuilding(this.sim, 0, role, s.x + dx, s.y + dy); }
  actor(name: string): number { return this.sim.state.scenario!.actors[name] ?? 0; }
  raze(name: string, slot = 0): this { return this.razeId(this.actor(name), slot); }
  razeId(id: number, slot = 0): this { this.nudge(() => { const b = this.w.buildings.get(id); if (b) destroyBuilding(this.w, b, slot, 0); }); return this; }
  slay(name: string, slot = 0): this { this.nudge(() => { const u = this.w.units.get(this.actor(name)); if (u) killUnit(this.w, u, slot, 0); }); return this; }
  /** Exécuté au début du prochain tick. */
  nudge(f: () => void): void { this.nudges.push(f); }
  /** Abat tous les monstres d'un type, ou tous ceux que la mission a lancés. */
  purge(type?: string, slot = 0): void {
    this.nudge(() => { for (const u of [...this.sim.state.units]) if (u.owner < 0 && u.hp > 0 && (type ? u.type === type : u.home === 0)) killUnit(this.w, u, slot, 0); });
  }
  fall(slot: number): this { this.safe = false; return this.razeId(this.sim.player(slot).palace, slot === 0 ? -1 : 0); }
  /** m09 : les deux sylvains en faction quittent leur poste. */
  disarm(): void { for (const u of [...this.sim.state.units]) if (u.type === 'sum_treant') this.w.dropUnit(u); }
  move(u: Unit, x: number, y: number): void { const f = this.w.grid.nearestFree(x, y)!; this.w.placeAt(u, f.x + 0.5, f.y + 0.5); }
  status(id: string): ObjectiveStatus { return this.sim.state.scenario!.objectives.find((o) => o.id === id)!.status; }
  get winner(): number { return this.sim.state.winner; }
}

type Tour = (k: Walk) => void;
/** Occupe un sceau avec un héros du camp voulu, seul sur l'autel, le temps qu'il cède. */
function seal(k: Walk, name: string, slot: number): void {
  const p = k.spot(name), u = k.hero(p.x, p.y + 2, slot);
  for (let i = 0; i < 290 && k.actor(name) && k.w.buildings.has(k.actor(name)); i++) {
    for (const o of [...k.sim.state.units]) if (o.id !== u.id && o.hp > 0 && (o.owner !== slot || o.hero) && Math.abs(o.x - p.x) + Math.abs(o.y - p.y) < 9) k.w.dropUnit(o);
    u.hp = u.maxHp; k.move(u, p.x, p.y + 2);
    k.run(1);
  }
  k.w.dropUnit(u);
}
function escort(k: Walk, hurt: boolean): void {
  const s = k.sim.map.starts[0]!, pals = [0, 1, 2, 3].map((i) => k.hero(s.x + 4 + i, s.y + 5));
  for (let i = 0; i < 6000 && k.winner === -1; i++) {
    const u = k.sim.unit(k.actor('notary'));
    if (!u) break;
    pals.forEach((h, j) => { h.hp = h.maxHp; if (i % 20 === 0) k.move(h, u.x + (j % 2 ? 2 : -2), u.y + (j < 2 ? 2 : -2)); });
    if (i % 10 === 0) k.purge();
    if (!hurt) u.hp = u.maxHp; else if (i === 100) u.hp = u.maxHp * 0.4;
    k.run(1);
  }
}
/** Tout réussir, objectifs secondaires compris. */
export const CLEAN: Record<ScenarioId, Tour> = {
  m01: (k) => {
    const s = k.sim.map.starts[0]!;
    k.build('guild1', 6, -6); k.run(3); k.hero(s.x + 4, s.y + 4); k.hero(s.x + 5, s.y + 4); k.run(3);
    k.raze('burrow').run(120); k.purge(); k.run(120); k.purge(); k.run(30);
  },
  m02: (k) => { for (const n of ['den', 'camp', 'hole']) k.raze(n); k.run(6); escort(k, false); },
  m03: (k) => { const s = k.sim.map.starts[0]!; k.hero(s.x + 4, s.y + 4, 0, 5); k.at(361).slay('knight').run(3).fall(1).run(20); },
  m04: (k) => { k.raze('well').run(3); while (k.winner === -1 && k.sim.state.tick < 6100) { k.purge(); k.run(20); } },
  m05: (k) => { k.at(151); seal(k, 'seal1', 0); k.at(412); seal(k, 'seal2', 0); k.at(652); k.slay('owl').run(2); seal(k, 'seal3', 0); k.run(20); },
  m06: (k) => { for (let i = 0; i < 60 && k.winner === -1; i++) { k.sim.state.scenario!.vars['fame0']! += 4; k.run(5); } k.run(20); },
  m07: (k) => {
    for (const d of k.sim.map.deposits.slice(0, 3)) k.w.addBuilding('dwarf_post', 0, d.x, d.y, true, 0);
    for (let t = 20; t < 540; t += 15) { k.at(t); k.sim.player(0).gold = 2600; }
    k.at(542).slay('boar').run(3); k.sim.player(0).gold = 5000; k.run(20);
  },
  m08: (k) => { k.raze('tower1').run(6); for (const n of ['tower2', 'tower3', 'tower4']) k.raze(n); k.run(6).fall(1).run(20); },
  m09: (k) => { steal(k); k.run(400); },
  m10: (k) => {
    k.raze('foe');
    for (const t of [301, 601, 901]) { k.at(t).run(5); k.purge(); k.run(250); }
    for (let i = 0; i < 60; i++) { const s = k.sim.map.starts[0]!; k.nudge(() => { k.w.addUnit('sum_skeleton', 0, s.x + 4, s.y + 4, 0).expireAt = k.sim.state.tick + 5; }); k.run(2); }
    k.run(700); k.purge(); k.run(20);
  },
  m11: (k) => { k.raze('foe').run(6); k.raze('well1').run(6).raze('well2').run(6); k.w.palace(1)!.hp = 900; k.run(6).raze('well3').run(20); },
  m12: (k) => {
    const s = k.sim.map.starts[0]!;
    k.hero(s.x + 4, s.y + 5).hero!.item = 'phoenix_feather';
    for (let i = 0; i < 238; i++) { k.purge(); k.run(10); }
    k.at(241);
    for (const f of [0.6, 0.3, 0]) {
      const u = k.sim.unit(k.actor('boss'))!;
      if (f === 0) { k.slay('boss'); k.run(20); break; }
      u.hp = u.maxHp * f; k.run(10);
      for (const n of ['leak0', 'leak1']) k.raze(n);
      k.run(10);
    }
  },
};
/** Un héros se glisse jusqu'à la Plume et rentre ; la cour elfe est tenue à l'écart. */
function steal(k: Walk, die = false): void {
  const p = k.spot('quill');
  k.disarm();
  const u = k.hero(p.x, p.y + 1);
  k.run(10);
  if (die) { const t = k.sim.unit(k.actor('thief'))!; k.move(t, p.x - 12, p.y - 2); k.run(3); k.slay('thief', 1).run(3); return; }
  const s = k.sim.map.starts[0]!, t = k.sim.unit(k.actor('thief')) ?? u;
  k.move(t, s.x + 6, s.y);
}
/** Ce que la visite parfaite ne montre pas : les contretemps, puis la victoire quand même. */
export const ROUGH: Partial<Record<ScenarioId, Tour>> = {
  m02: (k) => escort(k, true),
  m05: (k) => { k.at(151); seal(k, 'seal4', 1); seal(k, 'seal1', 0); k.at(412); seal(k, 'seal2', 0); seal(k, 'seal5', 0); k.run(20); },
  m06: (k) => { const v = k.sim.state.scenario!.vars; v['fame1'] = 30; k.run(5); v['fame0'] = 121; k.run(20); },
  m09: (k) => {
    steal(k, true);
    const d = k.sim.state.drops.find((o) => o.item === 'quill')!, u = k.hero(d.x, d.y), s = k.sim.map.starts[0]!;
    k.run(8); k.move(k.sim.unit(k.actor('thief')) ?? u, s.x + 6, s.y); k.run(400);
  },
};
/** Échecs propres à chaque mission, en plus de la chute du palais. */
export const LOSSES: Partial<Record<ScenarioId, Tour>> = {
  m02: (k) => { k.run(20).slay('notary', -1).run(5); },
  m04: (k) => { k.run(20).raze('mother', -1).run(5); },
  m05: (k) => { k.at(151); seal(k, 'seal4', 1); k.at(412); seal(k, 'seal5', 1); seal(k, 'seal2', 1); k.run(5); },
  m06: (k) => { k.sim.state.scenario!.vars['fame2'] = 130; k.run(5); },
  m07: (k) => { while (k.winner === -1 && k.sim.state.tick < 10900) { k.purge(); k.sim.player(0).gold = 100; k.run(20); } },
  m11: (k) => { k.run(20).raze('ally', -1).run(5); },
  m12: (k) => { k.run(20); k.safe = false; for (const s of [1, 2, 3]) k.razeId(k.w.palace(s)!.id, -1); k.run(5); },
};
