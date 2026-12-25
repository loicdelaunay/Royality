/** Vues de la campagne : la carte du monde et une vignette par mission, un seul gag par image. Repère 640 × 360. */
import { CREAM, ELF, GOLD, RED, SEAL, SPECTRE, tone, type Tone } from './color.ts';
import { INKY } from './ink.ts';
import { quill } from './items.ts';
import type { Pen } from './pen.ts';
import { coin, coins, crown, moon, star, sun, wisp } from './props.ts';
import { actor, cloud, decor, hill, path, place, range, type Stage } from './sceneKit.ts';
import { sites } from './sites.ts';

const DAY = ['#98bfce', '#c1d8cb', '#f3dfa3'], DUSK = ['#8a7f86', '#c59a78', '#f0c98d'], COLD = ['#7f9db4', '#a9c2cd', '#dfe7e2'], SAND = ['#d9a868', '#e8c388', '#f7e2ae'], NIGHT_SKY = ['#25384a', '#33506a', '#5d7f92'], MURK = ['#3b4b46', '#566a5c', '#93a587'];
const GRASS = [tone('#a3b981'), tone('#8dab60'), tone('#6f9049')] as const, SNOW = [tone('#d3dfe3'), tone('#e6edee'), tone('#c2d2d9')] as const, DUNE = [tone('#d8ad6c'), tone('#e4bd7d'), tone('#c99a59')] as const, BOG = [tone('#6d7c5c'), tone('#5c6b4e'), tone('#495640')] as const;
type Land = readonly [Tone, Tone, Tone];

const site = (p: Pen, name: string, x: number, y: number, w: number): void => p.at(x, y, w / 200, 0, () => p.at(-100, -186, 1, 0, () => sites[name]!(p)));
/** Le bout du monde d'encre : une vague ronde qui avance, avec des yeux. */
const wave = (p: Pen, x: number, y: number, k: number, dir = 1): void => p.at(x, y, k, 0, () => {
  p.s('M-150 120 Q-150 20 -96 -6 Q-70 -58 -20 -44 Q26 -62 46 -14 Q86 -12 82 34 Q118 52 108 120 Z', INKY, { light: 1.4 }); p.ell(-70, 0, 16, 8, '#8fa0b8', { ink: 0, shade: 0, drop: 0 }, -0.6);
  for (const [a, b, r] of [[-16, 6, 12], [18, 4, 12], [-88, 52, 7], [-66, 52, 7], [56, 54, 8], [80, 56, 8]] as const) { p.ell(a, b, r, r * 1.15, '#fbf7ea', { drop: 0, shade: 0.4 }); p.dot(a + r * 0.3, b, r * 0.45); }
}, dir);
/** Ciel, relief lointain et deux collines ; `front` se dessine sur la feuille de devant. */
function vista(s: Stage, id: string, sky: readonly string[], land: Land, o: { orb?: (p: Pen) => void; far?: (p: Pen) => void; mid?: (p: Pen) => void; front: (p: Pen) => void; y?: number }): void {
  const y = o.y ?? 0;
  s.sky(sky, 330, 200, 118, 130);
  if (o.orb) s.sheet(o.orb, { shadow: 3 });
  s.sheet((p) => { hill(p, `${id}1`, 236 + y, 14, land[0], 1); o.far?.(p); }, { shadow: 5 });
  s.sheet((p) => { hill(p, `${id}2`, 280 + y, 11, land[1], 0.8); o.mid?.(p); }, { border: 2.6, shadow: 6 });
  s.sheet((p) => { hill(p, `${id}3`, 330 + y * 0.5, 8, land[2], 0.8); o.front(p); }, { border: 2.8, shadow: 7, ink: 1.7 });
}
const day = (x: number, y: number, r = 100) => (p: Pen): void => { sun({ b: '#f3bd45', d: '#d9962c', l: '#fbe3a0' })(p, x, y, r); cloud(p, 640 - x, y, 1.1, tone('#f6f2e6')); };
const night = (x: number, y: number) => (p: Pen): void => { moon({ b: '#e8ecc9', d: '#b5bf97', l: '#fbfde8' })(p, x, y, 92); for (const [a, b] of [[90, 60], [250, 40], [380, 70], [590, 50]] as const) star(CREAM)(p, a, b, 12); };

const MISSION: Record<string, (s: Stage) => void> = {
  m01: (s) => vista(s, 'm01', DAY, GRASS, {
    orb: day(500, 90), far: (p) => { decor(p, 'meadow', 'tree1', 60, 250, 56); decor(p, 'meadow', 'tree2', 590, 250, 58); },
    mid: (p) => { place(p, 'human', 'palace', 1, 190, 292, 190); path(p, 'M176 372 Q230 330 206 296 L232 296 Q262 330 236 372 Z', tone('#dcc593')); },
    front: (p) => { p.at(440, 346, 1.05, 0, () => { p.s('M-74 4 Q-60 -64 0 -68 Q62 -62 76 4 Z', tone('#a08258'), { light: 1 }); p.s('M-26 4 Q-26 -36 0 -38 Q26 -36 28 4 Z', '#2c221b', { drop: 0, shade: 0 }); }); actor(p, 'ink_blot', 556, 348, 60); },
  }),
  m02: (s) => vista(s, 'm02', DAY, GRASS, {
    orb: day(110, 80, 84), far: (p) => { place(p, 'human', 'market', 2, 548, 250, 76); decor(p, 'meadow', 'tree2', 60, 252, 60); },
    mid: (p) => { path(p, 'M-10 330 Q160 268 330 300 Q470 326 560 252 L590 256 Q520 344 330 330 Q160 304 -10 372 Z', tone('#dcc593')); decor(p, 'meadow', 'tree1', 604, 296, 66); },
    front: (p) => { actor(p, 'npc_notary', 350, 338, 122); actor(p, 'human_knight', 226, 346, 112); actor(p, 'human_knight', 122, 348, 106); actor(p, 'mon_goblin', 520, 352, 96, false, -1); decor(p, 'meadow', 'bush', 548, 356, 78); },
  }),
  m03: (s) => vista(s, 'm03', MURK, BOG, {
    far: (p) => { place(p, 'human', 'palace', 1, 84, 252, 112); place(p, 'undead', 'palace', 2, 560, 252, 124); },
    mid: (p) => { actor(p, 'leg_knight', 322, 318, 300); }, front: (p) => { decor(p, 'swamp', 'tree1', 60, 350, 104); actor(p, 'undead_guard', 560, 348, 76, false, -1); decor(p, 'swamp', 'bush', 470, 352, 46); },
  }),
  m04: (s) => vista(s, 'm04', ['#7fab97', '#a9caa0', '#e6e6b2'], GRASS, {
    far: (p) => { wave(p, 70, 230, 0.9); wave(p, 580, 226, 0.95, -1); }, mid: (p) => { place(p, 'elf', 'unique', 2, 324, 300, 250); },
    front: (p) => { wave(p, 40, 300, 0.75); wave(p, 612, 304, 0.72, -1); actor(p, 'elf_archer', 240, 348, 96, true, -1); actor(p, 'elf_blade', 330, 350, 96); actor(p, 'elf_archer', 420, 348, 96, true); },
  }),
  m05: (s) => vista(s, 'm05', COLD, SNOW, {
    far: (p) => { for (const [x, y, w] of [[110, 244, 62], [330, 234, 62], [540, 246, 62]] as const) site(p, 'altar', x, y, w); }, mid: (p) => { site(p, 'altar', 322, 296, 150); decor(p, 'snow', 'tree1', 40, 296, 76); decor(p, 'snow', 'tree1', 606, 296, 76); p.ell(322, 196, 26, 26, SEAL, { light: 1.2 }); star(GOLD)(p, 322, 196, 30); },
    front: (p) => { actor(p, 'elf_blade', 220, 348, 116, true); actor(p, 'dwarf_breaker', 424, 350, 116, true, -1); },
  }),
  m06: (s) => vista(s, 'm06', SAND, DUNE, {
    orb: day(560, 76, 84), far: (p) => { place(p, 'human', 'market', 1, 90, 254, 100); place(p, 'elf', 'market', 1, 556, 254, 100); },
    mid: (p) => { p.poly([232, 330, 244, 256, 396, 256, 408, 330], tone('#e9d7b0'), { light: 1 }); p.at(320, 214, 1.05, 0, () => { p.tube([-32, -20, -52, -16, -34, 8], [7, 8, 6], GOLD.d); p.tube([32, -20, 52, -16, 34, 8], [7, 8, 6], GOLD.d); p.s('M-34 -34 L34 -34 Q32 12 8 18 L10 34 L22 42 L-22 42 L-10 34 L-8 18 Q-32 12 -34 -34 Z', GOLD, { light: 1.4 }); }); p.tube([246, 238, 300, 214, 396, 176], [6, 13, 5], INKY, { light: 0.6 }); },
    front: (p) => { actor(p, 'elf_bard', 128, 348, 112); actor(p, 'human_knight', 236, 350, 112); actor(p, 'dwarf_bombardier', 440, 350, 116, false, -1); decor(p, 'desert', 'tree1', 590, 350, 90); },
  }),
  m07: (s) => vista(s, 'm07', SAND, DUNE, {
    far: (p) => { range(p, 'm07m', 236, 110, tone('#b87a4e'), null, 5); }, mid: (p) => { place(p, 'dwarf', 'post', 2, 170, 292, 128); place(p, 'dwarf', 'post', 1, 330, 286, 108); place(p, 'dwarf', 'post', 2, 484, 292, 128); },
    front: (p) => { coins(p, 96, 332, 92); actor(p, 'dwarf_collector', 214, 348, 104); actor(p, 'leg_boar', 470, 350, 176, true, -1); for (const [x, y] of [[316, 318], [346, 300], [300, 286]] as const) coin(p, x, y, 22); },
  }),
  m08: (s) => vista(s, 'm08', COLD, SNOW, {
    far: (p) => { range(p, 'm08m', 226, 80, tone('#8fa6b4'), tone('#f4f4ec'), 5); }, mid: (p) => { p.cloth = INKY; for (const [x, w] of [[416, 62], [612, 62]] as const) place(p, 'human', 'tower', 2, x, 290, w); place(p, 'human', 'palace', 2, 514, 296, 190); wave(p, 520, 300, 0.4); },
    front: (p) => { place(p, 'dwarf', 'unique', 2, 170, 346, 210); actor(p, 'dwarf_bombardier', 300, 350, 104); p.ell(352, 200, 17, 17, tone('#4a4a4c'), { light: 1 }); p.s('M334 204 Q300 214 274 236 Q306 224 336 214 Z', CREAM, { drop: 0 }); },
  }),
  m09: (s) => vista(s, 'm09', NIGHT_SKY, [tone('#5f8468'), tone('#4d7258'), tone('#3b5a47')], {
    orb: night(510, 76), far: (p) => { place(p, 'elf', 'palace', 2, 540, 256, 150); place(p, 'elf', 'guild1', 1, 84, 252, 90); },
    mid: (p) => { p.poly([288, 330, 296, 262, 376, 262, 384, 330], ELF.wall, { light: 1 }); p.s('M280 264 Q336 246 392 264 L386 274 Q336 262 286 274 Z', RED, { light: 1 }); p.glow(336, 196, 74, '#fff3b0', 0.8, true); quill(p, 338, 200, 116, 0.3, CREAM); },
    front: (p) => { actor(p, 'dwarf_breaker', 200, 350, 126); actor(p, 'elf_guard', 530, 348, 100, false, -1); decor(p, 'meadow', 'bush', 440, 354, 60); },
  }),
  m10: (s) => vista(s, 'm10', MURK, BOG, {
    orb: night(120, 78), far: (p) => { place(p, 'undead', 'palace', 2, 470, 254, 150); wave(p, 640, 226, 0.75, -1); }, mid: (p) => { place(p, 'undead', 'graveyard', 1, 150, 296, 130); wisp(p, 270, 290, 46, SPECTRE, 1); },
    front: (p) => { for (let i = 0; i < 5; i++) actor(p, 'sum_skeleton', 70 + i * 74, 350 - (i % 2) * 4, 88); actor(p, 'undead_necromancer', 486, 350, 122, true, -1); },
  }),
  m11: (s) => vista(s, 'm11', DUSK, DUNE, {
    far: (p) => { site(p, 'inkwell', 104, 252, 118); site(p, 'inkwell', 330, 240, 118); site(p, 'inkwell', 552, 252, 118); }, mid: (p) => { actor(p, 'ink_quill', 110, 296, 70); actor(p, 'ink_quill', 548, 294, 70, false, -1); },
    front: (p) => { actor(p, 'human_knight', 256, 350, 142); actor(p, 'undead_deathknight', 392, 350, 142, false, -1); decor(p, 'desert', 'rock1', 580, 352, 62); },
  }),
  m12: (s) => vista(s, 'm12', ['#4b5f74', '#7d8fa0', '#d9c7a8'], SNOW, {
    far: (p) => { range(p, 'm12m', 224, 70, tone('#8fa6b4'), tone('#f4f4ec'), 6); }, mid: (p) => { actor(p, 'ink_boss', 452, 322, 330, true, -1); crown(p, 452, 34, 44); },
    front: (p) => { ['human_knight', 'elf_blade', 'dwarf_breaker', 'undead_ghoul'].forEach((h, i) => actor(p, h, 62 + i * 82, 350, 104, i % 2 === 0)); },
  }),
};
/** Dessine la vignette d'une mission ; faux si `name` n'en est pas une. */
export function missionScene(s: Stage, name: string): boolean { const f = MISSION[name]; f?.(s); return f !== undefined; }

/** Carte du monde vue d'aplomb : quatre feuilles qui se recouvrent, un monument par peuple, l'encre qui mange le bout du chemin. */
export function worldMap(s: Stage): void {
  s.sky(['#7fa6ad', '#8fb4b5'], 320, 180, 500, 40);
  s.sheet((p) => { p.s('M-10 -10 L650 -10 L650 370 L-10 370 Z', tone('#8e8a63'), { drop: 0 }); }, { border: 0, shadow: 0 });
  s.sheet((p) => { p.s('M-20 -20 L468 -20 Q446 60 486 120 Q512 190 470 250 Q450 320 480 380 L-20 380 Z', tone('#a99f8e'), { light: 1 }); for (const [x, y, k] of [[380, 118, 1.1], [430, 60, 0.8], [436, 170, 0.8], [352, 214, 0.7]] as const) p.at(x, y, k, 0, () => { p.poly([-44, 26, -12, -40, 4, -14, 20, -34, 48, 26], tone('#7d776f'), { light: 1 }); p.poly([-12, -40, 4, -14, -4, 0, -22, -18], '#f3ead6', { drop: 0 }); }); }, { shadow: 5 });
  s.sheet((p) => { p.s('M-20 -20 L300 -20 Q326 50 296 112 Q270 180 312 240 Q330 310 298 380 L-20 380 Z', tone('#6f9553'), { light: 1 }); for (const [x, y, k] of [[214, 180, 1], [260, 210, 0.8], [196, 260, 0.9], [250, 300, 1], [276, 142, 0.7]] as const) { p.ell(x, y, 21 * k, 17 * k, tone('#547d43'), { light: 1 }); p.ell(x - 4 * k, y - 4 * k, 11 * k, 9 * k, tone('#7aa45c'), { drop: 0 }); } place(p, 'elf', 'palace', 2, 226, 118, 86); }, { shadow: 5 });
  s.sheet((p) => { p.s('M-20 -20 L148 -20 Q172 60 142 120 Q120 190 156 250 Q170 320 146 380 L-20 380 Z', tone('#a5bd72'), { light: 1 }); place(p, 'human', 'palace', 2, 52, 108, 88); for (const [x, y] of [[24, 214], [112, 236], [36, 250]] as const) p.ell(x, y, 13, 11, tone('#7f9f55'), { light: 1 }); }, { shadow: 5 });
  s.sheet((p) => { place(p, 'dwarf', 'forge', 2, 414, 330, 66); place(p, 'undead', 'palace', 2, 536, 288, 88); decor(p, 'swamp', 'tree1', 500, 70, 58); decor(p, 'swamp', 'tree1', 590, 210, 56); }, { shadow: 4 });
  // L'encre déborde du coin de la carte
  s.sheet((p) => { p.s('M660 -20 L560 -20 Q552 10 578 22 Q560 44 586 58 Q584 84 614 80 Q612 108 636 102 Q640 124 660 118 Z', INKY, { light: 1.2 }); for (const [x, y, r] of [[546, 40, 7], [566, 82, 9], [600, 116, 6], [632, 140, 9], [528, 14, 5]] as const) p.ell(x, y, r, r * 0.9, INKY, { light: 1 }); p.ell(606, 26, 13, 6, '#8fa0b8', { ink: 0, shade: 0, drop: 0 }, -0.5); }, { border: 1.8, shadow: 4 });
  // Chemin : trois courbes paresseuses, jamais coupées
  s.sheet((p) => { p.tube([-14, 300, 42, 288, 86, 216, 112, 130, 178, 68, 253, 97, 278, 184, 310, 270, 384, 299, 432, 220, 461, 130, 518, 65, 586, 115, 604, 150], [13, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 13, 10], tone('#e6d6ae'), { light: 0.6 }); }, { border: 1.4, shadow: 2 });
}
