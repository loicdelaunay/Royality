/** Cartes des actes V et VI (livre II, Humains puis Elfes). Coordonnées relatives au centre de la carte. */
import { Terrain } from '../../types.ts';
import { add, arc, polar, spline, vec, type Vec } from '../../map/geom.ts';
import { onLand, over } from '../../map/sketch.ts';
import type { MissionMap } from './index.ts';

const { Grass, Dirt, Water, Rock, Forest } = Terrain;
const O = vec(0, 0);

/** m13 : un bourg-marché entre deux rivières, une grand-route d'un bord à l'autre, et un Plumier à chaque bout. */
export function m13(): MissionMap {
  const start = vec(0, 2), west = vec(-38, -7), east = vec(38, 9);
  return {
    spots: { west, east, gateW: vec(-23, -3), gateE: vec(23, 6), northW: vec(-28, -30), southE: vec(28, 31) },
    plan: {
      id: 'm13', size: 96, n: 1, biome: 'meadow', seed: 13131, start, edge: Forest,
      deposits: [{ at: vec(2, -10.5) }, { at: vec(-8, 24) }, { at: vec(10, -29) }],
      lairs: [{ at: west, type: 'lair_pencase' }, { at: east, type: 'lair_pencase' }, { at: vec(-20, 33), type: 'lair_goblin' }, { at: vec(24, -32), type: 'lair_goblin' }],
      places: [{ at: vec(-28, -30), r: 3 }, { at: vec(28, 31), r: 3 }],
      tracks: [
        { line: [west, vec(-30, -5), vec(-18, -2), start, vec(18, 5), vec(30, 7), east], kind: 'road' },
        { line: [start, vec(3, -12), vec(8, -22), vec(10, -29), vec(24, -32)], kind: 'trail' },
        { line: [start, vec(-3, 14), vec(-8, 24), vec(-20, 33)], kind: 'trail' },
        { line: [vec(-32, -6), vec(-33, -18), vec(-28, -30), vec(-10, -34), vec(10, -29)], kind: 'trail' },
        { line: [vec(32, 8), vec(34, 20), vec(28, 31), vec(10, 34), vec(-8, 24)], kind: 'trail' },
      ],
      draw(s) {
        s.rim(3, 3, true, (v) => (v > 0.6 ? Rock : Forest));
        // Deux rivières en parenthèses autour du bourg : la route les passe sur un seul pont chacune.
        s.stroke(spline([vec(-15, -50), vec(-17, -34), vec(-24, -18), vec(-23, -2), vec(-22, 14), vec(-14, 26), vec(-17, 50)]), 1.9, Water, { rough: 0.7 });
        s.stroke(spline([vec(17, -50), vec(15, -30), vec(22, -14), vec(24, 4), vec(22, 20), vec(15, 32), vec(16, 50)]), 1.9, Water, { rough: 0.7 });
        // Les champs du bourg, bien peignés.
        for (const [x, y] of [[-9, -19], [-10, -24], [13, 22], [12, 27]] as const) s.blob(vec(x, y), 1.8, onLand(Dirt), { stretch: 3, turn: 0.04, rough: 0.3 });
        s.stroke(arc(west, 9, 0.6, 0.88, 8), 1.8, Rock, { rough: 0.7 });
        s.stroke(arc(west, 9, 0.14, 0.4, 8), 1.8, Rock, { rough: 0.7 });
        s.stroke(arc(east, 9, 0.1, 0.36, 8), 1.8, Rock, { rough: 0.7 });
        s.stroke(arc(east, 9, 0.64, 0.9, 8), 1.8, Rock, { rough: 0.7 });
        s.blob(vec(-31, 18), 4.6, onLand(Forest), { stretch: 1.6, turn: 0.2 });
        s.blob(vec(32, -16), 4.6, onLand(Forest), { stretch: 1.6, turn: 0.2 });
        s.blob(vec(-4, 36), 2.6, onLand(Forest), { stretch: 1.7 });
        s.blob(vec(-2, -38), 2.6, onLand(Forest), { stretch: 1.7 });
        for (const [a, b] of [[0.6, 0.67], [0.1, 0.17]] as const) s.stroke(arc(start, 15.8, a, b, 6), 2, onLand(Forest), { rough: 1 });
      },
    },
  };
}

/** m14 : l'allée des Fondateurs, deux files de socles de pierre du bourg jusqu'aux trois enceintes blanches. */
export function m14(): MissionMap {
  const start = vec(-33, 32), foe = vec(30, -30), along = (t: number, side: number): Vec => add(vec(start.x + (foe.x - start.x) * t, start.y + (foe.y - start.y) * t), vec(side * 0.7, side * 0.71));
  const gate = add(foe, polar(0.375, 19));
  return {
    spots: { foe, gate, avenue: along(0.45, 0), rear: add(foe, vec(9, -8)) },
    plan: {
      id: 'm14', size: 112, n: 1, biome: 'snow', seed: 14149, start, guests: [foe], edge: Rock,
      deposits: [{ at: vec(-43, 37) }, { at: add(foe, vec(10, -8)) }, { at: vec(-36, 2) }, { at: vec(-4, 38) }, { at: vec(34, 4) }],
      lairs: [{ at: vec(-44, 14), type: 'lair_goblin' }, { at: vec(-14, 43), type: 'lair_burrow' }, { at: vec(-32, -28), type: 'lair_camp' }, { at: vec(28, 32), type: 'lair_crypt' }],
      tracks: [
        { line: [start, along(0.25, 0), along(0.5, 0), along(0.72, 0), foe], kind: 'road' },
        { line: [start, vec(-36, 16), vec(-36, 2), vec(-36, -14), vec(-28, -26), vec(-10, -36), vec(8, -36), add(foe, vec(-13, -4))], kind: 'trail' },
        { line: [start, vec(-18, 36), vec(-4, 38), vec(14, 36), vec(28, 28), vec(35, 14), vec(34, 4), add(foe, vec(4, 13))], kind: 'trail' },
        { line: [start, vec(-43, 37)], kind: 'trail' },
      ],
      draw(s) {
        s.rim(2.4, 3, false, (v) => (v > 0.4 ? Forest : Rock));
        // Socles des anciens rois, par paires, de part et d'autre de l'allée.
        for (const t of [0.29, 0.37, 0.45, 0.53, 0.61]) for (const side of [-7.5, 7.5]) s.blob(along(t, side), 1.7, onLand(Rock), { rough: 0.25 });
        // Trois enceintes emboîtées, chacune avec ses portes : l'allée passe par la grande.
        s.stroke(arc(foe, 17.6, 0.41, 0.6, 12), 1.5, Rock, { rough: 0.3 });
        s.stroke(arc(foe, 17.6, 0.12, 0.34, 12), 1.5, Rock, { rough: 0.3 });
        s.stroke(arc(foe, 22.6, 0.43, 0.56, 10), 1.3, Rock, { rough: 0.3 });
        s.stroke(arc(foe, 22.6, 0.19, 0.32, 10), 1.3, Rock, { rough: 0.3 });
        // Deux lacs gelés tiennent les flancs.
        s.blob(vec(-14, -14), 6, Water, { stretch: 1.9, turn: 0.38, rough: 1.2 });
        s.blob(vec(13, 16), 6, Water, { stretch: 1.9, turn: 0.38, rough: 1.2 });
        s.blob(vec(-24, 10), 2.8, onLand(Forest), { stretch: 1.6, turn: 0.4 });
        s.blob(vec(-8, 28), 2.8, onLand(Forest), { stretch: 1.6, turn: 0.35 });
        s.blob(vec(-46, -14), 3.6, onLand(Forest), { stretch: 1.6, turn: 0.25 });
        s.blob(vec(-20, -42), 3.2, onLand(Forest), { stretch: 1.6 });
        s.blob(vec(42, 22), 3.4, onLand(Forest), { stretch: 1.6, turn: 0.2 });
        s.stroke(arc(start, 15.8, 0.52, 0.6, 6), 2.2, onLand(Forest), { rough: 1 });
      },
    },
  };
}

/** Ordre de la promenade de Rature : quatre folioles d'un trèfle de clairières, puis retour à la dernière. */
const LEAVES = [vec(-27, 3), vec(-15, -29), vec(21, -30), vec(30, 0)] as const;
/** m15 : un trèfle à quatre feuilles découpé dans la forêt, le palais au bout de la tige, un cœur d'eau au milieu. */
export function m15(): MissionMap {
  const start = vec(0, 29);
  return {
    spots: {
      leaf1: LEAVES[0], leaf2: LEAVES[1], leaf3: LEAVES[2], leaf4: LEAVES[3],
      west: vec(-41, -14), north: vec(4, -41), east: vec(42, -17), south: vec(35, 27), southW: vec(-32, 32),
    },
    plan: {
      id: 'm15', size: 96, n: 1, biome: 'meadow', seed: 15161, start, edge: Forest,
      deposits: [{ at: vec(11, 33) }, { at: vec(-22, 24) }, { at: vec(20, 17) }],
      lairs: [{ at: vec(-39, 20), type: 'lair_burrow' }, { at: vec(38, 14), type: 'lair_goblin' }],
      places: [...LEAVES.map((at) => ({ at, r: 5.5 })), { at: vec(-41, -14), r: 2.4 }, { at: vec(4, -41), r: 2.4 }, { at: vec(42, -17), r: 2.4 }, { at: vec(35, 27), r: 2.4 }, { at: vec(-32, 32), r: 2.4 }],
      tracks: [
        { line: [start, vec(-7, 18), vec(-17, 10), LEAVES[0]], kind: 'road' },
        { line: [LEAVES[0], vec(-29, -9), vec(-23, -20), LEAVES[1]], kind: 'road' },
        { line: [LEAVES[1], vec(-4, -25), vec(8, -25), LEAVES[2]], kind: 'road' },
        { line: [LEAVES[2], vec(29, -22), vec(32, -11), LEAVES[3]], kind: 'road' },
        { line: [LEAVES[3], vec(19, 8), vec(8, 17), start], kind: 'road' },
        { line: [LEAVES[0], vec(-36, -4), vec(-41, -14)], kind: 'trail' }, { line: [vec(-4, -25), vec(0, -34), vec(4, -41)], kind: 'trail' },
        { line: [vec(32, -11), vec(38, -12), vec(42, -17)], kind: 'trail' }, { line: [LEAVES[3], vec(36, 9), vec(38, 18), vec(35, 27)], kind: 'trail' },
        { line: [start, vec(-14, 28), vec(-22, 24), vec(-32, 32)], kind: 'trail' }, { line: [vec(-27, 28), vec(-34, 24), vec(-39, 20)], kind: 'trail' }, { line: [vec(14, 13), vec(20, 17)], kind: 'trail' },
      ],
      draw(s) {
        s.each(() => Forest);
        s.blob(start, 14.5, Grass, { rough: 1.8 });
        // Quatre folioles, chacune avec son dessin à moitié effacé.
        for (const c of LEAVES) s.blob(c, 10, Grass, { rough: 1.2 });
        const walk = (line: readonly Vec[]): void => s.stroke(spline(line), 3.4, Grass, { rough: 1 });
        walk([start, vec(-7, 18), vec(-17, 10), LEAVES[0], vec(-29, -9), vec(-23, -20), LEAVES[1], vec(-4, -25), vec(8, -25), LEAVES[2], vec(29, -22), vec(32, -11), LEAVES[3], vec(19, 8), vec(8, 17), start]);
        for (const c of [vec(-41, -14), vec(4, -41), vec(42, -17), vec(35, 27), vec(-32, 32), vec(-39, 20), vec(38, 14), vec(20, 17)]) s.blob(c, 4.4, Grass, { rough: 1 });
        // Le cœur : une mare en forme de cœur, que la promenade contourne.
        s.blob(vec(-3, -11), 5, Water, { rough: 0.5 }); s.blob(vec(5, -11), 5, Water, { rough: 0.5 });
        s.blob(vec(1, -5), 4.6, Water, { rough: 0.5 });
        s.stroke(arc(LEAVES[0], 7.6, 0.3, 0.7, 9), 1.1, over(Water, Grass), { rough: 0.3 });
        s.stroke(arc(LEAVES[1], 7.6, 0.5, 0.95, 9), 1.1, over(Rock, Grass), { rough: 0.3 });
        s.stroke(arc(LEAVES[2], 7.6, 0.6, 1.02, 9), 1.1, over(Water, Grass), { rough: 0.3 });
        s.stroke(arc(LEAVES[3], 7.6, 0.02, 0.22, 7), 1.1, over(Rock, Grass), { rough: 0.3 });
      },
    },
  };
}

/** m16 : la salle de bal. Une piste ronde ceinte d'un anneau de glace, trois ponts, trois royaumes autour, des loges de pierre. */
export function m16(): MissionMap {
  const T = 0.25, start = polar(T, 38), third = 1 / 3, undead = polar(T + third, 38), dwarf = polar(T - third, 38);
  return {
    spots: { floor: O, undead, dwarf, wing1: polar(T + third / 2, 40), wing2: polar(T - third / 2, 40) },
    plan: {
      id: 'm16', size: 112, n: 3, biome: 'snow', seed: 16189, start, edge: Rock,
      deposits: [{ at: add(start, vec(-10.5, 4)) }, { at: polar(T + third / 2, 30) }, { at: polar(T + 0.055, 23) }],
      lairs: [{ at: polar(T + third / 2, 45), type: 'lair_crypt' }, { at: add(start, vec(16, 4)), type: 'lair_burrow' }],
      places: [{ at: O, r: 8, once: true }],
      tracks: [
        { line: [start, polar(T, 26), polar(T, 14), O], kind: 'road' },
        { line: [start, polar(T + 0.05, 36), polar(T + 0.11, 32), polar(T + third / 2, 30), polar(T + third - 0.11, 32), polar(T + third - 0.05, 36), polar(T + third, 38)], kind: 'road' },
        { line: [polar(T + third / 2, 30), polar(T + third / 2, 45)], kind: 'trail' },
        { line: [start, add(start, vec(-10.5, 4))], kind: 'trail' },
      ],
      draw(s) {
        s.rim(2.2, 2.6, false, (v) => (v > 0.35 ? Forest : Rock));
        s.blob(O, 16.5, Water, { rough: 0.5, repeat: false });
        s.blob(O, 11.4, over(Dirt, Water), { rough: 0.35, repeat: false });
        // Le lustre s'est décroché : un rond de pierre au beau milieu, en trois éclats.
        s.stroke(arc(O, 5.4, T + 0.1, T + 0.23, 6), 0.8, over(Rock, Dirt), { rough: 0.15 });
        // Loges : deux rangs de pierre courbes entre les royaumes.
        s.stroke(arc(O, 20.4, T + 0.1, T + 0.235, 9), 1.2, Rock, { rough: 0.25 });
        s.stroke(arc(O, 24.6, T + 0.115, T + 0.15, 5), 1.2, Rock, { rough: 0.25 });
        s.stroke(arc(O, 24.6, T + 0.183, T + 0.218, 5), 1.2, Rock, { rough: 0.25 });
        s.blob(polar(T + 0.1, 41), 3, onLand(Forest), { stretch: 1.6, turn: T + 0.1 });
        s.blob(polar(T - 0.1, 41), 3, onLand(Forest), { stretch: 1.6, turn: T - 0.1 });
        s.stroke(arc(start, 15.7, T - 0.04, T + 0.05, 6), 2, onLand(Forest), { rough: 1 });
      },
    },
  };
}
