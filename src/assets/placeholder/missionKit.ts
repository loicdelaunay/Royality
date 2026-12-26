/** Ce que partagent les vignettes des deux livres : ciels, sols, soleil et lune, et la vue en quatre plans. Repère 640 × 360. */
import { CREAM, tone, type Tone } from './color.ts';
import type { Pen } from './pen.ts';
import { moon, star, sun } from './props.ts';
import { cloud, hill, type Stage } from './sceneKit.ts';

export const DAY = ['#98bfce', '#c1d8cb', '#f3dfa3'], DUSK = ['#8a7f86', '#c59a78', '#f0c98d'], COLD = ['#7f9db4', '#a9c2cd', '#dfe7e2'], SAND = ['#d9a868', '#e8c388', '#f7e2ae'], NIGHT_SKY = ['#25384a', '#33506a', '#5d7f92'], MURK = ['#3b4b46', '#566a5c', '#93a587'];
export const GRASS = [tone('#a3b981'), tone('#8dab60'), tone('#6f9049')] as const, SNOW = [tone('#d3dfe3'), tone('#e6edee'), tone('#c2d2d9')] as const, DUNE = [tone('#d8ad6c'), tone('#e4bd7d'), tone('#c99a59')] as const, BOG = [tone('#6d7c5c'), tone('#5c6b4e'), tone('#495640')] as const;
type Land = readonly [Tone, Tone, Tone];

/** Ciel, relief lointain et deux collines ; `front` se dessine sur la feuille de devant. */
export function vista(s: Stage, id: string, sky: readonly string[], land: Land, o: { orb?: (p: Pen) => void; far?: (p: Pen) => void; mid?: (p: Pen) => void; front: (p: Pen) => void; y?: number }): void {
  const y = o.y ?? 0;
  s.sky(sky, 330, 200, 118, 130);
  if (o.orb) s.sheet(o.orb, { shadow: 3 });
  s.sheet((p) => { hill(p, `${id}1`, 236 + y, 14, land[0], 1); o.far?.(p); }, { shadow: 5 });
  s.sheet((p) => { hill(p, `${id}2`, 280 + y, 11, land[1], 0.8); o.mid?.(p); }, { border: 2.6, shadow: 6 });
  s.sheet((p) => { hill(p, `${id}3`, 330 + y * 0.5, 8, land[2], 0.8); o.front(p); }, { border: 2.8, shadow: 7, ink: 1.7 });
}
export const day = (x: number, y: number, r = 100) => (p: Pen): void => { sun({ b: '#f3bd45', d: '#d9962c', l: '#fbe3a0' })(p, x, y, r); cloud(p, 640 - x, y, 1.1, tone('#f6f2e6')); };
export const night = (x: number, y: number) => (p: Pen): void => { moon({ b: '#e8ecc9', d: '#b5bf97', l: '#fbfde8' })(p, x, y, 92); for (const [a, b] of [[90, 60], [250, 40], [380, 70], [590, 50]] as const) star(CREAM)(p, a, b, 12); };
