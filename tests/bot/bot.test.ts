import { describe, expect, it } from 'vitest';
import { thinkBot } from '../../src/bot/index.ts';
import { Realm } from '../../src/bot/realm.ts';
import { odds } from '../../src/bot/war.ts';
import { BUILDINGS, RULES } from '../../src/sim/content/index.ts';
import type { ISim } from '../../src/sim/api.ts';
import { createSim, createSimFromSnapshot } from '../../src/sim/sim.ts';
import type { BotLevel, BotTemperament, Command, MapSpec, MatchConfig, RaceId, SimEvent } from '../../src/sim/types.ts';

const RACES: RaceId[] = ['human', 'elf', 'dwarf', 'undead'];
interface Setup { map?: MapSpec; races?: RaceId[]; teams?: number[]; levels?: BotLevel[]; mood?: BotTemperament; seed?: number; fog?: boolean }
function match(o: Setup): MatchConfig {
  const races = o.races ?? ['human', 'elf'];
  return {
    seed: o.seed ?? 11, map: o.map ?? { kind: 'fixed', id: 'two_fords' },
    players: races.map((race, i) => ({ slot: i, name: `IA ${i}`, race, color: i, team: o.teams?.[i] ?? i, start: i, bot: { level: o.levels?.[i % o.levels.length] ?? 2, temperament: o.mood ?? 'balanced' } })),
    options: { startGold: 1500, monsters: 'normal', fog: o.fog ?? true },
  };
}
const run = (s: ISim, ticks: number, each?: (e: SimEvent) => void): void => { for (let i = 0; i < ticks && s.state.winner === -1; i++) { s.step([]); for (const e of s.drainEvents()) each?.(e); } };
const roles = (s: ISim, slot: number): string[] => s.state.buildings.filter((b) => b.owner === slot).map((b) => BUILDINGS[b.type]!.role);

describe('déterminisme avec des IA', () => {
  it('deux simulations identiques restent identiques, mémoire des IA comprise', () => {
    const cfg = match({ map: { kind: 'fixed', id: 'oasis' }, races: RACES, teams: [0, 1, 0, 1], levels: [4, 3, 2, 1] }), a = createSim(cfg), b = createSim(cfg);
    for (let i = 0; i < 7000; i++) {
      a.step([]); b.step([]);
      if (i % 5 === 0) b.drainEvents();
      if (i % 500 === 0) expect(b.hash()).toBe(a.hash());
    }
    expect(b.snapshot()).toBe(a.snapshot());
  });

  it.each([1501, 4807, 9100])('restaurée au tick %i, la partie continue à l’identique', (at) => {
    const a = createSim(match({ races: ['undead', 'dwarf'], levels: [4, 3], seed: at }));
    for (let i = 0; i < at; i++) a.step([]);
    const b = createSimFromSnapshot(a.snapshot());
    for (let i = 0; i < 1500; i++) { a.step([]); b.step([]); if (i % 100 === 0) expect(b.hash()).toBe(a.hash()); }
    expect(b.snapshot()).toBe(a.snapshot());
  });

  it('la mémoire est du JSON pur', () => {
    const s = createSim(match({ levels: [4] }));
    run(s, 6000);
    for (const p of s.state.players) expect(JSON.parse(JSON.stringify(p.botMemory))).toEqual(p.botMemory);
  });
});

describe('honnêteté', () => {
  it.each([[2, 'human', 'dwarf'], [4, 'elf', 'undead']] as const)('niveau %i : ne vise que ce que son équipe a exploré, et presque aucun ordre n’est refusé', (level, a, b) => {
    const s = createSim(match({ races: [a, b], levels: [level] }));
    let orders = 0, rejected = 0;
    for (let i = 0; i < 12000 && s.state.winner === -1; i++) {
      s.step([]);
      for (const e of s.drainEvents()) {
        // Un ordre mal formé (prime non entière, cible impossible) serait un bug de l'IA, pas une surprise du terrain.
        if (e.t === 'rejected') { rejected++; expect(e.reason).not.toBe('invalid'); expect(e.reason).not.toBe('gold'); }
        if (e.t !== 'flagPlaced') continue;
        orders++;
        const f = s.flag(e.id), b = f && s.building(f.target);
        if (!f || !b || f.kind !== 'attack') continue;
        const n = BUILDINGS[b.type]!.size, vis = s.visibility(s.player(e.slot).team);
        let known = false;
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (vis[(b.y + y) * s.map.w + b.x + x]! > 0) known = true;
        expect(known).toBe(true);
      }
    }
    expect(orders).toBeGreaterThan(10);
    // Seules les explorations vers un endroit inaccessible se découvrent par un refus.
    expect(rejected).toBeLessThan(orders * 0.3 + 3);
  });

  it('un ennemi jamais vu n’influence pas ses ordres', () => {
    const s = createSim(match({ levels: [3] }));
    run(s, 400);
    const json = s.snapshot(), a = createSimFromSnapshot(json), b = createSimFromSnapshot(json);
    const vis = b.visibility(0), foe = b.state.buildings.find((o) => o.owner === 1 && vis[o.y * b.map.w + o.x] === 0)!;
    foe.level = 2; foe.hp = 10; b.state.players[1]!.gold = 99999;
    a.state.players[0]!.botMemory['beat'] = b.state.players[0]!.botMemory['beat'] = 0;
    expect(thinkBot(b, 0)).toEqual(thinkBot(a, 0));
  });
});

describe('royaume', () => {
  it.each(RACES)('%s : bâtit, recrute et s’enrichit', (race) => {
    const s = createSim(match({ races: [race, 'human'], levels: [2] }));
    run(s, 5400);
    const mine = roles(s, 0);
    expect(mine.filter((r) => r.startsWith('guild')).length).toBeGreaterThanOrEqual(1);
    expect(mine).toContain('market');
    expect(s.player(0).stats.heroesRecruited).toBeGreaterThanOrEqual(3);
    expect(s.player(0).stats.goldEarned).toBeGreaterThan(1500);
  });

  it('un remplaçant reprend un royaume en cours de partie et rend la main proprement', () => {
    const cfg = match({ levels: [3] });
    cfg.players[0]!.bot = null;
    const s = createSim(cfg);
    run(s, 900);
    expect(s.player(0).botMemory).toEqual({});
    s.step([{ slot: 0, cmd: { t: 'setBot', bot: { level: 3, temperament: 'balanced' } } }]);
    run(s, 1800);
    expect(roles(s, 0).some((r) => r.startsWith('guild'))).toBe(true);
    s.step([{ slot: 0, cmd: { t: 'setBot', bot: null } }]);
    expect(s.player(0).botMemory).toEqual({});
    const n = roles(s, 0).filter((r) => r !== 'house' && r !== 'graveyard').length;
    run(s, 600);
    expect(roles(s, 0).filter((r) => r !== 'house' && r !== 'graveyard').length).toBeLessThanOrEqual(n);
  });

  it('Paisible laisse un débutant tranquille au moins un quart d’heure', () => {
    const cfg = match({ levels: [0] });
    const s = createSim(cfg);
    let raids = 0;
    run(s, 9000, (e) => { if (e.t === 'flagPlaced') { const f = s.flag(e.id); if (f?.kind === 'attack' && (s.building(f.target)?.owner ?? -1) >= 0) raids++; } });
    expect(raids).toBe(0);
  });
});

describe('offensive', () => {
  it('la ferveur de siège rend l’IA plus hardie avec le temps', () => {
    const s = createSim(match({ levels: [3], fog: false }));
    run(s, 3000);
    const at = (tick: number): number => { s.state.tick = tick; const r = new Realm(s, 0, s.building(s.player(0).palace)!); r.mem.rivals = {}; return odds(r, 1); };
    expect(at(RULES.siegeFrom + 6000)).toBeGreaterThan(at(RULES.siegeFrom));
  });
  it('un royaume très supérieur attaque et rase le palais adverse', () => {
    const cfg = match({ levels: [3], races: ['human', 'elf'] });
    cfg.players[1]!.bot = null;
    const s = createSim(cfg);
    let raids = 0;
    run(s, 15000, (e) => { if (e.t === 'flagPlaced') { const f = s.flag(e.id); if (f?.kind === 'attack' && (s.building(f.target)?.owner ?? -1) === 1) raids++; } });
    expect(raids).toBeGreaterThan(0);
    expect(s.state.winner).toBe(0);
  });
});

describe('alliés', () => {
  it('le royaume riche aide l’allié ruiné, jamais l’ennemi', () => {
    const s = createSim(match({ map: { kind: 'fixed', id: 'causeways' }, races: RACES, teams: [0, 0, 1, 1], levels: [3] }));
    run(s, 3000);
    s.state.players[0]!.gold = 6000; s.state.players[1]!.gold = 20;
    // Troupe plus petite chez l'allié : c'est lui qu'on aide.
    for (const u of s.state.units) if (u.owner === 1 && u.hero) u.hp = 0;
    const gifts: Command[] = [];
    for (let i = 0; i < 30 && gifts.length === 0; i++) { s.step([]); for (const e of s.drainEvents()) if (e.t === 'gift') gifts.push({ t: 'gift', to: e.to, gold: e.gold }); s.state.players[1]!.gold = 20; }
    expect(gifts[0]).toMatchObject({ to: 1 });
  });
});

describe('grandes parties et temps de calcul', () => {
  it('six IA en trois équipes vont au bout sans exception', () => {
    const s = createSim(match({ map: { kind: 'fixed', id: 'dragon_crown' }, races: [...RACES, 'human', 'undead'], teams: [0, 0, 1, 1, 2, 2], levels: [2, 3, 4, 2, 3, 4], seed: 21 }));
    const fallen: number[] = [];
    run(s, 36000, (e) => { if (e.t === 'eliminated') fallen.push(e.slot); });
    expect(s.state.winner).not.toBe(-1);
    expect(fallen.length).toBeGreaterThanOrEqual(4);
  }, 180000);

  it('une réflexion coûte bien moins d’une milliseconde', () => {
    const s = createSim(match({ map: { kind: 'fixed', id: 'frost_fjords' }, races: [...RACES, 'elf', 'dwarf'], levels: [4], seed: 5 }));
    let spent = 0, n = 0;
    for (let i = 0; i < 9000 && s.state.winner === -1; i++) {
      s.step([]); s.drainEvents();
      if (i % 600 !== 599) continue;
      // Copie jetable : on y mesure des réflexions complètes sans déranger la partie.
      const c = createSimFromSnapshot(s.snapshot());
      for (const p of c.state.players) {
        if (!p.alive) continue;
        const u = process.cpuUsage();
        for (let k = 0; k < 20; k++) { thinkBot(c, p.slot); n++; }
        const d = process.cpuUsage(u);
        spent += (d.user + d.system) / 1000;
      }
    }
    console.log(`IA : ${(spent / n).toFixed(3)} ms par réflexion (Tyran, 6 royaumes, 128x128)`);
    expect(spent / n).toBeLessThan(1);
  }, 180000);
});
