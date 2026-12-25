/** Plans de jeu : tout ce qu'on voit est rendu par le moteur du jeu, sur des parties mises en scène. */
import { BUILDINGS, UNITS } from '../../src/sim/content/index.ts';
import type { Building, BuildingRole, Unit } from '../../src/sim/types.ts';
import { clamp, k, label, out, type MakeShot } from './kit.ts';
import { heroSheet, Play, type Move } from './set.ts';

const HUMAN = 1, RED = 0, GREEN = 2, ORANGE = 4, TEAL = 5;

/** « Vous bâtissez. Vous recrutez. Vous payez. » : une ville se déplie. */
export const build: MakeShot = async (film) => {
  const sites: Building[] = [];
  let cx = 0, cy = 0;
  const play = await Play.open(film, {
    map: { kind: 'fixed', id: 'dragon_crown' }, races: ['human', 'undead'], colors: [HUMAN, RED],
    dress: (s) => {
      const p = s.palace(0); cx = p.x + 2; cy = p.y + 2; p.level = 2; p.hp = BUILDINGS[p.type]!.hp[1]!;
      const plan: [BuildingRole, number, number, number][] = [['guild1', 6, -1, 1], ['market', -1, 6, 1], ['tower', 5, 5, 1], ['guild4', 7, -6, 1], ['forge', -6, 7, 1], ['house', 3, 8, 1], ['house', 9, 3, 1], ['sanctum', -7, 1, 2], ['guild2', 1, -7, 1], ['inn', 6, 9, 1], ['tower', 11, -2, 1], ['house', -2, 10, 1]];
      for (const [role, x, y, level] of plan) sites.push(s.build(0, role, cx + x, cy + y, { progress: 0.01, level }));
      for (const u of s.s.units.filter((u) => u.type === 'human_builder')) s.s.units.splice(s.s.units.indexOf(u), 1);
    },
  });
  const ids = sites.map((b) => b.id), done = new Set<number>(), dur = 6.5;
  const move: Move = { from: [cx + 1.5, cy + 1.5, 24], to: [cx + 3, cy + 3, 36], dur };
  const words = [label(film, 'Bâtissez.', { x: 960, y: 900, at: 0.45, off: 1.65 }), label(film, 'Recrutez.', { x: 960, y: 900, at: 1.75, off: 3.2, tilt: 2, kind: 'night' }), label(film, 'Payez.', { x: 960, y: 900, at: 3.35, off: 4.35, tilt: -2, kind: 'gold' }), label(film, 'Surtout, payez.', { x: 960, y: 900, at: 4.5, tilt: 2, kind: 'gold' })];
  let spawned = 0;
  return {
    frame: (t) => {
      play.to(t, move, (now) => {
        const st = play.session.sim.state;
        ids.forEach((id, i) => {
          const b = play.session.sim.building(id), from = 0.25 + i * 0.36, x = k(now, from, from + 0.75);
          if (!b || done.has(id)) return;
          b.progress = Math.max(0.01, Math.min(0.99, out(x))); b.hp = BUILDINGS[b.type]!.hp[b.level - 1]! * b.progress;
          if (x >= 1) { b.progress = 1; done.add(id); play.say({ t: 'buildingDone', id, type: b.type, owner: 0 }); }
        });
        // Les héros sortent de la guilde pendant « Recrutez ».
        if (now > 1.9 + spawned * 0.32 && spawned < 5) {
          const g = play.session.sim.building(ids[0]!), src = st.units.find((u) => u.type === 'human_guard');
          if (g && src) {
            const type = ['human_knight', 'human_ranger', 'human_knight', 'human_cleric', 'human_mage'][spawned]!, id = st.nextId++;
            const u: Unit = { ...structuredClone(src), id, type, hero: heroSheet(type, id), hp: UNITS[type]!.hp, maxHp: UNITS[type]!.hp, x: g.x + 1.5 - 0.6 + spawned * 0.5, y: g.y + 3.6, px: g.x + 1.5, py: g.y + 3.6, home: 0, activity: 'wander', target: 0, dx: g.x + 1 + spawned * 1.5, dy: g.y + 6 + (spawned % 2) * 1.4, path: [], thinkAt: st.tick + 400 };
            st.units.push(u); play.say({ t: 'unitSpawned', id, type, owner: 0 });
          }
          spawned++;
        }
        if (now > 3.4 && Math.floor(now * 9) !== Math.floor((now - 1 / 30) * 9)) play.say({ t: 'gold', slot: 0, amount: 40 + (Math.floor(now * 9) * 17) % 60, x: cx + (Math.floor(now * 9) * 3.7) % 8 - 1, y: cy + (Math.floor(now * 9) * 2.3) % 8 - 1 });
      });
      for (const w of words) w(t);
    },
    dispose: () => play.close(),
  };
};

/** « Vos héros n'obéissent à personne » : la troupe flâne, bavarde, un seul part. */
export const heroes: MakeShot = async (film) => {
  let cx = 0, cy = 0; const crew: number[] = [];
  const play = await Play.open(film, {
    map: { kind: 'fixed', id: 'dragon_crown' }, races: ['human', 'undead'], colors: [HUMAN, RED], seed: 4,
    dress: (s) => {
      const p = s.palace(0); cx = p.x + 9; cy = p.y + 9;
      s.build(0, 'inn', cx - 4, cy - 1); s.build(0, 'guild2', cx - 1, cy - 5); s.build(0, 'market', cx + 4, cy - 4); s.build(0, 'house', cx - 5, cy + 3); s.build(0, 'guild1', p.x + 6, p.y - 1);
      for (const [i, type] of ['human_knight', 'human_mage', 'human_ranger', 'human_cleric', 'human_knight', 'human_ranger'].entries()) {
        const a = i * 1.05; crew.push(s.unit(0, type, cx + 0.6 + Math.cos(a) * (1.5 + (i % 2) * 0.7), cy + 0.6 + Math.sin(a) * (1.5 + (i % 2) * 0.7), { thinkAt: 999999, face: Math.cos(a) - Math.sin(a) > 0 ? -1 : 1 }).id);
      }
    },
  });
  const move: Move = { from: [cx, cy, 13.5], to: [cx + 0.7, cy + 0.7, 16], dur: 6 };
  const talk: [number, number, 'idle' | 'flagRefuse' | 'rest' | 'shop', number][] = [[0.3, 0, 'idle', 1], [1.3, 3, 'rest', 2], [2.3, 2, 'flagRefuse', 0], [3.4, 1, 'idle', 4], [4.3, 5, 'flagRefuse', 3]];
  const word = label(film, 'Ils ont leur caractère.', { x: 960, y: 920, at: 3.75, tilt: -1.5 });
  let said = 0;
  return {
    frame: (t) => {
      play.to(t, move, (now) => {
        while (said < talk.length && now >= talk[said]![0]) { const [, who, kind, n] = talk[said++]!; play.say({ t: 'speech', id: crew[who]!, kind, n }); }
        // Petits pas sur place : personne ne tient en rang.
        crew.forEach((id, i) => {
          const u = play.session.sim.unit(id); if (!u) return;
          const beat = Math.floor((now + i * 0.7) / 1.7), on = (now + i * 0.7) % 1.7 < 0.55, dir = (beat + i) % 2 ? 1 : -1;
          if (on) { u.px = u.x; u.py = u.y; u.x += dir * 0.012; u.y -= dir * 0.012; u.face = dir; u.activity = 'wander'; } else { u.px = u.x; u.py = u.y; u.activity = 'idle'; }
        });
      });
      word(t);
    },
    dispose: () => play.close(),
  };
};

/** « Posez une prime, et les braves accourent ! » : le dragon et sa mise à prix. */
export const bounty: MakeShot = async (film) => {
  let cx = 0, cy = 0, dragon = 0, shy = 0;
  const brave: number[] = [];
  const play = await Play.open(film, {
    map: { kind: 'random', seed: 21, biome: 'meadow', size: 'medium', players: 2 }, races: ['human', 'undead'], colors: [HUMAN, RED], calm: () => dragon,
    dress: (s) => {
      const c = s.field(13, 24); cx = c.x; cy = c.y;
      s.s.buildings = s.s.buildings.filter((b) => b.owner >= 0);
      dragon = s.unit(-1, 'mon_dragon', cx + 2.4, cy - 2.4, { thinkAt: 0, face: -1, hp: 5200, maxHp: 5200 }).id;
      for (const u of s.troop(0, ['human_knight', 'human_ranger', 'human_knight', 'human_mage', 'human_ranger', 'human_cleric'], 9, cx - 3.6, cy + 3.6, 1.35, { thinkAt: 999999 })) brave.push(u.id);
      shy = s.unit(0, 'human_mage', cx - 5.4, cy + 2.4, { thinkAt: 999999 }).id;
    },
  });
  const move: Move = { from: [cx - 1.0, cy - 0.4, 19], to: [cx - 0.4, cy - 1.5, 16], dur: 6.6 };
  const words = [label(film, 'Posez une prime…', { x: 960, y: 920, at: 0.45, off: 2.3, kind: 'gold' }), label(film, '…et regardez qui vient.', { x: 960, y: 920, at: 2.5, off: 5.0, tilt: 2 })];
  let flagged = false, gone = false, muttered = false;
  return {
    frame: (t) => {
      play.to(t, move, (now) => {
        const sim = play.session.sim, st = sim.state, d = sim.unit(dragon);
        if (!flagged && now > 0.55 && d) {
          flagged = true;
          play.session.send({ t: 'flag', kind: 'attack', x: d.x, y: d.y, target: dragon, gold: 1000 });
          play.say({ t: 'speech', id: brave[1]!, kind: 'flagAccept', n: 0 });
        }
        if (!gone && now > 1.25) { gone = true; for (const id of brave) { const u = sim.unit(id); if (u) u.thinkAt = st.tick + (id % 5); } }
        if (d) { d.hp = Math.max(d.hp, 2600); d.effects = []; }
        for (const id of brave) { const u = sim.unit(id); if (u) u.hp = Math.max(u.hp, u.maxHp * 0.4); }
        if (!muttered && now > 4.9) { muttered = true; play.say({ t: 'speech', id: shy, kind: 'flagRefuse', n: 2 }); }
      });
      for (const w of words) w(t);
    },
    dispose: () => play.close(),
  };
};

/** « Et quand la diplomatie échoue… » : deux armées se font face, lentement. */
export const face: MakeShot = async (film) => {
  let cx = 0, cy = 0;
  const play = await Play.open(film, {
    map: { kind: 'random', seed: 33, biome: 'swamp', size: 'medium', players: 2 }, races: ['human', 'undead'], colors: [HUMAN, RED],
    dress: (s) => {
      const c = s.field(13, 24); cx = c.x; cy = c.y;
      s.s.buildings = s.s.buildings.filter((b) => b.owner >= 0);
      const still = { thinkAt: 999999 };
      s.troop(0, ['human_knight', 'human_knight', 'human_ranger', 'human_cleric', 'human_mage'], 11, cx - 2.7, cy + 2.7, 1.25, { ...still, face: 1 });
      s.troop(1, ['undead_deathknight', 'undead_ghoul', 'sum_skeleton', 'undead_necromancer', 'undead_banshee'], 11, cx + 2.7, cy - 2.7, 1.25, { ...still, face: -1 });
    },
  });
  const move: Move = { from: [cx - 0.6, cy - 0.6, 18], to: [cx - 0.6, cy - 0.6, 13.6], dur: 3.4 };
  return {
    frame: (t) => {
      play.to(t, move, () => { for (const u of play.session.sim.state.units) { u.cooldown = 99; u.path = []; u.dx = -1; u.dy = -1; u.target = 0; u.activity = 'idle'; u.thinkAt = 999999; u.px = u.x; u.py = u.y; u.face = u.owner === 0 ? 1 : -1; } });
    },
    dispose: () => play.close(),
  };
};

interface War { map: Parameters<typeof Play.open>[1]['map']; races: Parameters<typeof Play.open>[1]['races']; colors: number[]; spells: [at: number, id: string, dx: number, dy: number, r: number][]; dur: number; zoom?: [number, number]; units: [string[], string[]]; town?: boolean }
const war = (w: War): MakeShot => async (film) => {
  let cx = 0, cy = 0;
  const play = await Play.open(film, {
    map: w.map, races: w.races, colors: w.colors, seed: 8,
    dress: (s) => {
      const p = s.palace(1), dx = p.x + 2 < s.map.w / 2 ? 1 : -1, dy = p.y + 2 < s.map.h / 2 ? 1 : -1; const c = s.spot(p.x + 2 + dx * 9 - 5, p.y + 2 + dy * 9 - 5, 10); cx = c.x + 5; cy = c.y + 5;
      s.s.buildings = s.s.buildings.filter((b) => b.owner >= 0);
      for (const [role, x, y, hp] of [['tower', 4, 4, 0.5], ['guild1', 9, 1, 0.35], ['market', 1, 9, 0.25], ['guild3', 13, 3, 0.6], ['tower', 3, 13, 0.4], ['house', 12, -1, 0.3], ['forge', -2, 12, 0.5]] as const) {
        const b = s.build(1, role, p.x + 2 + dx * x, p.y + 2 + dy * y); b.hp *= hp;
        // Une construction tombée dans l'arène gênerait la mêlée.
        if (Math.abs(b.x + 1.5 - cx) < 5 && Math.abs(b.y + 1.5 - cy) < 5) s.s.buildings.splice(s.s.buildings.indexOf(b), 1);
      }
      p.hp *= 0.55;
      s.troop(0, w.units[0], 13, cx + dx * 2.6, cy + dy * 2.6, 1.35);
      s.troop(1, w.units[1], 10, cx - dx * 0.4, cy - dy * 0.4, 1.35);
    },
  });
  play.session.advance(250); play.session.advance(250); play.session.advance(250);
  const z = w.zoom ?? [19, 16], move: Move = { from: [cx - 2.1, cy - 0.7, z[0]], to: [cx - 1.1, cy - 1.9, z[1]], dur: w.dur };
  let cast = 0;
  return {
    frame: (t) => play.to(t, move, (now) => {
      while (cast < w.spells.length && now >= w.spells[cast]![0]) { const [, spell, dx, dy, radius] = w.spells[cast++]!; play.say({ t: 'spell', slot: 0, spell, x: cx + dx, y: cy + dy, radius }); }
      for (const u of play.session.sim.state.units) if (u.hero) u.hp = Math.max(u.hp, u.maxHp * 0.25);
    }),
    dispose: () => play.close(),
  };
};
export const storm = war({ map: { kind: 'random', seed: 5, biome: 'swamp', size: 'small', players: 2 }, races: ['human', 'undead'], colors: [HUMAN, RED], dur: 2.4, units: [['human_knight', 'human_ranger', 'human_mage', 'human_knight', 'human_cleric'], ['undead_ghoul', 'undead_deathknight', 'sum_skeleton', 'undead_banshee']], spells: [[0.15, 'human_lightning', -1.2, 0.8, 1.6], [0.65, 'human_lightning', 1.4, -1.6, 1.6], [1.15, 'human_judgement', 0, -0.6, 3.2]] });
export const stars = war({ map: { kind: 'fixed', id: 'oasis' }, races: ['elf', 'dwarf'], colors: [GREEN, ORANGE], dur: 2.2, units: [['elf_archer', 'elf_blade', 'elf_druid', 'elf_archer', 'sum_treant'], ['dwarf_breaker', 'dwarf_crossbow', 'dwarf_priest', 'dwarf_bombardier']], spells: [[0.1, 'elf_starfall', 0, 0, 3.8], [1.0, 'elf_thorns', 1.6, -1.6, 2.8]] });
export const quake = war({ map: { kind: 'fixed', id: 'frost_fjords' }, races: ['dwarf', 'elf'], colors: [ORANGE, TEAL], dur: 2.2, units: [['dwarf_breaker', 'dwarf_bombardier', 'dwarf_crossbow', 'sum_golem', 'dwarf_priest'], ['elf_blade', 'elf_archer', 'elf_druid', 'elf_bard']], spells: [[0.1, 'dwarf_barrage', -0.8, 0.8, 2.4], [0.75, 'dwarf_quake', 0.4, -0.4, 4.5]] });

/** « Le palais ! » : le palais du joueur tombe, et tout le royaume avec lui. */
export const fall: MakeShot = async (film) => {
  let cx = 0, cy = 0;
  const play = await Play.open(film, {
    map: { kind: 'fixed', id: 'two_fords' }, races: ['undead', 'human'], colors: [TEAL, HUMAN], seed: 3,
    dress: (s) => {
      const p = s.palace(1); cx = p.x + 2; cy = p.y + 2; p.level = 3; p.hp = BUILDINGS[p.type]!.hp[2]! * 0.32;
      s.s.buildings = s.s.buildings.filter((b) => b.owner >= 0);
      for (const [role, x, y] of [['guild1', 6, -1], ['market', -2, 6], ['tower', 5, 5], ['forge', -7, 1], ['guild4', 1, -7], ['house', 8, 4], ['house', 4, 9]] as const) { const b = s.build(1, role, cx + x, cy + y); b.hp *= 0.35; }
      s.troop(0, ['undead_deathknight', 'undead_ghoul', 'sum_skeleton', 'undead_necromancer', 'undead_ghoul', 'undead_banshee'], 15, cx + 3.6, cy + 3.6, 1.25);
      s.troop(1, ['human_knight', 'human_guard', 'human_cleric'], 5, cx + 2.4, cy + 2.4, 1.2);
    },
  });
  play.session.advance(500);
  let quip = false;
  const move: Move = { from: [cx + 1.2, cy + 1.2, 17], to: [cx + 1, cy + 1, 25], dur: 4.5 };
  return {
    frame: (t) => play.to(t, move, (now) => {
      const p = play.session.sim.building(play.session.sim.player(1).palace), ghoul = play.session.sim.state.units.find((u) => u.type === 'undead_necromancer');
      if (!quip && now > 0.5 && ghoul) { quip = true; play.say({ t: 'speech', id: ghoul.id, kind: 'kill', n: 0 }); }
      if (!p) return;
      const max = BUILDINGS[p.type]!.hp[2]!;
      // Le palais tient jusqu'à la réplique, puis cède d'un coup.
      p.hp = now < 2.6 ? Math.max(p.hp, max * clamp(0.3 - now * 0.09, 0.05, 1)) : Math.min(p.hp, 1);
    }),
    dispose: () => play.close(),
  };
};
