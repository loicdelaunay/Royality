/** Ce que chaque système du rendu lit pendant une image. Un seul objet, mis à jour sur place. */
import type { SpriteLibrary } from '../assets/library.ts';
import type { ISim } from '../sim/api.ts';
import type { EntityId, MapData, Slot } from '../sim/types.ts';
import { AWAY, CARD_TILT, RIGHT, type CameraRig } from './camera.ts';
import type { CutoutLayer } from './cutouts.ts';
import type { DecorField } from './decor.ts';
import type { FogField } from './fog.ts';
import type { FxAtlas } from './fx/atlas.ts';
import type { Bars } from './fx/bars.ts';
import type { FxBatch } from './fx/batch.ts';
import type { Decals } from './fx/decals.ts';
import type { Particles } from './fx/particles.ts';
import type { Labels } from './labels.ts';
import type { Shapes } from './shapes.ts';
import type { RGB } from './util.ts';

export interface Ctx {
  /** Relu à chaque image : la session peut remplacer sa simulation. */
  sim: ISim;
  readonly map: MapData;
  readonly slot: Slot;
  readonly team: number;
  reveal: boolean;
  readonly lib: SpriteLibrary;
  readonly shapes: Shapes;
  readonly atlas: FxAtlas;
  readonly cam: CameraRig;
  readonly fog: FogField;
  readonly decor: DecorField;
  /** Bâtiments, gisements, drapeaux et gros décors d'effets. */
  readonly stand: CutoutLayer;
  readonly people: CutoutLayer;
  readonly world: FxBatch;
  readonly over: FxBatch;
  readonly decals: Decals;
  readonly parts: Particles;
  readonly bars: Bars;
  readonly labels: Labels;
  readonly colors: readonly RGB[];
  dt: number;
  time: number;
  alpha: number;
  /** Tick courant avec sa fraction, aligné sur l'interpolation des positions. */
  now: number;
  /** Grossit un peu les personnages quand on s'éloigne. */
  unitScale: number;
  selection: EntityId;
  hover: EntityId;
}

export const NEUTRAL_COLOR: RGB = [0.55, 0.49, 0.42];
export const colorOf = (c: Ctx, slot: Slot): RGB => (slot < 0 ? NEUTRAL_COLOR : c.colors[slot] ?? NEUTRAL_COLOR);

const SIN = Math.sin(CARD_TILT), COS = Math.cos(CARD_TILT);
/** Point d'une carte debout : `lx` vers la droite de l'écran, `ly` le long de la carte (avant étirement). */
export function cardPoint(c: Ctx, x: number, y: number, lx: number, ly: number, out: { x: number; y: number; h: number }): void {
  const l = ly * c.cam.stretch;
  out.x = x + RIGHT.x * lx + AWAY.x * SIN * l;
  out.y = y + RIGHT.y * lx + AWAY.y * SIN * l;
  out.h = COS * l;
}
export const isMine = (c: Ctx, slot: Slot): boolean => slot >= 0 && c.sim.state.players[slot]?.team === c.team;
