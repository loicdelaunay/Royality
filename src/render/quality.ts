/** Niveaux de détail, résolution, et réglage automatique qui baisse l'un ou l'autre quand la machine peine. */
export type Quality = 'low' | 'medium' | 'high' | 'auto';
export type Level = Exclude<Quality, 'auto'>;
export interface Settings { dpr: number; density: number; particles: number; fine: boolean }

export const LEVELS: Record<Level, Settings> = {
  low: { dpr: 1.25, density: 0.5, particles: 0.45, fine: false },
  medium: { dpr: 1.5, density: 0.8, particles: 0.75, fine: true },
  high: { dpr: 2, density: 1, particles: 1, fine: true },
};
const STEPS: readonly Settings[] = [
  { dpr: 1, density: 1, particles: 1, fine: true }, { dpr: 0.8, density: 0.85, particles: 0.8, fine: true },
  { dpr: 0.66, density: 0.7, particles: 0.6, fine: false }, { dpr: 0.52, density: 0.5, particles: 0.45, fine: false }, { dpr: 0.4, density: 0.35, particles: 0.3, fine: false },
];

/** Écran aux pixels fins : trop peu de points s'y voit tout de suite, à côté d'une interface nette. */
const dense = (): boolean => typeof devicePixelRatio === 'number' && devicePixelRatio >= 2;
/** Points par pixel d'écran, une fois le niveau et le palier choisis. */
export const pixelRatio = (wanted: number): number => Math.max(dense() ? 0.75 : 0.5, Math.min(globalThis.devicePixelRatio || 1, wanted));
/** Résolution choisie à la main : part des points de l'écran, 1 = tous. */
export const fixedRatio = (share: number): number => Math.max(0.5, (globalThis.devicePixelRatio || 1) * Math.max(0.5, Math.min(1, share)));
export const smoothEdges = (level: Level): boolean => level !== 'low' || dense();

/** Un iPhone annonce peu de cœurs quel que soit son âge : sur un téléphone, seule une petite mémoire est un aveu. */
export function guessLevel(): Level {
  if (typeof matchMedia === 'undefined') return 'medium';
  if (matchMedia('(pointer: coarse)').matches) return ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4) <= 2 ? 'low' : 'medium';
  return (navigator.hardwareConcurrency || 4) <= 2 ? 'medium' : 'high';
}

/** Les deux réglages du joueur sont indépendants : `quality` pour les détails, `autoRes` pour la résolution (`resolution` si elle est fixe). */
export interface Choice { quality: Quality; autoRes: boolean; resolution: number }
export interface Applied { ratio: number; density: number; particles: number; fine: boolean }
/** Rien à surveiller quand le joueur a tout fixé lui-même. */
export const adapts = (c: Choice): boolean => c.quality === 'auto' || c.autoRes;
/** Ce qu'il faut afficher : le réglage automatique ne touche qu'à ce que le joueur lui a laissé. */
export function resolve(level: Level, g: Governor, c: Choice): Applied {
  const base = LEVELS[level], now = g.settings(base), { density, particles, fine } = c.quality === 'auto' ? now : base;
  return { ratio: c.autoRes ? pixelRatio(now.dpr) : fixedRatio(c.resolution), density, particles, fine };
}

/** Durée d'image visée, et durée sous laquelle on tente de remonter, en ms. */
const SLOW = 23, SMOOTH = 17.6;
/**
 * Surveille la durée des images. Descend vite, remonte rarement, et pas vers un palier qui a échoué deux fois.
 * Toute descente est un essai : si la cadence n'y gagne rien, c'est l'écran qui la limite (économie d'énergie, moniteur à
 * 30 Hz) ou le processeur, et l'image retrouve sa finesse.
 */
export class Governor {
  step = 0;
  private sum = 0;
  private n = 0;
  private slow = 0;
  private good = 0;
  private readonly failed = new Uint8Array(STEPS.length);
  /** Essai en cours : palier et cadence de départ, relevés faits depuis la dernière descente. */
  private trial: { step: number; ms: number; seen: number } | null = null;
  /** Relevés à ignorer : les premières secondes d'une partie sont saccadées sur toute machine. */
  private settle = 2;
  /** Cadence que baisser la finesse n'améliore pas ; 0 = inconnue. */
  private wall = 0;
  /** Rend true si le palier vient de changer. */
  tick(ms: number): boolean {
    if (ms > 400) { this.sum = this.n = 0; return false; }    // onglet revenu, chargement
    this.sum += ms; this.n++;
    if (this.sum < 1200) return false;
    const avg = this.sum / this.n, from = this.step;
    this.sum = this.n = 0;
    if (this.settle > 0) { this.settle--; return false; }
    if (this.trial) this.judge(this.trial, avg); else this.watch(avg);
    return this.step !== from;
  }
  private watch(avg: number): void {
    if (avg < this.wall * 0.8) this.wall = 0;
    if (avg > Math.max(SLOW, this.wall * 1.15)) {
      this.good = 0;
      if (++this.slow < 2 || this.step >= STEPS.length - 1) return;
      this.slow = 0;
      this.trial = { step: this.step, ms: avg, seen: 0 };
      this.step++;
      return;
    }
    this.slow = 0;
    if (avg < Math.max(SMOOTH, this.wall * 1.05) && this.step > 0 && this.failed[this.step - 1]! < 2 && ++this.good >= 14) { this.good = 0; this.step--; }
  }
  private judge(t: { step: number; ms: number; seen: number }, avg: number): void {
    if (avg < t.ms * 0.9) {
      for (let s = t.step; s < this.step; s++) this.failed[s] = this.failed[s]! + 1;
      this.trial = null;
      return;
    }
    // Le premier relevé porte le coût du changement lui-même : on ne conclut pas à l'échec sur lui.
    if (++t.seen < 2) return;
    // Un écran à 60 Hz n'affiche que 60, 30 ou 20 images par seconde : un palier de plus peut suffire à passer la marche.
    if (this.step - t.step < 2 && this.step < STEPS.length - 1) { this.step++; t.seen = 0; return; }
    this.step = t.step; this.wall = t.ms; this.trial = null;
  }
  reset(): void { this.failed.fill(0); this.trial = null; this.settle = 2; this.step = this.slow = this.good = this.sum = this.n = this.wall = 0; }
  settings(base: Settings): Settings {
    const s = STEPS[this.step]!;
    return { dpr: base.dpr * s.dpr, density: base.density * s.density, particles: base.particles * s.particles, fine: base.fine && s.fine };
  }
}
