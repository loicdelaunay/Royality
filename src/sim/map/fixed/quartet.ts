/** Cartes dessinées à la main pour 4 royaumes. */
import { Terrain } from '../../types.ts';
import type { Plan } from '../compose.ts';
import { add, arc, polar, spline, vec } from '../geom.ts';
import { onLand, over } from '../sketch.ts';

const { Grass, Dirt, Water, Rock, Forest } = Terrain;

/** Un lac et sa palmeraie au milieu des sables ; une route de caravanes en fait le tour sous l'œil des mesas. */
export function oasis(): Plan {
  const start = vec(-31, -31);
  return {
    id: 'oasis', size: 96, n: 4, biome: 'desert', seed: 41414, start, edge: Rock,
    deposits: [{ at: vec(-41, -36) }, { at: vec(0, -27) }, { at: vec(3, -42) }],
    lairs: [
      { at: vec(-15, -38), type: 'lair_burrow' }, { at: vec(-40, -14), type: 'lair_goblin' },
      { at: vec(-7.5, -30), type: 'lair_crypt' }, { at: vec(0, 0), type: 'lair_cave', once: true },
    ],
    tracks: [
      { line: [start, vec(-23, -21), vec(-14, -15), vec(0, 0)], kind: 'road' },
      { line: [...arc(vec(0, 0), 24.5, 0.625, 0.875, 9)], kind: 'road' },
      { line: [start, vec(-41, -36)], kind: 'trail' },
      { line: [start, vec(-20, -33), vec(-10, -42), vec(3, -42), vec(12, -37), vec(20, -30), vec(31, -31)], kind: 'trail' },
    ],
    draw(s) {
      s.rim(1.8, 2.4, true, () => Rock);
      // Dunes : longues traînées de sable tassé, toutes dans le sens du vent propre à chaque royaume.
      for (const [x, y, r] of [[-22, -12, 3], [-12, -22, 2.6], [-36, -20, 2.4], [-26, -43, 2.4], [14, -34, 2.6]] as const) {
        s.blob(vec(x, y), r, onLand(Dirt), { stretch: 3.4, turn: 0.07 });
      }
      s.stroke(arc(vec(0, 0), 14.6, 0.5, 0.75, 9), 2.7, onLand(Forest), { rough: 1.7 });
      s.blob(vec(0, 0), 11.6, Water, { rough: 1 });
      s.blob(vec(0, 0), 5.3, Grass, { rough: 0.7, repeat: false });
      // Mesas en croissant qui abritent un filon côté extérieur.
      s.stroke(spline([vec(-7, -38.5), vec(-3.5, -34.5), vec(4, -34), vec(9.5, -38)]), 2.2, Rock, { rough: 0.9 });
      s.blob(vec(-19.5, -4), 2.7, onLand(Rock), { stretch: 1.7, turn: 0.2 });
      s.blob(vec(-13, -30.5), 1.7, onLand(Rock), { rough: 0.6 });
      s.blob(vec(-31, 8), 2.2, onLand(Rock), { stretch: 1.4, turn: 0.1 });
      s.stroke(arc(start, 15.8, 0.06, 0.11), 1.9, onLand(Forest), { rough: 1 });
      s.stroke(arc(start, 15.6, 0.15, 0.2), 1.9, onLand(Forest), { rough: 1 });
      s.blob(vec(-44, -44), 3, onLand(Rock));
    },
  };
}

/** Un marais percé de mares où l'on ne circule bien que sur les chaussées ; un tertre lugubre au centre. */
export function causeways(): Plan {
  const T = 0.775, start = polar(T, 33), B = T + 0.125;
  return {
    id: 'causeways', size: 96, n: 4, biome: 'swamp', seed: 53535, start, edge: Water,
    deposits: [{ at: add(start, vec(9, -8)) }, { at: polar(B, 25) }, { at: polar(B - 0.005, 47) }],
    lairs: [
      { at: add(start, vec(-15, -4)), type: 'lair_burrow' }, { at: add(start, vec(17, 5)), type: 'lair_goblin' },
      { at: polar(B + 0.045, 27), type: 'lair_nest' }, { at: polar(B, 8.5), type: 'lair_crypt' },
      { at: vec(0, 0), type: 'lair_cave', once: true },
    ],
    tracks: [
      { line: [start, polar(T + 0.03, 23), polar(T - 0.02, 15), vec(0, 0)], kind: 'road' },
      { line: [start, polar(T + 0.05, 30), polar(B - 0.03, 26), polar(B, 21), polar(B + 0.04, 22), polar(B + 0.08, 29), polar(T + 0.25, 33)], kind: 'road' },
      { line: [start, add(start, vec(9, -8))], kind: 'trail' },
      { line: [polar(B, 21), polar(B + 0.015, 30), polar(B - 0.015, 38), polar(B - 0.005, 47)], kind: 'trail' },
    ],
    draw(s) {
      s.weave(0.125, 0.16, onLand(Water));
      s.weave(0.13, 0.5, onLand(Forest));
      s.weave(0.09, 0.55, onLand(Dirt));
      s.rim(2.4, 3.4, true, (v) => (v > 0.1 ? Forest : Water));
      s.stroke(arc(vec(0, 0), 14.5, 0, 0.25, 8), 1.7, Water, { rough: 0.9 });
      s.blob(vec(0, 0), 12, over(Grass, Water, Forest), { rough: 1.4 });
      s.stroke(arc(start, 15.6, 0.16, 0.24), 2, onLand(Forest), { rough: 1.2 });
      s.blob(polar(B + 0.02, 38), 2.4, onLand(Rock), { stretch: 1.5, turn: 0.1 });
    },
  };
}
