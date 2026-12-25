/** Matières sonores communes aux recettes : bois, papier, cloches, cors, explosions. */
import type { Take } from './dsp.ts';

export interface Recipe {
  /** Durée du tampon, en secondes. */
  dur: number;
  make: (t: Take, v: number) => void;
  /** Volume de mixage, 0..1. */
  vol: number;
  /** 0 = décor, 5 = vital. Un son important peut couper un son mineur. */
  prio: number;
  /** Délai minimum entre deux, en ms. */
  gap: number;
  /** Nombre de variantes fabriquées. */
  n: number;
}
export const r = (dur: number, vol: number, prio: number, gap: number, n: number, make: Recipe['make']): Recipe => ({ dur, vol, prio, gap, n, make });

// ── Matières réutilisées ──
export const wood = (t: Take, at: number, f: number, gain: number, dry = 1): Take =>
  t.modes({ at, gain, modes: [[f, 0.045 * dry, 0.7], [f * 2.71, 0.022 * dry, 0.35], [f * 4.95, 0.01 * dry, 0.18]] }).noise({ at, dur: 0.012, gain: gain * 0.35, type: 'bp', f0: f * 3 });
export const thud = (t: Take, at: number, f: number, gain: number): Take =>
  t.tone({ at, dur: 0.16, gain, f0: f * 1.7, f1: f, curve: 3 }).noise({ at, dur: 0.07, gain: gain * 0.6, type: 'lp', f0: 700, f1: 220 });
export const paper = (t: Take, at: number, dur: number, gain: number, density = 420): Take =>
  t.grains({ at, dur, gain, density, fmin: 1500, fmax: 7200 });
export const coin = (t: Take, at: number, gain: number): Take => {
  const f = t.jit(3100, 0.16);
  return t.modes({ at, gain, modes: [[f, 0.09, 0.5], [f * 1.51, 0.07, 0.35], [f * 2.27, 0.045, 0.25], [f * 0.62, 0.02, 0.2]] }).noise({ at, dur: 0.006, gain: gain * 0.4, type: 'hp', f0: 6000 });
};
export const bell = (t: Take, at: number, f: number, gain: number, life = 0.6): Take =>
  t.modes({ at, gain, modes: [[f * 0.5, life * 1.3, 0.25], [f, life, 0.5], [f * 1.19, life * 0.7, 0.2], [f * 2.0, life * 0.5, 0.22], [f * 2.76, life * 0.3, 0.14], [f * 5.4, life * 0.1, 0.06]] });
export const glock = (t: Take, at: number, f: number, gain: number, life = 0.35): Take =>
  t.modes({ at, gain, modes: [[f, life, 0.6], [f * 2.76, life * 0.4, 0.2], [f * 5.4, life * 0.15, 0.1]] });
export const horn = (t: Take, at: number, f: number, dur: number, gain: number, lp = 900): Take =>
  t.tone({ at, dur, gain, f0: f, wave: 'saw', attack: 0.05, curve: 0.9, lp, vibRate: 5, vibDepth: 0.006 }).tone({ at, dur, gain: gain * 0.5, f0: f * 1.004, wave: 'saw', attack: 0.06, curve: 0.9, lp });
export const tear = (t: Take, at: number, dur: number, gain: number): Take =>
  t.noise({ at, dur, gain, type: 'bp', f0: 1700, f1: 4600, q: 0.7, attack: dur * 0.25, curve: 0.8, amRate: 95, amDepth: 0.85 }).grains({ at, dur, gain: gain * 1.2, density: 520, fmin: 2200, fmax: 8200, shape: 'flat' });
export const boom = (t: Take, at: number, gain: number, size = 1): Take =>
  t.tone({ at, dur: 0.55 * size, gain, f0: 118, f1: 36, curve: 2 }).noise({ at, dur: 0.42 * size, gain: gain * 0.8, type: 'lp', f0: 1500, f1: 160, curve: 2.4 });
