/** Grandes scènes de menu : couches de papier découpé qui se chevauchent, avec ombre portée. Repère 640 × 360. */
import type { RaceId } from '../../sim/types.ts';
import { FIRE, GOLD, RACE_CLOTH, SEAL, SPECTRE, alpha, mix, tone, type Tone } from './color.ts';
import { biomeDecor, objects } from './decor.ts';
import { dwarfBuildings } from './dwarf.ts';
import { elfBuildings } from './elf.ts';
import { applyGrain, cutout } from './finish.ts';
import { humanBuildings } from './human.ts';
import { Rand } from './path.ts';
import { Pen, type Ctx } from './pen.ts';
import { coins, crown, moon, STAR_D, sun, wisp } from './props.ts';
import { undeadBuildings } from './undead.ts';
import { unitArt } from './units.ts';

const W = 640, H = 360;
const BUILD: Record<RaceId, Record<string, (p: Pen, lv: number) => void>> = { human: humanBuildings, elf: elfBuildings, dwarf: dwarfBuildings, undead: undeadBuildings };

class Stage {
  private readonly out: Ctx; private readonly k: number; private n = 0; private readonly id: string;
  constructor(out: Ctx, id: string, w: number) { this.out = out; this.k = w / W; this.id = id; }
  /** Une feuille : tout ce que `fn` dessine forme une seule découpe, avec son liseré et son ombre. */
  sheet(fn: (p: Pen) => void, o: { border?: number; shadow?: number; cloth?: Tone; ink?: number } = {}): void {
    const k = this.k, seed = `${this.id}/${this.n++}`, sh = o.shadow ?? 4;
    cutout(this.out, 0, 0, Math.round(W * k), Math.round(H * k), { border: (o.border ?? 2.2) * k, seed, grain: 0.9, shadow: { dx: sh * 0.5 * k, dy: sh * k, a: 0.5 } }, (g) => {
      g.setTransform(k, 0, 0, k, 0, 0);
      fn(new Pen(g, seed, { ink: o.ink ?? 1.5, wobble: 0.8, cloth: o.cloth ?? SEAL }));
    });
  }
  /** Ciel : bandes concentriques de papier autour de l'astre. */
  sky(colors: readonly string[], cx: number, cy: number, r0: number, step: number): void {
    const g = this.out, k = this.k, r = new Rand(this.id);
    g.save(); g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = colors[0]!; g.fillRect(0, 0, W, H);
    colors.slice(1).forEach((c, i) => {
      const R = r0 + step * (colors.length - 2 - i), pts = 72, ph = r.next() * 6;
      const path = (dy: number): void => { g.beginPath(); for (let j = 0; j <= pts; j++) { const a = (j / pts) * 6.2832, q = R * (1 + 0.022 * Math.sin(a * 5 + ph) + 0.014 * Math.sin(a * 11 + ph)); if (j) g.lineTo(cx + Math.cos(a) * q, cy + dy + Math.sin(a) * q); else g.moveTo(cx + q, cy + dy); } g.closePath(); };
      g.fillStyle = 'rgba(38,28,20,0.12)'; path(3); g.fill(); g.fillStyle = c; path(0); g.fill();
    });
    g.restore(); applyGrain(g, Math.round(W * k), Math.round(H * k), 0.9);
  }
  finish(tint: string, a: number): void {
    // Vignette chaude : ramène l'œil vers le centre et laisse les bords calmes sous l'interface.
    const g = this.out, w = W * this.k, h = H * this.k, gr = g.createRadialGradient(w / 2, h * 0.46, h * 0.45, w / 2, h * 0.5, w * 0.62);
    gr.addColorStop(0, alpha(tint, 0)); gr.addColorStop(1, alpha(tint, a)); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.restore();
  }
}
/** Relief : crête dessinée par une somme d'ondes, jusqu'au bas de l'image. */
function hill(p: Pen, seed: string, y: number, amp: number, t: Tone, freq = 1, tilt = 0): void {
  const r = new Rand(seed), a = r.next() * 6, b = r.next() * 6, v: number[] = [-20, 380];
  for (let x = -20; x <= 660; x += 22) v.push(x, y + tilt * (x - 320) + amp * (Math.sin((x * freq) / 95 + a) * 0.65 + Math.sin((x * freq) / 41 + b) * 0.3));
  v.push(660, 380); p.poly(v, t, { light: 0.7, shade: 0, drop: 0 });
}
function range(p: Pen, seed: string, y: number, h: number, t: Tone, cap: Tone | null, n = 8): void {
  const r = new Rand(seed), v: number[] = [-30, 380, -30, y], tops: [number, number, number][] = [];
  for (let i = 0; i < n; i++) { const x = -10 + ((i + 0.5) * 670) / n + r.range(-16, 16), top = y - h * r.range(0.55, 1); v.push(x - 670 / n / 2, y - r.range(0, h * 0.2), x, top); tops.push([x, top, r.range(0.8, 1.2)]); }
  v.push(670, y, 670, 380); p.poly(v, t, { light: 0.8, shade: 0, drop: 0 });
  for (const [x, top, k] of tops) { p.poly([x, top, x + 26 * k, top + 44, x + 6, top + 62, x + 10, top + 30], t.d, { ink: 0, shade: 0, drop: 0 }); if (cap) p.poly([x, top - 1, x + 13 * k, top + 22, x + 5, top + 17, x, top + 25, x - 5, top + 16, x - 13 * k, top + 22], cap, { ink: 0.7, shade: 0.6, drop: 0 }); }
}
const cloud = (p: Pen, x: number, y: number, s: number, t: Tone): void => p.at(x, y, s, 0, () => p.s('M-46 12 Q-58 -4 -36 -8 Q-30 -28 -8 -22 Q10 -36 26 -18 Q50 -16 46 4 Q50 14 34 14 L-36 14 Q-44 14 -46 12 Z', t, { light: 0.8, drop: 0 }));
/** Bâtiment posé : pied en (x, y), largeur w. */
const place = (p: Pen, race: RaceId, role: string, lv: number, x: number, y: number, w: number): void => { const old = p.cloth; p.cloth = RACE_CLOTH[race]; p.at(x, y, w / 200, 0, () => p.at(-100, -186, 1, 0, () => BUILD[race][role]!(p, lv))); p.cloth = old; };
const actor = (p: Pen, id: string, x: number, y: number, w: number, atk = false, dir = 1): void => { const race = id.split('_')[0] as RaceId, old = p.cloth; p.cloth = RACE_CLOTH[race] ?? old; p.at(x, y, w / 200, 0, () => p.at(-100, -188, 1, 0, () => unitArt[id]!(p, atk)), dir); p.cloth = old; };
const decor = (p: Pen, biome: string, name: string, x: number, y: number, h: number): void => { const w = name === 'bush' ? 120 : name === 'rock1' ? 110 : name.startsWith('tree') ? 76 : 100; p.at(x, y, h / 200, 0, () => p.at(-w, -188, 1, 0, () => (biome ? biomeDecor[biome]![name]! : objects[name]!)(p))); };
const path = (p: Pen, d: string, t: Tone): void => p.s(d, t, { shade: 0.6, drop: 0, light: 0.4 });

function title(s: Stage): void {
  s.sky(['#7fa9bd', '#93bac4', '#abcac5', '#c9d9bf', '#e6e0b4', '#f5dc9a'], 320, 196, 74, 62);
  s.sheet((p) => sun({ b: '#f3bd45', d: '#d9962c', l: '#fbe3a0' })(p, 320, 190, 150), { shadow: 3 });
  s.sheet((p) => { cloud(p, 92, 66, 1.15, tone('#f3efe2')); cloud(p, 560, 52, 1.3, tone('#f3efe2')); cloud(p, 214, 112, 0.62, tone('#e9ead9')); cloud(p, 446, 118, 0.7, tone('#e9ead9')); });
  s.sheet((p) => range(p, 'monts', 236, 104, tone('#8ea9ac'), tone('#f4f4ec'), 7));
  s.sheet((p) => { hill(p, 'loin', 236, 13, tone('#9db183'), 1); place(p, 'dwarf', 'palace', 2, 528, 240, 98); place(p, 'undead', 'palace', 2, 96, 238, 98); });
  s.sheet((p) => { hill(p, 'milieu', 262, 14, tone('#8aa862'), 0.8); place(p, 'elf', 'palace', 3, 196, 270, 128); for (const [x, y, h, n] of [[128, 268, 46, 'tree1'], [262, 266, 44, 'tree2'], [150, 276, 40, 'tree3'], [588, 268, 50, 'tree1'], [560, 274, 40, 'tree2']] as const) decor(p, 'meadow', n, x, y, h); }, { border: 2.4, shadow: 5 });
  s.sheet((p) => { hill(p, 'proche', 290, 12, tone('#7c9b52'), 0.7); path(p, 'M306 372 Q372 334 384 304 Q388 292 384 284 L412 284 Q420 300 408 318 Q384 346 396 372 Z', tone('#dcc593')); place(p, 'human', 'palace', 3, 398, 292, 168); place(p, 'human', 'market', 1, 506, 306, 76); place(p, 'human', 'house', 1, 300, 302, 52); for (const [x, y, h, n] of [[272, 306, 52, 'tree1'], [558, 304, 58, 'tree3'], [606, 312, 64, 'tree1'], [26, 304, 66, 'tree1'], [68, 310, 50, 'tree2']] as const) decor(p, 'meadow', n, x, y, h); }, { border: 2.6, shadow: 6 });
  s.sheet((p) => {
    hill(p, 'devant', 334, 9, tone('#66854a'), 0.8); decor(p, 'meadow', 'bush', 34, 344, 54); decor(p, 'meadow', 'bush', 604, 346, 58);
    actor(p, 'elf_archer', 128, 342, 92); actor(p, 'human_knight', 204, 346, 100); actor(p, 'dwarf_breaker', 280, 348, 98); actor(p, 'human_mage', 356, 346, 100); actor(p, 'undead_necromancer', 432, 346, 98); actor(p, 'elf_bard', 502, 342, 92); actor(p, 'human_collector', 562, 350, 80, false, -1);
  }, { border: 2.8, shadow: 7, ink: 1.7 });
  s.finish('#5b3a1c', 0.2);
}
interface RaceScene { sky: readonly string[]; orb: (p: Pen) => void; far: Tone; cap: Tone | null; hills: readonly [Tone, Tone, Tone]; biome: string; roles: readonly [string, number, number, number][]; heroes: readonly string[]; cloud: Tone; extra?: (p: Pen) => void }
const SCENES: Record<RaceId, RaceScene> = {
  human: { sky: ['#8bb6cc', '#a4c7cf', '#c1d8cb', '#dfe2bc', '#f3dfa3'], orb: (p) => sun({ b: '#f3bd45', d: '#d9962c', l: '#fbe3a0' })(p, 452, 96, 104), far: tone('#9bb3b1'), cap: tone('#f4f4ec'), hills: [tone('#a3b981'), tone('#8dab60'), tone('#6f9049')], biome: 'meadow', cloud: tone('#f6f2e6'), roles: [['guild3', 1, 118, 86], ['market', 2, 470, 88], ['guild1', 1, 566, 84], ['house', 1, 208, 52]], heroes: ['human_ranger', 'human_knight', 'human_cleric', 'human_mage'] },
  elf: { sky: ['#6f9f93', '#8ab59b', '#a9caa0', '#cbdca4', '#eeeab6'], orb: (p) => sun({ b: '#f2dc82', d: '#d2b14e', l: '#fdf6c8' })(p, 210, 92, 96), far: tone('#7fa58b'), cap: null, hills: [tone('#8fb377'), tone('#73a05c'), tone('#557f48')], biome: 'meadow', cloud: tone('#eef4e2'), roles: [['unique', 2, 116, 112], ['guild2', 1, 480, 96], ['inn', 1, 572, 72], ['guild4', 1, 214, 70]], heroes: ['elf_druid', 'elf_blade', 'elf_archer', 'elf_bard'] },
  dwarf: { sky: ['#8c6a56', '#a97f5e', '#c69a68', '#e0b677', '#f4d696'], orb: (p) => sun({ b: '#f6b04a', d: '#d67f28', l: '#fce0a2' })(p, 480, 104, 100), far: tone('#8b7d78'), cap: tone('#f2ede2'), hills: [tone('#a39788'), tone('#8b8073'), tone('#6f675e')], biome: 'snow', cloud: tone('#ecd9bd'), roles: [['unique', 1, 118, 96], ['forge', 2, 476, 92], ['post', 2, 572, 78], ['inn', 1, 212, 62]], heroes: ['dwarf_crossbow', 'dwarf_breaker', 'dwarf_priest', 'dwarf_bombardier'] },
  undead: { sky: ['#26363d', '#30474c', '#3d5c5c', '#51776f', '#76a08b'], orb: (p) => moon({ b: '#e8ecc9', d: '#b5bf97', l: '#fbfde8' })(p, 470, 88, 96), far: tone('#3e5254'), cap: null, hills: [tone('#53695f'), tone('#465a50'), tone('#364840')], biome: 'swamp', cloud: tone('#5b7672'), roles: [['graveyard', 1, 112, 80], ['guild3', 2, 480, 90], ['unique', 2, 574, 84], ['guild2', 1, 208, 66]], heroes: ['undead_ghoul', 'undead_deathknight', 'undead_necromancer', 'undead_banshee'], extra: (p) => { wisp(p, 40, 250, 46, SPECTRE, 1); wisp(p, 604, 236, 42, SPECTRE, -1); wisp(p, 158, 214, 24, SPECTRE, 1); } },
};
function raceScene(s: Stage, race: RaceId): void {
  const c = SCENES[race];
  s.sky(c.sky, 330, 200, 90, 74); s.sheet(c.orb, { shadow: 3 });
  s.sheet((p) => { cloud(p, 86, 62, 1.1, c.cloud); cloud(p, 330, 44, 0.8, c.cloud); cloud(p, 588, 78, 1.05, c.cloud); });
  s.sheet((p) => range(p, `${race}monts`, 232, race === 'dwarf' ? 150 : 96, c.far, c.cap, race === 'dwarf' ? 6 : 8));
  s.sheet((p) => { hill(p, `${race}1`, 246, 13, c.hills[0], 1); for (const [role, lv, x, w] of c.roles.slice(2)) place(p, race, role, lv, x, 254, w); for (const [x, h, n] of [[36, 48, 'tree1'], [300, 40, 'tree2'], [520, 44, 'tree1'], [620, 46, 'tree2']] as const) decor(p, c.biome, n, x, 254, h); }, { shadow: 5 });
  s.sheet((p) => { hill(p, `${race}2`, 282, 12, c.hills[1], 0.8); path(p, 'M296 372 Q330 330 322 296 L358 296 Q366 332 380 372 Z', tone(mix(c.hills[1].b, '#e6cf9c', 0.6))); for (const [role, lv, x, w] of c.roles.slice(0, 2)) place(p, race, role, lv, x, 292, w); place(p, race, 'palace', 3, 332, 298, 190); for (const [x, h, n] of [[30, 66, 'tree1'], [196, 54, 'tree3'], [556, 60, 'tree1'], [610, 70, 'tree3']] as const) decor(p, c.biome, n, x, 296, h); }, { border: 2.6, shadow: 6 });
  if (c.extra) s.sheet(c.extra, { border: 1.6, shadow: 2 });
  s.sheet((p) => { hill(p, `${race}3`, 330, 9, c.hills[2], 0.8); decor(p, c.biome, 'bush', 40, 344, 56); decor(p, c.biome, 'rock1', 600, 348, 62); c.heroes.forEach((h, i) => actor(p, h, 170 + i * 104, 346, 104)); }, { border: 2.8, shadow: 7, ink: 1.7 });
  s.finish(race === 'undead' ? '#101a1c' : '#4d3219', race === 'undead' ? 0.36 : 0.22);
}
function victory(s: Stage): void {
  s.sky(['#d98f3c', '#e6a748', '#f0c060', '#f7d780', '#fcebae'], 320, 200, 84, 70);
  s.sheet((p) => { for (let i = 0; i < 18; i++) p.at(320, 200, 1, i * 0.349, () => p.s('M-5 -60 L-26 -420 L26 -420 L5 -60 Z', tone('#fdf0bb'), { ink: 0, shade: 0, drop: 0 })); }, { border: 0, shadow: 0 });
  s.sheet((p) => { cloud(p, 80, 80, 1.1, tone('#fdf4dc')); cloud(p, 566, 70, 1.15, tone('#fdf4dc')); });
  s.sheet((p) => { hill(p, 'v1', 250, 12, tone('#a7b56b'), 1); place(p, 'human', 'guild3', 2, 112, 262, 96); place(p, 'human', 'guild1', 2, 532, 262, 100); for (const x of [40, 184, 452, 604]) decor(p, 'meadow', x % 3 ? 'tree1' : 'tree2', x, 262, 54); }, { shadow: 5 });
  s.sheet((p) => { hill(p, 'v2', 288, 10, tone('#8dab58'), 0.8); place(p, 'human', 'palace', 3, 320, 300, 216); }, { border: 2.6, shadow: 6, cloth: SEAL });
  s.sheet((p) => { hill(p, 'v3', 332, 8, tone('#6d8d47'), 0.8); actor(p, 'elf_bard', 110, 346, 104, true); actor(p, 'human_knight', 206, 348, 108); coins(p, 320, 330, 96); crown(p, 320, 272, 62); actor(p, 'dwarf_breaker', 432, 350, 106, false, -1); actor(p, 'human_cleric', 530, 348, 104, false, -1); }, { border: 2.8, shadow: 7, ink: 1.7 });
  s.sheet((p) => { const r = p.r, C = ['#c9473a', '#e0a526', '#4a86c4', '#7da544', '#f6efdf', '#e5762a']; for (let i = 0; i < 90; i++) { const x = r.range(8, 632), y = r.range(6, 300); if (Math.abs(x - 320) < 120 && y > 70) continue; const c = r.pick(C); p.at(x, y, r.range(0.6, 1.2), r.next() * 6, () => { if (i % 3) p.poly([-4, -2.5, 4, -2, 3.6, 3, -4, 2.4], c, { ink: 0.5, shade: 0.6, drop: 0 }); else p.curve([-6, 0, -2, -4, 2, 3, 6, -1], 2, c, 0.4); }); } for (const [x, y, k] of [[70, 40, 0.3], [212, 34, 0.22], [430, 36, 0.24], [586, 30, 0.3]] as const) p.at(x, y, k, 0.2, () => p.s(STAR_D, GOLD, { drop: 0, light: 1.2 })); }, { border: 0.7, shadow: 1.6 });
  s.finish('#7a3d12', 0.2);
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
  s.sky(['#4b5560', '#5a6670', '#6d7a80', '#85908f', '#a5aaa0'], 330, 190, 80, 72);
  s.sheet((p) => { const t = tone('#6a757b'), u = tone('#7d878b'); cloud(p, 70, 60, 1.5, t); cloud(p, 214, 40, 1.3, u); cloud(p, 380, 52, 1.6, t); cloud(p, 520, 36, 1.3, u); cloud(p, 616, 70, 1.4, t); }, { shadow: 5 });
  s.sheet((p) => p.s('M438 78 L412 122 L428 120 L404 176 L452 110 L434 112 L460 80 Z', tone('#f3e39a'), { light: 1 }), { border: 1.6, shadow: 2 });
  s.sheet((p) => range(p, 'dmonts', 238, 86, tone('#6b7576'), null, 8));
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
  s.sheet((p) => { const r = p.r; for (let i = 0; i < 80; i++) { const x = r.range(-10, 650), y = r.range(-6, 344), l = r.range(9, 19); p.line(`M${x} ${y} L${x - l * 0.35} ${y + l}`, 0.8, '#c9d6db'); } }, { border: 0, shadow: 0 });
  s.finish('#141a20', 0.4);
}
/** Dessine la scène `s/<nom>` sur toute la toile. */
export function drawScene(out: Ctx, id: string, w: number): boolean {
  const s = new Stage(out, id, w), name = id.slice(2);
  if (name === 'title') title(s); else if (name === 'victory') victory(s); else if (name === 'defeat') defeat(s); else if (name in SCENES) raceScene(s, name as RaceId); else return false;
  return true;
}
