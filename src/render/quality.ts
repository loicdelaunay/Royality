/** Niveaux de rendu, et réglage automatique qui baisse la finesse quand la machine peine. */
export type Quality = 'low' | 'medium' | 'high' | 'auto';
export type Level = Exclude<Quality, 'auto'>;
export interface Settings { dpr: number; density: number; particles: number; fine: boolean }

export const LEVELS: Record<Level, Settings> = {
  low: { dpr: 1, density: 0.5, particles: 0.45, fine: false },
  medium: { dpr: 1.5, density: 0.8, particles: 0.75, fine: true },
  high: { dpr: 2, density: 1, particles: 1, fine: true },
};
const STEPS: readonly Settings[] = [
  { dpr: 1, density: 1, particles: 1, fine: true }, { dpr: 0.8, density: 0.85, particles: 0.8, fine: true },
  { dpr: 0.66, density: 0.7, particles: 0.6, fine: false }, { dpr: 0.52, density: 0.5, particles: 0.45, fine: false }, { dpr: 0.4, density: 0.35, particles: 0.3, fine: false },
];

export function guessLevel(): Level {
  if (typeof matchMedia === 'undefined') return 'medium';
  const phone = matchMedia('(pointer: coarse)').matches, cores = navigator.hardwareConcurrency || 4;
  if (phone) return cores <= 4 ? 'low' : 'medium';
  return cores <= 2 ? 'medium' : 'high';
}

/** Surveille la durée des images. Descend vite, remonte rarement, et pas vers un palier qui a échoué deux fois. */
export class Governor {
  step = 0;
  private sum = 0;
  private n = 0;
  private slow = 0;
  private good = 0;
  private readonly failed = new Uint8Array(STEPS.length);
  /** Rend true si le palier vient de changer. */
  tick(ms: number): boolean {
    if (ms > 400) { this.sum = this.n = 0; return false; }    // onglet revenu, chargement
    this.sum += ms; this.n++;
    if (this.sum < 1200) return false;
    const avg = this.sum / this.n;
    this.sum = this.n = 0;
    if (avg > 23) {
      this.good = 0;
      if (++this.slow >= 2 && this.step < STEPS.length - 1) { this.slow = 0; this.failed[this.step] = this.failed[this.step]! + 1; this.step++; return true; }
      return false;
    }
    this.slow = 0;
    if (avg < 17.6 && this.step > 0 && this.failed[this.step - 1]! < 2 && ++this.good >= 14) { this.good = 0; this.step--; return true; }
    return false;
  }
  reset(): void { this.failed.fill(0); this.step = this.slow = this.good = this.sum = this.n = 0; }
  settings(base: Settings): Settings {
    const s = STEPS[this.step]!;
    return { dpr: base.dpr * s.dpr, density: base.density * s.density, particles: base.particles * s.particles, fine: base.fine && s.fine };
  }
}
