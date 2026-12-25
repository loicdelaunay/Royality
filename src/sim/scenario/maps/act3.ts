/** Cartes de l'acte III (Nains). Coordonnées relatives au centre de la carte. */
import { Terrain } from '../../types.ts';
import { add, arc, polar, spline, vec } from '../../map/geom.ts';
import { onLand, over } from '../../map/sketch.ts';
import type { MissionMap } from './index.ts';

const { Grass, Dirt, Water, Rock, Forest } = Terrain;

/** m07 : un canyon à cinq doigts, un filon au bout de chaque doigt, et au milieu la mine qui a le rhume. */
export function m07(): MissionMap {
  const start = vec(-15, 14), mine = vec(7, -7), east = vec(35, 12), north = vec(-13, -35);
  const veins = [vec(-26, 18), vec(12, 27), vec(27, -5), vec(14, -29), vec(-28, -13)] as const;
  return {
    spots: { mine, east, north },
    plan: {
      id: 'm07', size: 80, n: 1, biome: 'desert', seed: 7741, start, edge: Rock,
      deposits: veins.map((at) => ({ at })),
      lairs: [{ at: vec(-33, -4), type: 'lair_burrow' }, { at: vec(20, 20), type: 'lair_goblin' }, { at: vec(23, -30), type: 'lair_crypt' }],
      places: [{ at: mine, r: 5 }, { at: east, r: 2.5 }, { at: north, r: 2.5 }],
      tracks: [
        { line: [start, vec(-6, 7), vec(1, -1), mine], kind: 'road' },
        { line: [mine, vec(16, -8), vec(27, -5), vec(33, 3), east], kind: 'road' },
        { line: [mine, vec(8, -17), vec(14, -29)], kind: 'trail' },
        { line: [start, vec(-3, 20), vec(6, 23), vec(12, 27)], kind: 'trail' },
        { line: [vec(-6, 7), vec(-17, -4), vec(-28, -13)], kind: 'trail' },
        { line: [mine, vec(-5, -16), vec(-10, -25), north], kind: 'road' },
        { line: [start, vec(-26, 18)], kind: 'trail' },
      ],
      draw(s) {
        s.each(() => Rock);
        const dig = (line: readonly { x: number; y: number }[], w: number): void => s.stroke(spline(line), w, Grass, { rough: 1.4 });
        s.blob(start, 14.5, Grass, { rough: 1.6 });
        s.blob(mine, 9, Grass, { rough: 1.6 });
        dig([start, vec(-6, 7), vec(1, -1), mine], 5.5);
        dig([mine, vec(16, -8), vec(27, -5), vec(33, 3), vec(37, 12)], 5);
        dig([mine, vec(8, -17), vec(14, -29), vec(23, -30)], 4.6);
        dig([start, vec(-3, 20), vec(6, 23), vec(12, 27), vec(20, 20), vec(19, 10), vec(12, 0)], 4.6);
        dig([vec(-6, 7), vec(-17, -4), vec(-28, -13), vec(-33, -4), vec(-27, 6)], 4.8);
        dig([mine, vec(-5, -16), vec(-10, -25), vec(-13, -37)], 4.6);
        s.blob(vec(-22, -8), 2.8, onLand(Dirt), { stretch: 2.4, turn: 0.1 });
        s.blob(vec(14, 12), 2.4, onLand(Dirt), { stretch: 2.4, turn: 0.3 });
        s.blob(vec(24, 1), 1.8, onLand(Forest), { stretch: 1.6, turn: 0.1 });
        s.blob(vec(-3, -9), 1.9, onLand(Forest), { stretch: 1.5, turn: 0.3 });
        s.blob(vec(-34, 24), 3.4, Forest, { stretch: 1.6, turn: 0.2 });
        s.blob(vec(0, 30), 3, Forest, { stretch: 1.8 });
      },
    },
  };
}

/** Portes de la forteresse, en tours autour de son palais : l'une vers le joueur, l'autre au sud-est. */
const KEEP = vec(20, -19), GATES = [0.39, 0.12] as const;
/** m08 : une forteresse close de murs de roche, deux portes, quatre tours ; le camp de siège attend sur la butte. */
export function m08(): MissionMap {
  const start = vec(-30, 29), camp = add(KEEP, polar(0.385, 26.5));
  const tower = (gate: number, side: number): { x: number; y: number } => add(KEEP, polar(gate + side * 0.052, 14.9));
  return {
    spots: { keep: KEEP, camp, tower1: tower(GATES[0], -1), tower2: tower(GATES[0], 1), tower3: tower(GATES[1], -1), tower4: tower(GATES[1], 1), rear: add(KEEP, vec(7, -8)) },
    plan: {
      id: 'm08', size: 96, n: 1, biome: 'snow', seed: 8803, start, guests: [KEEP], edge: Rock,
      deposits: [{ at: vec(-39, 35) }, { at: add(KEEP, vec(10, -8)) }, { at: vec(-29, 2) }, { at: vec(10, 32) }],
      lairs: [{ at: vec(-14, 37), type: 'lair_goblin' }, { at: vec(-38, 9), type: 'lair_burrow' }, { at: vec(-24, -26), type: 'lair_camp' }, { at: vec(32, 28), type: 'lair_crypt' }],
      places: [{ at: camp, r: 6.5 }, ...GATES.flatMap((g) => [-1, 1].map((k) => ({ at: tower(g, k), r: 1.5 })))],
      tracks: [
        { line: [start, vec(-20, 20), vec(-11, 11), camp, add(KEEP, polar(GATES[0], 18)), KEEP], kind: 'road' },
        { line: [KEEP, add(KEEP, polar(GATES[1], 18)), vec(37, 6), vec(26, 19), vec(8, 24), vec(-10, 25), start], kind: 'road' },
        { line: [start, vec(-39, 35)], kind: 'trail' },
        { line: [vec(-22, 21), vec(-28, 12), vec(-29, 2), vec(-26, -12), vec(-24, -26)], kind: 'trail' },
        { line: [vec(8, 24), vec(10, 32)], kind: 'trail' },
      ],
      draw(s) {
        s.rim(2.2, 3, false, (v) => (v > 0.35 ? Forest : Rock));
        s.stroke(arc(KEEP, 18.8, GATES[0] + 0.045, 1 + GATES[1] - 0.045, 26), 1.8, Rock, { rough: 0.6 });
        s.stroke(arc(KEEP, 18.8, GATES[1] + 0.045, GATES[0] - 0.045, 10), 1.8, Rock, { rough: 0.6 });
        // Douves gelées devant le mur, côté plaine.
        s.stroke(arc(KEEP, 22.9, GATES[1] + 0.06, GATES[0] - 0.07, 10), 1.3, Water, { rough: 0.5 });
        s.stroke(spline([vec(-46, -16), vec(-34, -14), vec(-20, -16), vec(-8, -26), vec(-6, -46)]), 1.7, Rock, { rough: 1 });
        s.blob(vec(-14, -5), 3.2, onLand(Forest), { stretch: 1.8, turn: 0.35 });
        s.blob(vec(-1, 15), 2.8, onLand(Forest), { stretch: 1.6, turn: 0.1 });
        s.blob(vec(-42, -4), 3.4, onLand(Forest), { stretch: 1.4, turn: 0.2 });
        s.blob(vec(20, 34), 3.4, onLand(Forest), { stretch: 1.5 });
        s.blob(vec(22, 12), 2.4, onLand(Rock), { stretch: 1.6, turn: 0.4 });
        s.stroke(arc(start, 15.6, 0.62, 0.7, 6), 2, onLand(Forest), { rough: 1 });
      },
    },
  };
}

/** m09 : une cour elfe au milieu de haies en spirale ; l'avenue est gardée, le sentier de service beaucoup moins. */
export function m09(): MissionMap {
  const start = vec(-25, 31), foe = vec(10, -12), quill = add(foe, vec(10, -13));
  return {
    spots: { foe, quill, avenue: vec(1, 10), backdoor: vec(-16, -34) },
    plan: {
      id: 'm09', size: 96, n: 1, biome: 'meadow', seed: 9907, start, guests: [foe], edge: Forest,
      deposits: [{ at: vec(-36, 27) }, { at: add(foe, vec(12, 3)) }, { at: vec(-29, 4) }, { at: vec(27, 28) }],
      lairs: [{ at: vec(-6, 38), type: 'lair_burrow' }, { at: vec(-40, 8), type: 'lair_goblin' }, { at: vec(33, 21), type: 'lair_nest' }],
      places: [{ at: quill, r: 4.5 }],
      tracks: [
        { line: [start, vec(-13, 24), vec(-4, 17), vec(2, 9), foe], kind: 'road' },
        { line: [start, vec(-29, 16), vec(-29, 4), vec(-33, -10), vec(-28, -24), vec(-15, -34), vec(2, -36), vec(13, -34), quill], kind: 'trail' },
        { line: [vec(-4, 17), vec(10, 24), vec(27, 28), vec(36, 10), vec(34, -8), add(foe, vec(12, 3))], kind: 'trail' },
        { line: [foe, vec(16, -19), quill], kind: 'trail' },
        { line: [start, vec(-36, 27)], kind: 'trail' },
      ],
      draw(s) {
        s.rim(2.6, 3, false, (v) => (v > 0.6 ? Water : Forest));
        // Haies : deux arcs emboîtés autour de la cour, ouverts sur l'avenue et sur le potager.
        s.stroke(arc(foe, 17.8, 0.32, 0.66, 12), 1.7, over(Forest, Grass, Dirt), { rough: 0.4 });
        s.stroke(arc(foe, 17.8, 0.05, 0.24, 9), 1.7, over(Forest, Grass, Dirt), { rough: 0.4 });
        s.stroke(arc(foe, 22.6, 0.36, 0.72, 12), 1.5, over(Forest, Grass, Dirt), { rough: 0.4 });
        s.stroke(arc(quill, 6.6, 0.8, 1.2, 9), 1.5, over(Forest, Grass, Dirt), { rough: 0.4 });
        s.blob(vec(-18, -10), 4.6, Water, { stretch: 1.7, turn: 0.22, rough: 1 });
        s.blob(vec(20, 14), 3.6, Water, { stretch: 1.5, turn: 0.05, rough: 0.8 });
        s.blob(vec(-14, 8), 3, onLand(Forest), { stretch: 1.8, turn: 0.4 });
        s.blob(vec(-38, -20), 3.6, onLand(Forest), { stretch: 1.5, turn: 0.2 });
        s.blob(vec(12, 34), 3.2, onLand(Forest), { stretch: 1.8 });
        s.blob(vec(-2, -28), 2.4, onLand(Forest), { stretch: 2 });
        s.blob(vec(38, -30), 2.6, onLand(Rock), { stretch: 1.4 });
        s.stroke(arc(start, 15.6, 0.02, 0.08, 6), 2, onLand(Forest), { rough: 1 });
      },
    },
  };
}
