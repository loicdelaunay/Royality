/** Cartes de l'acte IV (Morts-vivants, puis tous ensemble). Coordonnées relatives au centre de la carte. */
import { Terrain } from '../../types.ts';
import { add, arc, polar, spline, vec } from '../../map/geom.ts';
import { onLand, over } from '../../map/sketch.ts';
import type { MissionMap } from './index.ts';

const { Grass, Dirt, Water, Rock, Forest } = Terrain;
const O = vec(0, 0);

/** m10 : une colline d'ossements au milieu du marais, trois chaussées pour trois assauts, les elfes encrés au nord-est. */
export function m10(): MissionMap {
  const start = vec(-12, 10), foe = vec(29, -28), west = vec(-43, -4), south = vec(6, 43), north = vec(-14, -42);
  return {
    spots: { foe, west, south, north },
    plan: {
      id: 'm10', size: 96, n: 1, biome: 'swamp', seed: 10103, start, guests: [foe], edge: Water,
      deposits: [{ at: vec(-23, 15) }, { at: add(foe, vec(9, -8)) }, { at: vec(14, 15) }, { at: vec(-24, -18) }, { at: vec(36, 6) }],
      lairs: [{ at: vec(6, 26), type: 'lair_burrow' }, { at: vec(-31, 1), type: 'lair_goblin' }, { at: vec(5, -14), type: 'lair_crypt' }, { at: vec(30, 26), type: 'lair_nest' }],
      places: [{ at: west, r: 2.5 }, { at: south, r: 2.5 }, { at: north, r: 2.5 }],
      tracks: [
        { line: [start, vec(-22, 6), vec(-30, -6), vec(-37, -3), west], kind: 'road' },
        { line: [start, vec(-8, 22), vec(-3, 32), vec(5, 36), south], kind: 'road' },
        { line: [start, vec(-14, -4), vec(-19, -13), vec(-15, -24), vec(-18, -34), north], kind: 'road' },
        { line: [start, vec(0, 3), vec(9, -3), vec(16, -13), foe], kind: 'road' },
        { line: [vec(0, 5), vec(14, 15), vec(26, 14), vec(36, 6), vec(35, -10), foe], kind: 'trail' },
        { line: [start, vec(-23, 15)], kind: 'trail' },
        { line: [vec(20, 15), vec(30, 26)], kind: 'trail' },
      ],
      draw(s) {
        s.weave(0.115, 0.22, onLand(Water));
        s.weave(0.13, 0.7, onLand(Forest));
        s.rim(2.4, 3.4, true, (v) => (v > 0.2 ? Forest : Water));
        s.stroke(arc(start, 17.4, 0, 1, 24), 2.4, over(Water, Grass, Forest), { rough: 1.1 });
        s.blob(vec(20, 34), 5, Water, { stretch: 1.6, rough: 1.4 });
        s.blob(vec(-34, 32), 6.5, Water, { rough: 1.8 });
        s.blob(vec(-35, 33), 2.8, over(Forest, Water), { rough: 0.8 });
        // Pierres levées sur la colline.
        s.blob(vec(-3, -6), 1.7, onLand(Rock), { stretch: 1.4, turn: 0.1 });
        s.blob(vec(1, 17), 1.6, onLand(Rock), { stretch: 1.4, turn: 0.3 });
        s.stroke(arc(foe, 15.8, 0.36, 0.44, 6), 2.2, onLand(Forest), { rough: 1.1 });
        s.stroke(arc(foe, 15.8, 0.1, 0.18, 6), 2.2, onLand(Forest), { rough: 1.1 });
      },
    },
  };
}

/** m11 : trois Encriers dont l'encre a creusé trois rivières dans le désert ; deux alliés à l'ouest, l'encre à l'est. */
export function m11(): MissionMap {
  const start = vec(-37, 27), ally = vec(-37, -19), foe = vec(37, -20);
  const wells = { well1: vec(-5, 34), well2: vec(1, -3), well3: vec(33, 26) };
  return {
    spots: { ally, foe, ...wells },
    plan: {
      id: 'm11', size: 112, n: 1, biome: 'desert', seed: 11117, start, guests: [ally, foe], edge: Rock,
      deposits: [{ at: vec(-47, 33) }, { at: vec(-47, -25) }, { at: vec(47, -26) }, { at: vec(-28, 5) }, { at: vec(-14, -29) }, { at: vec(18, 9) }, { at: vec(11, 40) }],
      lairs: [
        { at: wells.well1, type: 'lair_inkwell' }, { at: wells.well2, type: 'lair_inkwell' }, { at: wells.well3, type: 'lair_inkwell' },
        { at: vec(-22, 40), type: 'lair_burrow' }, { at: vec(-22, -36), type: 'lair_goblin' }, { at: vec(-46, 5), type: 'lair_goblin' }, { at: vec(14, -38), type: 'lair_crypt' }, { at: vec(44, 4), type: 'lair_crypt' },
      ],
      tracks: [
        { line: [start, vec(-24, 21), vec(-13, 13), vec(-7, 4), wells.well2], kind: 'road' },
        { line: [start, vec(-38, 12), vec(-37, -2), ally], kind: 'road' },
        { line: [ally, vec(-23, -15), vec(-11, -8), wells.well2, vec(14, -8), vec(25, -14), foe], kind: 'road' },
        { line: [start, vec(-24, 32), vec(-14, 34), wells.well1, vec(7, 31), vec(20, 27), wells.well3], kind: 'road' },
        { line: [wells.well3, vec(37, 13), vec(33, 1), vec(36, -9), foe], kind: 'road' },
        { line: [ally, vec(-26, -28), vec(-14, -29), vec(0, -30), vec(14, -30), vec(25, -25), foe], kind: 'trail' },
        { line: [start, vec(-47, 33)], kind: 'trail' }, { line: [ally, vec(-47, -25)], kind: 'trail' }, { line: [foe, vec(47, -26)], kind: 'trail' },
      ],
      draw(s) {
        s.rim(2.2, 2.8, false, () => Rock);
        for (const [x, y, r] of [[-20, -4, 3], [10, 18, 3], [-26, 14, 2.6], [22, -34, 2.8], [-8, -40, 2.6]] as const) s.blob(vec(x, y), r, onLand(Dirt), { stretch: 3.2, turn: 0.06 });
        // Rivières d'encre : de chaque Encrier vers le bord, elles découpent le pays en trois.
        s.stroke(spline([wells.well1, vec(-10, 42), vec(-7, 50), vec(-9, 60)]), (t) => 1.6 + t * 1.6, Water, { rough: 0.6 });
        s.stroke(spline([wells.well2, vec(6, 8), vec(3, 17), vec(9, 24), vec(17, 21), vec(24, 18), wells.well3]), 1.6, Water, { rough: 0.6 });
        s.stroke(spline([wells.well2, vec(-3, -13), vec(4, -22), vec(1, -33), vec(5, -45), vec(2, -60)]), (t) => 1.5 + t * 1.4, Water, { rough: 0.6 });
        s.stroke(spline([wells.well3, vec(42, 32), vec(50, 31), vec(60, 35)]), (t) => 1.6 + t * 1.6, Water, { rough: 0.6 });
        for (const c of Object.values(wells)) s.blob(c, 6.2, Water, { rough: 0.8 });
        s.blob(vec(-15, 24), 2.8, onLand(Rock), { stretch: 1.8, turn: 0.15 });
        s.blob(vec(-19, -24), 2.6, onLand(Rock), { stretch: 1.7, turn: 0.35 });
        s.blob(vec(20, -4), 2.6, onLand(Rock), { stretch: 1.6, turn: 0.2 });
        s.blob(vec(24, 38), 3, onLand(Rock), { stretch: 1.6 });
        for (const [c, a] of [[start, 0.93], [ally, 0.05], [foe, 0.45]] as const) s.stroke(arc(c, 15.7, a, a + 0.06, 6), 2, onLand(Forest), { rough: 1 });
      },
    },
  };
}

/** m12 : l'arène du Pâté. Un lac d'encre gelé, quatre chaussées, quatre palais aux quatre coins. */
export function m12(): MissionMap {
  const start = vec(-35, -33);
  return {
    spots: { heart: O, realm2: vec(33, -35), realm3: vec(35, 33), realm4: vec(-33, 35) },
    plan: {
      id: 'm12', size: 112, n: 4, biome: 'snow', seed: 12121, start, edge: Rock,
      deposits: [{ at: vec(-44, -39) }, { at: vec(-24, -44) }, { at: vec(-3, -34) }],
      lairs: [{ at: vec(-14, -45), type: 'lair_burrow' }, { at: vec(-45, -13), type: 'lair_goblin' }],
      places: [{ at: O, r: 9, once: true }],
      tracks: [
        { line: [start, vec(-24, -21), vec(-14, -13), O], kind: 'road' },
        { line: [start, vec(-20, -35), vec(-3, -30), vec(16, -34), vec(33, -35)], kind: 'road' },
        { line: [start, vec(-44, -39)], kind: 'trail' },
      ],
      draw(s) {
        s.rim(2.2, 3, false, (v) => (v > 0.45 ? Forest : Rock));
        s.blob(O, 19, Water, { rough: 1.6 });
        s.blob(O, 10.5, over(Dirt, Water, Grass), { rough: 1.2, repeat: false });
        // Coulures : quatre longues gouttes entre les chaussées.
        s.stroke(spline([polar(0.75, 17), polar(0.752, 23), polar(0.748, 27)]), (t) => 3.4 - t * 2.2, Water, { rough: 0.7 });
        s.stroke(arc(O, 24, 0.665, 0.715, 6), 1.8, Rock, { rough: 0.7 });
        s.stroke(arc(O, 24, 0.785, 0.835, 6), 1.8, Rock, { rough: 0.7 });
        s.blob(vec(-9, -43), 2.6, onLand(Forest), { stretch: 1.6, turn: 0.1 });
        s.blob(vec(-42, -20), 2.6, onLand(Forest), { stretch: 1.6, turn: 0.25 });
        s.blob(vec(6, -44), 2.4, onLand(Rock), { stretch: 1.6 });
        s.stroke(arc(start, 15.7, 0.02, 0.07, 6), 2, onLand(Forest), { rough: 1 });
      },
    },
  };
}
