/** Instruments de la musique de secours : une note de référence par registre, rejouée à la hauteur voulue. */
import { Take } from './dsp.ts';
import type { Instrument } from './compose.ts';

export const midiHz = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);
interface Voice { refs: readonly number[]; dur: number; gain: number; sustained: boolean; make: (t: Take, f: number, dur: number) => void }

const bowed = (lp: number, vib: number) => (t: Take, f: number, dur: number): void => {
  t.tone({ dur, gain: 0.5, f0: f, wave: 'saw', attack: 0.09, curve: 0.35, lp, vibRate: 5.2, vibDepth: vib })
    .tone({ dur, gain: 0.3, f0: f * 1.003, wave: 'saw', attack: 0.12, curve: 0.35, lp, vibRate: 4.7, vibDepth: vib })
    .noise({ dur, gain: 0.03, type: 'bp', f0: f * 6, attack: 0.05, curve: 0.5 }).room(0.18, 1.5);
};
export const VOICES: Record<Instrument, Voice> = {
  lute: { refs: [45, 57, 69], dur: 1.8, gain: 0.5, sustained: false, make: (t, f, d) => { t.pluck(0, f, d, 0.8, 0.55).pluck(0.004, f * 2.003, d * 0.6, 0.18, 0.5).room(0.12); } },
  harp: { refs: [45, 57, 69, 81], dur: 2.6, gain: 0.5, sustained: false, make: (t, f, d) => { t.pluck(0, f, d, 0.8, 0.28).tone({ dur: d * 0.5, gain: 0.12, f0: f }).room(0.2, 1.8); } },
  pizz: { refs: [38, 50, 62, 74], dur: 0.5, gain: 0.55, sustained: false, make: (t, f, d) => { t.pluck(0, f, d, 0.8, 0.2).tone({ dur: 0.12, gain: 0.3, f0: f }).room(0.2); } },
  recorder: { refs: [62, 74, 86], dur: 2.4, gain: 0.3, sustained: true, make: (t, f, d) => { t.tone({ dur: d, gain: 0.7, f0: f, attack: 0.05, curve: 0.25, vibRate: 5, vibDepth: 0.005 }).tone({ dur: d, gain: 0.12, f0: f * 2, attack: 0.05, curve: 0.3 }).tone({ dur: d, gain: 0.06, f0: f * 3, attack: 0.04, curve: 0.4 }).noise({ dur: d, gain: 0.05, type: 'bp', f0: f * 2, q: 1.5, attack: 0.02, curve: 0.5 }).room(0.2, 1.6); } },
  musicbox: { refs: [61, 73, 85], dur: 1.8, gain: 0.34, sustained: false, make: (t, f) => { t.modes({ gain: 0.7, modes: [[f, 0.42, 0.7], [f * 3.01, 0.16, 0.2], [f * 6.2, 0.05, 0.12]] }).grains({ dur: 0.012, gain: 0.12, density: 400, fmin: 3000, fmax: 7000 }).room(0.18, 1.4); } },
  cello: { refs: [36, 48, 60], dur: 3.2, gain: 0.34, sustained: true, make: bowed(760, 0.006) },
  bassoon: { refs: [36, 48, 60], dur: 1.8, gain: 0.3, sustained: true, make: (t, f, d) => { t.tone({ dur: d, gain: 0.5, f0: f, wave: 'square', attack: 0.03, curve: 0.5, lp: 620, vibRate: 4.6, vibDepth: 0.004 }).tone({ dur: d, gain: 0.25, f0: f * 2, wave: 'saw', attack: 0.03, curve: 0.6, lp: 800 }).room(0.16); } },
  brass: { refs: [48, 60, 72], dur: 1.8, gain: 0.32, sustained: true, make: (t, f, d) => { t.tone({ dur: d, gain: 0.5, f0: f, wave: 'saw', attack: 0.045, curve: 0.5, lp: 1500, vibRate: 5, vibDepth: 0.004 }).tone({ dur: d, gain: 0.35, f0: f * 0.998, wave: 'saw', attack: 0.06, curve: 0.5, lp: 1100 }).room(0.24, 1.8); } },
  choir: { refs: [48, 60, 72], dur: 5.5, gain: 0.3, sustained: true, make: (t, f, d) => { for (const k of [0.997, 1, 1.004]) t.tone({ dur: d, gain: 0.3, f0: f * k, wave: 'tri', attack: 0.7, curve: 0.5, vibRate: 4 + k, vibDepth: 0.006 }); t.noise({ dur: d, gain: 0.05, f0: f * 3, q: 3, attack: 0.8, curve: 0.5 }).room(0.3, 2.4); } },
  drum: { refs: [60], dur: 0.6, gain: 0.7, sustained: false, make: (t) => { t.tone({ dur: 0.35, gain: 0.9, f0: 108, f1: 54, curve: 3 }).noise({ dur: 0.06, gain: 0.3, type: 'lp', f0: 900 }).room(0.2, 1.5); } },
  tom: { refs: [60], dur: 0.5, gain: 0.5, sustained: false, make: (t) => { t.tone({ dur: 0.28, gain: 0.8, f0: 170, f1: 105, curve: 3 }).noise({ dur: 0.04, gain: 0.25, f0: 1300 }).room(0.2, 1.3); } },
  shaker: { refs: [60], dur: 0.14, gain: 0.2, sustained: false, make: (t) => { t.noise({ dur: 0.1, gain: 0.6, type: 'hp', f0: 5200, attack: 0.025, curve: 1.6 }); } },
  stick: { refs: [60], dur: 0.16, gain: 0.34, sustained: false, make: (t) => { t.modes({ gain: 0.7, modes: [[1050, 0.03, 0.7], [2750, 0.012, 0.3]] }).noise({ dur: 0.05, gain: 0.3, type: 'hp', f0: 2400 }); } },
  anvil: { refs: [60], dur: 0.8, gain: 0.22, sustained: false, make: (t) => { t.modes({ gain: 0.6, modes: [[1180, 0.18, 0.5], [2210, 0.14, 0.4], [3630, 0.09, 0.3]] }).room(0.15); } },
  bones: { refs: [60], dur: 0.12, gain: 0.3, sustained: false, make: (t) => { t.modes({ gain: 0.8, modes: [[1620, 0.018, 0.7], [3900, 0.008, 0.35]] }); } },
};

/** Registre le plus proche : on transpose peu, donc le timbre reste crédible. */
export function nearestRef(inst: Instrument, midi: number): number {
  return VOICES[inst].refs.reduce((a, b) => (Math.abs(b - midi) < Math.abs(a - midi) ? b : a));
}
export function renderNote(inst: Instrument, ref: number): Float32Array<ArrayBuffer> {
  const v = VOICES[inst], t = new Take(v.dur, ref * 31 + inst.length * 1009);
  v.make(t, midiHz(ref), v.dur);
  return t.finish(0.8);
}
