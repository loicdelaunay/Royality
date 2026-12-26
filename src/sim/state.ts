/** État initial, empreinte et instantané. */
import { BUILDINGS, LAIRS, RULES } from './content/index.ts';
import { chance, randInt, seedRng } from './rng.ts';
import type { MapData, MatchConfig, PlayerState, SimState } from './types.ts';
import { World } from './systems/world.ts';
import { spawnCivil, spawnGuard } from './systems/kingdom.ts';
import { retune } from './systems/tune.ts';
import { setupScenario } from './scenario/index.ts';
import { updateSight } from './systems/sight.ts';

export const STATE_VERSION = 4;

/** Objectifs disputés et quêtes personnelles : en escarmouche, sauf si le salon les a coupés. */
const legends = (c: MatchConfig): boolean => c.options.legends !== false && !c.scenario;

export function newPlayer(config: MatchConfig, slot: number): PlayerState {
  const c = config.players[slot]!;
  return {
    slot, name: c.name, race: c.race, color: c.color, team: c.team, bot: c.bot ? { ...c.bot } : null, botMemory: {},
    gold: config.options.startGold, alive: true, eliminatedAt: -1, palace: 0, research: [], doctrines: [], edict: null, relics: [], royalQuest: null, royalsDone: 0, royalAt: legends(config) ? RULES.royalFirstTick : 0, spellReady: {}, dead: [],
    stats: { goldEarned: 0, goldSpent: 0, heroesRecruited: 0, heroesLost: 0, unitsKilled: 0, buildingsBuilt: 0, buildingsLost: 0, buildingsRazed: 0, flagsPaid: 0, spellsCast: 0, timeline: [] },
  };
}

export function createWorld(config: MatchConfig, map: MapData): World {
  const cfg = JSON.parse(JSON.stringify(config)) as MatchConfig;
  const state: SimState = {
    version: STATE_VERSION, tick: 0, nextId: 1, rng: seedRng(cfg.seed), config: cfg,
    players: cfg.players.map((_, i) => newPlayer(cfg, i)),
    buildings: [], units: [], flags: [], projectiles: [], zones: [], drops: [], quests: [], nextQuestAt: legends(cfg) ? RULES.questFirstTick : 0, itemsSeen: [], scenario: null, corpses: [], explored: {}, winner: -1,
  };
  const w = new World(state, map);
  for (const p of state.players) {
    const at = map.starts[cfg.players[p.slot]!.start];
    if (!at) throw new Error(`départ inconnu : ${cfg.players[p.slot]!.start}`);
    p.palace = w.addBuilding(`${p.race}_palace`, p.slot, at.x - 2, at.y - 2, true).id;
  }
  for (const l of map.lairs) {
    if (!LAIRS[l.type]) continue;
    const n = BUILDINGS[l.type]!.size;
    // Une tanière qui chevaucherait un palais (carte trop serrée) est simplement omise.
    let clear = true;
    for (let y = -1; y <= n; y++) for (let x = -1; x <= n; x++) if (w.occ[(l.y + y) * map.w + l.x + x]) clear = false;
    if (!clear) continue;
    const b = w.addBuilding(l.type, -1, l.x, l.y, true, l.tier);
    b.timer = randInt(state.rng, 20, 120);
    b.timer2 = RULES.raidFirstTick * l.tier + randInt(state.rng, 0, RULES.raidEveryTicks);
    if (chance(state.rng, 0.5)) b.timer = 5;
  }
  for (const p of state.players) {
    for (let i = 0; i < RULES.collectors[0]; i++) spawnCivil(w, p.slot, 'collector');
    for (let i = 0; i < RULES.builders[0]; i++) spawnCivil(w, p.slot, 'builder');
    for (let i = 0; i < RULES.guards[0]; i++) spawnGuard(w, p.slot);
  }
  // La mission rend ses réglages de difficulté (`modVar`) avec son état : ils s'appliquent d'un coup à tout ce qui est déjà posé.
  if (cfg.scenario) {
    const scenario = setupScenario(w, cfg.scenario);
    for (let slot = -1; slot < state.players.length; slot++) retune(w, slot, () => { state.scenario = scenario; });
  }
  for (const t of w.teams) {
    if (!cfg.options.fog) w.vision.revealAll(t);
    updateSight(w, t);
  }
  return w;
}

type Snapshot = SimState & { sight: Record<number, number[]> };

export function writeSnapshot(w: World): string {
  // `sight` : le visible du dernier recalcul dépend de positions passées, on joint donc ses sources.
  const snap: Snapshot = { ...w.s, sight: w.sightSources };
  return JSON.stringify(snap);
}
export function readSnapshot(json: string, buildMap: (c: MatchConfig) => MapData): World {
  const { sight, ...state } = JSON.parse(json) as Snapshot;
  if (state.version !== STATE_VERSION) throw new Error(`instantané incompatible (version ${state.version})`);
  const w = new World(state, buildMap(state.config));
  for (const t of w.teams) {
    if (!state.config.options.fog) { w.vision.revealAll(t); continue; }
    w.vision.loadExplored(t, state.explored[t] ?? [0, w.map.w * w.map.h]);
    const flat = sight?.[t] ?? [];
    w.sightSources[t] = flat;
    const src = [];
    for (let i = 0; i + 2 < flat.length; i += 3) src.push({ x: flat[i]!, y: flat[i + 1]!, r: flat[i + 2]! });
    w.vision.update(t, src);
  }
  return w;
}

const F64 = new Float64Array(1);
const U32 = new Uint32Array(F64.buffer);

/** Empreinte de tout ce qui influence la suite de la partie. */
export function hashState(s: SimState): number {
  let h = 0x811c9dc5;
  const int = (n: number): void => { h = Math.imul(h ^ n, 0x01000193); h ^= h >>> 15; };
  const num = (n: number): void => { F64[0] = n + 0; int(U32[0]!); int(U32[1]!); };
  const str = (t: string): void => { int(t.length); for (let i = 0; i < t.length; i++) int(t.charCodeAt(i)); };
  num(s.tick); num(s.nextId); num(s.winner);
  for (const r of s.rng) int(r);
  for (const p of s.players) {
    num(p.gold); int(p.alive ? 1 : 0); int(p.research.length); int(p.dead.length); int(p.bot ? p.bot.level + 1 : 0);
    for (const k of Object.keys(p.spellReady).sort()) { str(k); num(p.spellReady[k]!); }
    int(p.doctrines.length); if (p.edict) { str(p.edict.id); num(p.edict.ticksLeft); } int(p.relics.length); for (const i of p.relics) str(i);
    if (p.royalQuest) { str(p.royalQuest.kind); num(p.royalQuest.base); } num(p.royalAt);
    num(p.stats.goldEarned); num(p.stats.goldSpent); num(p.stats.unitsKilled);
  }
  for (const b of s.buildings) {
    num(b.id); str(b.type); num(b.hp); num(b.progress); num(b.gold); int(b.level); num(b.timer); num(b.timer2); num(b.cooldown); int(b.queue.length);
    for (const q of b.queue) { str(q.what); num(q.ticksLeft); }
  }
  for (const u of s.units) {
    num(u.id); num(u.x); num(u.y); num(u.hp); str(u.activity); num(u.target); num(u.dx); num(u.dy); int(u.path.length);
    num(u.cooldown); num(u.thinkAt); num(u.inside); num(u.home); num(u.gold); int(u.effects.length);
    for (const e of u.effects) { str(e.kind); num(e.mag); num(e.until); }
    const o = u.hero;
    if (o) { num(o.xp); int(o.level); int(o.weapon); int(o.armor); int(o.potions); int(o.trinket); num(o.untaxed); for (const c of o.abilityCd) num(c); str(o.item ?? ''); str(o.mastery ?? ''); num(o.masteryBy); for (const [a, c] of o.extraCd) { str(a); num(c); } }
  }
  for (const f of s.flags) { num(f.id); num(f.gold); num(f.x); num(f.y); int(f.shares.length); for (const [a, b] of f.shares) { num(a); num(b); } }
  for (const p of s.projectiles) { num(p.id); num(p.dst); num(p.hitsAt); num(p.damage); }
  for (const z of s.zones) { num(z.id); num(z.x); num(z.y); num(z.until); }
  for (const d of s.drops) { num(d.id); str(d.item); num(d.x); num(d.y); }
  for (const q of s.quests) { num(q.id); num(q.target); for (const v of q.score) num(v); }
  num(s.nextQuestAt);
  if (s.scenario) { for (const o of s.scenario.objectives) { str(o.status); num(o.have); } int(s.scenario.fired.length); for (const k of Object.keys(s.scenario.vars).sort()) { str(k); num(s.scenario.vars[k]!); } }
  int(s.corpses.length);
  return h >>> 0;
}
