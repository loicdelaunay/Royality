/**
 * Tournois IA contre IA, sans affichage, répartis sur les cœurs.
 *
 *   npm run balance                                 matrice des races, niveau Normal
 *   npm run balance -- --mode level                 chaque niveau contre le précédent (--level 3 : seulement Difficile contre Normal)
 *   npm run balance -- --mode mood                  tempéraments entre eux
 *   npm run balance -- --mode heroes --race elf     une seule classe de héros, ou toutes sauf une, contre l'armée variée
 *   npm run balance -- --mode teams                 grandes parties à 4 et 6 royaumes, en équipes ou non
 *   npm run balance -- --mode gifts --what items    un objet (alone : à un seul camp ; summits ; choices : édits « a » contre « b ») offert à chaque royaume à la même minute : lequel fait gagner ?
 *   npm run balance -- --mode watch --races human,elf --map oasis --seed 7   raconte une partie minute par minute
 *
 * Options : --games N (parties en tout), --level 0..4, --jobs N, --seed N, --minutes N (plafond), --map id|small|medium|large, --json fichier.
 */
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { recall } from '../src/bot/memory.ts';
import { BUILDINGS, DOCTRINES, DOCTRINES_BY_RACE, HEROES_BY_RACE, ITEMS, ITEM_IDS, RESEARCH, RULES, UNITS } from '../src/sim/content/index.ts';
import { createSim } from '../src/sim/sim.ts';
import { proclaim } from '../src/sim/systems/legends.ts';
import type { World } from '../src/sim/systems/world.ts';
import { strength } from '../src/sim/systems/stats.ts';
import { BIOMES, RACES, type BotLevel, type BotTemperament, type MapSize, type MapSpec, type MatchConfig, type RaceId, type Slot } from '../src/sim/types.ts';

// ───────────── Une partie ─────────────
interface Seat { race: RaceId; level: BotLevel; mood: BotTemperament; start: number; team: number; /** 0..3 = cette seule classe, 4..7 = toutes sauf elle, -1 = armée variée. */ mono: number;
  /** Mode « gifts » : objet offert au trésor à 8 min, édit de rang 2 proclamé à 10 min, ou sommet à 14 min. */ gift?: string }
interface Job { n: number; seed: number; map: MapSpec; seats: Seat[]; minutes: number }
type Cause = 'siège' | 'monstres' | 'mort subite' | 'nul' | 'inachevée';
interface SeatResult { gold: number; heroes: number; lost: number; kills: number; razed: number; level: number; spells: number; flags: number;
  /** Bâtiments posés, et minute de la première prime sur un bâtiment ennemi (NaN si jamais). */
  towers: number; posts: number; all: number; war: number;
  types: Record<string, { made: number; kills: number; levels: number; end: number }> }
/** Ce que chaque royaume avait gagné d'or quand l'événement est arrivé : on ne compare que des royaumes de même richesse. */
interface Mark { slot: Slot; id: string; at: number; gold: number[]; /** Objets : genre d'objectif disputé, ou de quête personnelle. */ from?: string }
interface Result { n: number; winner: number; ticks: number; cause: Cause; ms: number; seats: SeatResult[];
  edicts: Mark[]; items: Mark[];
  /** Colosses réveillés, dans l'ordre, et colosses tombés. */
  titans: Mark[]; fallen: number;
  /** Leçons apprises par palier, minute de chacune, maîtrises choisies, et places de guilde à la fin. */
  lessons: { tier: number; at: number }[]; mastered: number;
  /** Édits que chaque royaume a pu proclamer à un moment ou un autre. */
  open: string[][];
  /** Objectifs disputés : apparus, réussis par un royaume. */
  quests: [number, number] }

const configOf = (j: Job): MatchConfig => ({
  seed: j.seed, map: j.map,
  players: j.seats.map((s, i) => ({ slot: i, name: `IA ${i + 1}`, race: s.race, color: i, team: s.team, start: s.start, bot: { level: s.level, temperament: s.mood } })),
  options: { startGold: 1500, monsters: 'normal', fog: true },
});

/** Mode « gifts » : même cadeau, même minute, des deux côtés. */
function give(s: ReturnType<typeof createSim>, j: Job): void {
  const { tick } = s.state;
  if (tick !== 4800 && tick !== 6000 && tick !== 8400) return;
  j.seats.forEach(({ gift }, i) => {
    const p = s.state.players[i]!;
    if (!gift || !p.alive || tick !== (ITEMS[gift] ? 4800 : DOCTRINES[gift]!.row === 3 ? 8400 : 6000)) return;
    if (ITEMS[gift]) { if (!s.state.itemsSeen.includes(gift)) { s.state.itemsSeen.push(gift); p.relics.push(gift); } } else proclaim((s as unknown as { w: World }).w, i, gift);
  });
}
function play(j: Job, minute?: (s: ReturnType<typeof createSim>) => void): Result {
  const s = createSim(configOf(j)), t0 = performance.now();
  j.seats.forEach((seat, i) => { if (seat.mono >= 0) recall(s.state.players[i]!).only = seat.mono < 4 ? `guild${seat.mono + 1}` : `!guild${seat.mono - 3}`; });
  /** Dernier état connu de chaque héros : un royaume rasé emporte ses morts, on ne pourrait plus les compter à la fin. */
  const heroes = new Map<number, { slot: Slot; type: string; kills: number; level: number }>();
  /** Le dernier royaume tombé l'a-t-il été sous les griffes des monstres ? */
  let beasts = false;
  let fallen = 0, mastered = 0;
  const lessons: Result['lessons'] = [], seen = new Set<string>();
  const titans: Mark[] = [], edicts: Mark[] = [], items: Mark[] = [], open = j.seats.map(() => new Set<string>()), quests: [number, number] = [0, 0];
  const vows = new Map<string, string>();
  const mark = (slot: Slot, id: string): Mark => ({ slot, id, at: s.state.tick, gold: s.state.players.map((p) => p.stats.goldEarned) });
  const built = j.seats.map(() => ({ towers: 0, posts: 0, all: 0, war: NaN }));
  while (s.state.winner === -1 && s.state.tick < j.minutes * 600) {
    s.step([]);
    give(s, j);
    if (s.state.tick % 10 === 5) { for (const p of s.state.players) if (p.royalQuest) vows.set(p.royalQuest.item, p.royalQuest.kind); for (const q of s.state.quests) vows.set(q.item, q.kind); }
    for (const e of s.drainEvents()) {
      if (e.t === 'edictDone') edicts.push(mark(e.slot, e.id));
      else if ((e.t === 'itemGained' || e.t === 'itemGiven') && !items.some((m) => m.id === e.item)) items.push({ ...mark(e.slot, e.item), from: vows.get(e.item) ?? '' });
      else if (e.t === 'alert' && e.kind === 'titanRisen' && e.slot === 0) { const u = s.state.units.filter((o) => UNITS[o.type]!.titan).at(-1); if (u) titans.push(mark(u.owner, u.type)); }
      else if (e.t === 'unitDied' && UNITS[e.type]?.titan) fallen++;
      else if (e.t === 'mastered') mastered++;
      else if (e.t === 'questStarted') quests[0]++;
      else if (e.t === 'questEnded' && e.slot >= 0) quests[1]++;
      if (e.t === 'eliminated') beasts = e.by < 0 && s.state.tick < RULES.suddenDeathTick;
      else if (e.t === 'buildingPlaced') { const role = BUILDINGS[e.type]!.role, b = built[e.owner]!; if (BUILDINGS[e.type]!.playerBuilt) b.all++; if (role === 'tower') b.towers++; else if (role === 'post') b.posts++; }
      else if (e.t === 'flagPlaced' && Number.isNaN(built[e.slot]!.war)) { const f = s.flag(e.id); if (f?.kind === 'attack' && (s.building(f.target)?.owner ?? -1) >= 0) built[e.slot]!.war = s.state.tick / 600; }
    }
    if (s.state.tick % 20 === 0) for (const p of s.state.players) for (const id of p.research) if (RESEARCH[id]!.unit && !seen.has(`${p.slot}${id}`)) { seen.add(`${p.slot}${id}`); lessons.push({ tier: RESEARCH[id]!.level, at: s.state.tick }); }
    if (s.state.tick % 20 === 0) for (const u of s.state.units) if (u.hero) heroes.set(u.id, { slot: u.owner, type: u.type, kills: u.hero.kills, level: u.hero.level });
    if (s.state.tick % 20 === 0) for (const p of s.state.players) if (p.alive) for (const d of DOCTRINES_BY_RACE[p.race]) if (!open[p.slot]!.has(d.id)) { const v = s.canEdict(p.slot, d.id); if (v.ok || v.reason === 'gold' || v.reason === 'queueFull') open[p.slot]!.add(d.id); }
    if (minute && s.state.tick % 600 === 0) minute(s);
  }
  const { winner, tick } = s.state;
  const types: SeatResult['types'][] = j.seats.map(() => ({}));
  for (const [id, h] of heroes) {
    const e = (types[h.slot]![h.type] ??= { made: 0, kills: 0, levels: 0, end: 0 });
    e.made++; e.kills += h.kills; e.levels += h.level;
    if (s.unit(id)) e.end++;
  }
  const cause: Cause = winner === -1 ? 'inachevée' : winner === -2 ? 'nul' : tick >= RULES.suddenDeathTick ? 'mort subite' : beasts ? 'monstres' : 'siège';
  return {
    n: j.n, winner, ticks: tick, cause, ms: performance.now() - t0, edicts, items, titans, fallen, lessons, mastered, open: open.map((o) => [...o]), quests,
    seats: s.state.players.map((p) => {
      const hs = [...heroes.values()].filter((h) => h.slot === p.slot);
      return {
        gold: p.stats.goldEarned, heroes: p.stats.heroesRecruited, lost: p.stats.heroesLost, kills: p.stats.unitsKilled, razed: p.stats.buildingsRazed,
        level: hs.reduce((a, h) => a + h.level, 0) / Math.max(1, hs.length), spells: p.stats.spellsCast, flags: p.stats.flagsPaid, ...built[p.slot]!, types: types[p.slot]!,
      };
    }),
  };
}

// ───────────── Tirage des parties ─────────────
/** Cartes de duel : [carte, départs]. Les cartes à 3 et 4 départs sont jouées à deux pour varier distances et décors. */
function duelMaps(pick: string | undefined): { map: MapSpec; starts: [number, number] }[] {
  const random = (size: MapSize, i: number): { map: MapSpec; starts: [number, number] } => ({ map: { kind: 'random', seed: 1000 + i * 37, biome: BIOMES[i % 4]!, size, players: 2 }, starts: [0, 1] });
  const all: { id: string; map: MapSpec; starts: [number, number] }[] = [
    { id: 'two_fords', map: { kind: 'fixed', id: 'two_fords' }, starts: [0, 1] },
    { id: 'small', ...random('small', 0) }, { id: 'medium', ...random('medium', 1) },
    { id: 'three_passes', map: { kind: 'fixed', id: 'three_passes' }, starts: [0, 1] },
    { id: 'small', ...random('small', 2) }, { id: 'causeways', map: { kind: 'fixed', id: 'causeways' }, starts: [0, 1] },
    { id: 'small', ...random('small', 3) }, { id: 'medium', ...random('medium', 4) },
    { id: 'oasis', map: { kind: 'fixed', id: 'oasis' }, starts: [0, 1] }, { id: 'small', ...random('small', 5) },
    { id: 'medium', ...random('medium', 6) }, { id: 'small', ...random('small', 7) },
  ];
  if (pick === 'large') return [0, 1, 2, 3].map((i) => random('large', i));
  const some = pick ? all.filter((m) => m.id === pick) : all;
  if (some.length === 0) throw new Error(`carte de duel inconnue : ${pick}`);
  return some;
}
interface Duel { a: Omit<Seat, 'start' | 'team'>; b: Omit<Seat, 'start' | 'team'> }
/** Chaque affiche est jouée des deux côtés de la même carte avec la même graine. */
function schedule(duels: Duel[], games: number, o: Options): Job[] {
  const maps = duelMaps(o.map), jobs: Job[] = [];
  for (let i = 0; jobs.length < games; i++) {
    const d = duels[i % duels.length]!, round = Math.floor(i / duels.length), m = maps[(round + i * 5) % maps.length]!, seed = o.seed + i * 101;
    const map: MapSpec = m.map.kind === 'random' ? { ...m.map, seed: m.map.seed + round * 13 } : m.map;
    for (const [x, y] of [m.starts, [m.starts[1], m.starts[0]] as const]) jobs.push({ n: jobs.length, seed, map, minutes: o.minutes, seats: [{ ...d.a, start: x, team: 0 }, { ...d.b, start: y, team: 1 }] });
  }
  return jobs;
}

// ───────────── Répartition ─────────────
async function runAll(jobs: Job[], threads: number): Promise<Result[]> {
  const { build } = await import('esbuild');
  const dir = mkdtempSync(join(tmpdir(), 'royality-balance-')), file = join(dir, 'worker.mjs');
  await build({ entryPoints: [fileURLToPath(import.meta.url)], bundle: true, platform: 'node', format: 'esm', target: 'node22', outfile: file, external: ['esbuild'], logLevel: 'error' });
  const results: Result[] = [];
  let next = 0;
  const t0 = Date.now();
  try {
    await Promise.all(Array.from({ length: Math.min(threads, jobs.length) }, () => new Promise<void>((ok, fail) => {
      const w = new Worker(file, { workerData: 'balance' });
      const feed = (): void => { const j = jobs[next++]; if (j) w.postMessage(j); else void w.terminate().then(() => ok()); };
      w.on('message', (r: Result) => {
        results.push(r);
        if (process.stderr.isTTY || results.length % 20 === 0) process.stderr.write(`\r${results.length}/${jobs.length} parties, ${Math.round((Date.now() - t0) / 1000)} s `);
        feed();
      });
      w.on('error', fail);
      feed();
    })));
  } finally { rmSync(dir, { recursive: true, force: true }); }
  process.stderr.write('\n');
  return results.sort((a, b) => a.n - b.n);
}

// ───────────── Rapports ─────────────
const median = (v: number[]): number => { const s = [...v].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)]! : 0; };
const mean = (v: number[]): number => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length);
const pct = (a: number, n: number): string => (n ? `${Math.round((a * 100) / n)} %` : '—');
const mins = (t: number): string => (t / 600).toFixed(1);
/** Intervalle de confiance à 95 % sur une proportion, en points. */
const margin = (a: number, n: number): string => `±${Math.round(196 * Math.sqrt(((a / n) * (1 - a / n)) / n))}`;

function summary(rs: Result[]): void {
  const t = rs.map((r) => r.ticks), by = (c: Cause): number => rs.filter((r) => r.cause === c).length;
  const q = [...t].sort((a, b) => a - b), at = (f: number): string => mins(q[Math.floor((q.length - 1) * f)]!);
  console.log(`\n${rs.length} parties — durée médiane ${mins(median(t))} min (10 % : ${at(0.1)}, 90 % : ${at(0.9)}, max ${at(1)})`);
  console.log(`fin : siège ${pct(by('siège'), rs.length)}, monstres ${pct(by('monstres'), rs.length)}, mort subite ${pct(by('mort subite'), rs.length)}, nul ${pct(by('nul'), rs.length)}, inachevée ${pct(by('inachevée'), rs.length)}`);
  console.log(`calcul : ${(rs.reduce((a, r) => a + r.ms, 0) / rs.reduce((a, r) => a + r.ticks, 0)).toFixed(3)} ms par tick, tout compris`);
}
interface Line { label: string; pick: (j: Job, i: number) => boolean }
function table(title: string, jobs: Job[], rs: Result[], lines: Line[]): void {
  console.log(`\n${title}`);
  console.log('                       victoires        or/min  héros recrutés/perdus  niv.  tués  rasés  sorts  primes');
  for (const l of lines) {
    let n = 0, won = 0;
    const s: SeatResult[] = [], gpm: number[] = [];
    rs.forEach((r, k) => r.seats.forEach((o, i) => {
      if (!l.pick(jobs[k]!, i)) return;
      n++; if (r.winner === jobs[k]!.seats[i]!.team) won++;
      s.push(o); gpm.push(o.gold / (r.ticks / 600));
    }));
    if (!n) continue;
    const m = (f: (o: SeatResult) => number): string => mean(s.map(f)).toFixed(0).padStart(5);
    console.log(`${l.label.padEnd(20)} ${pct(won, n).padStart(6)} ${margin(won, n).padStart(4)} (${String(n).padStart(3)})  ${mean(gpm).toFixed(0).padStart(5)}   ${m((o) => o.heroes)} / ${m((o) => o.lost)}      ${mean(s.map((o) => o.level)).toFixed(1).padStart(5)} ${m((o) => o.kills)}  ${m((o) => o.razed)}  ${m((o) => o.spells)}   ${m((o) => o.flags)}`);
  }
}
function matrix(title: string, jobs: Job[], rs: Result[], keys: string[], key: (s: Seat) => string): void {
  console.log(`\n${title} (ligne bat colonne)\n${''.padEnd(12)}${keys.map((k) => k.padStart(14)).join('')}`);
  for (const a of keys) {
    const cells = keys.map((b) => {
      let n = 0, won = 0, t = 0;
      rs.forEach((r, k) => {
        const [x, y] = jobs[k]!.seats as [Seat, Seat];
        for (const [p, q] of [[x, y], [y, x]] as const) if (key(p) === a && key(q) === b && (a !== b || p === x)) { n++; t += r.ticks; if (r.winner === p.team) won++; }
      });
      return (n ? `${pct(won, n)} ${mins(t / n)}m` : '—').padStart(14);
    });
    console.log(a.padEnd(12) + cells.join(''));
  }
}
function heroTable(jobs: Job[], rs: Result[]): void {
  console.log('\nclasses : engagés par partie, victimes par héros, niveau moyen, encore debout');
  for (const race of RACES) {
    for (const type of HEROES_BY_RACE[race]) {
      let made = 0, kills = 0, levels = 0, end = 0, n = 0, all = 0;
      rs.forEach((r, k) => r.seats.forEach((o, i) => { if (jobs[k]!.seats[i]!.race !== race) return; n++; const e = o.types[type]; if (e) { made += e.made; kills += e.kills; levels += e.levels; end += e.end; } for (const v of Object.values(o.types)) all += v.made; }));
      if (n && made) console.log(`  ${type.padEnd(20)} ${(made / n).toFixed(1).padStart(5)}  (${pct(made, all).padStart(4)})  ${(kills / made).toFixed(1).padStart(5)}  ${(levels / made).toFixed(1).padStart(4)}  ${pct(end, made).padStart(5)}`);
    }
  }
}

/** Or par minute habituel de chaque race dans ce tournoi : les elfes gagnent moins et n'en ont pas besoin de plus. */
const usual = new Map<RaceId, number>();
/** Victoires des royaumes marqués ; `even` = seulement quand l'or gagné jusque-là était comparable, à 25 % près, compte tenu de la race. */
function wins(jobs: Job[], rs: Result[], pick: (r: Result) => Mark[], even: boolean): [number, number] {
  let n = 0, won = 0;
  for (const r of rs) for (const m of pick(r)) {
    const rate = (i: number): number => usual.get(jobs[r.n]!.seats[i]!.race) ?? 1;
    const team = (i: number): number => jobs[r.n]!.seats[i]!.team, foe = Math.max(...m.gold.map((g, i) => (team(i) !== team(m.slot) ? g / rate(i) : 0))), k = m.gold[m.slot]! / rate(m.slot) / Math.max(0.01, foe);
    if (even && (k < 0.8 || k > 1.25)) continue;
    n++; if (r.winner === team(m.slot)) won++;
  }
  return [won, n];
}
function legendTable(jobs: Job[], rs: Result[]): void {
  for (const race of RACES) usual.set(race, mean(rs.flatMap((r) => r.seats.filter((_, i) => jobs[r.n]!.seats[i]!.race === race).map((s) => s.gold / r.ticks))));
  const show = ([won, n]: [number, number]): string => (n ? `${pct(won, n).padStart(5)} ${margin(won, n).padStart(4)} (${String(n).padStart(3)})` : '—'.padStart(16));
  const seats = rs.flatMap((r) => r.seats.map((_, i) => ({ r, i }))), first = (r: Result): Mark[] => r.items.slice(0, 1);
  console.log(`\nlégendes : ${mean(rs.map((r) => r.items.length)).toFixed(1)} objets par partie (${pct(rs.filter((r) => r.items.length >= 2 && r.items.length <= 4).length, rs.length)} des parties entre 2 et 4), objectifs disputés gagnés ${rs.reduce((a, r) => a + r.quests[1], 0)}/${rs.reduce((a, r) => a + r.quests[0], 0)}, ${mean(seats.map(({ r, i }) => r.edicts.filter((m) => m.slot === i).length)).toFixed(1)} édits par royaume`);
  console.log(`premier objet : ${show(wins(jobs, rs, first, false))}, à or comparable ${show(wins(jobs, rs, first, true))}, vers ${mins(median(rs.flatMap((r) => first(r).map((m) => m.at))))} min`);
  const taught = rs.flatMap((r) => r.lessons), realms = rs.reduce((n, r) => n + r.seats.length, 0);
  console.log(`leçons par royaume : ${[1, 2, 3].map((k) => { const l = taught.filter((x) => x.tier === k); return `palier ${k} ${(l.length / realms).toFixed(1)} (vers ${mins(median(l.map((x) => x.at)))} min)`; }).join(', ')} ; ${(rs.reduce((n, r) => n + r.mastered, 0) / rs.length).toFixed(1)} maîtrises par partie`);
  const woke = (r: Result): Mark[] => r.titans.slice(0, 1);
  console.log(`premier colosse : ${show(wins(jobs, rs, woke, false))}, à or comparable ${show(wins(jobs, rs, woke, true))}, vers ${mins(median(rs.flatMap((r) => woke(r).map((m) => m.at))))} min ; ${pct(rs.filter((r) => r.titans.length > 0).length, rs.length)} des parties, ${rs.reduce((n, r) => n + r.titans.length, 0)} réveillés, ${rs.reduce((n, r) => n + r.fallen, 0)} tombés`);
  console.log(`premier sommet : ${show(wins(jobs, rs, (r) => r.edicts.filter((m) => DOCTRINES[m.id]!.row === 3).slice(0, 1), false))}, à or comparable ${show(wins(jobs, rs, (r) => r.edicts.filter((m) => DOCTRINES[m.id]!.row === 3).slice(0, 1), true))}`);
  console.log('origine               victoires          à or comparable');
  for (const k of ['altar', 'beast', 'chest', 'slay', 'raze', 'mentor', 'wealth', 'posts', 'bounties']) console.log(`  ${k.padEnd(18)} ${show(wins(jobs, rs, (r) => r.items.filter((m) => m.from === k), false))} ${show(wins(jobs, rs, (r) => r.items.filter((m) => m.from === k), true))}`);
  console.log('objet                 victoires          à or comparable');
  for (const id of ITEM_IDS) console.log(`  ${id.padEnd(18)} ${show(wins(jobs, rs, (r) => r.items.filter((m) => m.id === id), false))} ${show(wins(jobs, rs, (r) => r.items.filter((m) => m.id === id), true))}`);
  console.log('édit                  pris / accessible     minute  victoires          à or comparable');
  for (const d of Object.values(DOCTRINES)) {
    const could = seats.filter(({ r, i }) => r.open[i]!.includes(d.id)), did = (r: Result): Mark[] => r.edicts.filter((m) => m.id === d.id), marks = rs.flatMap(did);
    if (could.length) console.log(`  ${d.id.padEnd(18)} ${pct(marks.length, could.length).padStart(6)} de ${String(could.length).padStart(3)}  ${mins(median(marks.map((m) => m.at))).padStart(10)}   ${show(wins(jobs, rs, did, false))} ${show(wins(jobs, rs, did, true))}`);
  }
}
function giftTable(jobs: Job[], rs: Result[]): void {
  const gifts = [...new Set(jobs.flatMap((j) => j.seats.map((s) => s.gift ?? '')))].filter((g) => g);
  table('cadeaux', jobs, rs, gifts.map((g) => ({ label: g, pick: (j, i) => j.seats[i]!.gift === g })));
}

// ───────────── Commandes ─────────────
interface Options { mode: string; what: string; games: number; level: BotLevel; /** `--level` donné explicitement. */ pair: boolean; jobs: number; seed: number; minutes: number; map: string | undefined; race: RaceId | undefined; races: RaceId[]; json: string | undefined }
const raceOf = (s: string | undefined): RaceId | undefined => RACES.find((r) => r === s);
function options(): Options {
  const { values: v } = parseArgs({ options: {
    mode: { type: 'string', default: 'race' }, games: { type: 'string' }, level: { type: 'string' }, jobs: { type: 'string' }, seed: { type: 'string', default: '1' },
    minutes: { type: 'string', default: '60' }, map: { type: 'string' }, race: { type: 'string' }, races: { type: 'string' }, json: { type: 'string' }, what: { type: 'string', default: 'items' },
  } });
  const level = Number(v.level ?? 2) as BotLevel;
  if (![0, 1, 2, 3, 4].includes(level)) throw new Error('--level : 0 à 4');
  return {
    mode: v.mode, what: v.what, games: Number(v.games ?? (v.mode === 'level' ? 240 : v.mode === 'teams' ? 24 : 240)), level, pair: v.level !== undefined, jobs: Number(v.jobs ?? Math.max(1, availableParallelism() - 1)),
    seed: Number(v.seed), minutes: Number(v.minutes), map: v.map, race: raceOf(v.race), races: (v.races ?? '').split(',').map(raceOf).filter((r): r is RaceId => r !== undefined), json: v.json,
  };
}
const LEVEL_NAMES = ['Paisible', 'Facile', 'Normal', 'Difficile', 'Tyran'];
const seat = (race: RaceId, level: BotLevel, mood: BotTemperament = 'balanced', mono = -1): Duel['a'] => ({ race, level, mood, mono });

async function main(): Promise<void> {
  const o = options(), out = async (jobs: Job[]): Promise<Result[]> => {
    const rs = await runAll(jobs, o.jobs);
    summary(rs);
    if (o.json) writeFileSync(o.json, JSON.stringify(rs.map((r) => ({ ...r, job: jobs[r.n] }))));
    return rs;
  };
  const pairs = RACES.flatMap((a, i) => RACES.slice(i).map((b) => [a, b] as const));
  switch (o.mode) {
    case 'race': {
      const mixed = pairs.filter(([a, b]) => a !== b && (!o.race || a === o.race || b === o.race));
      const jobs = schedule(mixed.map(([a, b]) => ({ a: seat(a, o.level), b: seat(b, o.level) })), o.games, o), rs = await out(jobs);
      table(`races, niveau ${LEVEL_NAMES[o.level]}`, jobs, rs, RACES.map((r) => ({ label: r, pick: (j, i) => j.seats[i]!.race === r })));
      matrix('races', jobs, rs, [...RACES], (s) => s.race);
      heroTable(jobs, rs);
      legendTable(jobs, rs);
      return;
    }
    case 'gifts': {
      // Tous les objets l'un contre l'autre, ou les trois sommets d'une race entre eux, ou les deux voies de chaque branche.
      const items = ITEM_IDS.flatMap((a, i) => ITEM_IDS.slice(i + 1).map((b, k): Duel => ({ a: { ...seat(RACES[(i + k) % 4]!, o.level), gift: a }, b: { ...seat(RACES[(i + k + 1 + (k % 3)) % 4]!, o.level), gift: b } })));
      const tops = RACES.flatMap((race) => (['wealth', 'war', 'lore'] as const).flatMap((x, i, all) => all.slice(i + 1).map((y): Duel => ({ a: { ...seat(race, o.level), gift: `${race}_${x}3` }, b: { ...seat(race, o.level), gift: `${race}_${y}3` } }))));
      const alone = ITEM_IDS.map((gift, i): Duel => ({ a: { ...seat(RACES[i % 4]!, o.level), gift }, b: seat(RACES[(i + 1 + Math.floor(i / 4)) % 4]!, o.level) }));
      const forks = RACES.flatMap((race) => (['wealth', 'war', 'lore'] as const).map((x): Duel => ({ a: { ...seat(race, o.level), gift: `${race}_${x}2a` }, b: { ...seat(race, o.level), gift: `${race}_${x}2b` } })));
      const jobs = schedule(o.what === 'alone' ? alone : o.what === 'choices' ? forks : o.what === 'summits' ? tops : items, o.games, o), rs = await out(jobs);
      giftTable(jobs, rs);
      return;
    }
    case 'level': {
      const rungs = o.pair && o.level > 0 ? [o.level as 1 | 2 | 3 | 4] : ([1, 2, 3, 4] as const);
      const duels = pairs.flatMap(([a, b], k) => rungs.map((l): Duel => (k % 2 ? { a: seat(a, l), b: seat(b, (l - 1) as BotLevel) } : { a: seat(b, l), b: seat(a, (l - 1) as BotLevel) })));
      const jobs = schedule(duels, o.games, o), rs = await out(jobs);
      for (const l of rungs) table(`${LEVEL_NAMES[l]} contre ${LEVEL_NAMES[l - 1]}`, jobs, rs, [l, l - 1].map((x) => ({ label: LEVEL_NAMES[x]!, pick: (j, i) => j.seats[i]!.level === x && j.seats[1 - i]!.level === l + l - 1 - x })));
      return;
    }
    case 'mood': {
      const moods: BotTemperament[] = ['aggressive', 'balanced', 'economic'], duels = pairs.flatMap(([a, b]) => ([[0, 1], [1, 2], [2, 0]] as const).map(([x, y]) => ({ a: seat(a, o.level, moods[x]!), b: seat(b, o.level, moods[y]!) })));
      const jobs = schedule(duels, o.games, o), rs = await out(jobs);
      table('tempéraments', jobs, rs, moods.map((m) => ({ label: m, pick: (j, i) => j.seats[i]!.mood === m })));
      matrix('tempéraments', jobs, rs, moods, (s) => s.mood);
      console.log('\nchantiers, tours, comptoirs par partie ; première attaque déclarée');
      for (const m of moods) {
        const s = rs.flatMap((r) => r.seats.filter((_, i) => jobs[r.n]!.seats[i]!.mood === m)), wars = s.map((o) => o.war).filter((v) => v !== null && !Number.isNaN(v));
        console.log(`  ${m.padEnd(12)} ${mean(s.map((o) => o.all)).toFixed(1)}  ${mean(s.map((o) => o.towers)).toFixed(1)}  ${mean(s.map((o) => o.posts)).toFixed(1)}  ${median(wars).toFixed(1)} min (${pct(wars.length, s.length)} des parties)`);
      }
      return;
    }
    case 'heroes': {
      const races = o.race ? [o.race] : [...RACES], kinds = [0, 1, 2, 3, 4, 5, 6, 7], duels = races.flatMap((r) => kinds.map((m) => ({ a: seat(r, o.level, 'balanced', m), b: seat(r, o.level) })));
      const jobs = schedule(duels, o.games, o), rs = await out(jobs);
      for (const r of races) table(`${r} contre sa propre armée variée`, jobs, rs, kinds.map((m) => ({ label: `${m < 4 ? 'que' : 'sans'} ${HEROES_BY_RACE[r][m % 4]!.replace(`${r}_`, '')}`, pick: (j, i) => j.seats[i]!.race === r && j.seats[i]!.mono === m })));
      return;
    }
    case 'teams': {
      const maps: [string, number[]][] = [['oasis', [0, 1, 0, 1]], ['causeways', [0, 0, 1, 1]], ['dragon_crown', [0, 1, 2, 0, 1, 2]], ['frost_fjords', [0, 0, 0, 1, 1, 1]], ['oasis', [0, 1, 2, 3]], ['three_passes', [0, 1, 2]], ['dragon_crown', [0, 1, 2, 3, 4, 5]]];
      const jobs = Array.from({ length: o.games }, (_, n): Job => {
        const [id, teams] = maps[n % maps.length]!;
        return { n, seed: o.seed + n * 101, map: { kind: 'fixed', id }, minutes: o.minutes, seats: teams.map((team, i) => ({ ...seat(RACES[(i + n) % 4]!, o.level), start: i, team })) };
      });
      const rs = await out(jobs);
      for (const id of maps) { const mine = rs.filter((r) => JSON.stringify([(jobs[r.n]!.map as { id: string }).id, jobs[r.n]!.seats.map((s) => s.team)]) === JSON.stringify(id)); if (mine.length) console.log(`${id[0]} [${id[1].join('')}] : ${mine.map((r) => `${mins(r.ticks)}m ${r.cause}`).join(', ')}`); }
      table('races', jobs, rs, RACES.map((r) => ({ label: r, pick: (j, i) => j.seats[i]!.race === r })));
      legendTable(jobs, rs);
      return;
    }
    case 'watch': {
      const m = duelMaps(o.map ?? 'two_fords')[0]!, rs = o.races.length >= 2 ? o.races : [o.race ?? 'human', 'elf' as const];
      const r = play({ n: 0, seed: o.seed, map: m.map, minutes: o.minutes, seats: rs.slice(0, 2).map((race, i) => ({ ...seat(race, o.level), start: m.starts[i]!, team: i })) }, narrate);
      console.log(`vainqueur : ${r.winner < 0 ? 'aucun' : rs[r.winner]} à ${mins(r.ticks)} min (${r.cause})`);
      return;
    }
    default: throw new Error(`mode inconnu : ${o.mode}`);
  }
}

function narrate(s: ReturnType<typeof createSim>): void {
  console.log(`— ${s.state.tick / 600} min`);
  for (const p of s.state.players) {
    if (!p.alive) continue;
    const hs = s.state.units.filter((u) => u.owner === p.slot && u.hero), acts: Record<string, number> = {}, has: Record<string, number> = {};
    for (const u of hs) acts[u.activity] = (acts[u.activity] ?? 0) + 1;
    for (const b of s.state.buildings) if (b.owner === p.slot) { const k = `${BUILDINGS[b.type]!.role}${b.level > 1 ? b.level : ''}${b.progress < 1 ? '?' : ''}`; has[k] = (has[k] ?? 0) + 1; }
    const count = (o: Record<string, number>): string => Object.keys(o).sort().map((k) => (o[k]! > 1 ? `${k}×${o[k]}` : k)).join(' ');
    const flags = s.state.flags.filter((f) => f.owner === p.slot).map((f) => `${f.kind}:${f.gold}${f.kind === 'attack' ? `→${(s.building(f.target)?.type ?? s.unit(f.target)?.type ?? '?').replace(/^\w+?_/, '')}` : ''}`).join(' ');
    console.log(` ${p.race} or ${Math.floor(p.gold)} (+${s.incomePerMinute(p.slot)}/min, ${p.stats.goldEarned} gagnés) palais ${Math.ceil(s.building(p.palace)?.hp ?? 0)} — ${hs.length} héros niv ${(hs.reduce((a, u) => a + u.hero!.level, 0) / Math.max(1, hs.length)).toFixed(1)} force ${Math.round(hs.reduce((a, u) => a + strength(u), 0))}, ${p.dead.length} morts`);
    console.log(`   ${count(has)}\n   ${count(acts)} | ${flags || 'sans prime'} | ${p.research.join(' ')} | sorts ${p.stats.spellsCast} | édits ${p.doctrines.map((d) => d.replace(/^\w+?_/, '')).join(' ')}${p.edict ? ` (${p.edict.id})` : ''} | objets ${hs.flatMap((u) => u.hero!.item ?? []).concat(p.relics.map((i) => `[${i}]`)).join(' ')}`);
  }
}

if (isMainThread) await main();
else if (workerData === 'balance') parentPort!.on('message', (j: Job) => parentPort!.postMessage(play(j)));
