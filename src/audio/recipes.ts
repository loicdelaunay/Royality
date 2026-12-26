/** Tous les effets sonores : papier, bois, encre. Chaque recette dessine sa prise ; `v` = numéro de variante. */
import { Take } from './dsp.ts';
import { BOOK_RECIPES } from './bookRecipes.ts';
import { LEGEND_RECIPES } from './legendRecipes.ts';
import { bell, boom, coin, glock, horn, paper, r, tear, thud, wood, type Recipe } from './matter.ts';

export type { Recipe } from './matter.ts';

export const RECIPES = {
  // ── Interface ──
  'ui.click': r(0.12, 0.5, 4, 30, 3, (t) => { paper(t, 0, 0.035, 0.8, 800); wood(t, 0.001, t.jit(560), 0.5); }),
  'ui.hover': r(0.05, 0.16, 1, 60, 3, (t) => { t.grains({ dur: 0.022, gain: 0.5, density: 600, fmin: 3200, fmax: 8000, ms: 0.8 }); }),
  'ui.open': r(0.36, 0.5, 4, 80, 2, (t) => { t.noise({ dur: 0.24, gain: 0.35, f0: 1100, f1: 3800, attack: 0.1, curve: 1.2 }); paper(t, 0.02, 0.24, 0.5, 260); wood(t, 0.2, t.jit(420), 0.35); }),
  'ui.close': r(0.3, 0.45, 4, 80, 2, (t) => { t.noise({ dur: 0.18, gain: 0.35, f0: 3400, f1: 800, attack: 0.02, curve: 1.4 }); paper(t, 0, 0.16, 0.45, 260); thud(t, 0.14, 130, 0.35); }),
  'ui.tab': r(0.24, 0.42, 4, 60, 3, (t) => { t.noise({ dur: 0.15, gain: 0.4, f0: t.jit(950), f1: 2700, attack: 0.05, curve: 1.3, amRate: 38, amDepth: 0.4 }); paper(t, 0.11, 0.04, 0.5, 500); }),
  'ui.toggle': r(0.1, 0.42, 4, 40, 2, (t) => { wood(t, 0, t.jit(880), 0.7, 0.7); wood(t, 0.035, t.jit(1180), 0.4, 0.6); }),
  'ui.error': r(0.3, 0.5, 4, 150, 2, (t) => { wood(t, 0, t.jit(205, 0.04), 0.8, 1.6); wood(t, 0.12, t.jit(168, 0.04), 0.8, 1.6); paper(t, 0, 0.05, 0.2); }),
  'ui.stamp': r(0.34, 0.75, 4, 120, 3, (t) => { thud(t, 0, 78, 1); wood(t, 0.002, t.jit(240), 0.45); paper(t, 0.004, 0.09, 0.35, 600); t.noise({ at: 0.16, dur: 0.07, gain: 0.1, f0: 2600, f1: 1500 }); }),
  'ui.quill': r(0.3, 0.3, 3, 120, 3, (t) => { for (let i = 0; i < 3; i++) t.noise({ at: i * 0.085, dur: 0.07, gain: 0.5, f0: t.jit(3400, 0.2), f1: t.jit(4400, 0.2), attack: 0.02, curve: 1, amRate: 130, amDepth: 0.7, q: 1.6 }); }),

  // ── Or ──
  'coin.small': r(0.32, 0.36, 2, 90, 4, (t) => { coin(t, 0, 0.7); coin(t, t.jit(0.055, 0.3), 0.45); }),
  'coin.big': r(0.7, 0.55, 3, 200, 3, (t) => { for (let i = 0; i < 9; i++) coin(t, 0.03 * i * t.jit(1, 0.5), 0.6 - i * 0.035); thud(t, 0.02, 120, 0.4); }),
  'coin.spend': r(0.42, 0.5, 4, 120, 3, (t) => { coin(t, 0, 0.6); coin(t, 0.06, 0.5); coin(t, 0.13, 0.4); paper(t, 0.16, 0.1, 0.35); wood(t, 0.2, 300, 0.3); }),

  // ── Tirs ──
  'shoot.arrow': r(0.24, 0.3, 1, 55, 4, (t) => { t.pluck(0, t.jit(190), 0.09, 0.5, 0.4); t.noise({ at: 0.01, dur: 0.15, gain: 0.45, f0: 1500, f1: t.jit(3400), attack: 0.02, curve: 1.8 }); }),
  'shoot.bolt': r(0.26, 0.38, 1, 60, 3, (t) => { wood(t, 0, t.jit(330), 0.7); t.pluck(0.002, t.jit(120), 0.12, 0.5, 0.6); t.noise({ at: 0.01, dur: 0.12, gain: 0.35, f0: 1100, f1: 2600, attack: 0.01 }); }),
  'shoot.leaf': r(0.28, 0.28, 1, 55, 4, (t) => { t.noise({ dur: 0.22, gain: 0.5, type: 'hp', f0: 2600, f1: t.jit(5200), attack: 0.05, curve: 1.4, amRate: 34, amDepth: 0.75 }); t.grains({ at: 0.02, dur: 0.15, gain: 0.25, density: 180, fmin: 3000, fmax: 8000, shape: 'swell' }); }),
  'shoot.bone': r(0.28, 0.32, 1, 60, 3, (t) => { t.tone({ dur: 0.2, gain: 0.22, f0: t.jit(760), f1: 520, attack: 0.03, vibRate: 24, vibDepth: 0.05 }); wood(t, 0, t.jit(980), 0.4); wood(t, 0.05, t.jit(1200), 0.25); }),
  'shoot.cannon': r(1.1, 0.8, 3, 180, 3, (t) => { boom(t, 0, 1, 1.4); t.noise({ dur: 0.03, gain: 0.7, type: 'hp', f0: 2200 }); t.grains({ at: 0.06, dur: 0.5, gain: 0.3, density: 160, fmin: 900, fmax: 4200 }); t.room(0.35, 2); }),
  'shoot.magic': r(0.4, 0.3, 1, 70, 4, (t) => { t.tone({ dur: 0.26, gain: 0.35, f0: t.jit(620), f1: 1500, wave: 'tri', attack: 0.03, fmRatio: 2.01, fmIndex: 1.6 }); t.grains({ dur: 0.28, gain: 0.35, density: 130, fmin: 3400, fmax: 7600, shape: 'swell', ms: 5 }); }),
  'shoot.fire': r(0.55, 0.45, 2, 90, 3, (t) => { t.noise({ dur: 0.45, gain: 0.8, type: 'lp', f0: 420, f1: 1500, attack: 0.12, curve: 1.5, amRate: 23, amDepth: 0.35 }); t.grains({ at: 0.05, dur: 0.4, gain: 0.4, density: 90, fmin: 700, fmax: 3000, ms: 3 }); }),
  'shoot.rune': r(0.5, 0.34, 1, 70, 3, (t) => { bell(t, 0, t.jit(330), 0.5, 0.2); wood(t, 0, 210, 0.5); }),

  // ── Impacts ──
  'hit.blade': r(0.24, 0.42, 1, 50, 5, (t) => { t.noise({ dur: 0.07, gain: 0.55, type: 'hp', f0: 2600, f1: 5200, curve: 2.4 }); wood(t, 0.012, t.jit(480, 0.2), 0.5); t.modes({ at: 0.004, gain: 0.14, modes: [[t.jit(2350), 0.07, 1], [t.jit(3870), 0.05, 0.7]] }); paper(t, 0.01, 0.09, 0.35); }),
  'hit.pierce': r(0.16, 0.4, 1, 50, 5, (t) => { wood(t, 0, t.jit(760, 0.2), 0.8, 0.8); paper(t, 0.002, 0.05, 0.4, 500); }),
  'hit.blunt': r(0.26, 0.5, 1, 55, 5, (t) => { thud(t, 0, t.jit(82), 0.95); paper(t, 0.005, 0.12, 0.35); wood(t, 0.004, t.jit(260), 0.3); }),
  'hit.magic': r(0.36, 0.36, 1, 65, 4, (t) => { t.tone({ dur: 0.22, gain: 0.35, f0: t.jit(1500), f1: 480, wave: 'tri', fmRatio: 1.41, fmIndex: 2.5, curve: 2 }); t.noise({ dur: 0.16, gain: 0.35, f0: 2400, f1: 900, curve: 2 }); glock(t, 0.02, t.jit(1760), 0.2, 0.1); }),
  'hit.siege': r(0.95, 0.72, 3, 110, 4, (t) => { boom(t, 0, 0.95); t.grains({ at: 0.04, dur: 0.6, gain: 0.55, density: 230, fmin: 700, fmax: 5200, ms: 2.4 }); wood(t, 0.09, t.jit(190), 0.4); wood(t, 0.21, t.jit(260), 0.25); }),
  'hit.wall': r(0.3, 0.4, 1, 70, 4, (t) => { wood(t, 0, t.jit(230, 0.15), 0.8, 1.5); t.grains({ at: 0.01, dur: 0.16, gain: 0.4, density: 260, fmin: 900, fmax: 4800, ms: 2.2 }); }),

  // ── Vie et mort de papier ──
  'unit.spawn': r(0.34, 0.36, 2, 120, 3, (t) => { paper(t, 0, 0.12, 0.4, 320); t.noise({ dur: 0.12, gain: 0.3, f0: 900, f1: 3000, attack: 0.06 }); wood(t, 0.12, t.jit(620), 0.5); glock(t, 0.13, t.jit(1050, 0.03), 0.18, 0.12); }),
  'unit.die': r(0.6, 0.44, 2, 90, 5, (t) => { paper(t, 0, 0.32, 0.7, 380); t.noise({ dur: 0.26, gain: 0.25, f0: 2600, f1: 700, attack: 0.03 }); thud(t, 0.31, t.jit(98), 0.6); paper(t, 0.31, 0.09, 0.4, 400); }),
  'hero.die': r(1.0, 0.7, 4, 200, 2, (t) => { tear(t, 0, 0.26, 0.55); paper(t, 0.2, 0.3, 0.6, 360); thud(t, 0.46, 84, 0.8); horn(t, 0.14, 196, 0.42, 0.16); horn(t, 0.44, 147, 0.52, 0.18); }),
  'monster.growl': r(0.7, 0.45, 2, 1500, 3, (t) => { t.tone({ dur: 0.55, gain: 0.5, f0: t.jit(96), f1: 62, wave: 'saw', attack: 0.08, curve: 1.3, lp: 620, vibRate: 27, vibDepth: 0.16 }); t.noise({ dur: 0.5, gain: 0.35, type: 'lp', f0: 700, f1: 300, attack: 0.1, amRate: 27, amDepth: 0.7 }); }),
  'dragon.roar': r(1.7, 0.85, 4, 4000, 2, (t) => { t.tone({ dur: 1.4, gain: 0.6, f0: t.jit(150), f1: 58, wave: 'saw', attack: 0.16, curve: 1.2, lp: 1100, vibRate: 31, vibDepth: 0.2 }); t.noise({ dur: 1.3, gain: 0.6, type: 'lp', f0: 1800, f1: 350, attack: 0.18, curve: 1.3, amRate: 31, amDepth: 0.6 }); boom(t, 0.12, 0.4, 1.2); t.room(0.3, 2); }),
  'heal': r(0.75, 0.36, 2, 180, 3, (t) => { [659, 784, 988].forEach((f, i) => glock(t, i * 0.07, f * (1 + 0.002 * i), 0.4, 0.26)); t.noise({ dur: 0.4, gain: 0.1, type: 'hp', f0: 4200, attack: 0.15 }); }),
  'levelup': r(1.1, 0.55, 3, 250, 2, (t) => { [523, 659, 784, 1047].forEach((f, i) => { glock(t, i * 0.085, f, 0.45, 0.32); wood(t, i * 0.085, f / 2, 0.2); }); paper(t, 0.28, 0.3, 0.35, 240); t.room(0.2); }),
  'bubble': r(0.12, 0.2, 1, 140, 4, (t, v) => { t.tone({ dur: 0.07, gain: 0.6, f0: 300 + v * 45, f1: 720 + v * 60, curve: 1.6 }); paper(t, 0.03, 0.04, 0.25); }),

  // ── Chantiers ──
  'build.place': r(0.5, 0.6, 4, 120, 2, (t) => { t.noise({ dur: 0.16, gain: 0.35, f0: 2800, f1: 1100, attack: 0.03 }); paper(t, 0, 0.18, 0.5, 380); thud(t, 0.17, 86, 0.8); wood(t, 0.18, 300, 0.4); wood(t, 0.27, 380, 0.3); }),
  'build.hammer': r(0.16, 0.26, 0, 210, 6, (t) => { wood(t, 0, t.jit(420, 0.22), 0.9, t.jit(1, 0.3)); t.grains({ at: 0.004, dur: 0.03, gain: 0.18, density: 400, fmin: 1200, fmax: 4200 }); }),
  'build.done': r(1.1, 0.55, 3, 250, 2, (t) => { t.noise({ dur: 0.34, gain: 0.35, f0: 900, f1: 3600, attack: 0.16, curve: 1.2 }); paper(t, 0.02, 0.36, 0.55, 300); wood(t, 0.36, 392, 0.7, 1.8); wood(t, 0.48, 494, 0.7, 1.8); wood(t, 0.6, 587, 0.8, 2); glock(t, 0.6, 1175, 0.18, 0.25); t.room(0.16); }),
  'build.upgrade': r(1.2, 0.55, 3, 250, 2, (t) => { paper(t, 0, 0.3, 0.5, 300); [392, 494, 587, 784].forEach((f, i) => { wood(t, 0.2 + i * 0.1, f, 0.7, 1.8); }); glock(t, 0.5, 1568, 0.25, 0.35); t.room(0.18); }),
  'build.collapse': r(1.9, 0.9, 4, 200, 3, (t) => { tear(t, 0, 0.42, 0.95); paper(t, 0.25, 0.9, 1.3, 460); [0.3, 0.52, 0.71, 0.86, 1.08].forEach((at, i) => { thud(t, at, t.jit(82, 0.15), 0.7 - i * 0.09); wood(t, at, t.jit(210, 0.3), 0.5 - i * 0.06, 1.4); }); boom(t, 0.36, 0.5, 1.6); t.noise({ at: 0.4, dur: 1.2, gain: 0.25, type: 'lp', f0: 1500, f1: 250, attack: 0.1 }); }),
  'research': r(0.9, 0.5, 3, 250, 2, (t) => { t.noise({ dur: 0.08, gain: 0.35, f0: 3600, f1: 4400, amRate: 130, q: 1.6 }); t.noise({ at: 0.1, dur: 0.1, gain: 0.35, f0: 3000, f1: 4800, amRate: 130, q: 1.6 }); glock(t, 0.24, 880, 0.4, 0.4); glock(t, 0.34, 1319, 0.4, 0.45); }),

  // ── Primes et repères ──
  'flag.place': r(0.55, 0.6, 4, 120, 2, (t) => { for (let i = 0; i < 2; i++) t.noise({ at: i * 0.11, dur: 0.12, gain: 0.45, type: 'lp', f0: 700, f1: 1700, attack: 0.03, amRate: 28, amDepth: 0.5 }); thud(t, 0.23, 105, 0.9); wood(t, 0.235, 520, 0.5); coin(t, 0.3, 0.3); }),
  'flag.done': r(1.0, 0.6, 3, 200, 2, (t) => { thud(t, 0, 80, 0.8); for (let i = 0; i < 6; i++) coin(t, 0.12 + 0.045 * i * t.jit(1, 0.3), 0.5); wood(t, 0.14, 587, 0.5, 1.8); wood(t, 0.25, 784, 0.5, 1.8); }),
  'ping': r(0.7, 0.6, 4, 150, 1, (t) => { t.tone({ dur: 0.09, gain: 0.5, f0: 420, f1: 1150 }); glock(t, 0.07, 1397, 0.5, 0.3); glock(t, 0.21, 1397, 0.25, 0.25); }),
  'gift': r(0.9, 0.55, 4, 200, 1, (t) => { paper(t, 0, 0.2, 0.5, 340); for (let i = 0; i < 5; i++) coin(t, 0.16 + i * 0.05, 0.45); glock(t, 0.3, 1047, 0.35, 0.3); glock(t, 0.42, 1319, 0.35, 0.35); }),

  // ── Magie, par école ──
  'spell.human': r(1.7, 0.65, 4, 120, 2, (t) => { bell(t, 0, 523, 0.7, 0.75); bell(t, 0.02, 784, 0.3, 0.5); t.noise({ dur: 0.8, gain: 0.1, type: 'hp', f0: 3800, attack: 0.3 }); paper(t, 0, 0.12, 0.3); t.room(0.25, 1.6); }),
  'spell.elf': r(1.6, 0.6, 4, 120, 2, (t) => { [1319, 1568, 1976, 2349, 1760, 2637].forEach((f, i) => glock(t, i * 0.075 * t.jit(1, 0.25), t.jit(f, 0.004), 0.34, 0.5)); t.noise({ dur: 0.9, gain: 0.22, f0: 700, f1: 2600, attack: 0.35, curve: 1.2, amRate: 7, amDepth: 0.4 }); t.room(0.2, 1.4); }),
  'spell.dwarf': r(1.5, 0.75, 4, 120, 2, (t) => { t.modes({ gain: 0.6, modes: [[t.jit(870, 0.03), 0.4, 0.5], [1420, 0.3, 0.35], [2390, 0.18, 0.3], [3770, 0.09, 0.2]] }); thud(t, 0, 66, 0.9); horn(t, 0.08, 98, 0.9, 0.4, 520); t.room(0.22, 1.5); }),
  'spell.undead': r(1.8, 0.65, 4, 120, 2, (t) => { t.noise({ dur: 1.3, gain: 0.4, f0: 1900, f1: 700, q: 2.4, attack: 0.4, curve: 1.2, amRate: 11, amDepth: 0.6 }); t.tone({ dur: 1.5, gain: 0.3, f0: 110, attack: 0.3, curve: 1.2, wave: 'tri', vibRate: 4, vibDepth: 0.012 }); t.tone({ dur: 1.5, gain: 0.26, f0: 130.8, attack: 0.35, curve: 1.2, wave: 'tri', vibRate: 4.6, vibDepth: 0.014 }); wood(t, 0.05, 1150, 0.3); wood(t, 0.13, 980, 0.25); t.room(0.3, 2); }),
  'fx.boom': r(1.3, 0.85, 4, 90, 3, (t) => { t.noise({ dur: 0.03, gain: 0.8, type: 'hp', f0: 1800 }); boom(t, 0.005, 1, 1.5); t.grains({ at: 0.08, dur: 0.8, gain: 0.5, density: 220, fmin: 800, fmax: 5600, ms: 2 }); t.room(0.25, 1.8); }),
  'fx.buff': r(0.7, 0.45, 3, 120, 2, (t) => { [392, 523, 659].forEach((f, i) => t.tone({ at: i * 0.07, dur: 0.38, gain: 0.3, f0: f, wave: 'tri', attack: 0.02, curve: 1.8 })); paper(t, 0, 0.2, 0.3, 220); }),
  'fx.debuff': r(0.8, 0.45, 3, 120, 2, (t) => { t.tone({ dur: 0.6, gain: 0.45, f0: 440, f1: 175, wave: 'tri', attack: 0.02, curve: 1.3, vibRate: 9, vibDepth: 0.05 }); t.noise({ dur: 0.5, gain: 0.2, f0: 1600, f1: 500, attack: 0.05 }); }),
  'fx.summon': r(1.1, 0.6, 3, 150, 2, (t) => { t.tone({ dur: 0.7, gain: 0.4, f0: 70, f1: 175, attack: 0.3, curve: 1, wave: 'tri' }); paper(t, 0.05, 0.6, 0.6, 330); t.noise({ dur: 0.6, gain: 0.3, f0: 500, f1: 2600, attack: 0.35, curve: 1 }); thud(t, 0.62, 80, 0.8); }),

  // ── Annonces ──
  'alert.danger': r(1.5, 0.85, 5, 900, 1, (t) => { thud(t, 0, 62, 0.8); horn(t, 0, 220, 0.42, 0.42); horn(t, 0.38, 165, 0.75, 0.5); thud(t, 0.38, 58, 0.8); t.room(0.2, 1.6); }),
  'alert.bad': r(1.0, 0.6, 4, 500, 1, (t) => { wood(t, 0, 440, 0.7, 2.2); wood(t, 0.15, 349, 0.7, 2.2); bell(t, 0.3, 294, 0.45, 0.3); }),
  'alert.good': r(1.0, 0.5, 4, 400, 1, (t) => { wood(t, 0, 523, 0.7, 2.2); wood(t, 0.12, 784, 0.7, 2.4); glock(t, 0.12, 1568, 0.2, 0.3); }),
  'alert.info': r(0.7, 0.45, 4, 400, 1, (t) => { glock(t, 0, 880, 0.45, 0.28); wood(t, 0, 440, 0.4, 1.6); }),
  'victory': r(2.6, 0.9, 5, 3000, 1, (t) => { [[0, 392, 0.2], [0.18, 392, 0.12], [0.3, 392, 0.12], [0.42, 523, 0.34], [0.76, 659, 0.3], [1.06, 784, 1.3]].forEach(([at, f, d]) => { horn(t, at!, f!, d! + 0.12, 0.4, 2400); horn(t, at!, f! * 0.75, d! + 0.12, 0.2, 1500); }); [0, 0.42, 1.06].forEach((at) => thud(t, at, 70, 0.7)); for (let i = 0; i < 10; i++) coin(t, 1.2 + i * 0.07, 0.16); paper(t, 1.1, 0.9, 0.3, 200); t.room(0.25, 1.8); }),
  'defeat': r(3.0, 0.8, 5, 3000, 1, (t) => { [[0, 294], [0.55, 262], [1.1, 233], [1.65, 196]].forEach(([at, f], i) => { horn(t, at!, f!, i === 3 ? 1.2 : 0.6, 0.4, 800); }); thud(t, 1.65, 52, 0.9); tear(t, 2.0, 0.5, 0.25); t.room(0.25, 2); }),

  // ── Légendes : objets, lieux, bêtes, encre ── (à la fin : le rang d'un son fait sa graine)
  ...LEGEND_RECIPES,
  ...BOOK_RECIPES,
} satisfies Record<string, Recipe>;

export type SfxName = keyof typeof RECIPES;
export const SFX_NAMES = Object.keys(RECIPES) as SfxName[];

/** Fabrique une variante. Même (nom, variante) → mêmes échantillons. */
export function renderSfx(name: SfxName, variant: number): Float32Array<ArrayBuffer> {
  const rec: Recipe = RECIPES[name];
  const t = new Take(rec.dur, (SFX_NAMES.indexOf(name) + 1) * 7919 + variant * 104729);
  rec.make(t, variant);
  return t.finish();
}
