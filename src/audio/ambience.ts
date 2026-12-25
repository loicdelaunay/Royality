/** Fonds sonores discrets par ambiance de carte, bouclés sans couture. */
import type { BiomeId } from '../sim/types.ts';
import { Take } from './dsp.ts';

const LEN = 16, FADE = 2;

function bird(t: Take, at: number, gain: number): void {
  const f = t.jit(3300, 0.25), n = 2 + Math.floor(t.rnd() * 4);
  for (let i = 0; i < n; i++) t.tone({ at: at + i * t.jit(0.13, 0.2), dur: 0.08, gain, f0: f * (i % 2 ? 1.18 : 1), f1: f * t.jit(1.12, 0.12), attack: 0.02, curve: 1.2 });
}
function wind(t: Take, f: number, gain: number, rate: number): void {
  t.noise({ dur: LEN + FADE, gain, type: 'bp', f0: f, f1: f * 1.25, q: 0.8, attack: 0.01, curve: 0, amRate: rate, amDepth: 0.7 });
  t.noise({ dur: LEN + FADE, gain: gain * 0.6, type: 'bp', f0: f * 2.1, f1: f * 1.7, q: 1.4, attack: 0.01, curve: 0, amRate: rate * 1.7, amDepth: 0.85 });
}

const PAINT: Record<BiomeId, (t: Take) => void> = {
  meadow: (t) => { wind(t, 420, 0.35, 0.11); for (let i = 0; i < 9; i++) bird(t, 0.6 + t.rnd() * 14, 0.05 + t.rnd() * 0.09); },
  snow: (t) => { wind(t, 620, 0.5, 0.09); t.tone({ at: 2, dur: 7, gain: 0.05, f0: 540, f1: 700, attack: 3, curve: 1.2, vibRate: 0.4, vibDepth: 0.05 }); t.grains({ dur: LEN, gain: 0.05, density: 5, fmin: 4000, fmax: 8000, shape: 'flat' }); },
  desert: (t) => {
    wind(t, 330, 0.4, 0.07);
    for (let i = 0; i < 7; i++) t.grains({ at: t.rnd() * 14, dur: 0.9, gain: 0.07, density: 220, fmin: 3000, fmax: 7500, shape: 'swell', ms: 0.7 });
    for (let c = 0; c < 4; c++) { const at = 1 + c * 3.7 + t.rnd(); for (let i = 0; i < 9; i++) t.tone({ at: at + i * 0.075, dur: 0.045, gain: 0.05, f0: 4300, attack: 0.012, curve: 1 }); }
  },
  swamp: (t) => {
    wind(t, 240, 0.4, 0.08);
    for (let i = 0; i < 5; i++) { const at = t.rnd() * 14, f = t.jit(150, 0.2); for (let k = 0; k < 3; k++) t.tone({ at: at + k * 0.21, dur: 0.16, gain: 0.16, f0: f, f1: f * 0.82, wave: 'saw', lp: 700, attack: 0.02, curve: 1, vibRate: 38, vibDepth: 0.2 }); }
    for (let i = 0; i < 16; i++) { const f = 240 + t.rnd() * 320; t.tone({ at: t.rnd() * 15, dur: 0.06, gain: 0.12, f0: f, f1: f * 2.1, curve: 1.4 }); }
  },
};

export function renderAmbience(biome: BiomeId): Float32Array<ArrayBuffer> {
  const t = new Take(LEN + FADE, 4242 + biome.length * 31);
  PAINT[biome](t);
  return t.loop(FADE);
}
