/** Cartes des actes VII et VIII (livre II, Nains, Morts-vivants, puis tous ensemble). Coordonnées relatives au centre de la carte. */
import { Terrain } from '../../types.ts';
import { add, arc, spline, vec, type Vec } from '../../map/geom.ts';
import { onLand, over } from '../../map/sketch.ts';
import type { MissionMap } from './index.ts';

const { Grass, Dirt, Water, Rock, Forest } = Terrain;

/** m17 : trois lettres géantes gravées en relief dans le désert, un camp dans chacune ; au sud, l'atelier d'enseignes des Nains. */
export function m17(): MissionMap {
  const start = vec(-2, 34), a = vec(-33, -8), b = vec(0, -27), c = vec(34, -7);
  /** Écart entre le camp et la lettre exposée devant lui. */
  const show = vec(0, 4.6);
  const camps = { campA: a, campB: b, campC: c };
  return {
    spots: { ...camps, letter_a: add(a, show), letter_b: add(b, show), letter_c: add(c, vec(-4.6, 0)), raidW: vec(-42, 22), raidE: vec(42, 24), raidN: vec(17, -42) },
    plan: {
      id: 'm17', size: 112, n: 1, biome: 'desert', seed: 17207, start, edge: Rock,
      deposits: [{ at: vec(-13, 39) }, { at: vec(20, 30) }, { at: vec(-26, 25) }, { at: vec(1, 6) }],
      lairs: [
        { at: a, type: 'lair_pencase' }, { at: b, type: 'lair_pencase' }, { at: c, type: 'lair_pencase' },
        { at: vec(-40, 38), type: 'lair_burrow' }, { at: vec(36, 40), type: 'lair_goblin' }, { at: vec(-14, -14), type: 'lair_crypt' }, { at: vec(17, 6), type: 'lair_camp' },
      ],
      places: [{ at: vec(-42, 22), r: 2.5 }, { at: vec(42, 24), r: 2.5 }, { at: vec(17, -42), r: 2.5 }],
      tracks: [
        { line: [start, vec(-14, 24), vec(-24, 14), vec(-33, 6), a], kind: 'road' },
        { line: [start, vec(-1, 20), vec(-5, 6), vec(-3, -10), vec(0, -17), b], kind: 'road' },
        { line: [start, vec(12, 24), vec(22, 12), vec(27, -2), vec(30, -7), c], kind: 'road' },
        { line: [vec(-33, 6), vec(-42, 14), vec(-42, 22), vec(-40, 38)], kind: 'trail' },
        { line: [vec(22, 12), vec(34, 17), vec(42, 24), vec(36, 40)], kind: 'trail' },
        { line: [vec(0, -14), vec(15, -20), vec(20, -32), vec(17, -42)], kind: 'trail' },
        { line: [vec(-4, 0), vec(-14, -14), vec(-22, -22), vec(-22, -36)], kind: 'trail' },
        { line: [start, vec(-13, 39)], kind: 'trail' }, { line: [vec(12, 24), vec(20, 30)], kind: 'trail' },
      ],
      draw(s) {
        s.rim(2.2, 2.6, false, () => Rock);
        const ink = (pts: readonly Vec[], at: Vec): void => s.stroke(pts.map((p) => add(at, p)), 1.55, Rock, { rough: 0.25 });
        // Un A : deux jambes, une barre, ouvert par le bas.
        ink([vec(-10, 11), vec(0, -12), vec(10, 11)], a); ink([vec(-4.6, -3.4), vec(4.6, -3.4)], a);
        // Un B, dont la panse du bas a cédé côté atelier.
        ink([vec(-9, -20), vec(-9, 10), vec(-5, 10.5)], b); ink([vec(-9, -20), vec(1, -20), vec(6.5, -17), vec(7, -11), vec(2, -7), vec(8, -5), vec(11, 0), vec(10.5, 6), vec(6, 10)], b); ink([vec(-4, -7), vec(2, -7)], b);
        // Un C, ouvert vers l'est, avec une brèche de contrebandier au dos.
        s.stroke(arc(c, 11.5, 0.12, 0.45, 10), 1.55, Rock, { rough: 0.25 }); s.stroke(arc(c, 11.5, 0.55, 0.88, 10), 1.55, Rock, { rough: 0.25 });
        for (const [x, y, k] of [[-20, 4, 2.6], [12, -10, 2.6], [28, 16, 2.6], [-34, -32, 2.8], [32, -34, 2.8]] as const) s.blob(vec(x, y), k, onLand(Dirt), { stretch: 3, turn: 0.07 });
        s.blob(vec(9, 14), 2.4, onLand(Rock), { stretch: 1.7, turn: 0.1 });
        s.blob(vec(-14, 6), 2.4, onLand(Rock), { stretch: 1.7, turn: 0.35 });
        s.blob(vec(-24, 40), 2.8, onLand(Forest), { stretch: 1.6 });
        s.blob(vec(-26, -40), 3, onLand(Forest), { stretch: 1.6, turn: 0.1 });
        s.blob(vec(40, -34), 2.8, onLand(Forest), { stretch: 1.6, turn: 0.4 });
        s.blob(vec(14, -2), 2, over(Water, Grass, Dirt), { stretch: 1.6, turn: 0.1, rough: 0.5 });
        s.stroke(arc(start, 15.8, 0.04, 0.12, 6), 2, onLand(Forest), { rough: 1 });
      },
    },
  };
}

/** m18 : un cratère de montagne et ses trois cols en trident ; la Grande Forge fume sur la terrasse, derrière le palais. */
export function m18(): MissionMap {
  const start = vec(0, 8), forge = vec(1, 20.5), west = vec(-41, 0), east = vec(41, 2), north = vec(3, -41);
  return {
    spots: { forge, west, east, north, passW: vec(-22, 4), passE: vec(22, 5), passN: vec(1, -15) },
    plan: {
      id: 'm18', size: 96, n: 1, biome: 'snow', seed: 18211, start, edge: Rock,
      deposits: [{ at: vec(-10.5, 14) }, { at: vec(12, 14) }, { at: vec(-31, -9) }, { at: vec(12, -30) }],
      lairs: [{ at: vec(32, -11), type: 'lair_burrow' }, { at: vec(-12, -33), type: 'lair_goblin' }],
      places: [{ at: forge, r: 5.6 }, { at: west, r: 2.5 }, { at: east, r: 2.5 }, { at: north, r: 2.5 }],
      tracks: [
        { line: [start, vec(-12, 5), vec(-22, 4), vec(-32, 0), west], kind: 'road' },
        { line: [start, vec(12, 6), vec(22, 5), vec(32, 4), east], kind: 'road' },
        { line: [start, vec(-1, -4), vec(1, -15), vec(-2, -27), north], kind: 'road' },
        { line: [start, forge], kind: 'road' },
        { line: [vec(-32, 0), vec(-31, -9), vec(-24, -22), vec(-12, -33), vec(-2, -30)], kind: 'trail' },
        { line: [vec(0, -28), vec(12, -30), vec(24, -22), vec(32, -11), vec(34, 3)], kind: 'trail' },
      ],
      draw(s) {
        s.each(() => Rock);
        s.blob(vec(0, 11), 17.5, Grass, { rough: 1.6 });
        const dig = (line: readonly Vec[], w: (t: number) => number): void => s.stroke(spline(line), w, Grass, { rough: 0.9 });
        // Chaque col se resserre en son milieu : c'est là qu'on plante les tours.
        const neck = (t: number): number => 3 + 5 * Math.abs(t - 0.4);
        dig([vec(-12, 5), vec(-22, 4), vec(-32, 0), vec(-43, 0)], neck);
        dig([vec(12, 6), vec(22, 5), vec(32, 4), vec(43, 2)], neck);
        dig([vec(-1, -4), vec(1, -15), vec(-2, -27), vec(3, -43)], neck);
        dig([vec(-33, 0), vec(-31, -9), vec(-24, -22), vec(-12, -33), vec(-2, -30)], () => 3.8);
        dig([vec(0, -28), vec(12, -30), vec(24, -22), vec(32, -11), vec(34, 3)], () => 3.8);
        // Lacs de cratère et sapins des versants.
        s.blob(vec(-14, -13), 4.2, over(Water, Rock), { stretch: 1.5, turn: 0.38, rough: 0.8 });
        s.blob(vec(15, -12), 4.2, over(Water, Rock), { stretch: 1.5, turn: 0.12, rough: 0.8 });
        for (const [x, y, r] of [[-24, 22, 6], [25, 24, 6], [0, 36, 5], [-38, -26, 5], [38, -28, 5], [-40, 20, 4], [40, 20, 4]] as const) s.blob(vec(x, y), r, over(Forest, Rock), { stretch: 1.5, turn: 0.1 });
      },
    },
  };
}

/** m19 : un marais dont le cimetière a été gommé : des rangées de stèles, une croix d'eau morte, et deux palais blancs au nord. */
export function m19(): MissionMap {
  const start = vec(-3, 36), elves = vec(-34, -27), humans = vec(34, -25), yard = vec(0, 2);
  return {
    spots: { elves, humans, yard },
    plan: {
      id: 'm19', size: 112, n: 1, biome: 'swamp', seed: 19219, start, guests: [elves, humans], edge: Water,
      deposits: [{ at: vec(-14, 40) }, { at: add(elves, vec(-10, 4)) }, { at: add(humans, vec(10, 3)) }, { at: vec(22, 34) }, { at: vec(-35, 13) }, { at: vec(36, 9) }, { at: vec(0, -34) }],
      lairs: [
        { at: vec(-38, 34), type: 'lair_burrow' }, { at: vec(39, 34), type: 'lair_goblin' }, { at: vec(-41, -4), type: 'lair_nest' }, { at: vec(43, -4), type: 'lair_crypt' }, { at: vec(1, -44), type: 'lair_burrow' },
      ],
      places: [{ at: yard, r: 4, once: true }],
      tracks: [
        { line: [start, vec(-16, 28), vec(-26, 20), vec(-33, 8), vec(-32, -8), elves], kind: 'road' },
        { line: [start, vec(12, 28), vec(25, 22), vec(33, 10), vec(32, -8), humans], kind: 'road' },
        { line: [elves, vec(-20, -31), vec(-8, -29), vec(8, -30), vec(20, -29), humans], kind: 'road' },
        { line: [start, vec(-2, 24), vec(0, 13), yard, vec(0, -12), vec(0, -28)], kind: 'trail' },
        { line: [vec(-33, 6), vec(-18, 3), yard, vec(18, 2), vec(33, 5)], kind: 'trail' },
        { line: [start, vec(-14, 40)], kind: 'trail' }, { line: [vec(25, 22), vec(39, 34)], kind: 'trail' }, { line: [vec(-26, 20), vec(-38, 34)], kind: 'trail' }, { line: [vec(0, -28), vec(1, -44)], kind: 'trail' },
      ],
      draw(s) {
        s.weave(0.12, 0.62, onLand(Water));
        s.weave(0.13, 0.7, onLand(Forest));
        s.rim(2.4, 3.2, true, (v) => (v > 0.2 ? Forest : Water));
        // Le cimetière : un enclos rasé, quatre carrés de stèles, et la croix que l'effaceur a laissée au milieu.
        s.blob(yard, 18, Dirt, { rough: 0.8 });
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) s.blob(add(yard, vec(sx * (5 + i * 4), sy * (5 + j * 4))), i + j === 4 ? 0 : 1, onLand(Rock), { rough: 0.02 });
        for (const a of [0, 0.25, 0.5, 0.75]) { s.stroke(arc(yard, 20.4, a + 0.035, a + 0.215, 12), 1.1, over(Water, Grass, Forest, Dirt), { rough: 0.3 }); }
        s.blob(vec(-20, 40), 2.4, onLand(Forest), { stretch: 1.5 });
        s.blob(vec(12, 43), 2.4, onLand(Forest), { stretch: 1.6 });
        s.blob(vec(-14, -42), 4.6, Water, { stretch: 1.5, rough: 1.2 });
        s.blob(vec(16, -42), 4.6, Water, { stretch: 1.5, rough: 1.2 });
        for (const [c, a] of [[elves, 0.45], [humans, 0.98]] as const) s.stroke(arc(c, 15.8, a, a + 0.08, 6), 2.1, onLand(Forest), { rough: 1 });
      },
    },
  };
}

/** m20 : le dernier trait. Un large coup de gomme en travers du désert, quatre palais adossés au bord sud-ouest pour l'arrêter. */
export function m20(): MissionMap {
  const start = vec(-9, 14), human = vec(-39, -11), elf = vec(14, 40), dwarf = vec(-39, 38), gate = vec(41, -41);
  return {
    spots: { gate, wake: vec(20, -19), human, elf, dwarf },
    plan: {
      id: 'm20', size: 112, n: 1, biome: 'desert', seed: 20231, start, guests: [human, elf, dwarf], edge: Rock,
      deposits: [{ at: vec(-10, 25.5) }, { at: add(human, vec(-9.5, -5)) }, { at: add(elf, vec(10.5, 4)) }, { at: add(dwarf, vec(-9, 4)) }, { at: vec(-14, -14) }, { at: vec(30, 14) }],
      lairs: [{ at: vec(-20, -40), type: 'lair_goblin' }, { at: vec(42, 22), type: 'lair_burrow' }],
      places: [{ at: gate, r: 6 }, { at: vec(20, -19), r: 7 }],
      tracks: [
        { line: [gate, vec(31, -31), vec(20, -19), vec(8, -5), start], kind: 'road' },
        { line: [start, vec(-21, 8), vec(-30, -2), human], kind: 'road' },
        { line: [start, vec(-1, 26), vec(5, 35), elf], kind: 'road' },
        { line: [start, vec(-20, 23), vec(-29, 32), dwarf], kind: 'road' },
        { line: [human, vec(-41, 6), vec(-42, 20), dwarf], kind: 'trail' }, { line: [dwarf, vec(-22, 43), vec(-6, 44), elf], kind: 'trail' },
        { line: [human, vec(-31, -24), vec(-20, -40), vec(2, -38), vec(20, -40), gate], kind: 'trail' },
        { line: [elf, vec(26, 26), vec(30, 14), vec(41, -2), vec(41, -20), gate], kind: 'trail' }, { line: [vec(28, 20), vec(42, 22)], kind: 'trail' }, { line: [vec(-21, 8), vec(-14, -14)], kind: 'trail' },
      ],
      draw(s) {
        s.rim(2.2, 2.8, false, () => Rock);
        // Le coup de gomme : une bande nue, bordée de copeaux de pierre, de la porte jusqu'au palais du joueur.
        s.stroke([gate, vec(20, -19), vec(2, 1)], (t) => 9.5 - t * 3, over(Dirt, Grass, Rock), { rough: 0.7 });
        for (let i = 0; i < 6; i++) for (const side of [-1, 1]) s.blob(vec(33 - i * 6 + side * 8.4, -32 + i * 6 + side * 8.4), 1.5 + (i % 2) * 0.5, onLand(Rock), { stretch: 2.2, turn: 0.375, rough: 0.3 });
        s.blob(vec(8, -34), 3.4, onLand(Rock), { stretch: 1.8, turn: 0.1 });
        s.blob(vec(33, -3), 3.4, onLand(Rock), { stretch: 1.8, turn: 0.4 });
        s.blob(vec(-6, -26), 4, Water, { stretch: 2, turn: 0.42, rough: 0.9 });
        s.blob(vec(22, 8), 3.6, Water, { stretch: 2, turn: 0.33, rough: 0.9 });
        s.blob(vec(-28, 16), 3, onLand(Forest), { stretch: 1.6, turn: 0.2 });
        s.blob(vec(-14, 36), 2.8, onLand(Forest), { stretch: 1.6, turn: 0.1 });
        s.blob(vec(-41, -34), 3.4, onLand(Forest), { stretch: 1.6, turn: 0.35 });
        s.blob(vec(38, 38), 3.6, onLand(Forest), { stretch: 1.6, turn: 0.35 });
        for (const [c, a] of [[human, 0.55], [elf, 0.05], [dwarf, 0.3]] as const) s.stroke(arc(c, 15.7, a, a + 0.07, 6), 2, onLand(Forest), { rough: 1 });
      },
    },
  };
}
