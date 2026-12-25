/** Simulation factice, conforme à ISim : assez vivante pour remplir tous les panneaux, sans aucune règle fine. */
import type { ISim, Verdict } from '../../src/sim/api.ts';
import { ADDITIVE_MODS, BUILDINGS, DOCTRINES, ITEMS, MASTERIES, MASTERY_LEVEL, RESEARCH, RULES, SPELLS, UNITS, buildingId } from '../../src/sim/content/index.ts';
import type {
  Activity, Building, BuildingRole, Command, Drop, Flag, HeroData, ItemId, MapData, Mod, ModKey, Quest, QuestKind, MatchConfig, PlayerState, RaceId, SimEvent, SimState, Slot, Unit,
} from '../../src/sim/types.ts';

const OK: Verdict = { ok: true };
const no = (reason: 'gold' | 'placement' | 'requirement' | 'limit' | 'queueFull' | 'cooldown' | 'target' | 'fog' | 'invalid', detail?: string): Verdict => ({ ok: false, reason, ...(detail ? { detail } : {}) });

export function mockMap(size = 64): MapData {
  const terrain = new Uint8Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const river = Math.abs(x - y - 6 * Math.sin(y / 7));
    let c = 0;
    if (river < 2) c = Math.abs(x + y - size) < 4 ? 6 : 3;
    else if (Math.sin(x * 0.5) * Math.cos(y * 0.42) > 0.72) c = 5;
    else if (Math.sin(x * 0.21 + 2) * Math.sin(y * 0.27) > 0.88) c = 4;
    else if (Math.abs(x + y - size) < 1) c = 2;
    terrain[y * size + x] = c;
  }
  for (const [cx, cy] of [[14, size - 14], [size - 14, 14]] as const) for (let y = -6; y < 7; y++) for (let x = -6; x < 7; x++) terrain[(cy + y) * size + cx + x] = 0;
  return {
    id: 'mock', w: size, h: size, biome: 'meadow', seed: 1, terrain,
    starts: [{ x: 14, y: size - 14 }, { x: size - 14, y: 14 }], deposits: [{ x: 22, y: size - 20 }, { x: 8, y: size - 26 }], lairs: [{ x: 30, y: size - 12, type: 'lair_goblin', tier: 1 }],
  };
}

export function mockConfig(races: readonly RaceId[] = ['human', 'undead', 'elf'], teams: readonly number[] = [0, 1, 0]): MatchConfig {
  const names = ['Loïc', 'Cunégonde', 'Tancrède', 'Isaure', 'Barnabé', 'Pétronille'];
  return {
    seed: 7, map: { kind: 'fixed', id: 'mock' }, options: { startGold: 1500, monsters: 'normal', fog: true },
    players: races.map((race, slot) => ({ slot, name: names[slot]!, race, color: [1, 6, 2, 3, 4, 5][slot]!, team: teams[slot] ?? slot, start: slot, bot: slot === 0 ? null : { level: 2, temperament: 'balanced' } })),
  };
}

export class MockSim implements ISim {
  readonly state: SimState;
  readonly map: MapData = mockMap();
  visibilityVersion = 1;
  private events: SimEvent[] = [];
  private readonly vis: Uint8Array;

  constructor(config: MatchConfig = mockConfig()) {
    this.vis = new Uint8Array(this.map.w * this.map.h);
    const players = config.players.map((p): PlayerState => ({
      slot: p.slot, name: p.name, race: p.race, color: p.color, team: p.team, bot: p.bot, botMemory: {}, gold: config.options.startGold, alive: true, eliminatedAt: -1,
      palace: 0, research: [], doctrines: [], edict: null, relics: [], royalQuest: null, royalsDone: 0, royalAt: 0, spellReady: {}, dead: [],
      stats: { goldEarned: 0, goldSpent: 0, heroesRecruited: 0, heroesLost: 0, unitsKilled: 0, buildingsBuilt: 0, buildingsLost: 0, buildingsRazed: 0, flagsPaid: 0, spellsCast: 0, timeline: [] },
    }));
    this.state = {
      version: 1, tick: 0, nextId: 1, rng: { a: 1, b: 2, c: 3, d: 4 } as unknown as SimState['rng'], config, players, buildings: [], units: [], flags: [], projectiles: [], zones: [],
      drops: [], quests: [], nextQuestAt: 0, itemsSeen: [], scenario: null, corpses: [], explored: {}, winner: -1,
    };
    const m = this.map;
    const spots = [m.starts[0]!, m.starts[1]!, { x: 24, y: m.h - 8 }, { x: 40, y: 40 }, { x: 50, y: 50 }, { x: 10, y: 10 }];
    for (const p of players) {
      const s = spots[p.slot]!;
      p.palace = this.addBuilding(p.slot, 'palace', s.x - 2, s.y - 2).id;
      this.addUnit(p.slot, `${p.race}_collector`, s.x + 3, s.y);
    }
    const lair = m.lairs[0]!;
    this.addBuilding(-1, 'lair', lair.x, lair.y, lair.type);
    this.addUnit(-1, 'mon_goblin', lair.x - 1, lair.y);
    this.reveal();
  }

  addBuilding(owner: Slot, role: BuildingRole, x: number, y: number, type?: string, progress = 1): Building {
    const id = this.state.nextId++;
    const t = type ?? buildingId(this.state.players[owner]!.race, role);
    const b: Building = { id, type: t, owner, x, y, hp: BUILDINGS[t]!.hp[0]! * Math.max(0.1, progress), level: 1, progress, gold: 0, queue: [], cooldown: 0, hurtAt: -9999, timer: 0, timer2: 0, bornAt: this.state.tick, ref: -1 };
    this.state.buildings.push(b);
    return b;
  }
  addUnit(owner: Slot, type: string, x: number, y: number, activity: Activity = 'idle'): Unit {
    const def = UNITS[type]!;
    const id = this.state.nextId++;
    const hero: HeroData | null = def.role === 'hero'
      ? { name: `Gontran l’Hésitant ${id}`, level: 1 + (id % 4), xp: 30, weapon: id % 3, armor: 1, potions: id % 3, trinket: id % 2, kills: id % 7, greed: 35, courage: 85, curiosity: 25, loyalty: 80, abilityCd: [0, 0], untaxed: 0, item: null, extraCd: [], mastery: null, masteryBy: 0 }
      : null;
    const u: Unit = { id, type, owner, x, y, px: x, py: y, face: 1, hp: def.hp * 0.8, maxHp: def.hp, activity, target: 0, dx: -1, dy: -1, path: [], cooldown: 0, thinkAt: 0, effects: [], home: 0, inside: 0, gold: hero ? 64 : 0, expireAt: 0, hurtAt: -9999, hero };
    this.state.units.push(u);
    return u;
  }
  addFlag(owner: Slot, kind: Flag['kind'], x: number, y: number, target: number, gold: number): Flag {
    const f: Flag = { id: this.state.nextId++, owner, kind, x, y, target, gold, bornAt: this.state.tick, shares: [] };
    this.state.flags.push(f);
    return f;
  }
  addDrop(item: ItemId, x: number, y: number, last: Slot): Drop {
    const d: Drop = { id: this.state.nextId++, item, x, y, at: this.state.tick, last };
    this.state.drops.push(d);
    return d;
  }
  addQuest(kind: QuestKind, item: ItemId, x: number, y: number, score: number[]): Quest {
    const target = kind === 'beast' ? this.addUnit(-1, 'leg_boar', x, y, 'wander') : this.addBuilding(-1, 'quest', x - 1, y - 1, `quest_${kind}`);
    const q: Quest = { id: this.state.nextId++, kind, item, x, y, target: target.id, bornAt: this.state.tick, until: this.state.tick + RULES.questLifeTicks, score };
    this.state.quests.push(q);
    return q;
  }
  emit(e: SimEvent): void { this.events.push(e); }

  reveal(): void {
    for (const e of [...this.state.buildings.filter((b) => b.owner === 0), ...this.state.units.filter((u) => u.owner === 0)]) {
      for (let dy = -10; dy <= 10; dy++) for (let dx = -10; dx <= 10; dx++) {
        const x = Math.floor(e.x) + dx, y = Math.floor(e.y) + dy;
        if (x >= 0 && y >= 0 && x < this.map.w && y < this.map.h && dx * dx + dy * dy < 100) this.vis[y * this.map.w + x] = dx * dx + dy * dy < 64 ? 2 : Math.max(1, this.vis[y * this.map.w + x]!);
      }
    }
    this.visibilityVersion++;
  }

  step(cmds: readonly { slot: Slot; cmd: Command }[]): void {
    const st = this.state;
    st.tick++;
    for (const { slot, cmd } of cmds) this.apply(slot, cmd);
    for (const p of st.players) if (p.alive) {
      p.gold += 0.25; p.stats.goldEarned += 0.25;
      if (p.edict && --p.edict.ticksLeft <= 0) { p.doctrines.push(p.edict.id); this.emit({ t: 'edictDone', slot: p.slot, id: p.edict.id }); this.alert(p.slot, 'edictDone', -1, -1, p.edict.id); p.edict = null; }
      if (st.tick % 300 === 0) p.stats.timeline.push([Math.round(p.stats.goldEarned), this.power(p.slot)]);
    }
    for (const u of st.units) {
      u.px = u.x; u.py = u.y;
      if (u.activity === 'idle' || u.activity === 'fight') continue;
      u.x += Math.sin(st.tick / 40 + u.id) * 0.06; u.y += Math.cos(st.tick / 37 + u.id * 2) * 0.06;
    }
    for (const q of st.quests) if (q.score[0]! > 0) q.score[0]!++;
    for (const u of st.units) for (const c of u.hero?.extraCd ?? []) c[1] = Math.max(0, c[1] - 1);
    for (const b of st.buildings) {
      const def = BUILDINGS[b.type]!;
      if (b.progress < 1) {
        b.progress = Math.min(1, b.progress + 4 / Math.max(1, def.buildTicks));
        b.hp = def.hp[0]! * b.progress;
        if (b.progress === 1) { this.emit({ t: 'buildingDone', id: b.id, type: b.type, owner: b.owner }); this.alert(b.owner, 'buildDone', b.x, b.y, b.type); this.reveal(); }
        continue;
      }
      b.gold += (def.income?.[b.level - 1] ?? 0) / 600;
      const q = b.queue[0];
      if (!q || --q.ticksLeft > 0) continue;
      b.queue.shift();
      if (q.kind === 'recruit') { const u = this.addUnit(b.owner, q.what, b.x + 1, b.y + def.size + 0.5, 'wander'); u.home = b.id; this.alert(b.owner, 'recruitDone', u.x, u.y, q.what); st.players[b.owner]!.stats.heroesRecruited++; }
      else if (q.kind === 'research') { st.players[b.owner]!.research.push(q.what); this.alert(b.owner, 'researchDone', b.x, b.y, q.what); }
      else if (q.kind === 'upgrade') { b.level++; this.alert(b.owner, 'upgradeDone', b.x, b.y, b.type); }
      else { const p = st.players[b.owner]!; const d = p.dead.find((h) => String(h.id) === q.what); p.dead = p.dead.filter((h) => h !== d); if (d) { const u = this.addUnit(b.owner, d.type, b.x, b.y + 3, 'wander'); u.hero = d.hero; } }
    }
  }
  private alert(slot: Slot, kind: Extract<SimEvent, { t: 'alert' }>['kind'], x: number, y: number, ref: string): void {
    if (slot >= 0) this.emit({ t: 'alert', slot, kind, x, y, ref });
  }
  private apply(slot: Slot, c: Command): void {
    const p = this.state.players[slot]!;
    const reject = (v: Verdict): boolean => { if (!v.ok) this.emit({ t: 'rejected', slot, reason: v.reason }); return !v.ok; };
    const pay = (n: number): void => { p.gold -= n; p.stats.goldSpent += n; };
    switch (c.t) {
      case 'build': { if (reject(this.canBuild(slot, c.type)) || reject(this.canPlace(slot, c.type, c.x, c.y))) return; pay(BUILDINGS[c.type]!.cost); this.addBuilding(slot, 'palace', c.x, c.y, c.type, 0); p.stats.buildingsBuilt++; return; }
      case 'recruit': { if (reject(this.canRecruit(slot, c.id))) return; const b = this.building(c.id)!; const u = UNITS[BUILDINGS[b.type]!.recruits!]!; pay(u.cost!); b.queue.push({ kind: 'recruit', what: u.id, ticksLeft: u.recruitTicks!, ticksTotal: u.recruitTicks!, paid: u.cost! }); return; }
      case 'upgrade': { if (reject(this.canUpgrade(slot, c.id))) return; const b = this.building(c.id)!; const up = BUILDINGS[b.type]!.upgrades[b.level - 1]!; pay(up.cost); b.queue.push({ kind: 'upgrade', what: '', ticksLeft: up.ticks, ticksTotal: up.ticks, paid: up.cost }); return; }
      case 'research': { if (reject(this.canResearch(slot, c.id, c.what))) return; const r = RESEARCH[c.what]!; pay(r.cost); this.building(c.id)!.queue.push({ kind: 'research', what: r.id, ticksLeft: r.ticks, ticksTotal: r.ticks, paid: r.cost }); return; }
      case 'cancel': { const [q] = this.building(c.id)?.queue.splice(c.index, 1) ?? []; if (q) p.gold += q.paid; return; }
      case 'demolish': { this.state.buildings.splice(this.state.buildings.findIndex((b) => b.id === c.id), 1); return; }
      case 'flag': { if (p.gold < c.gold) { reject(no('gold')); return; } pay(c.gold); this.addFlag(slot, c.kind, c.x, c.y, c.target, c.gold); return; }
      case 'flagAdd': { const f = this.flag(c.id); if (f && p.gold >= c.gold) { pay(c.gold); f.gold += c.gold; } else reject(no('gold')); return; }
      case 'flagRemove': { const f = this.flag(c.id); if (f) { p.gold += f.gold; this.state.flags.splice(this.state.flags.indexOf(f), 1); } return; }
      case 'cast': { if (reject(this.canCastAt(slot, c.spell, c.x, c.y, c.target))) return; const s = SPELLS[c.spell]!; pay(s.cost); p.spellReady[c.spell] = this.state.tick + s.cooldown; p.stats.spellsCast++; this.emit({ t: 'spell', slot, spell: c.spell, x: c.x, y: c.y, radius: s.radius }); return; }
      case 'gift': { if (p.gold < c.gold) { reject(no('gold')); return; } p.gold -= c.gold; this.state.players[c.to]!.gold += c.gold; this.emit({ t: 'gift', from: slot, to: c.to, gold: c.gold }); return; }
      case 'resurrect': { const palace = this.building(p.palace); if (palace && !reject(this.canResurrect(slot, c.hero))) palace.queue.push({ kind: 'resurrect', what: String(c.hero), ticksLeft: 250, ticksTotal: 250, paid: this.resurrectCost() }); return; }
      case 'edict': { if (reject(this.canEdict(slot, c.id))) return; const d = DOCTRINES[c.id]!; pay(d.cost); p.edict = { id: c.id, ticksLeft: d.ticks, ticksTotal: d.ticks, paid: d.cost }; return; }
      case 'edictCancel': { p.gold += p.edict?.paid ?? 0; p.edict = null; return; }
      case 'mastery': { const u = this.unit(c.hero)!; if (reject(this.masteryOffer(c.hero)?.includes(c.pick) ? { ok: true } : { ok: false, reason: 'invalid' })) return; u.hero!.mastery = c.pick; this.emit({ t: 'mastered', id: u.id, ability: c.pick }); return; }
      case 'giveItem': {
        if (reject(this.canGive(slot, c.item, c.hero))) return;
        const h = this.unit(c.hero)!.hero!, ability = ITEMS[c.item]!.ability;
        p.relics.splice(p.relics.indexOf(c.item), 1);
        if (h.item) p.relics.push(h.item);
        h.item = c.item; h.extraCd = ability ? [[ability, 80]] : [];
        this.emit({ t: 'itemGiven', slot, item: c.item, hero: c.hero });
        return;
      }
      case 'ping': this.emit({ t: 'ping', slot, x: c.x, y: c.y }); return;
      case 'surrender': this.eliminate(slot); return;
      case 'setBot': p.bot = c.bot; return;
      default: return;
    }
  }
  eliminate(slot: Slot): void {
    const p = this.state.players[slot]!;
    p.alive = false; p.eliminatedAt = this.state.tick;
    this.emit({ t: 'eliminated', slot, by: -1 });
    const teams = new Set(this.state.players.filter((o) => o.alive).map((o) => o.team));
    if (teams.size === 1) { this.state.winner = [...teams][0]!; this.emit({ t: 'victory', team: this.state.winner }); }
  }

  drainEvents(): SimEvent[] { const e = this.events; this.events = []; return e; }
  hash(): number { return this.state.tick; }
  snapshot(): string { return JSON.stringify(this.state); }
  building(id: number): Building | undefined { return this.state.buildings.find((b) => b.id === id); }
  unit(id: number): Unit | undefined { return this.state.units.find((u) => u.id === id); }
  flag(id: number): Flag | undefined { return this.state.flags.find((f) => f.id === id); }
  player(slot: Slot): PlayerState { return this.state.players[slot]!; }
  buildingDef(b: Building) { return BUILDINGS[b.type]!; }
  unitDef(u: Unit) { return UNITS[u.type]!; }
  buildingAt(tx: number, ty: number): Building | undefined { return this.state.buildings.find((b) => { const s = BUILDINGS[b.type]!.size; return tx >= b.x && ty >= b.y && tx < b.x + s && ty < b.y + s; }); }
  isAlly(a: Slot, b: Slot): boolean { return a >= 0 && b >= 0 && (a === b || this.player(a).team === this.player(b).team); }
  visibility(): Uint8Array { return this.vis; }
  isVisible(_team: number, x: number, y: number): boolean { return this.vis[Math.floor(y) * this.map.w + Math.floor(x)] === 2; }

  canBuild(slot: Slot, type: string): Verdict {
    const d = BUILDINGS[type]!;
    if (this.palaceLevel(slot) < d.palace) return no('requirement', `palace:${d.palace}`);
    if (d.limit && this.state.buildings.filter((b) => b.owner === slot && b.type === type).length >= d.limit) return no('limit');
    return this.player(slot).gold < d.cost ? no('gold') : OK;
  }
  canPlace(_slot: Slot, type: string, x: number, y: number): Verdict {
    const s = BUILDINGS[type]!.size;
    for (let dy = -1; dy <= s; dy++) for (let dx = -1; dx <= s; dx++) {
      const tx = x + dx, ty = y + dy;
      if (tx < 0 || ty < 0 || tx >= this.map.w || ty >= this.map.h) return no('placement');
      if (this.buildingAt(tx, ty)) return no('placement');
      const inner = dx >= 0 && dy >= 0 && dx < s && dy < s;
      if (inner && this.vis[ty * this.map.w + tx] === 0) return no('fog');
      if (inner && this.map.terrain[ty * this.map.w + tx]! > 2) return no('placement');
    }
    return OK;
  }
  flagRefund(id: number): number { return this.flag(id)?.gold ?? 0; }
  demolishRefund(id: number): number { const b = this.building(id)!; return BUILDINGS[b.type]!.cost * (b.progress < 1 ? 1 : RULES.demolishRefund); }
  canFlag(slot: Slot, c: Extract<Command, { t: 'flag' }>): Verdict {
    if (this.player(slot).gold < c.gold) return no('gold');
    if (c.kind === 'attack' && !c.target) return no('target');
    return c.kind === 'explore' && this.vis[Math.floor(c.y) * this.map.w + Math.floor(c.x)] !== 0 ? no('target', 'known') : OK;
  }
  canUpgrade(slot: Slot, id: number): Verdict {
    const b = this.building(id); const up = b && BUILDINGS[b.type]!.upgrades[b.level - 1];
    if (!b || !up || b.owner !== slot || b.progress < 1) return no('invalid');
    if (b.queue.some((q) => q.kind === 'upgrade')) return no('queueFull');
    if (this.palaceLevel(slot) < up.palace && b.id !== this.player(slot).palace) return no('requirement');
    return this.player(slot).gold < up.cost ? no('gold') : OK;
  }
  canRecruit(slot: Slot, id: number): Verdict {
    const b = this.building(id); const d = b && BUILDINGS[b.type]!;
    if (!b || !d?.recruits || b.progress < 1) return no('invalid');
    const r = this.guildRoster(id);
    if (r.heroes.length + r.queued >= r.capacity) return no('limit');
    return this.player(slot).gold < UNITS[d.recruits]!.cost! ? no('gold') : OK;
  }
  canResearch(slot: Slot, id: number, what: string): Verdict {
    const b = this.building(id); const r = RESEARCH[what]!;
    if (!b || this.player(slot).research.includes(what) || b.queue.some((q) => q.what === what)) return no('invalid');
    if (b.level < r.level || (r.requires && !this.player(slot).research.includes(r.requires))) return no('requirement');
    return this.player(slot).gold < r.cost ? no('gold') : OK;
  }
  canCast(slot: Slot, spell: string): Verdict {
    const s = SPELLS[spell]!;
    if (this.sanctumLevel(slot) < s.sanctum) return no('requirement');
    if ((this.player(slot).spellReady[spell] ?? 0) > this.state.tick) return no('cooldown');
    return this.player(slot).gold < s.cost ? no('gold') : OK;
  }
  canCastAt(slot: Slot, spell: string, x: number, y: number, target: number): Verdict {
    const v = this.canCast(slot, spell);
    if (!v.ok) return v;
    if (SPELLS[spell]!.aim !== 'area' && !target) return no('target');
    return this.isVisible(0, x, y) ? OK : no('fog');
  }
  canResurrect(slot: Slot, hero: number): Verdict {
    if (!this.player(slot).dead.some((d) => d.id === hero)) return no('invalid');
    if (this.building(this.player(slot).palace)?.queue.some((q) => q.what === String(hero))) return no('queueFull');
    return this.player(slot).gold < this.resurrectCost() ? no('gold') : OK;
  }
  resurrectCost(): number { return 175; }
  canEdict(slot: Slot, id: string): Verdict {
    const d = DOCTRINES[id], p = this.player(slot), has = (alt: string, row: number): boolean => p.doctrines.includes(`${d!.race}_${d!.branch}${row}${alt}`);
    if (!d || d.race !== p.race || p.doctrines.includes(id)) return no('invalid');
    if (p.edict) return no('queueFull');
    if (this.palaceLevel(slot) < d.palace || (d.row === 2 && !has('', 1)) || (d.row === 3 && !has('a', 2) && !has('b', 2))) return no('requirement');
    if (d.row === 2 && has(d.alt === 'a' ? 'b' : 'a', 2)) return no('limit');
    if (d.row === 3 && p.doctrines.some((o) => DOCTRINES[o]!.row === 3)) return no('limit');
    return p.gold < d.cost ? no('gold') : OK;
  }
  canGive(slot: Slot, item: string, hero: number): Verdict {
    if (!this.player(slot).relics.includes(item)) return no('invalid');
    const u = this.unit(hero);
    return u?.hero && u.owner === slot ? OK : no('target');
  }
  private fold(mods: readonly Mod[], k: ModKey, who?: string): number {
    const sum = ADDITIVE_MODS.has(k);
    return mods.filter((m) => m.k === k && (!m.who || (who !== undefined && m.who.includes(who)))).reduce((n, m) => (sum ? n + m.v : n * (1 + m.v)), sum ? 0 : 1);
  }
  private modsOf(slot: Slot): readonly Mod[] { return slot < 0 ? [] : this.player(slot).doctrines.flatMap((d) => DOCTRINES[d]!.mods); }
  priceOf(slot: Slot, what: 'build' | 'upgrade' | 'recruit' | 'spell', id: string, level = 1): number {
    const base = what === 'build' ? BUILDINGS[id]!.cost : what === 'upgrade' ? BUILDINGS[id]!.upgrades[level - 1]?.cost ?? 0 : what === 'recruit' ? UNITS[id]!.cost ?? 0 : SPELLS[id]!.cost;
    const k: ModKey = what === 'recruit' ? 'recruitCost' : what === 'spell' ? 'spellCost' : 'buildCost';
    return Math.round(base * this.realmMod(slot, k, what === 'recruit' ? id : BUILDINGS[id]?.role));
  }
  realmMod(slot: Slot, k: ModKey, who?: string): number { return this.fold(this.modsOf(slot), k, who); }
  heroMod(id: number, k: ModKey): number {
    const u = this.unit(id)!;
    return this.fold([...this.modsOf(u.owner), ...(u.hero?.item ? ITEMS[u.hero.item]!.mods : [])], k, u.type);
  }
  heroAbilities(id: number): readonly string[] {
    const u = this.unit(id)!, item = u.hero?.item ? ITEMS[u.hero.item]?.ability : null;
    return [...UNITS[u.type]!.abilities, ...this.modsOf(u.owner).filter((m) => m.ability && m.who?.includes(u.type)).map((m) => m.ability!), ...(u.hero?.mastery ? [u.hero.mastery] : []), ...(item ? [item] : [])];
  }
  masteryOffer(id: number): readonly [string, string] | null { const u = this.unit(id); return u?.hero && u.hero.mastery === null && u.hero.level >= MASTERY_LEVEL ? MASTERIES[u.type]! : null; }
  royalProgress(slot: Slot): { have: number; need: number } | null {
    const q = this.player(slot).royalQuest;
    return q && { have: q.base, need: q.need };
  }
  sanctumLevel(slot: Slot): number { return this.state.buildings.find((b) => b.owner === slot && b.type.endsWith('_sanctum') && b.progress === 1)?.level ?? 0; }
  palaceLevel(slot: Slot): number { return this.building(this.player(slot).palace)?.level ?? 0; }
  guildRoster(id: number): { heroes: Unit[]; queued: number; dead: number; capacity: number } {
    const b = this.building(id)!;
    return { heroes: this.state.units.filter((u) => u.home === id && u.hero), queued: b.queue.filter((q) => q.kind === 'recruit').length, dead: 0, capacity: BUILDINGS[b.type]!.capacity?.[b.level - 1] ?? 0 };
  }
  incomePerMinute(slot: Slot): number { return 110 + 40 * this.state.buildings.filter((b) => b.owner === slot).length; }
  power(slot: Slot): number { return 100 + Math.round(this.state.tick / 10) * (slot + 1) + RULES.flagMin; }
}
