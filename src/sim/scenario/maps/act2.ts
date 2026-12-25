/** Cartes de l'acte II (Elfes). Coordonnées relatives au centre de la carte. */
import { Terrain } from '../../types.ts';
import { add, arc, polar, spline, vec } from '../../map/geom.ts';
import { onLand, over } from '../../map/sketch.ts';
import type { MissionMap } from './index.ts';

const { Grass, Dirt, Water, Rock, Forest } = Terrain;
const O = vec(0, 0);

/** m04 : une clairière au cœur d'une forêt dense, deux avenues par où vient l'encre, et un sentier caché vers l'Encrier. */
export function m04(): MissionMap {
  const start = vec(-1, 1), well = vec(-26, -25), east = vec(36, -7), south = vec(7, 36);
  return {
    spots: { well, east, south, mother: vec(-7, -6) },
    plan: {
      id: 'm04', size: 80, n: 1, biome: 'meadow', seed: 4409, start, edge: Forest,
      deposits: [{ at: vec(-12, 9) }, { at: vec(24, -13) }, { at: vec(-5, 27) }],
      lairs: [{ at: well, type: 'lair_inkwell' }, { at: vec(24, 24), type: 'lair_burrow' }],
      places: [{ at: east, r: 2.5 }, { at: south, r: 2.5 }],
      tracks: [
        { line: [start, vec(10, -2), vec(19, -7), vec(28, -5), east], kind: 'road' },
        { line: [start, vec(2, 12), vec(-1, 20), vec(4, 28), south], kind: 'road' },
        { line: [start, vec(-14, 4), vec(-24, 7), vec(-31, -1), vec(-26, -11), vec(-31, -18), well], kind: 'trail' },
        { line: [vec(12, 8), vec(18, 14), vec(17, 21), vec(24, 24)], kind: 'trail' },
      ],
      draw(s) {
        s.each(() => Forest);
        s.blob(start, 15.5, Grass, { rough: 2.2 });
        s.stroke(spline([vec(10, -2), vec(19, -7), vec(28, -5), vec(37, -7)]), (t) => 3.4 + t * 1.8, Grass, { rough: 1.3 });
        s.stroke(spline([vec(2, 12), vec(-1, 20), vec(4, 28), vec(7, 38)]), (t) => 3.4 + t * 1.8, Grass, { rough: 1.3 });
        s.blob(vec(24, 24), 6, Grass, { rough: 1.4 });
        s.blob(well, 6.6, Grass, { rough: 1.2 });
        // Autour de l'Encrier, l'encre a déjà bu la forêt : roches noires et flaques.
        s.stroke(arc(well, 7.4, 0.4, 0.95, 8), 1.5, Rock, { rough: 0.7 });
        s.blob(vec(-19, -28), 2.6, Water, { rough: 0.7 });
        s.blob(vec(-28, 6), 3.2, over(Water, Forest), { stretch: 1.6, turn: 0.12, rough: 0.8 });
        s.blob(vec(14, -14), 3.2, over(Water, Forest), { stretch: 1.5, turn: 0.4, rough: 0.8 });
        s.blob(vec(-14, 22), 2.6, over(Rock, Forest), { stretch: 1.4 });
        s.blob(vec(30, 9), 2.8, over(Rock, Forest), { stretch: 1.5, turn: 0.2 });
      },
    },
  };
}

/** m05 : un lac gelé en étoile ; cinq autels, chacun dans son amphithéâtre, et la Chouette sur l'îlot du milieu. */
export function m05(): MissionMap {
  const start = vec(-32, -9), near = vec(-9, -31), far = vec(-17, 27);
  return {
    spots: { seal1: near, seal2: far, seal3: O, seal4: vec(9, 31), seal5: vec(17, -27), foe: vec(32, 9) },
    plan: {
      id: 'm05', size: 96, n: 2, biome: 'snow', seed: 5521, start, edge: Rock,
      deposits: [{ at: vec(-41, -16) }, { at: vec(-25, -28) }, { at: vec(-32, 18) }],
      lairs: [
        { at: vec(-30, -36), type: 'lair_burrow' }, { at: vec(-38, 10), type: 'lair_goblin' },
        { at: vec(-2, -39), type: 'lair_crypt' },
      ],
      places: [{ at: near, r: 4 }, { at: far, r: 4 }, { at: O, r: 5, once: true }],
      tracks: [
        { line: [start, vec(-20, -6), vec(-11, -2), O], kind: 'road' },
        { line: [start, vec(-24, -20), vec(-17, -27), near, vec(4, -30), vec(17, -27)], kind: 'road' },
        { line: [start, vec(-30, 5), vec(-26, 16), far], kind: 'road' },
        { line: [start, vec(-41, -16)], kind: 'trail' },
      ],
      draw(s) {
        s.rim(2.2, 3, false, (v) => (v > 0.4 ? Forest : Rock));
        s.blob(O, 12.5, Water, { rough: 1.6 });
        for (const a of [0.02, 0.27]) s.stroke([polar(a, 10), polar(a + 0.01, 21)], (t) => 4 - 3.2 * t, Water, { rough: 0.8 });
        s.blob(O, 6, over(Grass, Water), { rough: 0.8, repeat: false });
        s.stroke(arc(near, 6.8, 0.58, 0.9, 8), 1.7, Rock, { rough: 0.6 });
        s.stroke(arc(far, 6.8, 0.05, 0.4, 8), 1.7, Rock, { rough: 0.6 });
        s.stroke(spline([vec(-20, 12), vec(-12, 15), vec(-6, 20)]), 1.9, Rock, { rough: 0.8 });
        s.blob(vec(-17, -15), 2.7, onLand(Forest), { stretch: 1.8, turn: 0.1 });
        s.blob(vec(-42, 24), 3.4, onLand(Forest), { stretch: 1.5, turn: 0.25 });
        s.stroke(arc(start, 15.7, 0.4, 0.46, 6), 2, onLand(Forest), { rough: 1.1 });
      },
    },
  };
}

/** m06 : trois royaumes autour d'une arène de sable et de ses gradins ; du gibier dans chaque dune. */
export function m06(): MissionMap {
  const T = 0.75, B = T + 1 / 6, start = polar(T, 32);
  return {
    spots: { trophy: O, stand1: polar(B, 12.7), stand2: polar(B + 1 / 3, 12.7), stand3: polar(B + 2 / 3, 12.7) },
    plan: {
      id: 'm06', size: 96, n: 3, biome: 'desert', seed: 6637, start, edge: Rock,
      deposits: [{ at: add(start, vec(-10, -5)) }, { at: polar(B, 27) }, { at: polar(T + 0.03, 15.5) }],
      lairs: [
        { at: add(start, vec(14.5, -7)), type: 'lair_burrow' }, { at: add(start, vec(-15.5, 6)), type: 'lair_goblin' },
        { at: polar(B, 38), type: 'lair_crypt' }, { at: polar(B - 0.005, 20.5), type: 'lair_camp' },
      ],
      places: [{ at: O, r: 6, once: true }],
      tracks: [
        { line: [start, polar(T + 0.012, 22), polar(T, 12), O], kind: 'road' },
        { line: [start, polar(T + 0.05, 30), polar(B - 0.035, 26), polar(B, 24), polar(B + 0.035, 26), polar(T + 0.283, 30), polar(T + 1 / 3, 32)], kind: 'road' },
        { line: [polar(B, 24), polar(B, 38)], kind: 'trail' },
        { line: [start, add(start, vec(-10, -5))], kind: 'trail' },
      ],
      draw(s) {
        s.rim(2, 2.6, false, () => Rock);
        for (const [a, r, k] of [[T + 0.06, 40, 2.6], [T - 0.08, 24, 2.4], [T + 0.1, 20, 2.2]] as const) s.blob(polar(a, r), k, onLand(Dirt), { stretch: 3, turn: a + 0.18 });
        s.blob(O, 10.5, over(Dirt, Grass), { rough: 0.8, repeat: false });
        // Gradins : deux rangs de pierre, ouverts face à chaque royaume.
        s.stroke(arc(O, 10.4, B - 0.115, B + 0.115, 9), 1, Rock, { rough: 0.2 });
        s.stroke(arc(O, 15, B - 0.09, B + 0.09, 9), 1.1, Rock, { rough: 0.2 });
        s.blob(polar(B + 0.052, 31), 2.6, onLand(Rock), { stretch: 1.6, turn: B });
        s.blob(polar(B - 0.05, 43), 2.8, onLand(Forest), { stretch: 1.6, turn: B + 0.25 });
        s.stroke(arc(start, 15.6, T - 0.05, T + 0.03, 6), 2, onLand(Forest), { rough: 1 });
        s.blob(polar(B, 32), 2.2, over(Water, Grass, Dirt), { stretch: 1.4, turn: B, rough: 0.6 });
      },
    },
  };
}
