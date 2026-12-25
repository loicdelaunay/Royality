/** Cartes dessinées à la main pour 2 et 3 royaumes. Coordonnées relatives au centre, décrites pour le royaume 0. */
import { Terrain } from '../../types.ts';
import type { Plan } from '../compose.ts';
import { add, arc, polar, spline, vec } from '../geom.ts';
import { onLand } from '../sketch.ts';

const { Grass, Water, Rock, Forest } = Terrain;

/** Une rivière en S coupe la prairie : deux gués sur les ailes, et au milieu le pont le plus court, chez les trolls. */
export function twoFords(): Plan {
  const start = vec(-19, -19), ford = vec(15.5, -12);
  return {
    id: 'two_fords', size: 64, n: 2, biome: 'meadow', seed: 20241, start, edge: Forest,
    deposits: [{ at: vec(-27, -27) }, { at: vec(8, -21.5) }, { at: vec(-26, 9) }],
    lairs: [
      { at: vec(-3.5, -27), type: 'lair_burrow' }, { at: vec(-27.5, -3), type: 'lair_goblin' },
      { at: vec(3.5, -12.5), type: 'lair_camp' }, { at: vec(0, 0), type: 'lair_cave', once: true },
    ],
    tracks: [
      { line: [start, vec(-11, -11), vec(-5, -7), vec(0, 0)], kind: 'road' },
      { line: [start, vec(-8, -20), vec(2, -17.5), vec(10, -15.5), ford, vec(21, -6), vec(21, 6), vec(19, 19)], kind: 'road' },
      { line: [start, vec(-27, -27)], kind: 'trail' },
      { line: [start, vec(-21, -8), vec(-22, 2), vec(-26, 9)], kind: 'trail' },
    ],
    draw(s) {
      s.rim(1.4, 1.6, true, (v) => (v > 0.3 ? Rock : Forest));
      s.stroke(spline([vec(0, 0), vec(7, -3), vec(11.5, -9), vec(19, -14), vec(23, -22), vec(34, -33)]), 2.9, Water, { rough: 0.7 });
      s.blob(vec(0, 0), 9.6, Water, { rough: 1.2 });
      s.blob(vec(0, 0), 5.4, Grass, { rough: 0.8, repeat: false });
      s.stroke(arc(start, 15.5, 0.17, 0.24), 2.6, onLand(Forest), { rough: 1.2 });
      s.stroke(arc(start, 15.5, 0.03, 0.09), 2.4, onLand(Forest), { rough: 1.2 });
      s.blob(vec(13, -27), 3.6, onLand(Forest), { stretch: 1.6 });
      s.blob(vec(-16, 13), 3.4, onLand(Forest), { stretch: 1.7, turn: 0.1 });
      s.blob(vec(-27, 20), 4, onLand(Forest), { stretch: 1.3, turn: 0.25 });
      s.blob(vec(16, -21), 2.6, onLand(Rock), { stretch: 1.6, turn: 0.2 });
      s.blob(vec(-19, 5), 2.3, onLand(Rock), { stretch: 1.5, turn: 0.3 });
    },
  };
}

/** Trois vallées enneigées séparées par une montagne en étoile : un col par frontière, une cuvette pour tout le monde. */
export function threePasses(): Plan {
  const T = 0.75, B = T + 1 / 6, start = polar(T, 32.5);
  return {
    id: 'three_passes', size: 96, n: 3, biome: 'snow', seed: 30303, start, edge: Rock,
    deposits: [{ at: add(start, vec(-9, -8)) }, { at: polar(B, 28.5) }, { at: polar(T, 12) }],
    lairs: [
      { at: add(start, vec(15.5, -5)), type: 'lair_burrow' }, { at: add(start, vec(-17.5, 1)), type: 'lair_goblin' },
      { at: polar(B + 0.068, 24.5), type: 'lair_camp' }, { at: vec(0, 0), type: 'lair_cave', once: true },
    ],
    tracks: [
      { line: [start, polar(T + 0.02, 22), polar(T, 14), vec(0, 0)], kind: 'road' },
      { line: [start, polar(T + 0.055, 31), polar(T + 0.11, 31.5), polar(B, 32.5), polar(T + 0.225, 31.5), polar(T + 0.28, 31), polar(T + 1 / 3, 32.5)], kind: 'road' },
      { line: [start, add(start, vec(-9, -8))], kind: 'trail' },
    ],
    draw(s) {
      s.rim(2.2, 3, false, (v) => (v > 0.45 ? Forest : Rock));
      s.stroke(spline([polar(B - 0.01, 16), polar(B + 0.008, 21), polar(B - 0.006, 31), polar(B + 0.012, 42), polar(B, 66)]),
        (t) => 4.2 + t * 7, Rock, { rough: 1.7 });
      s.stroke(spline([polar(B - 0.075, 22), polar(B - 0.06, 27)]), 2.1, onLand(Forest), { rough: 1.3 });
      s.stroke(spline([polar(B - 0.07, 37), polar(B - 0.062, 45)]), 2.3, onLand(Forest), { rough: 1.6 });
      s.stroke(spline([polar(B + 0.07, 38), polar(B + 0.06, 46)]), 2, onLand(Forest), { rough: 1.5 });
      s.stroke(spline([polar(T - 0.125, 41), polar(T - 0.115, 34), polar(T - 0.09, 27), polar(T - 0.07, 19)]), 1.2, Water, { rough: 0.4 });
      s.blob(polar(T - 0.066, 18.5), 3.7, Water, { stretch: 1.4, turn: 0.55, rough: 0.8 });
      s.blob(polar(T + 0.075, 17), 2.4, onLand(Forest), { stretch: 1.5 });
    },
  };
}
