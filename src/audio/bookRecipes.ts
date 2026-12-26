/** Sons des colosses et du livre II : pas de géant, réveil, chute, pouvoirs, et le Blanc qui efface poliment. */
import type { Take } from './dsp.ts';
import { bell, boom, coin, glock, horn, paper, r, tear, thud, wood, type Recipe } from './matter.ts';

/** Gomme sur papier : va-et-vient feutré, un peu couinant. */
const rub = (t: Take, at: number, n: number, step: number, gain: number): void => {
  for (let i = 0; i < n; i++) {
    const up = i % 2 === 0;
    t.noise({ at: at + i * step, dur: step * 0.94, gain, type: 'bp', f0: up ? 900 : 1900, f1: up ? 2100 : 1000, q: 0.9, attack: step * 0.25, curve: 0.9, amRate: 62, amDepth: 0.4 });
    t.tone({ at: at + i * step, dur: step * 0.8, gain: gain * 0.16, f0: up ? 620 : 840, f1: up ? 860 : 600, wave: 'tri', attack: step * 0.3, curve: 1.1, vibRate: 31, vibDepth: 0.03 });
  }
};
/** Miettes qui retombent. */
const crumbs = (t: Take, at: number, dur: number, gain: number): Take => t.grains({ at, dur, gain, density: 90, fmin: 900, fmax: 3800, ms: 2.2 });

export const BOOK_RECIPES = {
  // Colosses
  'titan.step': r(0.7, 0.75, 2, 180, 4, (t) => { t.tone({ dur: 0.34, gain: 1, f0: t.jit(78, 0.08), f1: 31, curve: 2.2 }); t.noise({ dur: 0.22, gain: 0.5, type: 'lp', f0: 620, f1: 130, curve: 2 }); wood(t, 0.015, t.jit(130, 0.12), 0.35, 1.6); t.grains({ at: 0.05, dur: 0.4, gain: 0.3, density: 130, fmin: 500, fmax: 2600, ms: 2.4 }); }),
  'titan.wake': r(3, 1, 5, 1500, 1, (t) => {
    t.noise({ dur: 1.15, gain: 0.7, type: 'lp', f0: 90, f1: 420, attack: 0.8, curve: 0.9, amRate: 13, amDepth: 0.55 }); t.tone({ dur: 1.15, gain: 0.45, f0: 42, f1: 74, wave: 'saw', attack: 0.7, curve: 0.8, lp: 320, vibRate: 7, vibDepth: 0.05 });
    [0.15, 0.42, 0.63, 0.8, 0.93, 1.04].forEach((at) => wood(t, at, t.jit(170, 0.25), 0.4, 1.8));
    boom(t, 1.15, 1, 1.8); [[1.2, 131, 0.5], [1.55, 196, 1.2]].forEach(([at, f, d]) => { horn(t, at!, f!, d!, 0.42, 1100); horn(t, at!, f! * 1.5, d!, 0.2, 1300); }); bell(t, 1.55, 98, 0.6, 1); t.room(0.3, 2.2);
  }),
  'titan.fall': r(3.2, 1, 5, 900, 1, (t) => {
    t.tone({ dur: 0.85, gain: 0.45, f0: 96, f1: 58, wave: 'saw', attack: 0.08, curve: 0.9, lp: 420, vibRate: 5, vibDepth: 0.12 }); [0.08, 0.3, 0.5, 0.66].forEach((at) => wood(t, at, t.jit(210, 0.3), 0.5, 2));
    t.noise({ at: 0.35, dur: 0.46, gain: 0.45, f0: 260, f1: 1500, attack: 0.38, curve: 0.9 });
    boom(t, 0.8, 1, 2); thud(t, 0.8, 40, 1); thud(t, 1.12, 52, 0.6); t.grains({ at: 0.85, dur: 1.4, gain: 0.6, density: 260, fmin: 420, fmax: 4200, ms: 3 }); for (let i = 0; i < 8; i++) coin(t, 1.2 + i * 0.1 * t.jit(1, 0.3), 0.26 - i * 0.02); t.room(0.32, 2.4);
  }),
  'titan.crown': r(1.9, 0.95, 4, 400, 1, (t) => { t.noise({ dur: 0.34, gain: 0.35, f0: 2600, f1: 600, attack: 0.28, curve: 0.9 }); boom(t, 0.34, 0.8, 1.3); [[0.34, 1], [0.66, 0.5], [0.88, 0.28], [1.02, 0.16]].forEach(([at, g]) => t.modes({ at: at!, gain: g! * 0.6, modes: [[330, 0.5, 0.6], [523, 0.42, 0.45], [871, 0.26, 0.35], [1410, 0.14, 0.2]] })); t.room(0.25, 1.8); }),
  'titan.grove': r(1.9, 0.75, 4, 400, 1, (t) => { t.noise({ dur: 0.9, gain: 0.5, type: 'lp', f0: 180, f1: 900, attack: 0.4, curve: 1.1 }); for (let i = 0; i < 9; i++) { const at = 0.12 + i * 0.09; wood(t, at, t.jit(300 + i * 45, 0.12), 0.5, 1.7); t.noise({ at, dur: 0.1, gain: 0.25, f0: 1800, f1: 4200, attack: 0.02 }); } [523, 659, 784].forEach((f, i) => glock(t, 0.55 + i * 0.12, f, 0.24, 0.6)); t.room(0.25, 1.7); }),
  'titan.steam': r(2, 1, 4, 400, 1, (t) => { t.noise({ dur: 0.26, gain: 0.7, type: 'hp', f0: 1800, f1: 5200, attack: 0.05, curve: 1.2 }); boom(t, 0.26, 1, 1.7); t.modes({ at: 0.26, gain: 0.55, modes: [[147, 0.6, 0.5], [392, 0.34, 0.4], [1010, 0.18, 0.25]] }); t.noise({ at: 0.45, dur: 1.3, gain: 0.4, type: 'hp', f0: 3400, f1: 2400, attack: 0.06, curve: 1.3 }); t.tone({ at: 0.55, dur: 0.9, gain: 0.16, f0: 1180, f1: 1040, wave: 'tri', attack: 0.06, curve: 0.9, vibRate: 13, vibDepth: 0.015 }); for (let i = 0; i < 5; i++) wood(t, 0.4 + i * 0.11, t.jit(900, 0.3), 0.3); t.room(0.24, 1.7); }),
  'titan.family': r(2.2, 0.85, 4, 500, 1, (t) => { [0, 0.12, 0.2, 0.31, 0.38, 0.5, 0.56, 0.68].forEach((at, i) => wood(t, at, t.jit(i % 2 ? 1250 : 860, 0.15), 0.6, 1.2)); boom(t, 0.02, 0.5, 1.2); [[0.35, 220], [0.62, 262], [0.89, 330], [1.16, 311]].forEach(([at, f]) => t.tone({ at: at!, dur: 0.42, gain: 0.3, f0: f!, wave: 'tri', attack: 0.05, curve: 1, vibRate: 6, vibDepth: 0.02 }).tone({ at: at!, dur: 0.42, gain: 0.14, f0: f! * 1.5, attack: 0.06, curve: 1 })); t.room(0.32, 2.1); }),
  // Le Blanc
  'blank.pop': r(0.5, 0.45, 2, 90, 4, (t) => { t.tone({ dur: 0.09, gain: 0.5, f0: t.jit(520, 0.15), f1: 190, curve: 1.8 }); t.noise({ dur: 0.12, gain: 0.4, type: 'bp', f0: 1500, f1: 800, attack: 0.01, curve: 1.6 }); crumbs(t, 0.05, 0.34, 0.5); }),
  'blank.dab': r(0.9, 0.6, 3, 200, 2, (t) => { t.noise({ dur: 0.32, gain: 0.3, f0: 700, f1: 1700, attack: 0.2, curve: 1 }); t.tone({ at: 0.36, dur: 0.16, gain: 0.7, f0: 300, f1: 120, curve: 1.8 }); t.noise({ at: 0.36, dur: 0.3, gain: 0.5, type: 'lp', f0: 1300, f1: 300, attack: 0.01, curve: 1.5 }); }),
  'blank.rub': r(1.5, 0.8, 3, 350, 2, (t) => { rub(t, 0.12, 6, 0.21, 0.8); crumbs(t, 0.3, 1.1, 0.45); t.room(0.1, 0.8); }),
  'blank.sweep': r(1.6, 0.9, 4, 500, 2, (t) => { t.noise({ dur: 0.95, gain: 0.85, type: 'bp', f0: 500, f1: 2600, q: 0.6, attack: 0.35, curve: 1.1, amRate: 24, amDepth: 0.3 }); boom(t, 0.1, 0.45, 1.3); crumbs(t, 0.35, 0.9, 0.7); glock(t, 0.75, 1568, 0.22, 0.5); glock(t, 0.83, 2093, 0.16, 0.5); t.room(0.2, 1.5); }),
  'blank.arrive': r(2.6, 1, 5, 2500, 1, (t) => { rub(t, 0, 5, 0.22, 0.45); t.tone({ at: 0.2, dur: 1.9, gain: 0.45, f0: 65, f1: 49, wave: 'saw', attack: 0.5, curve: 1, lp: 340 }); boom(t, 1.05, 0.9, 1.7); [[1.05, 523], [1.33, 587], [1.61, 740]].forEach(([at, f]) => { bell(t, at!, f!, 0.36, 0.8); }); t.room(0.35, 2.3); }),
  'blank.end': r(3.8, 1, 5, 3000, 1, (t) => { rub(t, 0, 11, 0.225, 0.6); for (let i = 0; i < 8; i++) thud(t, i * 0.3, 74 - i * 4, 0.4); boom(t, 2.5, 0.9, 1.7); tear(t, 2.5, 0.3, 0.3); paper(t, 2.55, 1, 0.8, 360); [523, 659, 784, 988, 1175].forEach((f, i) => glock(t, 2.7 + i * 0.1, f, 0.34, 0.55)); t.room(0.25, 2); }),
} satisfies Record<string, Recipe>;
