/** Tous les sons fabriqués, derrière une seule fonction pure : appelée dans un worker, ou dans la page à défaut. */
import type { BiomeId } from '../sim/types.ts';
import { renderAmbience } from './ambience.ts';
import type { Instrument } from './compose.ts';
import { renderNote } from './instruments.ts';
import { renderSfx, type SfxName } from './recipes.ts';

export type SoundJob = { k: 'sfx'; name: SfxName; v: number } | { k: 'ambience'; biome: BiomeId } | { k: 'note'; inst: Instrument; ref: number };
export type Sound = Float32Array<ArrayBuffer>;

export function synthesize(j: SoundJob): Sound {
  switch (j.k) {
    case 'sfx': return renderSfx(j.name, j.v);
    case 'ambience': return renderAmbience(j.biome);
    case 'note': return renderNote(j.inst, j.ref);
  }
}
