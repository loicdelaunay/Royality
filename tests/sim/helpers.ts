/** Outils de test : cartes nues, configurations, et un intendant scripté qui bâtit un royaume sans module de bots. */
import { BUILDINGS, DOCTRINES_BY_RACE, HEROES_BY_RACE, LESSONS, buildingId } from '../../src/sim/content/index.ts';
import type { ISim } from '../../src/sim/api.ts';
import { createSimOn } from '../../src/sim/sim.ts';
import type { World } from '../../src/sim/systems/world.ts';
import { Terrain, type Building, type BuildingRole, type Command, type HeroData, type MapData, type MatchConfig, type PlayerCommand, type RaceId, type SimEvent, type Unit } from '../../src/sim/types.ts';

export type Fate = Partial<Pick<MapData, 'deposits' | 'lairs' | 'starts'>>;
/** Prairie nue, deux à six départs, sans monstre. */
export function flatMap(size = 48, over: Fate = {}, paint?: (t: Uint8Array, w: number) => void): MapData {
  const terrain = new Uint8Array(size * size).fill(Terrain.Grass);
  paint?.(terrain, size);
  return { id: 'test', w: size, h: size, biome: 'meadow', seed: 1, terrain, starts: over.starts ?? [{ x: 8, y: 8 }, { x: size - 8, y: size - 8 }], deposits: over.deposits ?? [], lairs: over.lairs ?? [] };
}
export interface Setup { races?: RaceId[]; teams?: number[]; gold?: number; seed?: number; fog?: boolean; map?: MapData; legends?: boolean }
export function config(o: Setup = {}): MatchConfig {
  const races = o.races ?? ['human', 'human'];
  return {
    seed: o.seed ?? 1, map: { kind: 'fixed', id: 'two_fords' },
    players: races.map((race, i) => ({ slot: i, name: `J${i}`, race, color: i, team: o.teams?.[i] ?? i, start: i, bot: null })),
    options: { startGold: o.gold ?? 5000, monsters: 'normal', fog: o.fog ?? false, ...(o.legends === undefined ? {} : { legends: o.legends }) },
  };
}
export const setup = (o: Setup = {}): ISim => createSimOn(config(o), o.map ?? flatMap());

/** Accès au monde interne : réservé aux tests, pour poser une situation précise. */
export const world = (s: ISim): World => (s as unknown as { w: World }).w;

export function run(s: ISim, ticks: number, each?: (s: ISim) => void): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = 0; i < ticks; i++) { s.step([]); out.push(...s.drainEvents()); each?.(s); }
  return out;
}
export function order(s: ISim, slot: number, cmd: Command): SimEvent[] { s.step([{ slot, cmd }]); return s.drainEvents(); }
/** Avance jusqu'à la condition ; échoue au-delà de `max` ticks. */
export function until(s: ISim, max: number, ok: (s: ISim) => boolean): number {
  for (let i = 0; i < max; i++) { if (ok(s)) return i; s.step([]); }
  if (ok(s)) return max;
  throw new Error(`condition jamais remplie en ${max} ticks`);
}

export function putBuilding(s: ISim, slot: number, role: BuildingRole, x: number, y: number, level = 1): Building {
  const w = world(s), b = w.addBuilding(buildingId(s.player(slot).race, role), slot, x, y, true);
  b.level = level; b.hp = BUILDINGS[b.type]!.hp[level - 1]!;
  return b;
}
export function putHero(s: ISim, slot: number, index: number, x: number, y: number, over: Partial<HeroData> = {}): Unit {
  const type = HEROES_BY_RACE[s.player(slot).race][index]!;
  return putHeroType(s, slot, type, x, y, over);
}
export function putHeroType(s: ISim, slot: number, type: string, x: number, y: number, over: Partial<HeroData> = {}, o: { schooled?: boolean } = {}): Unit {
  const hero: HeroData = { name: 'Testard', level: 1, xp: 0, weapon: 0, armor: 0, potions: 0, trinket: 0, kills: 0, greed: 50, courage: 70, curiosity: 30, loyalty: 60, abilityCd: [0, 0], untaxed: 0, item: null, extraCd: [], mastery: null, masteryBy: 0, ...over };
  // Ici, chaque héros sort d'une école complète ; les leçons elles-mêmes sont essayées dans lessons.test.ts.
  if (o.schooled !== false) for (const l of LESSONS[type] ?? []) if (!s.player(slot).research.includes(l.id)) world(s).player(slot).research.push(l.id);
  return world(s).addUnit(type, slot, x, y, 0, hero);
}
export const putUnit = (s: ISim, slot: number, type: string, x: number, y: number, home = 0): Unit => world(s).addUnit(type, slot, x, y, home);

/** Intendant scripté : bâtit, recrute, améliore, proclame, pose des primes, confie ses objets. Déterministe (ne lit que l'état). */
export function steward(s: ISim, slot: number): PlayerCommand[] {
  const p = s.player(slot), out: PlayerCommand[] = [];
  if (!p.alive || (s.state.tick + slot * 7) % 20 !== 0) return out;
  const push = (cmd: Command): void => { out.push({ slot, cmd }); };
  const mine = s.state.buildings.filter((b) => b.owner === slot), palace = s.building(p.palace)!;
  const plan: BuildingRole[] = ['guild1', 'guild2', 'market', 'post', 'tower', 'forge', 'guild3', 'inn', 'post', 'sanctum', 'guild4', 'unique', 'tower', 'post', 'guild1'];
  const have = new Map<string, number>();
  for (const b of mine) have.set(b.type, (have.get(b.type) ?? 0) + 1);
  for (const role of plan) {
    const type = buildingId(p.race, role), n = have.get(type) ?? 0;
    if (n > 0) { have.set(type, n - 1); continue; }
    if (!s.canBuild(slot, type).ok) break;
    const at = role === 'post' ? s.map.deposits.find((d) => s.canPlace(slot, type, d.x, d.y).ok) : spiral(s, slot, type, palace);
    if (at) { push({ t: 'build', type, x: at.x, y: at.y }); break; }
  }
  for (const b of mine) {
    if (p.gold > 400 && s.canRecruit(slot, b.id).ok) { push({ t: 'recruit', id: b.id }); break; }
    if (p.gold > 1500 && s.canUpgrade(slot, b.id).ok) { push({ t: 'upgrade', id: b.id }); break; }
    const r = s.buildingDef(b).research?.find((id) => s.canResearch(slot, b.id, id).ok);
    if (r && p.gold > 700) { push({ t: 'research', id: b.id, what: r }); break; }
  }
  const edict = p.gold > 900 ? DOCTRINES_BY_RACE[p.race].find((d) => s.canEdict(slot, d.id).ok) : undefined;
  if (edict) push({ t: 'edict', id: edict.id });
  const relic = p.relics[0], heir = relic && s.state.units.find((u) => u.owner === slot && u.hero && !u.hero.item);
  if (relic && heir) push({ t: 'giveItem', item: relic, hero: heir.id });
  for (const q of s.state.quests) if (p.gold > 500 && !s.state.flags.some((f) => f.owner === slot && f.target === q.target)) push({ t: 'flag', kind: q.kind === 'altar' ? 'defend' : 'attack', x: 0, y: 0, target: q.target, gold: 300 });
  const vis = s.visibility(p.team);
  if (p.gold > 600 && s.state.flags.filter((f) => f.owner === slot).length < 2) {
    const prey = s.state.buildings.find((b) => !s.isAlly(b.owner, slot) && vis[b.y * s.map.w + b.x]! > 0);
    if (prey) push({ t: 'flag', kind: 'attack', x: 0, y: 0, target: prey.id, gold: 300 });
    else push({ t: 'flag', kind: 'explore', x: Math.floor(s.map.w / 2) + 0.5, y: Math.floor(s.map.h / 2) + 0.5, target: 0, gold: 100 });
  }
  if (p.dead[0] && s.canResurrect(slot, p.dead[0].id).ok) push({ t: 'resurrect', hero: p.dead[0].id });
  return out;
}
export function spiral(s: ISim, slot: number, type: string, c: Building): { x: number; y: number } | undefined {
  for (let r = 5; r < 20; r++) for (let i = -r; i <= r; i++) {
    for (const [x, y] of [[c.x + i, c.y - r], [c.x + r, c.y + i], [c.x + i, c.y + r], [c.x - r, c.y + i]] as const) if (s.canPlace(slot, type, x, y).ok) return { x, y };
  }
  return undefined;
}
