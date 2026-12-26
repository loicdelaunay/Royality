/** Moteur de campagne : installe une mission, tire ses règles, juge la victoire. Aucune mémoire hors de `ScenarioState`. */
import { setMod } from '../systems/tune.ts';
import type { World } from '../systems/world.ts';
import { NEUTRAL, type MatchConfig, type ObjectiveState, type ScenarioConfig, type ScenarioId, type ScenarioState } from '../types.ts';
import { foeMod, purse, rank } from './difficulty.ts';
import { MISSION } from './meta.ts';
import { m01, m02, m03 } from './missions/act1.ts';
import { m04, m05, m06 } from './missions/act2.ts';
import { m07, m08, m09 } from './missions/act3.ts';
import { m10, m11, m12 } from './missions/act4.ts';
import { m13, m14, m15, m16 } from './missions/act5.ts';
import { m17, m18, m19, m20 } from './missions/act7.ts';
import type { GoalSpec, Mission } from './mission.ts';
import { ME, Stage } from './stage.ts';

const LIST: Readonly<Record<ScenarioId, Mission>> = { m01, m02, m03, m04, m05, m06, m07, m08, m09, m10, m11, m12, m13, m14, m15, m16, m17, m18, m19, m20 };
export function missionOf(id: ScenarioId): Mission {
  const m = Object.hasOwn(LIST, id) ? LIST[id] : undefined;
  if (!m) throw new Error(`mission inconnue : ${id}`);
  return m;
}
/** Couleur du joueur : le bleu, celui que l'interface met en avant. */
const MY_COLOR = 1;
/** Les bandes sans but sont relancées à cette cadence. */
const DRIVE = 30;

export function matchOf(c: ScenarioConfig, playerName: string, seed: number): MatchConfig {
  const m = missionOf(c.id), meta = MISSION[c.id]!;
  return {
    seed, map: { kind: 'scenario', id: c.id }, scenario: { ...c },
    players: [
      { slot: ME, name: playerName, race: meta.race, color: MY_COLOR, team: 0, start: 0, bot: null },
      ...m.realms.map((r, i) => ({
        slot: i + 1, name: `kingdom.${c.id}.${i + 1}`, race: r.race, color: r.color, team: r.team, start: i + 1,
        bot: { level: r.team === 0 ? r.level : rank(c.difficulty, r.level), temperament: r.mood },
      })),
    ],
    options: { startGold: purse(c.difficulty, m.gold), monsters: 'normal', fog: true, legends: false },
  };
}

const goalOf = (id: string, main: boolean, g: GoalSpec, limit: (s: number) => number): ObjectiveState =>
  ({ id, main, status: g.hidden ? 'hidden' : 'active', have: 0, need: g.need ?? 1, until: g.limit ? limit(g.limit) : 0, x: -1, y: -1, target: 0 });

export function setup(w: World, c: ScenarioConfig): ScenarioState {
  const m = missionOf(c.id), s: ScenarioState = { id: c.id, objectives: [], fired: [], vars: {}, actors: {}, banned: [...(m.banned ?? [])] };
  w.s.scenario = s;
  const k = new Stage(w, c, s);
  s.objectives = MISSION[c.id]!.objectives.map((o) => goalOf(o.id, o.main, m.goals[o.id]!, (n) => k.limit(n)));
  // Les écarts se composent : +30 % d'Héroïque sur +50 % d'une mission font +95 %.
  const f = foeMod(c.difficulty), might = (1 + f) * (1 + (m.might ?? 0)) - 1;
  for (const key of ['hp', 'dmg'] as const) setMod(w, NEUTRAL, key, might);
  setMod(w, NEUTRAL, 'buildingHp', f);
  for (const p of w.s.players) if (p.team !== 0) for (const key of ['hp', 'dmg', 'buildingHp', 'towerDmg'] as const) setMod(w, p.slot, key, f);
  if (c.relic) { w.player(ME).relics.push(c.relic); w.s.itemsSeen.push(c.relic); }
  m.setup(k);
  return s;
}

export function tick(w: World): void {
  const s = w.s.scenario!, c = w.s.config.scenario!, m = missionOf(s.id), k = new Stage(w, c, s);
  m.each?.(k);
  m.rules.forEach((r, i) => { if (!s.fired.includes(i) && r.when(k)) { s.fired.push(i); r.then(k); } });
  if (w.tick % DRIVE === 0) k.drive();
  for (const o of s.objectives) if (o.status === 'active' && o.until > 0 && w.tick >= o.until) k.fail(o.id);
  judge(k, m);
}

function judge(k: Stage, m: Mission): void {
  const goals = k.s.objectives, held = (id: string): boolean => m.goals[id]!.hold === true;
  if (!k.w.player(ME).alive || goals.some((o) => o.main && o.status === 'failed')) { end(k.w, -2); return; }
  if (!goals.every((o) => !o.main || o.status === 'done' || held(o.id))) return;
  m.curtain?.(k);
  for (const o of goals) if (o.status === 'active' || o.status === 'hidden') {
    const have = o.have;
    if (held(o.id)) k.done(o.id); else k.fail(o.id);
    if (m.goals[o.id]!.cap) o.have = have;
  }
  k.say('outro');
  if (MISSION[k.s.id]!.dialogs.some((d) => d.id === 'epilogue')) k.say('epilogue');
  // La réplique part avant la victoire, dans le même tick : l'interface la dit d'abord, puis montre le résultat.
  end(k.w, 0);
}
/** `team` 0 = le joueur. Sinon la victoire revient à l'équipe adverse encore debout, ou à personne. */
function end(w: World, team: number): void {
  w.s.winner = team === 0 ? 0 : w.s.players.find((p) => p.alive && p.team !== 0)?.team ?? -2;
  w.emit({ t: 'victory', team: w.s.winner });
}
