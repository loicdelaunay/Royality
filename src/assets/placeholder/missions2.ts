/** Vues du livre II : huit vignettes et la carte que le Blanc grignote. Repère 640 × 360. */
import { BAND, calm, CLEAN } from './blank.ts';
import { CREAM, DARKWOOD, ELF, GOLD, SEAL, SPECTRE, WOOD, tone } from './color.ts';
import { lairs } from './lairs.ts';
import { BOG, COLD, DAY, day, DUNE, DUSK, GRASS, MURK, night, SAND, SNOW, vista } from './missionKit.ts';
import type { Pen } from './pen.ts';
import { tombstone } from './props.ts';
import { actor, decor, place, range, type Stage } from './sceneKit.ts';

const FLAT = { ink: 0, shade: 0, drop: 0 } as const, SHEET = { ink: 0, shade: 0, drop: 0.8 } as const;
const pencase = (p: Pen, x: number, y: number, w: number): void => p.at(x, y, w / 200, 0, () => p.at(-100, -186, 1, 0, () => lairs['pencase']!(p)));
/** Grosse gomme sans membres, pour les rangs du fond. */
const block = (p: Pen, x: number, y: number, k: number): void => p.at(x, y, k, 0, () => { p.s('M-30 4 L-32 -62 Q-30 -76 -16 -77 L18 -78 L32 -64 L31 4 Z', CLEAN, { light: 1, shade: 1.4 }); p.poly([-32, -32, 32, -34, 32, -10, -31, -8], BAND, { drop: 0.5 }); calm(p, 4, -52, 1); });

const VIEWS: Record<string, (s: Stage) => void> = {
  // La moitié droite du bourg n'est déjà plus que du papier.
  m13: (s) => vista(s, 'm13', DAY, GRASS, {
    orb: day(120, 76, 84), far: (p) => { pencase(p, 74, 252, 92); },
    mid: (p) => { place(p, 'human', 'palace', 1, 214, 296, 158); place(p, 'human', 'house', 1, 330, 300, 104); place(p, 'human', 'inn', 1, 432, 300, 118); p.s('M446 180 L660 170 L660 380 L420 380 Q452 350 428 320 Q462 290 432 262 Q458 226 446 180 Z', CLEAN, SHEET); pencase(p, 578, 268, 104); },
    front: (p) => { actor(p, 'human_builder', 170, 346, 96); actor(p, 'human_knight', 268, 350, 108); actor(p, 'blank_crumb', 470, 350, 92, true, -1); actor(p, 'blank_eraser', 566, 350, 122, false, -1); },
  }),
  m14: (s) => vista(s, 'm14', COLD, SNOW, {
    far: (p) => { place(p, 'human', 'palace', 2, 92, 252, 130); place(p, 'human', 'guild1', 1, 566, 252, 104); }, mid: (p) => { place(p, 'human', 'wonder', 1, 432, 304, 168); actor(p, 'human_titan', 286, 322, 292); },
    front: (p) => { actor(p, 'human_guard', 470, 350, 84, false, -1); actor(p, 'blank_eraser', 578, 352, 86, false, -1); decor(p, 'snow', 'bush', 96, 354, 62); },
  }),
  m15: (s) => vista(s, 'm15', ['#7fab97', '#a9caa0', '#e6e6b2'], GRASS, {
    far: (p) => { for (const [x, h] of [[50, 74], [122, 66], [206, 74]] as const) decor(p, 'meadow', 'tree1', x, 252, h); },
    mid: (p) => { place(p, 'elf', 'unique', 1, 118, 300, 138); p.s('M352 150 L660 130 L660 380 L330 380 Q360 340 336 310 Q372 270 340 232 Q366 196 352 150 Z', CLEAN, SHEET); p.at(478, 306, 1.2, 0.09, () => { p.curve([-8, 0, -4, -34, -10, -52], 3, ELF.deep.b); p.curve([8, 0, 6, -34, 12, -50], 3, ELF.deep.b); p.curve([-10, -50, -44, -56, -36, -92, 0, -112, 40, -92, 46, -58, 12, -50], 3.4, ELF.deep.b); }); },
    front: (p) => { actor(p, 'npc_rature', 384, 350, 140); actor(p, 'elf_blade', 226, 350, 100, false, -1); actor(p, 'elf_archer', 590, 350, 100); },
  }),
  // Le bal : chacun sa révérence, sous un lustre.
  m16: (s) => vista(s, 'm16', ['#6d8194', '#93a9b6', '#d9e2de'], SNOW, {
    far: (p) => { p.line('M320 -10 L320 40', 3, GOLD.d, 0); p.tube([230, 50, 270, 84, 320, 92, 370, 84, 410, 50], [6, 9, 12, 9, 6], GOLD, { light: 1 }); for (const x of [230, 275, 320, 365, 410]) { p.rect(x - 5, 22 + Math.abs(x - 320) * 0.1, 10, 24, CREAM, { drop: 0.4 }); p.ell(x, 14 + Math.abs(x - 320) * 0.1, 6, 9, '#ffd867', FLAT); } },
    mid: (p) => { p.at(176, 322, 1, 0.08, () => p.at(-176, -322, 1, 0, () => actor(p, 'dwarf_titan', 176, 322, 268))); p.at(470, 322, 1, -0.08, () => p.at(-470, -322, 1, 0, () => actor(p, 'undead_titan', 470, 322, 288, false, -1))); },
    front: (p) => { actor(p, 'elf_bard', 290, 350, 86); actor(p, 'elf_blade', 360, 352, 82, false, -1); actor(p, 'blank_brush', 600, 352, 80, false, -1); actor(p, 'blank_brush', 40, 352, 80); },
  }),
  m17: (s) => vista(s, 'm17', SAND, DUNE, {
    orb: day(560, 72, 80), far: (p) => { for (const [x, c] of [[90, SEAL], [320, BAND], [540, tone('#c9973c')]] as const) { p.poly([x - 46, 252, x, 176, x + 46, 252], CREAM, { light: 1 }); p.poly([x - 26, 252, x, 176, x + 4, 252], c, { drop: 0.3 }); } },
    mid: (p) => { decor(p, 'desert', 'tree1', 596, 300, 84); decor(p, 'desert', 'rock1', 60, 300, 70); },
    front: (p) => { p.at(262, 226, 1, 0.14, () => { p.poly([-54, -50, 46, -50, 46, 50, -54, 50], WOOD, { light: 1.4 }); p.poly([-54, -50, -34, -68, 66, -68, 46, -50], tone('#c39561'), { light: 1 }); p.poly([46, -50, 66, -68, 66, 32, 46, 50], DARKWOOD, { light: 0.6 }); p.rect(-34, -32, 60, 62, CREAM, { drop: 0.5 }); }); actor(p, 'dwarf_breaker', 276, 350, 142); actor(p, 'blank_crumb', 452, 350, 96, true, -1); actor(p, 'blank_eraser', 562, 352, 116, true, -1); },
  }),
  m18: (s) => vista(s, 'm18', COLD, SNOW, {
    far: (p) => { range(p, 'm18m', 232, 104, tone('#8fa6b4'), tone('#f4f4ec'), 4); }, mid: (p) => { for (const [x, k] of [[36, 0.66], [92, 0.72], [560, 0.72], [612, 0.66]] as const) block(p, x, 296, k); place(p, 'dwarf', 'wonder', 1, 322, 306, 256); },
    front: (p) => { block(p, 44, 352, 1); block(p, 604, 352, 1); p.poly([128, 356, 134, 326, 508, 324, 514, 356], tone('#92959a'), { light: 1 }); actor(p, 'dwarf_crossbow', 186, 336, 92, false, -1); actor(p, 'dwarf_bombardier', 318, 338, 96); actor(p, 'dwarf_breaker', 446, 336, 96); },
  }),
  // La grève : assis sur leurs pierres, pancarte vierge.
  m19: (s) => vista(s, 'm19', MURK, BOG, {
    orb: night(520, 76), far: (p) => { place(p, 'undead', 'palace', 1, 110, 254, 118); place(p, 'undead', 'graveyard', 1, 400, 252, 100); },
    mid: (p) => { for (const x of [70, 176, 282, 388, 494, 596]) tombstone(tone('#8c9891'))(p, x, 268, 72); for (const x of [176, 388]) actor(p, 'sum_skeleton', x, 262, 72); },
    front: (p) => { for (const x of [96, 236, 520]) { tombstone(tone('#a9b3aa'))(p, x, 318, 84); actor(p, 'sum_skeleton', x, 316, 94, false, x > 300 ? -1 : 1); } p.tube([398, 352, 402, 200], [7, 6], WOOD); p.poly([346, 158, 458, 152, 460, 220, 348, 226], CREAM, { light: 1 }); actor(p, 'undead_necromancer', 376, 352, 112); p.glow(236, 300, 40, SPECTRE.b, 0.35); },
  }),
  m20: (s) => vista(s, 'm20', DUSK, DUNE, {
    orb: day(80, 70, 78), far: (p) => { p.s('M430 210 Q520 190 660 196 L660 380 L520 380 Z', CLEAN, SHEET); },
    mid: (p) => { actor(p, 'elf_titan', 96, 306, 176); actor(p, 'undead_titan', 334, 306, 176); actor(p, 'blank_boss', 510, 326, 292, false, -1); },
    front: (p) => { actor(p, 'human_titan', 166, 350, 188); actor(p, 'dwarf_titan', 282, 350, 172); for (const [x, y, r] of [[424, 350, 13], [452, 356, 9], [600, 352, 14]] as const) p.ell(x, y, r, r * 0.7, CLEAN, { light: 0.6 }); },
  }),
};
/** Dessine la vignette d'une mission du livre II ; faux si `name` n'en est pas une. */
export function blankScene(s: Stage, name: string): boolean { const f = VIEWS[name]; f?.(s); return f !== undefined; }

/** Carte du livre II : les mêmes feuilles, percées de blanc, et le chemin en S couché que suit src/ui/menus/campaign/places.ts. */
export function worldMap2(s: Stage): void {
  s.sky(['#b9c0b6', '#c6ccc2'], 320, 180, 500, 40);
  s.sheet((p) => { p.s('M-10 -10 L650 -10 L650 370 L-10 370 Z', tone('#a8b1a6'), { drop: 0 }); }, { border: 0, shadow: 0 });
  s.sheet((p) => { p.s('M-20 -20 L482 -20 Q496 40 468 90 Q500 150 474 220 Q500 300 482 380 L-20 380 Z', tone('#d9c08f'), { light: 1 }); for (const [x, y, k] of [[392, 86, 1.15], [436, 128, 0.8], [350, 132, 0.8]] as const) p.at(x, y, k, 0, () => { p.poly([-44, 26, -12, -40, 4, -14, 20, -34, 48, 26], tone('#8f8a80'), { light: 1 }); p.poly([-12, -40, 4, -14, -4, 0, -22, -18], '#f3ead6', { drop: 0 }); }); }, { shadow: 5 });
  s.sheet((p) => { p.s('M-20 -20 L318 -20 Q304 44 338 90 Q320 160 304 190 Q334 250 308 300 Q312 340 322 380 L-20 380 Z', tone('#6f9553'), { light: 1 }); for (const [x, y, k] of [[252, 262, 1], [286, 300, 0.8], [196, 306, 0.9], [176, 250, 0.7]] as const) { p.ell(x, y, 21 * k, 17 * k, tone('#547d43'), { light: 1 }); p.ell(x - 4 * k, y - 4 * k, 11 * k, 9 * k, tone('#7aa45c'), { drop: 0 }); } place(p, 'elf', 'palace', 2, 224, 320, 84); }, { shadow: 5 });
  s.sheet((p) => { p.s('M-20 -20 L158 -20 Q170 40 148 76 Q160 120 168 160 Q150 230 154 260 Q172 320 160 380 L-20 380 Z', tone('#a5bd72'), { light: 1 }); place(p, 'human', 'palace', 2, 66, 132, 88); for (const [x, y] of [[118, 316], [36, 330], [90, 334]] as const) p.ell(x, y, 13, 11, tone('#7f9f55'), { light: 1 }); }, { shadow: 5 });
  // Le Blanc arrive de l'est, propre et sans se presser.
  s.sheet((p) => { p.s('M670 -20 L572 -20 Q560 30 588 50 Q570 80 600 130 Q584 170 552 186 Q566 226 524 256 Q532 290 478 304 Q484 330 466 380 L670 380 Z', CLEAN, { light: 1 }); for (const [x, y, r] of [[540, 34, 8], [562, 160, 7], [500, 244, 8], [446, 318, 10], [300, 226, 13], [420, 206, 15], [142, 200, 8]] as const) p.ell(x, y, r, r * 0.8, CLEAN, { light: 0.6 }); }, { border: 1.8, shadow: 4 });
  s.sheet((p) => { place(p, 'undead', 'palace', 1, 512, 92, 66); actor(p, 'blank_boss', 588, 334, 124, false, -1); }, { shadow: 4 });
  s.sheet((p) => { p.tube([-14, 284, 51, 259, 122, 180, 198, 108, 278, 144, 346, 223, 429, 266, 512, 202, 582, 115, 654, 72], [14, 14, 14, 14, 14, 14, 14, 14, 14, 14], tone('#e6d6ae'), { light: 0.6 }); }, { border: 1.4, shadow: 2 });
}
