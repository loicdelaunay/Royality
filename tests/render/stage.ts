/** Mises en scène pour le banc d'essai et les captures : retouche un instantané de vraie partie. */
import { BUILDINGS, HEROES_BY_RACE, ITEM_IDS, RULES, TITANS, UNITS, buildingId } from '../../src/sim/content/index.ts';
import {
  NEUTRAL, Terrain, type Building, type BuildingRole, type HeroData, type ItemId, type MapData, type ObjectiveState, type QuestKind, type SimState, type Slot, type Unit, type UnitTypeId, type Zone, type ZoneKind,
} from '../../src/sim/types.ts';

export type SceneName = 'show' | 'fight' | 'build' | 'siege' | 'units' | 'zones' | 'relics' | 'altar' | 'chest' | 'beasts' | 'ink' | 'boss' | 'power' | 'titans' | 'wonders' | 'blanc' | 'gomme' | 'empty';
/** Scènes des légendes, posées autour du palais du premier joueur. */
export const LEGEND_SCENES: readonly SceneName[] = ['relics', 'altar', 'chest', 'beasts', 'ink', 'boss', 'power', 'titans', 'wonders', 'blanc', 'gomme'];
const ROLES: BuildingRole[] = ['guild1', 'guild2', 'guild3', 'guild4', 'market', 'forge', 'sanctum', 'unique', 'inn', 'tower', 'house', 'graveyard'];

export function stage(snapshot: string, map: MapData, scene: SceneName): string {
  const s = JSON.parse(snapshot) as SimState & { sight?: unknown };
  const used = new Uint8Array(map.w * map.h);
  const mark = (x: number, y: number, n: number): void => { for (let j = -1; j <= n; j++) for (let i = -1; i <= n; i++) if (x + i >= 0 && y + j >= 0 && x + i < map.w && y + j < map.h) used[(y + j) * map.w + x + i] = 1; };
  for (const b of s.buildings) mark(b.x, b.y, BUILDINGS[b.type]!.size);
  const open = (x: number, y: number, n: number): boolean => {
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const t = map.terrain[(y + j) * map.w + x + i];
      if (x + i >= map.w || y + j >= map.h || x < 0 || y < 0 || used[(y + j) * map.w + x + i] || (t !== Terrain.Grass && t !== Terrain.Dirt && t !== Terrain.Road)) return false;
    }
    return true;
  };
  const near = (cx: number, cy: number, n: number): { x: number; y: number } | null => {
    for (let r = 3; r < 26; r++) for (let k = 0; k < r * 8; k++) {
      const a = (k / (r * 8)) * Math.PI * 2, x = Math.round(cx + Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * r);
      if (open(x, y, n)) { mark(x, y, n); return { x, y }; }
    }
    return null;
  };
  const building = (slot: Slot, type: string, x: number, y: number, over: Partial<Building> = {}): Building => {
    const def = BUILDINGS[type]!, level = over.level ?? 1;
    const b: Building = { id: s.nextId++, type, owner: slot, x, y, hp: def.hp[level - 1]!, level, progress: 1, gold: 0, queue: [], cooldown: 0, hurtAt: -9999, timer: 0, timer2: 0, bornAt: s.tick, ref: -1, ...over };
    s.buildings.push(b);
    return b;
  };
  const unit = (slot: Slot, type: UnitTypeId, x: number, y: number, over: Partial<Unit> = {}): Unit => {
    const def = UNITS[type]!;
    const hero: HeroData | null = def.role === 'hero' ? { name: 'Tancrède le Tardif', level: 1 + (s.nextId % 7), xp: 0, weapon: 1, armor: 1, potions: 1, trinket: 0, kills: 0, greed: 50, courage: 95, curiosity: 40, loyalty: 60, abilityCd: def.abilities.map(() => 0), untaxed: 0, item: null, extraCd: [], mastery: null, masteryBy: 0 } : null;
    const u: Unit = { id: s.nextId++, type, owner: slot, x, y, px: x, py: y, face: 1, hp: def.hp, maxHp: def.hp, activity: 'idle', target: 0, dx: -1, dy: -1, path: [], cooldown: 0, thinkAt: s.tick + 9999, effects: [], home: 0, inside: 0, gold: 0, expireAt: 0, hurtAt: -9999, hero, ...over };
    s.units.push(u);
    return u;
  };
  const palace = (slot: Slot): Building => s.buildings.find((b) => b.id === s.players[slot]!.palace)!;

  if (scene === 'show' || scene === 'build' || scene === 'siege') {
    s.players.forEach((p, slot) => {
      const pal = palace(slot);
      if (scene === 'show') { pal.level = 1 + (slot % 3); pal.hp = BUILDINGS[pal.type]!.hp[pal.level - 1]!; }
      ROLES.forEach((role, i) => {
        const type = buildingId(p.race, role), def = BUILDINGS[type]!, at = near(pal.x + 1, pal.y + 1, def.size);
        if (!at) return;
        const b = building(slot, type, at.x, at.y, { level: scene === 'show' ? Math.min(def.hp.length, 1 + (i % 2)) : 1 });
        if (scene === 'build') { b.progress = Math.min(0.98, (i + 0.5) / ROLES.length); b.hp *= b.progress; }
        if (scene === 'siege') b.hp *= 0.12 + (i / ROLES.length) * 0.6;
      });
      if (scene === 'siege') pal.hp *= 0.3;
    });
  }
  if (scene === 'show' || scene === 'units' || scene === 'fight') {
    const pal = palace(0), cx = pal.x + 2, cy = pal.y + 2;
    const all = s.players.flatMap((p, slot) => [...HEROES_BY_RACE[p.race], `${p.race}_collector`, `${p.race}_builder`, `${p.race}_caravan`, `${p.race}_guard`].map((t) => ({ t, slot })));
    const monsters = Object.values(UNITS).filter((u) => u.role === 'monster' || u.role === 'summon').map((u) => ({ t: u.id, slot: -1 }));
    const list = scene === 'units' ? [...all, ...monsters] : scene === 'show' ? all.filter((u) => u.slot === 0) : [];
    list.forEach(({ t, slot }, i) => {
      const col = i % 8, row = Math.floor(i / 8), x = cx + 4 + col * 1.35 - row * 1.5, y = cy + 5 - col * 1.35 - row * 1.5 + 6;
      unit(slot, t, Math.min(map.w - 1, Math.max(1, x)), Math.min(map.h - 1, Math.max(1, y)), { gold: t.endsWith('collector') ? 120 : 0, face: i % 3 === 0 ? -1 : 1 });
    });
    if (scene === 'fight') {
      // Mêlée : des héros réveillés au contact de monstres et d'ennemis.
      const at = near(cx + 5, cy + 5, 3) ?? { x: cx + 6, y: cy + 6 };
      for (let i = 0; i < 18; i++) {
        const mine = i % 2 === 0, types = mine ? HEROES_BY_RACE[s.players[0]!.race] : i % 4 === 1 && s.players[1] ? HEROES_BY_RACE[s.players[1]!.race] : ['mon_wolf', 'mon_orc', 'mon_troll', 'mon_goblin'];
        const slot = mine ? 0 : types[0]!.startsWith('mon_') ? -1 : 1;
        unit(slot, types[(i >> 1) % 4]!, at.x + (i % 6) * 0.8 + (mine ? 0 : 0.7), at.y + Math.floor(i / 6) * 1.1, { thinkAt: 0, activity: 'fight' });
      }
    }
  }
  if (LEGEND_SCENES.includes(scene)) legends(scene);
  if (scene === 'zones') {
    const pal = palace(0), kinds: ZoneKind[] = ['plague', 'heal', 'thorns', 'fog', 'sanctify', 'quake'];
    kinds.forEach((kind, i) => {
      const z: Zone = { id: s.nextId++, kind, owner: 0, x: pal.x + 2 + (i % 3) * 7 - (i > 2 ? 7 : 0), y: pal.y + 9 - (i % 3) * 7 + (i > 2 ? 3 : 0) + 4, radius: 3, mag: 0, bornAt: s.tick - 30, until: s.tick + 9000 };
      s.zones.push(z);
    });
  }
  /** Rangée d'emplacements devant le palais, parallèle à l'écran. */
  function row(n: number, gap: number, depth: number): { x: number; y: number }[] {
    const pal = palace(0);
    return Array.from({ length: n }, (_, i) => { const o = (i - (n - 1) / 2) * gap; return { x: pal.x + 2 + depth + o, y: pal.y + 2 + depth - o }; });
  }
  function quest(kind: QuestKind, item: ItemId, x: number, y: number, score: number[], hp = 1, beast = 'leg_boar'): void {
    const id = s.nextId++, type = kind === 'altar' ? 'quest_altar' : 'quest_chest', bx = Math.round(x) - 1, by = Math.round(y) - 1;
    const target = kind === 'beast' ? unit(NEUTRAL, beast, x, y, { hp: UNITS[beast]!.hp * hp, home: id }).id : building(NEUTRAL, type, bx, by, { hp: BUILDINGS[type]!.hp[0]! * hp }).id;
    s.quests.push({ id, kind, item, x: kind === 'beast' ? x : bx + 1, y: kind === 'beast' ? y : by + 1, target, bornAt: s.tick - 100, until: s.tick + 9000, score: s.players.map((_, i) => score[i] ?? 0) });
  }
  function legends(which: SceneName): void {
    const [mine, foes] = [HEROES_BY_RACE[s.players[0]!.race], HEROES_BY_RACE[s.players[1]?.race ?? 'undead']];
    const goal = (id: string, over: Partial<ObjectiveState>): ObjectiveState => ({ id, main: true, status: 'active', have: 0, need: 1, until: 0, x: -1, y: -1, target: 0, ...over });
    s.itemsSeen = [...ITEM_IDS];
    if (which === 'power') {
      // Un héros face à trois ennemis : le plateau d'essai des pouvoirs.
      const p = row(1, 0, 5.5)[0]!;
      unit(0, mine[0]!, p.x - 1.2, p.y + 1.2); unit(0, mine[2]!, p.x - 2.4, p.y + 1.4);
      foes.slice(0, 3).forEach((t, i) => unit(1, t, p.x + 1 + (i % 2) * 0.8, p.y - 1.4 + i * 0.7, { face: -1 }));
    } else if (which === 'relics') {
      row(6, 1.9, 4.5).forEach((p, i) => s.drops.push({ id: s.nextId++, item: ITEM_IDS[i]!, ...p, at: s.tick - 60, last: 0 }));
      row(6, 1.9, 7).forEach((p, i) => { const u = unit(i < 4 ? 0 : 1, i < 4 ? mine[i]! : foes[i - 4]!, p.x, p.y, { face: i % 2 ? -1 : 1 }); u.hero!.item = ITEM_IDS[6 + i]!; });
    } else if (which === 'titans') {
      // Les colosses des races présentes, le premier au joueur ; le dernier est blessé.
      const races = [...new Set(s.players.map((p) => p.race))];
      row(races.length, 4.6, 8).forEach((p, i) => {
        const slot = s.players.findIndex((o) => o.race === races[i]), u = unit(slot, TITANS[races[i]!], p.x, p.y, { face: i % 2 ? -1 : 1, hp: UNITS[TITANS[races[i]!]]!.hp * (1 - i * 0.25) });
        u.hero!.name = 'Godefroy le Fondateur'; u.hero!.level = 1 + i;
      });
      row(3, 1.7, 12).forEach((p, i) => unit(0, mine[i]!, p.x, p.y));
    } else if (which === 'wonders') {
      // Un monument qui dort, un autre où son colosse est presque prêt.
      row(Math.min(4, s.players.length), 7, 8).forEach((p, i) => {
        const type = buildingId(s.players[i]!.race, 'wonder'), b = building(i, type, Math.round(p.x) - 2, Math.round(p.y) - 2);
        b.queue.push({ kind: 'recruit', what: TITANS[s.players[i]!.race], ticksLeft: 600 * (0.75 - i * 0.22), ticksTotal: 600, paid: 2000 });
      });
    } else if (which === 'blanc') {
      s.scenario = { id: 'm17', objectives: [], fired: [], vars: {}, actors: {}, banned: [] };
      const at = near(palace(0).x + 7, palace(0).y + 7, 3) ?? { x: palace(0).x + 7, y: palace(0).y + 7 };
      building(NEUTRAL, 'lair_pencase', at.x, at.y);
      const cast = row(6, 1.9, 5);
      ['blank_crumb', 'blank_crumb', 'blank_brush', 'blank_eraser', 'npc_rature'].forEach((t, i) => unit(t.startsWith('blank_') ? NEUTRAL : 0, t, cast[i]!.x, cast[i]!.y, { face: i % 2 ? -1 : 1 }));
      s.scenario.actors['bearer.letter_c'] = unit(0, mine[0]!, cast[5]!.x, cast[5]!.y).id;
      row(3, 2.6, 2.6).slice(0, 2).forEach((p, i) => s.drops.push({ id: s.nextId++, item: ['letter_a', 'letter_b'][i]!, ...p, at: s.tick - 60, last: 0 }));
    } else if (which === 'gomme') {
      s.scenario = { id: 'm20', objectives: [], fired: [], vars: {}, actors: {}, banned: [] };
      const p = row(1, 0, 8.5)[0]!, u = unit(NEUTRAL, 'blank_boss', p.x, p.y, { hp: UNITS['blank_boss']!.hp * 0.7, face: -1 });
      s.scenario.vars[`immune.${u.id}`] = 1; s.scenario.actors['boss'] = u.id; s.scenario.objectives = [goal('boss', { x: p.x, y: p.y, target: u.id })];
      row(4, 1.8, 13).forEach((q, i) => unit(0, mine[i]!, q.x, q.y, { face: i % 2 ? -1 : 1 }));
    } else if (which === 'altar') {
      const [a, b] = row(2, 7, 6.5);
      quest('altar', 'crown_storm', a!.x, a!.y, [RULES.altarTicks * 0.66, RULES.altarTicks * 0.3]); quest('altar', 'dragon_egg', b!.x, b!.y, [RULES.altarTicks * 0.2, RULES.altarTicks * 0.45]);
      unit(0, mine[0]!, a!.x + 1.4, a!.y + 0.6); unit(0, mine[1]!, a!.x + 0.4, a!.y + 1.7); unit(0, mine[2]!, b!.x + 1.6, b!.y + 0.3); unit(1, foes[0]!, b!.x + 0.3, b!.y + 1.7, { face: -1 });
    } else if (which === 'chest') row(4, 3.4, 6.5).forEach((p, i) => quest('chest', ITEM_IDS[i + 2]!, p.x, p.y, [300 * i, 120 * i], [1, 0.7, 0.45, 0.2][i]));
    else if (which === 'beasts') row(3, 4.4, 6.5).forEach((p, i) => quest('beast', ITEM_IDS[i]!, p.x, p.y, [500 * i, 220 * i], [1, 0.62, 0.3][i], ['leg_boar', 'leg_owl', 'leg_knight'][i]));
    else {
      const far = palace(Math.min(1, s.players.length - 1));
      s.scenario = { id: 'm12', objectives: [], fired: [], vars: {}, actors: {}, banned: [] };
      if (which === 'boss') {
        const p = row(1, 0, 8.5)[0]!, u = unit(NEUTRAL, 'ink_boss', p.x, p.y, { hp: UNITS['ink_boss']!.hp * 0.62 });
        s.scenario.vars[`immune.${u.id}`] = 1; s.scenario.actors['boss'] = u.id; s.scenario.objectives = [goal('boss', { x: p.x, y: p.y, target: u.id }), goal('realms', { x: far.x + 2, y: far.y + 2, target: far.id })];
        row(4, 1.8, 13).forEach((q, i) => unit(0, mine[i]!, q.x, q.y, { face: i % 2 ? -1 : 1 }));
      } else {
        const at = near(palace(0).x + 7, palace(0).y + 7, 3) ?? { x: palace(0).x + 7, y: palace(0).y + 7 }, well = building(NEUTRAL, 'lair_inkwell', at.x, at.y);
        ['ink_blot', 'ink_blot', 'ink_quill', 'ink_scribe', 'npc_notary', 'sum_whelp'].forEach((t, i) => { const p = row(6, 1.8, 5)[i]!; unit(t.startsWith('ink_') ? NEUTRAL : 0, t, p.x, p.y, { face: i % 2 ? -1 : 1 }); });
        s.scenario.objectives = [goal('wells', { x: at.x + 1.5, y: at.y + 1.5, target: well.id }), goal('ally', { x: far.x + 2, y: far.y + 2 }), goal('raze', { main: false, x: palace(0).x - 3, y: palace(0).y + 8 })];
      }
    }
  }
  s.buildings.sort((a, b) => a.id - b.id);
  s.units.sort((a, b) => a.id - b.id);
  return JSON.stringify(s);
}
