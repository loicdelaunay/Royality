/** Cartes de l'acte I (Humains). Coordonnées relatives au centre de la carte. */
import { Terrain } from '../../types.ts';
import { arc, spline, vec } from '../../map/geom.ts';
import { onLand, over } from '../../map/sketch.ts';
import type { MissionMap } from './index.ts';

const { Grass, Dirt, Water, Rock, Forest } = Terrain;

/** m01 : une clairière cousue dans la forêt, un ruisseau en virgule, et le terrier dans le creux de la virgule. */
export function m01(): MissionMap {
  const start = vec(-10, -9), burrow = vec(6.5, 3.5), mill = vec(19, 17);
  return {
    spots: { burrow, mill },
    plan: {
      id: 'm01', size: 64, n: 1, biome: 'meadow', seed: 1101, start, edge: Forest,
      deposits: [{ at: vec(-20, -3) }, { at: vec(20, 13) }],
      lairs: [{ at: burrow, type: 'lair_burrow' }],
      places: [{ at: mill, r: 2.6 }],
      tracks: [
        { line: [start, vec(-3, -5), vec(1, 1), burrow, vec(11, 10), vec(15, 14), mill], kind: 'road' },
        { line: [start, vec(-20, -3)], kind: 'trail' },
        { line: [start, vec(-4, -17), vec(6, -20), vec(15, -15)], kind: 'trail' },
      ],
      draw(s) {
        s.rim(5.5, 2.6, false, (v) => (v > 0.7 ? Rock : Forest));
        s.stroke(spline([vec(34, -13), vec(22, -8), vec(17, 0), vec(13, 9), vec(3, 15), vec(-8, 15), vec(-14, 22), vec(-13, 36)]), (t) => 1.3 + t * 1.1, Water, { rough: 0.5 });
        s.blob(vec(-9, 17), 4, Water, { stretch: 1.4, turn: 0.05, rough: 0.7 });
        s.stroke(arc(start, 15.6, 0.36, 0.47, 6), 2.4, onLand(Forest), { rough: 1.2 });
        s.stroke(arc(start, 15.4, 0.93, 1.01, 6), 2.1, onLand(Forest), { rough: 1.1 });
        s.blob(vec(9, -9), 2.6, onLand(Forest), { stretch: 1.7, turn: 0.1 });
        s.blob(vec(24, 2), 2.8, onLand(Forest), { stretch: 1.4, turn: 0.25 });
        s.blob(vec(1, 23), 2.8, onLand(Forest), { stretch: 1.6 });
        s.blob(vec(14, 24), 2, onLand(Rock), { stretch: 1.5 });
        s.blob(vec(16, -15), 2.6, onLand(Dirt), { rough: 0.8 });
      },
    },
  };
}

/** Tracé de la grande route : les trois bornes et la chancellerie sont dessus. */
export const VALLEY = [vec(-31, 30), vec(-20, 27), vec(-9, 20), vec(-6, 9), vec(-16, -1), vec(-24, -12), vec(-14, -25), vec(1, -27), vec(11, -17), vec(20, -8), vec(31, -13), vec(33, -27)] as const;
/** m02 : une vallée en S taillée dans la montagne, sa rivière, trois bornes, et la chancellerie tout au bout. */
export function m02(): MissionMap {
  const start = VALLEY[0];
  const lairs = { den: vec(-9, 37), camp: vec(9, 11), hole: vec(-39, -11) };
  return {
    spots: {
      stone1: vec(-6, 9), stone2: vec(-24, -12), stone3: vec(11, -17), chancery: vec(33, -28),
      ambushA1: vec(3, 13), ambushA2: vec(-15, 8), ambushB1: vec(-33, -13), ambushB2: vec(-19, -20), ambushC1: vec(5, -11), ambushC2: vec(17, -23),
      ...lairs,
    },
    plan: {
      id: 'm02', size: 96, n: 1, biome: 'meadow', seed: 2207, start, edge: Rock,
      deposits: [{ at: vec(-40, 24) }, { at: vec(-3, -36) }, { at: vec(24, 2) }],
      lairs: [{ at: lairs.den, type: 'lair_burrow' }, { at: lairs.camp, type: 'lair_goblin' }, { at: lairs.hole, type: 'lair_goblin' }],
      places: [{ at: vec(33, -28), r: 7 }, { at: vec(-6, 9), r: 2.5 }, { at: vec(-24, -12), r: 2.5 }, { at: vec(11, -17), r: 2.5 }],
      tracks: [
        { line: [...VALLEY], kind: 'road' },
        { line: [start, vec(-40, 24)], kind: 'trail' },
        { line: [vec(-18, 27), vec(-13, 33), lairs.den], kind: 'trail' },
        { line: [vec(-6, 9), vec(2, 11), lairs.camp], kind: 'trail' },
        { line: [vec(-24, -12), vec(-32, -11), lairs.hole], kind: 'trail' },
        { line: [vec(-7, -26), vec(-3, -36)], kind: 'trail' },
        { line: [vec(20, -8), vec(24, 2)], kind: 'trail' },
      ],
      draw(s) {
        s.each(() => Rock);
        s.stroke(spline(VALLEY), (t) => 7.6 + (t > 0.85 ? 1.6 : 0), Grass, { rough: 2 });
        for (const [x, y, r] of [[-9, 37, 6], [9, 11, 6.5], [-39, -11, 6.5], [-3, -36, 5.5], [24, 2, 5.5], [-40, 24, 5]] as const) s.blob(vec(x, y), r, Grass, { rough: 1.6 });
        // La rivière descend la vallée et change deux fois de rive : deux ponts pour le notaire.
        s.stroke(spline([vec(44, -4), vec(33, -6), vec(24, -15), vec(14, -10), vec(5, -20), vec(-8, -19), vec(-17, -18), vec(-19, -8), vec(-10, 0), vec(-12, 8), vec(-15, 16), vec(-19, 20), vec(-12, 27), vec(-20, 36), vec(-22, 50)]), 1.35, over(Water, Grass, Rock), { rough: 0.5 });
        s.blob(vec(-32, -3), 2.6, onLand(Forest), { stretch: 1.6, turn: 0.2 });
        s.blob(vec(2, 3), 2.4, onLand(Forest), { stretch: 1.6, turn: 0.1 });
        s.blob(vec(-12, -33), 2.4, onLand(Forest), { stretch: 1.4 });
        s.blob(vec(21, -26), 2.6, onLand(Forest), { stretch: 1.4, turn: 0.2 });
        s.blob(vec(26, -4), 2, onLand(Forest), { stretch: 1.6 });
      },
    },
  };
}

/** m03 : deux chaussées font le tour d'un grand marais ; au nord-est, le tumulus d'où sort le Chevalier. */
export function m03(): MissionMap {
  const start = vec(-24, -22), foe = vec(24, 22), barrow = vec(27, -27);
  return {
    spots: { foe, barrow },
    plan: {
      id: 'm03', size: 80, n: 1, biome: 'swamp', seed: 3313, start, guests: [foe], edge: Water,
      deposits: [{ at: vec(-34, -28) }, { at: vec(34, 28) }, { at: vec(3, -23) }, { at: vec(-3, 23) }],
      lairs: [
        { at: vec(-8, -31), type: 'lair_burrow' }, { at: vec(-32, -5), type: 'lair_goblin' },
        { at: vec(8, 31), type: 'lair_burrow' }, { at: vec(32, 5), type: 'lair_goblin' }, { at: vec(0, 0), type: 'lair_crypt' },
      ],
      places: [{ at: barrow, r: 4 }],
      tracks: [
        { line: [start, vec(-10, -20), vec(2, -18), vec(14, -13), vec(19, -2), vec(21, 9), foe], kind: 'road' },
        { line: [start, vec(-21, -9), vec(-19, 2), vec(-14, 13), vec(-2, 18), vec(10, 20), foe], kind: 'road' },
        { line: [vec(-19, -8), vec(-9, -5), vec(0, 0), vec(9, 5), vec(20, 8)], kind: 'trail' },
        { line: [vec(14, -13), vec(20, -20), barrow], kind: 'trail' },
        { line: [start, vec(-34, -28)], kind: 'trail' }, { line: [foe, vec(34, 28)], kind: 'trail' },
      ],
      draw(s) {
        s.weave(0.12, 0.5, onLand(Water));
        s.weave(0.13, 0.75, onLand(Forest));
        s.rim(2.2, 3, true, (v) => (v > 0 ? Forest : Water));
        s.blob(vec(0, 0), 13, Water, { stretch: 1.25, turn: 0.375, rough: 2 });
        s.blob(vec(0, 0), 5.5, over(Grass, Water), { rough: 1 });
        s.stroke(arc(barrow, 7, 0.55, 1.2, 9), 1.8, Rock, { rough: 0.6 });
        s.blob(vec(-28, 28), 7, Water, { rough: 1.8 });
        s.blob(vec(-29, 29), 3, over(Forest, Water), { rough: 1 });
        s.stroke(arc(start, 15.7, 0.02, 0.09, 6), 2, onLand(Forest), { rough: 1.1 });
        s.stroke(arc(foe, 15.7, 0.52, 0.59, 6), 2, onLand(Forest), { rough: 1.1 });
      },
    },
  };
}
