/** Simulation : assemble le monde et les systèmes derrière l'interface ISim. */
import { thinkBot } from '../bot/index.ts';
import type { CreateSim, CreateSimFromSnapshot, ISim, Verdict } from './api.ts';
import { RULES } from './content/index.ts';
import { buildMap } from './map/index.ts';
import { createWorld, hashState, readSnapshot, writeSnapshot } from './state.ts';
import { runCommand } from './systems/commands.ts';
import { tickProjectiles } from './systems/combat.ts';
import { checkVictory, destroyBuilding } from './systems/death.ts';
import { tickEffects, tickZones } from './systems/effects.ts';
import { extraAbilities, heroMod, realmMod } from './systems/mods.ts';
import { flagRefund, tickFlags } from './systems/flags.ts';
import { canEdict, tickLegends } from './systems/legends.ts';
import { masteryOffer } from './systems/mastery.ts';
import { canGive } from './systems/relics.ts';
import { royalProgress } from './systems/royal.ts';
import { tickScenario } from './scenario/index.ts';
import { tickBuildings } from './systems/kingdom.ts';
import { placementOf } from './systems/placement.ts';
import * as rules from './systems/rules.ts';
import { tickSight } from './systems/sight.ts';
import { bDef, razeRefund, unitDef } from './systems/stats.ts';
import { tickUnits } from './systems/units.ts';
import type { World } from './systems/world.ts';
import { NEUTRAL, TICKS_PER_TURN, type Building, type BuildingDef, type EntityId, type Flag, type MapData, type MatchConfig, type ModKey, type PlayerCommand, type PlayerState, type SimEvent, type SimState, type Slot, type Unit, type UnitDef } from './types.ts';

/** Un bot réfléchit un tour sur six, chacun son tour. */
const BOT_TURNS = 6;

export class Sim implements ISim {
  private readonly w: World;
  constructor(w: World) { this.w = w; }

  get state(): SimState { return this.w.s; }
  get map(): MapData { return this.w.map; }
  get visibilityVersion(): number { return this.w.vision.version; }

  step(cmds: readonly PlayerCommand[]): void {
    const w = this.w, s = w.s;
    for (const u of s.units) { u.px = u.x; u.py = u.y; }
    w.beginTick();
    if (s.winner === -1) {
      for (const c of cmds) runCommand(w, c.slot, c.cmd);
      this.runBots();
    }
    tickEffects(w);
    tickZones(w);
    tickProjectiles(w);
    tickBuildings(w);
    tickUnits(w);
    tickFlags(w);
    tickLegends(w);
    if (s.winner === -1) {
      if (s.scenario) tickScenario(w);
      else { this.suddenDeath(); checkVictory(w); }
      if (s.tick % 300 === 0) for (const p of s.players) if (p.alive) p.stats.timeline.push([p.stats.goldEarned, rules.power(w, p.slot)]);
    }
    w.endTick();
    tickSight(w);
    s.tick++;
  }

  private runBots(): void {
    const s = this.w.s;
    if (s.tick % TICKS_PER_TURN !== 0) return;
    const turn = s.tick / TICKS_PER_TURN;
    for (const p of s.players) {
      if (!p.alive || !p.bot || turn % BOT_TURNS !== p.slot) continue;
      for (const cmd of thinkBot(this, p.slot)) runCommand(this.w, p.slot, cmd);
    }
  }
  /** Au-delà de 45 min, tous les palais s'effritent ensemble, un peu plus fort chaque minute : si les derniers tombent au même tick, match nul. */
  private suddenDeath(): void {
    const w = this.w;
    if (w.tick < RULES.suddenDeathTick || w.tick % 10 !== 0) return;
    const dmg = RULES.suddenDeathDps * (1 + Math.floor((w.tick - RULES.suddenDeathTick) / 600));
    for (const p of w.s.players) {
      const b = w.palace(p.slot);
      if (!p.alive || !b) continue;
      b.hp -= dmg;
      if (b.hp <= 0) destroyBuilding(w, b, NEUTRAL, 0);
    }
  }

  drainEvents(): SimEvent[] { const e = this.w.events; this.w.events = []; return e; }
  hash(): number { return hashState(this.w.s); }
  snapshot(): string { return writeSnapshot(this.w); }

  building(id: EntityId): Building | undefined { return this.w.buildings.get(id); }
  unit(id: EntityId): Unit | undefined { return this.w.units.get(id); }
  flag(id: EntityId): Flag | undefined { return this.w.flags.get(id); }
  player(slot: Slot): PlayerState { return this.w.s.players[slot]!; }
  buildingDef(b: Building): BuildingDef { return bDef(b); }
  unitDef(u: Unit): UnitDef { return unitDef(u); }
  buildingAt(tx: number, ty: number): Building | undefined {
    const { map, occ, buildings } = this.w;
    return tx < 0 || ty < 0 || tx >= map.w || ty >= map.h ? undefined : buildings.get(occ[Math.floor(ty) * map.w + Math.floor(tx)]!);
  }
  isAlly(a: Slot, b: Slot): boolean { return this.w.ally(a, b); }
  visibility(team: number): Uint8Array { return this.w.vision.grid(team); }
  isVisible(team: number, x: number, y: number): boolean { return this.w.sight(team, x, y) === 2; }

  flagRefund(id: EntityId): number { const f = this.w.flags.get(id); return f ? flagRefund(this.w, f) : 0; }
  demolishRefund(id: EntityId): number { const b = this.w.buildings.get(id); return b ? razeRefund(b) : 0; }

  canBuild(slot: Slot, type: string): Verdict { return rules.canBuild(this.w, slot, type); }
  canPlace(slot: Slot, type: string, x: number, y: number): Verdict { return placementOf(this.w, slot, type, x, y); }
  canUpgrade(slot: Slot, id: EntityId): Verdict { return rules.canUpgrade(this.w, slot, id); }
  canRecruit(slot: Slot, id: EntityId): Verdict { return rules.canRecruit(this.w, slot, id); }
  canResearch(slot: Slot, id: EntityId, what: string): Verdict { return rules.canResearch(this.w, slot, id, what); }
  canCast(slot: Slot, spell: string): Verdict { return rules.canCast(this.w, slot, spell); }
  canCastAt(slot: Slot, spell: string, x: number, y: number, target: EntityId): Verdict { return rules.canCastAt(this.w, slot, spell, x, y, target); }
  canFlag(slot: Slot, order: rules.FlagOrder): Verdict { return rules.canFlag(this.w, slot, order); }
  canResurrect(slot: Slot, hero: EntityId): Verdict { return rules.canResurrect(this.w, slot, hero); }
  resurrectCost(slot: Slot, hero: EntityId): number { return rules.resurrectCost(this.w, slot, hero); }
  canEdict(slot: Slot, id: string): Verdict { return canEdict(this.w, slot, id); }
  canGive(slot: Slot, item: string, hero: EntityId): Verdict { return canGive(this.w, slot, item, hero); }
  priceOf(slot: Slot, what: rules.Goods, id: string, level = 1): number { return rules.priceOf(this.w, slot, what, id, level); }
  realmMod(slot: Slot, k: ModKey, who?: string): number { return realmMod(this.w, slot, k, who); }
  heroMod(id: EntityId, k: ModKey): number { const u = this.w.units.get(id); return u ? heroMod(this.w, u, k) : 0; }
  masteryOffer(id: EntityId): readonly [string, string] | null { const u = this.w.units.get(id); return u && u.owner >= 0 ? masteryOffer(this.w, u) : null; }
  heroAbilities(id: EntityId): readonly string[] { const u = this.w.units.get(id); return u ? [...unitDef(u).abilities, ...extraAbilities(this.w, u)] : []; }
  royalProgress(slot: Slot): { have: number; need: number } | null { return royalProgress(this.w, slot); }
  sanctumLevel(slot: Slot): number { return rules.sanctumLevel(this.w, slot); }
  palaceLevel(slot: Slot): number { return rules.palaceLevel(this.w, slot); }
  guildRoster(id: EntityId): { heroes: Unit[]; queued: number; dead: number; capacity: number } { return rules.guildRoster(this.w, id); }
  incomePerMinute(slot: Slot): number { return rules.incomePerMinute(this.w, slot); }
  power(slot: Slot): number { return rules.power(this.w, slot); }
}

const mapOf = (config: MatchConfig): MapData => buildMap(config.map);

export const createSim: CreateSim = (config) => new Sim(createWorld(config, mapOf(config)));
export const createSimFromSnapshot: CreateSimFromSnapshot = (json) => new Sim(readSnapshot(json, mapOf));

/** Variantes pour les tests et outils : carte fournie au lieu d'être générée depuis la configuration. */
export const createSimOn = (config: MatchConfig, map: MapData): Sim => new Sim(createWorld(config, map));
export const restoreSimOn = (json: string, map: MapData): Sim => new Sim(readSnapshot(json, () => map));
