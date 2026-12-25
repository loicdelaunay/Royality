/** Mises en scène pour le banc d'essai et les captures : retouche un instantané de vraie partie. */
import { BUILDINGS, HEROES_BY_RACE, UNITS, buildingId } from '../../src/sim/content/index.ts';
import {
  Terrain, type Building, type BuildingRole, type HeroData, type MapData, type SimState, type Slot, type Unit, type UnitTypeId, type Zone, type ZoneKind,
} from '../../src/sim/types.ts';

export type SceneName = 'show' | 'fight' | 'build' | 'siege' | 'units' | 'zones' | 'empty';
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
    const hero: HeroData | null = def.role === 'hero' ? { name: 'Tancrède le Tardif', level: 1 + (s.nextId % 7), xp: 0, weapon: 1, armor: 1, potions: 1, trinket: 0, kills: 0, greed: 50, courage: 95, curiosity: 40, loyalty: 60, abilityCd: def.abilities.map(() => 0), untaxed: 0, item: null, extraCd: [] } : null;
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
  if (scene === 'zones') {
    const pal = palace(0), kinds: ZoneKind[] = ['plague', 'heal', 'thorns', 'fog', 'sanctify', 'quake'];
    kinds.forEach((kind, i) => {
      const z: Zone = { id: s.nextId++, kind, owner: 0, x: pal.x + 2 + (i % 3) * 7 - (i > 2 ? 7 : 0), y: pal.y + 9 - (i % 3) * 7 + (i > 2 ? 3 : 0) + 4, radius: 3, mag: 0, bornAt: s.tick - 30, until: s.tick + 9000 };
      s.zones.push(z);
    });
  }
  s.buildings.sort((a, b) => a.id - b.id);
  s.units.sort((a, b) => a.id - b.id);
  return JSON.stringify(s);
}
