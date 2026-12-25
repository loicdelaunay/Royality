/** Réglage automatique de la finesse, face à des machines simulées : l'écran impose sa cadence, la carte graphique son coût. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { adapts, fixedRatio, Governor, guessLevel, LEVELS, pixelRatio, resolve, smoothEdges } from '../../src/render/quality.ts';

/** `pixels` : ms par image à pleine finesse, au prorata des points ; `cpu` : ms incompressibles ; `hz` : cadence de l'écran. */
interface Machine { hz: number; pixels: number; cpu: number }
const frame = (m: Machine, g: Governor): number => {
  const beat = 1000 / m.hz, dpr = g.settings(LEVELS.high).dpr / LEVELS.high.dpr;
  return Math.max(1, Math.ceil((m.cpu + m.pixels * dpr * dpr) / beat - 0.01)) * beat;
};
/** Rend les paliers traversés. */
function play(g: Governor, m: Machine, seconds: number): number[] {
  const steps: number[] = [];
  for (let t = 0; t < seconds * 1000;) { const ms = frame(m, g); t += ms; if (g.tick(ms)) steps.push(g.step); }
  return steps;
}

describe('qualité automatique', () => {
  it('ne touche à rien quand tout va bien, ni après une pause d’onglet', () => {
    const g = new Governor();
    expect(play(g, { hz: 60, pixels: 9, cpu: 4 }, 30)).toEqual([]);
    expect(g.tick(5000)).toBe(false);
  });
  it('descend jusqu’à ce que la carte graphique suive, et s’y tient', () => {
    const g = new Governor(), slow: Machine = { hz: 60, pixels: 40, cpu: 3 };
    play(g, slow, 40);
    expect(g.step).toBeGreaterThan(0);
    expect(frame(slow, g)).toBeLessThan(23);
    const at = g.step;
    expect(play(g, slow, 15)).toEqual([]);
    expect(g.step).toBe(at);
  });
  it('une machine vraiment trop faible finit au plus bas', () => {
    const g = new Governor();
    play(g, { hz: 60, pixels: 300, cpu: 5 }, 60);
    expect(g.step).toBe(4);
  });
  for (const hz of [30, 40]) it(`un écran bridé à ${hz} Hz garde toute sa finesse`, () => {
    const g = new Governor(), phone: Machine = { hz, pixels: 9, cpu: 4 };
    const tried = play(g, phone, 12);
    expect(tried.at(-1)).toBe(0);
    expect(play(g, phone, 300)).toEqual([]);
  });
  it('les saccades du début de partie ne passent pas pour une machine lente', () => {
    const g = new Governor();
    for (let t = 0; t < 2000; t += 60) g.tick(60);
    play(g, { hz: 30, pixels: 9, cpu: 4 }, 15);
    expect(g.step).toBe(0);
  });
  it('un processeur débordé ne coûte pas sa finesse à l’image', () => {
    const g = new Governor();
    play(g, { hz: 60, pixels: 3, cpu: 45 }, 30);
    expect(g.step).toBe(0);
  });
  it('fin de l’économie d’énergie, puis vraie surcharge : la surveillance a repris', () => {
    const g = new Governor();
    play(g, { hz: 30, pixels: 9, cpu: 4 }, 20);
    play(g, { hz: 60, pixels: 9, cpu: 4 }, 5);
    play(g, { hz: 60, pixels: 40, cpu: 3 }, 40);
    expect(g.step).toBeGreaterThan(0);
  });
  it('écran bridé : une bataille trop lourde fait descendre, l’accalmie fait remonter', () => {
    const g = new Governor(), calm: Machine = { hz: 30, pixels: 25, cpu: 4 };
    play(g, calm, 20); expect(g.step).toBe(0);
    play(g, { hz: 30, pixels: 70, cpu: 6 }, 20); expect(g.step).toBeGreaterThan(0);
    play(g, calm, 90); expect(g.step).toBe(0);
  });
  it('ne remonte pas vers un palier deux fois raté', () => {
    const g = new Governor(), good: Machine = { hz: 60, pixels: 9, cpu: 4 }, heavy: Machine = { hz: 60, pixels: 40, cpu: 3 };
    for (let i = 0; i < 3; i++) { play(g, heavy, 20); play(g, good, 60); }
    expect(g.step).toBeGreaterThan(0);
  });
});

describe('niveau de départ', () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  const device = (o: { touch: boolean; cores: number; dpr: number; memory?: number }): void => {
    vi.stubGlobal('matchMedia', () => ({ matches: o.touch }));
    vi.stubGlobal('navigator', { hardwareConcurrency: o.cores, ...(o.memory ? { deviceMemory: o.memory } : {}) });
    vi.stubGlobal('devicePixelRatio', o.dpr);
  };
  it('un iPhone n’est pas jugé sur les cœurs qu’il annonce', () => {
    device({ touch: true, cores: 4, dpr: 3 });
    expect(guessLevel()).toBe('medium');
    device({ touch: true, cores: 4, dpr: 2, memory: 2 });
    expect(guessLevel()).toBe('low');
    device({ touch: false, cores: 8, dpr: 1 });
    expect(guessLevel()).toBe('high');
  });
  it('sur un écran fin, l’image reste lissée et ne tombe jamais sous 0,75 point par pixel', () => {
    device({ touch: true, cores: 4, dpr: 3 });
    expect(smoothEdges('low')).toBe(true);
    expect(pixelRatio(0.4)).toBe(0.75);
    device({ touch: false, cores: 2, dpr: 1 });
    expect(smoothEdges('low')).toBe(false);
    expect(pixelRatio(0.4)).toBe(0.5); expect(pixelRatio(2)).toBe(1);
  });
});

describe('détails et résolution, réglés séparément', () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  /** Machine trop lente : le réglage automatique est descendu au plus bas. */
  const tired = (): Governor => { const g = new Governor(); play(g, { hz: 60, pixels: 300, cpu: 5 }, 60); expect(g.step).toBe(4); return g; };
  it('résolution automatique coupée : elle ne bouge plus, même si le jeu peine', () => {
    vi.stubGlobal('devicePixelRatio', 2);
    const off = { autoRes: false, resolution: 1 };
    expect(resolve('high', tired(), { quality: 'auto', ...off }).ratio).toBe(2);
    expect(resolve('low', tired(), { quality: 'low', autoRes: false, resolution: 0.6 }).ratio).toBeCloseTo(1.2);
    // Les détails, eux, restent libres de s'alléger.
    expect(resolve('high', tired(), { quality: 'auto', ...off }).density).toBeLessThan(LEVELS.high.density);
  });
  it('détails fixés : seule la résolution s’adapte', () => {
    vi.stubGlobal('devicePixelRatio', 2);
    const got = resolve('high', tired(), { quality: 'high', autoRes: true, resolution: 1 });
    expect(got).toMatchObject({ density: LEVELS.high.density, particles: LEVELS.high.particles, fine: true });
    expect(got.ratio).toBeLessThan(2);
  });
  it('tout fixé : plus rien à surveiller', () => {
    expect(adapts({ quality: 'high', autoRes: false, resolution: 1 })).toBe(false);
    expect(adapts({ quality: 'auto', autoRes: false, resolution: 1 })).toBe(true);
    expect(adapts({ quality: 'high', autoRes: true, resolution: 1 })).toBe(true);
  });
  it('100 % rend tous les points de l’écran, sur tout appareil', () => {
    for (const dpr of [1, 1.5, 3]) { vi.stubGlobal('devicePixelRatio', dpr); expect(fixedRatio(1)).toBe(dpr); }
    vi.stubGlobal('devicePixelRatio', 1);
    expect(fixedRatio(0.1)).toBe(0.5);
  });
});
