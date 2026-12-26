/**
 * Joueur automatique : une IA existante tient l'emplacement 0, et un conseiller pose les primes que demande l'objectif, comme
 * le ferait un joueur qui lit l'écran. Sert à prouver que chaque mission est gagnable et à mesurer sa difficulté.
 */
import type { ISim } from '../../src/sim/api.ts';
import { scenarioMatch } from '../../src/sim/scenario/index.ts';
import { createSim } from '../../src/sim/sim.ts';
import { strength } from '../../src/sim/systems/stats.ts';
import { DOCTRINES_BY_RACE } from '../../src/sim/content/index.ts';
import type { BotLevel, CampaignDifficulty, Command, FlagKind, ItemId, ObjectiveState, PlayerCommand, ScenarioId } from '../../src/sim/types.ts';

/** Vivacité du conseiller par niveau : cadence en ticks, part du trésor, prime maximale. */
const SKILL: Record<BotLevel, { every: number; share: number; top: number }> = {
  0: { every: 300, share: 0.25, top: 100 }, 1: { every: 150, share: 0.35, top: 150 }, 2: { every: 60, share: 0.5, top: 300 }, 3: { every: 30, share: 0.6, top: 450 }, 4: { every: 20, share: 0.7, top: 600 },
};
/** Ce qu'il faut faire de chaque objectif : attaquer sa cible, tenir son repère, ou rien de spécial. */
const PLAN: Record<ScenarioId, Readonly<Record<string, FlagKind>>> = {
  m01: { burrow: 'attack' }, m02: { notary: 'defend' }, m03: { knight: 'attack', palace: 'attack' }, m04: {}, m05: { seals: 'defend' }, m06: {}, m07: { boar: 'attack' }, m08: { towers: 'attack' },
  m09: { grab: 'defend', bring: 'defend' }, m10: {}, m11: { wells: 'attack' }, m12: { boss: 'attack' },
  m13: { cases: 'attack' }, m14: { palace: 'attack' }, m15: { rature: 'defend', redraw: 'defend' }, m16: { titans: 'attack' }, m17: { letters: 'defend' }, m18: { forge: 'defend' }, m19: { palaces: 'attack' }, m20: { boss: 'attack' },
};
/** Missions où l'on n'envoie personne se promener : le conseiller retire les primes d'exploration de l'IA. */
const FOCUS: ReadonlySet<ScenarioId> = new Set(['m02', 'm09', 'm13', 'm14', 'm15', 'm16', 'm17', 'm18', 'm19', 'm20']);
/** Courses : les héros d'abord, l'économie ensuite. */
const RUSH: ReadonlySet<ScenarioId> = new Set(['m05', 'm06']);
/** Missions où l'on tient des lieux successifs. */
const HOLDS: ReadonlySet<ScenarioId> = new Set(['m05', 'm09', 'm17']);
export interface Report {
  id: ScenarioId; level: BotLevel; difficulty: CampaignDifficulty; seed: number;
  won: boolean; ticks: number;
  /** Objectifs secondaires réussis. */
  bonus: string[];
  /** Dialogues entendus et objectifs changés, avec leur tick. */
  log: [number, string][];
  /** Objectif principal qui a coulé la mission, ou 'palace'. */
  cause: string;
  ms: number;
}

export function advise(sim: ISim, level: BotLevel): Command[] {
  const sc = sim.state.scenario!, p = sim.player(0), k = SKILL[level], out: Command[] = [];
  if (!p.alive || sim.state.tick % k.every !== 0) return out;
  for (const item of p.relics) {
    const best = sim.state.units.filter((u) => u.owner === 0 && u.hero && !u.hero.item).sort((a, b) => strength(b) - strength(a) || a.id - b.id)[0];
    if (best) out.push({ t: 'giveItem', item, hero: best.id });
  }
  if (FOCUS.has(sc.id) && level > 0) for (const f of sim.state.flags) if (f.owner === 0 && f.kind === 'explore') out.push({ t: 'flagRemove', id: f.id });
  // Une garde payée là où il n'y a plus rien à garder : on reprend l'or.
  const spots = sc.objectives.filter((o) => o.status === 'active' && o.x >= 0);
  for (const f of sim.state.flags) if (f.owner === 0 && f.kind === 'defend' && f.target === 0 && HOLDS.has(sc.id) && !spots.some((o) => Math.abs(o.x - f.x) + Math.abs(o.y - f.y) < 5)) out.push({ t: 'flagRemove', id: f.id });
  if (RUSH.has(sc.id) && level > 1 && sim.state.tick < 6000) enlist(sim, out, 6);
  if (sc.id === 'm06') chase(sim, k, out);
  if (sc.id === 'm07') claim(sim, level, out);
  if (sc.id === 'm18') rampart(sim, level, out);
  if (sc.id === 'm19' && level > 2) spare(sim, out);
  for (const o of sc.objectives) {
    const kind = PLAN[sc.id]![o.id];
    // Payer une garde à un notaire qui n'est pas encore parti, c'est jeter l'or par la fenêtre.
    if ((o.id === 'notary' || o.id === 'rature') && sc.vars['at.depart'] === undefined) continue;
    // Voler la Plume ou tarir un Encrier avec quatre débutants, c'est les perdre pour rien.
    if ((((o.id === 'grab' || o.id === 'bring') && !sim.unit(o.target)) || o.id === 'wells' || o.id === 'cases' || (o.id === 'letters' && !sim.unit(o.target))) && !strong(sim, o, out)) continue;
    // Le Pâté se prend au pied d'un palais, avec ses tours et ses alliés, jamais en rase campagne ni à trois.
    if (o.id === 'titans' && !sim.unit(o.target)) continue;
    if (o.id === 'forge' && sim.state.tick - (sim.building(o.target)?.hurtAt ?? -999) > 50) continue;
    // Une prime n'attire que quatre gardes : le plus vif en pose une seconde là où Rature dessine.
    if (o.id === 'redraw' && (level < 3 || !drawing(sim, o))) continue;
    if ((o.id === 'boss' || o.id === 'titans') && !cornered(sim, o, out)) continue;
    if ((o.id === 'palace' || o.id === 'palaces') && !ready(sim, o, out)) continue;
    if (kind && o.status === 'active' && o.x >= 0) bid(sim, o, kind, k, out);
  }
  return out;
}
/** Concours : une prime sur la tanière connue la plus proche, dès que la précédente est tombée. */
function chase(sim: ISim, k: { share: number; top: number }, out: Command[]): void {
  const p = sim.player(0), h = sim.building(p.palace)!, gold = Math.min(k.top, 150, Math.floor((p.gold * k.share) / 50) * 50);
  if (gold < 50 || sim.state.units.filter((u) => u.owner === 0 && u.hero).length < 3 || sim.state.flags.some((f) => f.owner === 0 && f.kind === 'attack')) return;
  const far = (b: { x: number; y: number }): number => (b.x - h.x) ** 2 + (b.y - h.y) ** 2;
  const lair = sim.state.buildings.filter((b) => b.type.startsWith('lair_') && sim.visibility(p.team)[b.y * sim.map.w + b.x]! > 0).sort((a, b) => far(a) - far(b) || a.id - b.id)[0];
  if (lair) out.push({ t: 'flag', kind: 'attack', x: lair.x, y: lair.y, target: lair.id, gold });
}
function enlist(sim: ISim, out: Command[], n: number): void {
  if (sim.state.units.filter((u) => u.owner === 0 && u.hero).length >= n) return;
  const hall = sim.state.buildings.find((b) => b.owner === 0 && b.queue.length === 0 && sim.canRecruit(0, b.id).ok);
  if (hall) out.push({ t: 'recruit', id: hall.id });
}
/** Trois comptoirs demandés, trois comptoirs bâtis : au plus près d'abord. */
function claim(sim: ISim, level: BotLevel, out: Command[]): void {
  const h = sim.building(sim.player(0).palace)!, far = (d: { x: number; y: number }): number => (d.x - h.x) ** 2 + (d.y - h.y) ** 2;
  if (level === 0 || !sim.canBuild(0, 'dwarf_post').ok || sim.state.buildings.filter((b) => b.owner === 0 && b.type === 'dwarf_post').length >= (level > 1 ? 4 : 3)) return;
  const d = [...sim.map.deposits].sort((a, b) => far(a) - far(b)).find((o) => sim.canPlace(0, 'dwarf_post', o.x, o.y).ok);
  if (d) out.push({ t: 'build', type: 'dwarf_post', x: d.x, y: d.y });
}
const statusOf = (sim: ISim, goal: string): string | undefined => sim.state.scenario!.objectives.find((o) => o.id === goal)?.status;
/** Personne ne revient : le joueur vif n'envoie pas de recrue fragile mourir pour de bon. */
function spare(sim: ISim, out: Command[]): void {
  for (const b of sim.state.buildings) if (b.owner === 0) b.queue.forEach((q, index) => { if (q.kind === 'recruit' && (q.what === 'undead_banshee' || q.what === 'undead_ghoul')) out.push({ t: 'cancel', id: b.id, index }); });
}
/** Rature est-elle arrivée au lieu qu'elle doit retracer ? */
function drawing(sim: ISim, o: ObjectiveState): boolean {
  const u = sim.unit(sim.state.scenario!.actors['rature']!);
  return u !== undefined && Math.abs(u.x - o.x) + Math.abs(u.y - o.y) < 6;
}
/** Tenir un barrage, c'est bâtir des tours : autour du monument, puis du palais, plus ou moins selon le coup d'œil. */
function rampart(sim: ISim, level: BotLevel, out: Command[]): void {
  const mine = sim.state.buildings.filter((b) => b.owner === 0), n = mine.filter((b) => b.type === 'dwarf_tower').length;
  if (n >= [0, 3, 4, 7, 7][level]! || (level > 1 && statusOf(sim, 'titan') === 'active') || mine.some((b) => b.type === 'dwarf_tower' && b.progress < 1) || !sim.canBuild(0, 'dwarf_tower').ok) return;
  const forge = sim.building(sim.state.scenario!.actors['forge']!), h = sim.building(sim.player(0).palace)!, c = n % 3 === 0 && forge ? forge : h;
  for (let r = 4; r < 12; r++) for (let i = 0; i < 16; i++) {
    const [dx, dy] = [[1, 0], [0.7, -0.7], [-0.7, -0.7], [-1, 0], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0, 1]][(i + n) % 8]!, x = Math.round(c.x + 1 + dx! * r + (i >> 3)), y = Math.round(c.y + 1 + dy! * r);
    if (sim.canPlace(0, 'dwarf_tower', x, y).ok) { out.push({ t: 'build', type: 'dwarf_tower', x, y }); return; }
  }
}
/** Assez de monde en état ? Sinon on retire la prime, et on attend que la troupe se refasse. */
function strong(sim: ISim, o: ObjectiveState, out: Command[]): boolean {
  const band = sim.state.units.filter((u) => u.owner === 0 && u.hero && u.hp > u.maxHp * 0.6).length;
  const f = sim.state.flags.find((x) => x.owner === 0 && (o.target ? x.target === o.target : x.kind === 'defend' && Math.abs(x.x - o.x) + Math.abs(x.y - o.y) < 5));
  if (f && band < 3) out.push({ t: 'flagRemove', id: f.id });
  return f ? band >= 3 : band >= 7 || (band >= 4 && sim.state.tick >= 4800);
}
function cornered(sim: ISim, o: ObjectiveState, out: Command[]): boolean {
  const u = sim.unit(o.target), f = sim.state.flags.find((x) => x.owner === 0 && x.target === o.target), band = sim.state.units.filter((h) => h.owner === 0 && h.hero && h.hp > h.maxHp * 0.6).length;
  if (f && band < 2) out.push({ t: 'flagRemove', id: f.id });
  const near = !u || sim.state.players.some((p) => { const b = p.alive && sim.isAlly(0, p.slot) ? sim.building(p.palace) : undefined; return b !== undefined && Math.max(Math.abs(b.x + 2 - u.x), Math.abs(b.y + 2 - u.y)) < 13; });
  return near && (f ? band >= 2 : band >= 4);
}
/** On n'assiège un palais qu'en force, et on rappelle tout le monde quand le siège tourne mal. */
function ready(sim: ISim, o: ObjectiveState, out: Command[]): boolean {
  const foe = sim.building(o.target)?.owner ?? -1, f = sim.state.flags.find((x) => x.owner === 0 && x.target === o.target);
  if (foe < 0) return false;
  const odds = sim.power(0) / Math.max(1, sim.power(foe)), band = sim.state.units.filter((u) => u.owner === 0 && u.hero && u.hp > u.maxHp * 0.5).length;
  if (f && (odds < 0.8 || band < 3)) out.push({ t: 'flagRemove', id: f.id });
  return !f && band >= 5 && odds > 1.2;
}
function bid(sim: ISim, o: ObjectiveState, kind: FlagKind, k: { share: number; top: number }, out: Command[]): void {
  // Une garde se paie goutte à goutte : une petite prime suffit, une grosse dort.
  const u = sim.unit(o.target), b = u ? undefined : sim.building(o.target), top = kind === 'defend' && !u ? Math.min(200, k.top) : k.top;
  const p = sim.player(0), gold = Math.min(top, Math.floor((p.gold * k.share) / 50) * 50);
  if (gold < 50) return;
  // Un autel ou une vitrine se garde, il ne se vise pas ; un allié aussi, mais on le suit.
  const target = kind === 'attack' || u ? o.target : 0, x = u?.x ?? (b ? b.x + sim.buildingDef(b).size / 2 : o.x), y = u?.y ?? (b ? b.y + sim.buildingDef(b).size / 2 : o.y);
  const old = sim.state.flags.find((f) => f.owner === 0 && f.kind === kind && (target ? f.target === target : Math.abs(f.x - x) + Math.abs(f.y - y) < 4));
  if (old) {
    const fans = sim.state.units.filter((h) => h.owner === 0 && h.target === old.id).length;
    // Une garde fond goutte à goutte : on la recharge avant que Rature se retrouve seule.
    if (sim.state.scenario!.id === 'm15' && old.gold < k.top / 3) out.push({ t: 'flagAdd', id: old.id, gold: Math.min(100, gold) });
    else if (fans === 0 && sim.state.tick - old.bornAt > 150 && old.gold < top * 1.7) out.push({ t: 'flagAdd', id: old.id, gold: 50 });
    return;
  }
  const order: Extract<Command, { t: 'flag' }> = { t: 'flag', kind, x, y, target, gold };
  if (sim.canFlag(0, order).ok) out.push(order);
}
/** m16 : son propre colosse gagne le bal. Le joueur vif met de côté le prix du sommet, sauf quand sa ville brûle. */
function aspire(sim: ISim, level: BotLevel): Command[] {
  const p = sim.player(0), { tick } = sim.state;
  if (!p.alive || tick % 20 !== 0) return [];
  const crown = DOCTRINES_BY_RACE[p.race].filter((d) => d.row === 3), top = crown.find((d) => sim.canEdict(0, d.id).ok), had = crown.some((d) => p.doctrines.includes(d.id) || p.edict?.id === d.id);
  if (top) return [{ t: 'edict', id: top.id }];
  const calm = !sim.state.buildings.some((b) => b.owner === 0 && tick - b.hurtAt < 150), save = !had && calm && tick >= 2700 && p.edict === null;
  return save === (p.bot !== null) ? [{ t: 'setBot', bot: save ? null : { level, temperament: 'balanced' } }] : [];
}
/** m07 : passé la mi-temps, un joueur qui veut 5 000 or cesse de dépenser. */
function thrift(sim: ISim, level: BotLevel): Command[] {
  if (sim.state.scenario!.id === 'm16') return level > 2 ? aspire(sim, level) : [];
  if (sim.state.scenario!.id !== 'm07' || sim.state.tick % 50 !== 0) return [];
  const posts = sim.state.scenario!.objectives.find((o) => o.id === 'posts')!.have, save = posts >= 3 && sim.state.tick >= [99999, 7200, 5400, 4800, 4800][level]!;
  const on = sim.player(0).bot !== null;
  return save === on ? [{ t: 'setBot', bot: save ? null : { level, temperament: 'balanced' } }] : [];
}

export function play(id: ScenarioId, level: BotLevel, seed: number, o: { difficulty?: CampaignDifficulty; relic?: ItemId | null; minutes?: number; each?: (s: ISim) => void } = {}): Report {
  const difficulty = o.difficulty ?? 'normal', sim = createSim(scenarioMatch({ id, difficulty, relic: o.relic ?? null }, 'Essai', seed));
  const log: Report['log'] = [], t0 = performance.now(), max = (o.minutes ?? 40) * 600;
  let palace = false;
  const mine = (list: Command[]): PlayerCommand[] => list.map((cmd) => ({ slot: 0, cmd }));
  sim.step(mine([{ t: 'setBot', bot: { level, temperament: 'balanced' } }]));
  const listen = (): void => {
    for (const e of sim.drainEvents()) {
      if (e.t === 'dialog') log.push([sim.state.tick, e.key.slice(4)]);
      else if (e.t === 'objective') log.push([sim.state.tick, `${e.id}=${e.status}`]);
      else if (e.t === 'buildingDestroyed' && e.type === 'lair_inkwell') log.push([sim.state.tick, `encrier×${e.killer}`]);
      else if (e.t === 'eliminated') { log.push([sim.state.tick, `chute${e.slot}`]); if (e.slot === 0) palace = true; }
    }
  };
  while (sim.state.winner === -1 && sim.state.tick < max) {
    listen();
    o.each?.(sim);
    sim.step(mine([...advise(sim, level), ...thrift(sim, level)]));
  }
  listen();
  const goals = sim.state.scenario!.objectives, sunk = goals.find((g) => g.main && g.status === 'failed');
  return {
    id, level, difficulty, seed, won: sim.state.winner === 0, ticks: sim.state.tick, bonus: goals.filter((g) => !g.main && g.status === 'done').map((g) => g.id), log,
    cause: sim.state.winner === 0 ? '' : palace ? 'palace' : sunk?.id ?? 'inachevée', ms: performance.now() - t0,
  };
}
