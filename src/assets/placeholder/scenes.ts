/** Grandes scènes de menu : couches de papier découpé qui se chevauchent, avec ombre portée. Repère 640 × 360. */
import type { RaceId } from '../../sim/types.ts';
import { FIRE, GOLD, SEAL, SPECTRE, mix, tone, type Tone } from './color.ts';
import { missionScene, worldMap } from './missions.ts';
import { blankScene, worldMap2 } from './missions2.ts';
import type { Ctx, Pen } from './pen.ts';
import { coins, crown, moon, STAR_D, sun, wisp } from './props.ts';
import { actor, cloud, decor, hill, path, place, range, Stage } from './sceneKit.ts';

function title(s: Stage): void {
  s.sky(['#8db4c2', '#b3cfc6', '#dcdeba', '#f5dc9a'], 320, 196, 96, 92);
  s.sheet((p) => sun({ b: '#f3bd45', d: '#d9962c', l: '#fbe3a0' })(p, 320, 190, 150), { shadow: 3 });
  s.sheet((p) => { cloud(p, 92, 66, 1.15, tone('#f3efe2')); cloud(p, 560, 52, 1.3, tone('#f3efe2')); });
  s.sheet((p) => range(p, 'monts', 236, 104, tone('#8ea9ac'), tone('#f4f4ec'), 5));
  s.sheet((p) => { hill(p, 'loin', 236, 13, tone('#9db183'), 1); place(p, 'dwarf', 'palace', 2, 528, 240, 98); place(p, 'undead', 'palace', 2, 96, 238, 98); });
  s.sheet((p) => { hill(p, 'milieu', 262, 14, tone('#8aa862'), 0.8); place(p, 'elf', 'palace', 3, 196, 270, 128); for (const [x, y, h, n] of [[128, 268, 46, 'tree1'], [588, 268, 50, 'tree1']] as const) decor(p, 'meadow', n, x, y, h); }, { border: 2.4, shadow: 5 });
  s.sheet((p) => { hill(p, 'proche', 290, 12, tone('#7c9b52'), 0.7); path(p, 'M306 372 Q372 334 384 304 Q388 292 384 284 L412 284 Q420 300 408 318 Q384 346 396 372 Z', tone('#dcc593')); place(p, 'human', 'palace', 3, 398, 292, 168); for (const [x, y, h, n] of [[558, 304, 58, 'tree2'], [606, 312, 64, 'tree1'], [26, 304, 66, 'tree1']] as const) decor(p, 'meadow', n, x, y, h); }, { border: 2.6, shadow: 6 });
  s.sheet((p) => {
    hill(p, 'devant', 334, 9, tone('#66854a'), 0.8); decor(p, 'meadow', 'bush', 604, 346, 58);
    actor(p, 'human_knight', 170, 346, 108); actor(p, 'elf_archer', 270, 344, 104); actor(p, 'dwarf_breaker', 376, 348, 108); actor(p, 'undead_necromancer', 480, 346, 108);
  }, { border: 2.8, shadow: 7, ink: 1.7 });
}
interface RaceScene { sky: readonly string[]; orb: (p: Pen) => void; far: Tone; cap: Tone | null; hills: readonly [Tone, Tone, Tone]; biome: string; roles: readonly [string, number, number, number][]; heroes: readonly string[]; cloud: Tone; extra?: (p: Pen) => void }
const SCENES: Record<RaceId, RaceScene> = {
  human: { sky: ['#98bfce', '#c1d8cb', '#f3dfa3'], orb: (p) => sun({ b: '#f3bd45', d: '#d9962c', l: '#fbe3a0' })(p, 452, 96, 104), far: tone('#9bb3b1'), cap: tone('#f4f4ec'), hills: [tone('#a3b981'), tone('#8dab60'), tone('#6f9049')], biome: 'meadow', cloud: tone('#f6f2e6'), roles: [['guild3', 1, 118, 86], ['market', 2, 470, 88]], heroes: ['human_ranger', 'human_knight', 'human_cleric', 'human_mage'] },
  elf: { sky: ['#7fab97', '#a9caa0', '#e6e6b2'], orb: (p) => sun({ b: '#f2dc82', d: '#d2b14e', l: '#fdf6c8' })(p, 210, 92, 96), far: tone('#7fa58b'), cap: null, hills: [tone('#8fb377'), tone('#73a05c'), tone('#557f48')], biome: 'meadow', cloud: tone('#eef4e2'), roles: [['unique', 2, 116, 112], ['guild2', 1, 480, 96]], heroes: ['elf_druid', 'elf_blade', 'elf_archer', 'elf_bard'] },
  dwarf: { sky: ['#a97f5e', '#c69a68', '#f0cf8e'], orb: (p) => sun({ b: '#f6b04a', d: '#d67f28', l: '#fce0a2' })(p, 480, 104, 100), far: tone('#8b7d78'), cap: tone('#f2ede2'), hills: [tone('#a39788'), tone('#8b8073'), tone('#6f675e')], biome: 'snow', cloud: tone('#ecd9bd'), roles: [['unique', 1, 118, 96], ['forge', 2, 476, 92]], heroes: ['dwarf_crossbow', 'dwarf_breaker', 'dwarf_priest', 'dwarf_bombardier'] },
  undead: { sky: ['#2c4047', '#3d5c5c', '#6a9382'], orb: (p) => moon({ b: '#e8ecc9', d: '#b5bf97', l: '#fbfde8' })(p, 470, 88, 96), far: tone('#3e5254'), cap: null, hills: [tone('#53695f'), tone('#465a50'), tone('#364840')], biome: 'swamp', cloud: tone('#5b7672'), roles: [['graveyard', 1, 112, 80], ['guild3', 2, 480, 90]], heroes: ['undead_ghoul', 'undead_deathknight', 'undead_necromancer', 'undead_banshee'], extra: (p) => { wisp(p, 40, 250, 46, SPECTRE, 1); wisp(p, 604, 236, 42, SPECTRE, -1); wisp(p, 158, 214, 24, SPECTRE, 1); } },
};
function raceScene(s: Stage, race: RaceId): void {
  const c = SCENES[race];
  s.sky(c.sky, 330, 200, 118, 130); s.sheet(c.orb, { shadow: 3 });
  s.sheet((p) => { cloud(p, 86, 62, 1.1, c.cloud); cloud(p, 588, 78, 1.05, c.cloud); });
  s.sheet((p) => range(p, `${race}monts`, 232, race === 'dwarf' ? 150 : 96, c.far, c.cap, 5));
  s.sheet((p) => { hill(p, `${race}1`, 246, 13, c.hills[0], 1); for (const [x, h, n] of [[36, 48, 'tree1'], [212, 42, 'tree2'], [560, 46, 'tree1']] as const) decor(p, c.biome, n, x, 254, h); }, { shadow: 5 });
  s.sheet((p) => { hill(p, `${race}2`, 282, 12, c.hills[1], 0.8); path(p, 'M296 372 Q330 330 322 296 L358 296 Q366 332 380 372 Z', tone(mix(c.hills[1].b, '#e6cf9c', 0.6))); for (const [role, lv, x, w] of c.roles) place(p, race, role, lv, x, 292, w); place(p, race, 'palace', 3, 332, 298, 190); for (const [x, h, n] of [[30, 66, 'tree1'], [604, 70, 'tree1']] as const) decor(p, c.biome, n, x, 296, h); }, { border: 2.6, shadow: 6 });
  if (c.extra) s.sheet(c.extra, { border: 1.6, shadow: 2 });
  s.sheet((p) => { hill(p, `${race}3`, 330, 9, c.hills[2], 0.8); decor(p, c.biome, 'rock1', 600, 348, 62); c.heroes.forEach((h, i) => actor(p, h, 170 + i * 104, 346, 104)); }, { border: 2.8, shadow: 7, ink: 1.7 });
}
function victory(s: Stage): void {
  s.sky(['#e6a748', '#f0c060', '#f7d780'], 320, 200, 100, 110);
  s.sheet((p) => { for (let i = 0; i < 10; i++) p.at(320, 200, 1, i * 0.6283, () => p.s('M-6 -60 L-52 -420 L52 -420 L6 -60 Z', tone('#fdf0bb'), { ink: 0, shade: 0, drop: 0 })); }, { border: 0, shadow: 0 });
  s.sheet((p) => { cloud(p, 80, 80, 1.1, tone('#fdf4dc')); cloud(p, 566, 70, 1.15, tone('#fdf4dc')); });
  s.sheet((p) => { hill(p, 'v1', 250, 12, tone('#a7b56b'), 1); place(p, 'human', 'guild3', 2, 112, 262, 96); place(p, 'human', 'guild1', 2, 532, 262, 100); for (const x of [40, 184, 452, 604]) decor(p, 'meadow', x % 3 ? 'tree1' : 'tree2', x, 262, 54); }, { shadow: 5 });
  s.sheet((p) => { hill(p, 'v2', 288, 10, tone('#8dab58'), 0.8); place(p, 'human', 'palace', 3, 320, 300, 216); }, { border: 2.6, shadow: 6, cloth: SEAL });
  s.sheet((p) => { hill(p, 'v3', 332, 8, tone('#6d8d47'), 0.8); actor(p, 'elf_bard', 110, 346, 104, true); actor(p, 'human_knight', 206, 348, 108); coins(p, 320, 330, 96); crown(p, 320, 272, 62); actor(p, 'dwarf_breaker', 432, 350, 106, false, -1); actor(p, 'human_cleric', 530, 348, 104, false, -1); }, { border: 2.8, shadow: 7, ink: 1.7 });
  s.sheet((p) => { const r = p.r, C = ['#c9473a', '#e0a526', '#4a86c4', '#7da544', '#f6efdf', '#e5762a']; for (let i = 0; i < 40; i++) { const x = r.range(8, 632), y = r.range(6, 300); if (Math.abs(x - 320) < 120 && y > 70) continue; const c = r.pick(C); p.at(x, y, r.range(1, 1.5), r.next() * 6, () => { if (i % 3) p.poly([-4, -2.5, 4, -2, 3.6, 3, -4, 2.4], c, { ink: 0.5, shade: 0.6, drop: 0 }); else p.curve([-6, 0, -2, -4, 2, 3, 6, -1], 2, c, 0.4); }); } for (const [x, y, k] of [[70, 40, 0.3], [212, 34, 0.22], [430, 36, 0.24], [586, 30, 0.3]] as const) p.at(x, y, k, 0.2, () => p.s(STAR_D, GOLD, { drop: 0, light: 1.2 })); }, { border: 0.7, shadow: 1.6 });
}
/** Corbeau perché, tourné vers la gauche ; pattes en (x, y). */
function crow(p: Pen, x: number, y: number, k: number): void {
  const C: Tone = { b: '#41474e', d: '#2a2f35', l: '#727a82' };
  p.at(x, y, k, 0, () => {
    p.line('M-2 -8 L-3 2', 1.6, GOLD.d, 0); p.line('M5 -8 L5 2', 1.6, GOLD.d, 0);
    p.s('M10 -20 L38 -8 L34 0 L20 -4 L6 -8 Z', C, { drop: 0 }); p.s('M-14 -24 Q-12 -6 4 -6 Q22 -6 22 -18 Q14 -34 -2 -34 Z', C, { light: 1, drop: 0 }); p.s('M-2 -28 Q18 -28 30 -10 Q12 -8 0 -16 Z', C.d, { drop: 0, shade: 0 });
    p.ell(-10, -35, 10.5, 9.5, C, { light: 1, drop: 0 }); p.poly([-18, -39, -36, -33, -18, -30], GOLD, { drop: 0 }); p.dot(-13, -37, 2, '#f6efdf'); p.dot(-13.4, -37, 1);
  });
}
function defeat(s: Stage): void {
  s.sky(['#56626c', '#6d7a80', '#8b9594'], 330, 190, 90, 110);
  s.sheet((p) => { const t = tone('#6a757b'), u = tone('#7d878b'); cloud(p, 70, 60, 1.5, t); cloud(p, 214, 40, 1.3, u); cloud(p, 380, 52, 1.6, t); cloud(p, 520, 36, 1.3, u); cloud(p, 616, 70, 1.4, t); }, { shadow: 5 });
  s.sheet((p) => p.s('M438 78 L412 122 L428 120 L404 176 L452 110 L434 112 L460 80 Z', tone('#f3e39a'), { light: 1 }), { border: 1.6, shadow: 2 });
  s.sheet((p) => range(p, 'dmonts', 238, 86, tone('#6b7576'), null, 5));
  s.sheet((p) => { hill(p, 'd1', 256, 12, tone('#7e8370'), 1); decor(p, 'swamp', 'tree1', 60, 270, 86); decor(p, 'swamp', 'tree1', 590, 268, 80); decor(p, '', 'rubble', 488, 270, 66); decor(p, '', 'rubble', 150, 270, 60); }, { shadow: 5 });
  // Palais effondré : le dessin du palais, coupé par une ligne de cassure et couché dans ses gravats
  s.sheet((p) => {
    hill(p, 'd2', 288, 10, tone('#6c705d'), 0.8);
    p.inside([180, 380, 180, 250, 214, 214, 232, 236, 252, 178, 276, 212, 298, 190, 322, 246, 346, 232, 366, 262, 390, 206, 412, 240, 434, 222, 470, 268, 470, 380], () => p.at(324, 304, 1, 0.045, () => place(p, 'human', 'palace', 2, 0, 0, 232)));
    p.tube([246, 300, 270, 250, 284, 216], [8, 7, 5], tone('#5b4028')); p.tube([404, 300, 388, 262, 398, 226], [8, 7, 5], tone('#5b4028')); decor(p, '', 'rubble', 252, 312, 78); decor(p, '', 'rubble', 402, 314, 86); decor(p, '', 'rubble', 326, 320, 70);
    p.glow(300, 250, 50, FIRE.b, 0.5); p.at(296, 262, 0.34, 0, () => p.s('M0 -50 Q8 -28 26 -14 Q46 12 30 34 Q0 58 -30 34 Q-44 12 -24 -10 Q-18 6 -10 4 Q-16 -26 0 -50 Z', FIRE)); p.at(424, 270, 0.26, 0, () => p.s('M0 -50 Q8 -28 26 -14 Q46 12 30 34 Q0 58 -30 34 Q-44 12 -24 -10 Q-18 6 -10 4 Q-16 -26 0 -50 Z', FIRE));
  }, { border: 2.6, shadow: 6 });
  s.sheet((p) => {
    hill(p, 'd3', 334, 8, tone('#535848'), 0.8); actor(p, 'undead_ghoul', 120, 350, 100); actor(p, 'undead_deathknight', 212, 350, 108); decor(p, '', 'bones', 480, 348, 56); p.at(330, 330, 1, 0.42, () => crown(p, 0, 0, 50));
    p.tube([548, 350, 540, 250], [5, 4], tone('#6b4a2c')); p.s('M541 254 Q560 250 582 260 L574 272 L588 284 L570 286 L562 300 L552 290 L545 296 Z', SEAL, { light: 0.8 }); crow(p, 352, 306, 1);
  }, { border: 2.8, shadow: 7, ink: 1.7 });
  s.sheet((p) => { const r = p.r; for (let i = 0; i < 30; i++) { const x = r.range(-10, 650), y = r.range(-6, 344), l = r.range(9, 19); p.line(`M${x} ${y} L${x - l * 0.35} ${y + l}`, 0.8, '#c9d6db'); } }, { border: 0, shadow: 0 });
}
/** Dessine la scène `s/<nom>` sur toute la toile. */
export function drawScene(out: Ctx, id: string, w: number): boolean {
  const s = new Stage(out, id, w), name = id.slice(2);
  if (name === 'title') title(s); else if (name === 'victory') victory(s); else if (name === 'defeat') defeat(s); else if (name === 'campaign') worldMap(s); else if (name === 'campaign2') worldMap2(s); else if (missionScene(s, name) || blankScene(s, name)) return true; else if (name in SCENES) raceScene(s, name as RaceId); else return false;
  return true;
}
