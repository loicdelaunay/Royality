/** Grandes cartes dessinées à la main pour 6 royaumes. */
import { Terrain } from '../../types.ts';
import type { Plan } from '../compose.ts';
import { add, arc, polar, spline, vec } from '../geom.ts';
import { onLand, over } from '../sketch.ts';

const { Grass, Dirt, Water, Rock, Forest } = Terrain;
const O = vec(0, 0);

/** Un cratère en forme de couronne à six pointes, un dragon dedans, six royaumes autour qui font semblant de rien. */
export function dragonCrown(): Plan {
  const T = 0.75, B = T + 1 / 12, start = polar(T, 48);
  return {
    id: 'dragon_crown', size: 128, n: 6, biome: 'meadow', seed: 66061, start, edge: Forest,
    deposits: [{ at: add(start, vec(9.5, -7)) }, { at: polar(B, 35) }, { at: polar(T + 0.022, 23.5) }],
    lairs: [
      { at: add(start, vec(-15, -4)), type: 'lair_burrow' }, { at: add(start, vec(13, 12)), type: 'lair_goblin' },
      { at: polar(B + 0.018, 41.5), type: 'lair_camp' }, { at: O, type: 'lair_dragon', once: true },
    ],
    tracks: [
      { line: [start, polar(T - 0.01, 36), polar(T + 0.012, 28), polar(T, 17), O], kind: 'road' },
      { line: arc(O, 30.5, T, T + 1 / 6, 7), kind: 'road' },
      { line: [start, add(start, vec(9.5, -7))], kind: 'trail' },
      { line: [start, polar(T + 0.04, 49), polar(B, 50), polar(B + 0.045, 49), polar(T + 1 / 6, 48)], kind: 'trail' },
    ],
    draw(s) {
      s.rim(2.4, 3.4, false, (v) => (v > 0.25 ? Rock : Forest));
      s.blob(O, 17, over(Dirt, Grass), { rough: 1.5, repeat: false });
      s.stroke(arc(O, 16.5, 0, 1 / 6, 6), 2.7, Rock, { rough: 0.9 });
      s.stroke([polar(B, 17), polar(B, 28.5)], (t) => 4.6 - 4.1 * t, Rock, { rough: 0.7 });
      s.stroke(spline([polar(B, 41), polar(B - 0.012, 48), polar(B + 0.008, 56), polar(B, 64)]), (t) => 2.6 + 3 * t, onLand(Forest), { rough: 1.8 });
      s.blob(polar(B, 54), 4.4, over(Water, Forest, Grass), { stretch: 1.4, turn: B, rough: 1 });
      s.stroke(arc(start, 15.6, 0.34, 0.42), 2.2, onLand(Forest), { rough: 1.2 });
      s.blob(polar(T - 0.045, 32), 2.3, onLand(Forest), { stretch: 1.5, turn: 0.3 });
      s.blob(polar(B - 0.028, 42), 1.9, onLand(Forest), { stretch: 1.5, turn: 0.2 });
    },
  };
}

/** Six presqu'îles gelées entre six bras de mer ; un pont de glace et un îlot minier dans chaque fjord. */
export function frostFjords(): Plan {
  const T = 0, B = T + 1 / 12, start = polar(T, 47), isle = polar(B, 43);
  return {
    id: 'frost_fjords', size: 128, n: 6, biome: 'snow', seed: 77017, start, edge: Water,
    deposits: [{ at: add(start, vec(8, -9)) }, { at: isle }, { at: polar(B, 15) }],
    lairs: [
      { at: add(start, vec(9.5, 12.5)), type: 'lair_burrow' }, { at: add(start, vec(-14, -10)), type: 'lair_goblin' },
      { at: polar(T, 22.5), type: 'lair_camp' }, { at: O, type: 'lair_dragon', once: true },
    ],
    tracks: [
      { line: [start, polar(T + 0.012, 34), polar(T + 0.03, 24), polar(T + 0.02, 15), O], kind: 'road' },
      { line: [start, polar(T + 0.045, 46), isle, polar(B + 0.04, 46), polar(T + 1 / 6, 47)], kind: 'road' },
      { line: [start, add(start, vec(8, -9))], kind: 'trail' },
    ],
    draw(s) {
      s.rim(2.6, 4, false, () => Water);
      s.stroke(spline([polar(B, 26), polar(B + 0.008, 33), polar(B, 43), polar(B - 0.006, 52), polar(B, 74)]),
        (t) => (t < 0.35 ? 2.2 + t * 18 : 8.5 - (t - 0.35) * 3 + Math.max(0, t - 0.7) * 18), Water, { rough: 1.6 });
      s.blob(isle, 4.2, over(Grass, Water), { rough: 0.6 });
      s.stroke(arc(O, 20.5, T + 0.028, T + 1 / 6 - 0.028, 6), 2, onLand(Rock), { rough: 1.2 });
      s.blob(polar(T - 0.03, 33), 2.3, onLand(Rock), { stretch: 1.5, turn: 0.05 });
      s.stroke(arc(start, 15.6, 0.44, 0.5), 2, onLand(Forest), { rough: 1.1 });
      s.stroke(arc(start, 15.4, 0.86, 0.95), 2, onLand(Forest), { rough: 1.1 });
      s.blob(polar(T + 0.038, 30), 2.6, onLand(Forest), { stretch: 1.6, turn: 0.02 });
      s.blob(O, 9, onLand(Dirt), { rough: 1.6, repeat: false });
    },
  };
}
