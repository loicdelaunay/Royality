/** Théâtre des scènes : feuilles superposées, reliefs, nuages, et les dessins du jeu posés en décor. Repère 640 × 360. */
import type { RaceId } from '../../sim/types.ts';
import { RACE_CLOTH, SEAL, type Tone } from './color.ts';
import { biomeDecor, objects } from './decor.ts';
import { dwarfBuildings } from './dwarf.ts';
import { elfBuildings } from './elf.ts';
import { applyGrain, cutout } from './finish.ts';
import { humanBuildings } from './human.ts';
import { Rand } from './path.ts';
import { Pen, type Ctx } from './pen.ts';
import { undeadBuildings } from './undead.ts';
import { unitArt } from './units.ts';

const W = 640, H = 360;
const BUILD: Record<RaceId, Record<string, (p: Pen, lv: number) => void>> = { human: humanBuildings, elf: elfBuildings, dwarf: dwarfBuildings, undead: undeadBuildings };

export class Stage {
  private readonly out: Ctx; private readonly k: number; private n = 0; private readonly id: string;
  constructor(out: Ctx, id: string, w: number) { this.out = out; this.k = w / W; this.id = id; }
  /** Une feuille : tout ce que `fn` dessine forme une seule découpe, avec son liseré et son ombre. */
  sheet(fn: (p: Pen) => void, o: { border?: number; shadow?: number; cloth?: Tone; ink?: number } = {}): void {
    const k = this.k, seed = `${this.id}/${this.n++}`, sh = o.shadow ?? 4;
    cutout(this.out, 0, 0, Math.round(W * k), Math.round(H * k), { border: (o.border ?? 2.2) * k, seed, shadow: { dx: sh * 0.5 * k, dy: sh * k, a: 0.5 } }, (g) => {
      g.setTransform(k, 0, 0, k, 0, 0);
      fn(new Pen(g, seed, { ink: o.ink ?? 1.5, cloth: o.cloth ?? SEAL }));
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
    g.restore(); applyGrain(g, Math.round(W * k), Math.round(H * k), 0.4);
  }
}
/** Relief : crête dessinée par une somme d'ondes, jusqu'au bas de l'image. */
export function hill(p: Pen, seed: string, y: number, amp: number, t: Tone, freq = 1, tilt = 0): void {
  const r = new Rand(seed), a = r.next() * 6, b = r.next() * 6, v: number[] = [-20, 380];
  for (let x = -20; x <= 660; x += 22) v.push(x, y + tilt * (x - 320) + amp * (Math.sin((x * freq) / 95 + a) * 0.65 + Math.sin((x * freq) / 41 + b) * 0.3));
  v.push(660, 380); p.poly(v, t, { light: 0.7, shade: 0, drop: 0 });
}
export function range(p: Pen, seed: string, y: number, h: number, t: Tone, cap: Tone | null, n = 8): void {
  const r = new Rand(seed), v: number[] = [-30, 380, -30, y], tops: [number, number, number][] = [];
  for (let i = 0; i < n; i++) { const x = -10 + ((i + 0.5) * 670) / n + r.range(-16, 16), top = y - h * r.range(0.55, 1); v.push(x - 670 / n / 2, y - r.range(0, h * 0.2), x, top); tops.push([x, top, r.range(0.8, 1.2)]); }
  v.push(670, y, 670, 380); p.poly(v, t, { light: 0.8, shade: 0, drop: 0 });
  for (const [x, top, k] of tops) { p.poly([x, top, x + 26 * k, top + 44, x + 6, top + 62, x + 10, top + 30], t.d, { ink: 0, shade: 0, drop: 0 }); if (cap) p.poly([x, top - 1, x + 13 * k, top + 22, x + 5, top + 17, x, top + 25, x - 5, top + 16, x - 13 * k, top + 22], cap, { ink: 0.7, shade: 0.6, drop: 0 }); }
}
export const cloud = (p: Pen, x: number, y: number, s: number, t: Tone): void => p.at(x, y, s, 0, () => p.s('M-46 12 Q-58 -4 -36 -8 Q-30 -28 -8 -22 Q10 -36 26 -18 Q50 -16 46 4 Q50 14 34 14 L-36 14 Q-44 14 -46 12 Z', t, { light: 0.8, drop: 0 }));
/** Bâtiment posé : pied en (x, y), largeur w. */
export const place = (p: Pen, race: RaceId, role: string, lv: number, x: number, y: number, w: number): void => { const old = p.cloth; p.cloth = RACE_CLOTH[race]; p.at(x, y, w / 200, 0, () => p.at(-100, -186, 1, 0, () => BUILD[race][role]!(p, lv))); p.cloth = old; };
export const actor = (p: Pen, id: string, x: number, y: number, w: number, atk = false, dir = 1): void => { const race = id.split('_')[0] as RaceId, old = p.cloth; p.cloth = RACE_CLOTH[race] ?? old; p.at(x, y, w / 200, 0, () => p.at(-100, -188, 1, 0, () => unitArt[id]!(p, atk)), dir); p.cloth = old; };
export const decor = (p: Pen, biome: string, name: string, x: number, y: number, h: number): void => { const w = name === 'bush' ? 120 : name === 'rock1' ? 110 : name.startsWith('tree') ? 76 : 100; p.at(x, y, h / 200, 0, () => p.at(-w, -188, 1, 0, () => (biome ? biomeDecor[biome]![name]! : objects[name]!)(p))); };
export const path = (p: Pen, d: string, t: Tone): void => p.s(d, t, { shade: 0.6, drop: 0, light: 0.4 });
