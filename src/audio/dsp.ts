/**
 * Petit atelier de synthèse, en calcul pur (aucun AudioContext) : chaque son est dessiné dans un tampon, une fois,
 * puis rejoué à volonté. C'est bien moins coûteux pour un téléphone que de rebâtir des graphes de nœuds à chaque coup d'épée,
 * et cela se teste sans navigateur.
 */
export const RATE = 32000;
export type Rng = () => number;

export function makeRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type FilterKind = 'lp' | 'bp' | 'hp';
export interface NoiseOpts {
  at?: number; dur: number; gain: number;
  type?: FilterKind; f0: number; f1?: number; q?: number;
  /** Montée en secondes, puis décroissance (1-p)^curve. */
  attack?: number; curve?: number;
  /** Modulation d'amplitude : battement d'une feuille, crissement d'une déchirure. */
  amRate?: number; amDepth?: number;
}
export interface GrainOpts {
  at?: number; dur: number; gain: number;
  /** Craquements par seconde. */
  density: number; fmin: number; fmax: number;
  shape?: 'decay' | 'swell' | 'flat';
  /** Durée d'un craquement, en ms. */
  ms?: number;
}
export interface ToneOpts {
  at?: number; dur: number; gain: number;
  f0: number; f1?: number; wave?: 'sine' | 'tri' | 'saw' | 'square';
  attack?: number; curve?: number; vibRate?: number; vibDepth?: number;
  /** Modulation de fréquence : rapport et indice. */
  fmRatio?: number; fmIndex?: number;
  /** Filtre passe-bas de la source, en Hz. */
  lp?: number;
}
export interface ModeOpts {
  at?: number; gain: number;
  /** Partiels [fréquence, durée de vie en s, gain]. */
  modes: readonly (readonly [number, number, number])[];
}

/** Une prise de son : on y superpose des couches, puis `finish()` rend le tampon prêt à jouer. */
export class Take {
  readonly data: Float32Array;
  readonly rnd: Rng;
  constructor(seconds: number, seed: number) {
    this.data = new Float32Array(Math.ceil(seconds * RATE));
    this.rnd = makeRng(seed);
  }
  /** Valeur au hasard autour de v, à ±part. */
  jit(v: number, part = 0.08): number { return v * (1 + (this.rnd() * 2 - 1) * part); }

  noise(o: NoiseOpts): this {
    const s0 = Math.floor((o.at ?? 0) * RATE), n = Math.floor(o.dur * RATE);
    const atk = Math.max(1, (o.attack ?? 0.002) * RATE), curve = o.curve ?? 2, k = 1 / (o.q ?? 0.9);
    const f1 = o.f1 ?? o.f0, ratio = f1 / o.f0, type = o.type ?? 'bp';
    let ic1 = 0, ic2 = 0, g = 0, a1 = 0, a2 = 0, a3 = 0;
    for (let i = 0; i < n && s0 + i < this.data.length; i++) {
      if ((i & 31) === 0) {
        const f = Math.min(RATE * 0.45, o.f0 * Math.pow(ratio, i / n));
        g = Math.tan((Math.PI * f) / RATE); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2;
      }
      const v0 = this.rnd() * 2 - 1, v3 = v0 - ic2;
      const v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
      ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
      const y = type === 'lp' ? v2 : type === 'bp' ? v1 * k : v0 - k * v1 - v2;
      let e = i < atk ? i / atk : Math.pow(1 - (i - atk) / Math.max(1, n - atk), curve);
      if (o.amRate) e *= 1 - (o.amDepth ?? 0.6) * (0.5 + 0.5 * Math.sin((2 * Math.PI * o.amRate * i) / RATE));
      this.data[s0 + i]! += y * e * o.gain;
    }
    return this;
  }

  /** Papier froissé : une pluie de petits craquements amortis, peu de forts, beaucoup de faibles. */
  grains(o: GrainOpts): this {
    const at = o.at ?? 0, count = Math.max(1, Math.round(o.density * o.dur)), ms = o.ms ?? 1.6;
    for (let c = 0; c < count; c++) {
      const p = this.rnd();
      const env = o.shape === 'flat' ? 1 : o.shape === 'swell' ? Math.sin(Math.PI * p) : (1 - p) * (1 - p);
      const amp = o.gain * env * (0.12 + Math.pow(this.rnd(), 3));
      const f = o.fmin * Math.pow(o.fmax / o.fmin, this.rnd()), w = (2 * Math.PI * f) / RATE;
      const life = (ms * (0.5 + this.rnd()) * RATE) / 1000, start = Math.floor((at + p * o.dur) * RATE), ph = this.rnd() * 6.28;
      for (let i = 0; i < life * 5 && start + i < this.data.length; i++) {
        this.data[start + i]! += (Math.sin(w * i + ph) * 0.7 + (this.rnd() - 0.5) * 0.6) * Math.exp(-i / life) * amp;
      }
    }
    return this;
  }

  tone(o: ToneOpts): this {
    const s0 = Math.floor((o.at ?? 0) * RATE), n = Math.floor(o.dur * RATE);
    const atk = Math.max(1, (o.attack ?? 0.003) * RATE), curve = o.curve ?? 2.5, ratio = (o.f1 ?? o.f0) / o.f0;
    const wave = o.wave ?? 'sine', lpA = o.lp ? 1 - Math.exp((-2 * Math.PI * o.lp) / RATE) : 1;
    let ph = 0, fph = 0, low = 0;
    for (let i = 0; i < n && s0 + i < this.data.length; i++) {
      let f = o.f0 * Math.pow(ratio, i / n);
      if (o.vibRate) f *= 1 + (o.vibDepth ?? 0.01) * Math.sin((2 * Math.PI * o.vibRate * i) / RATE) * Math.min(1, i / (0.15 * RATE));
      if (o.fmRatio) { fph += (2 * Math.PI * f * o.fmRatio) / RATE; }
      ph += f / RATE;
      const x = ph + (o.fmRatio ? ((o.fmIndex ?? 1) * Math.sin(fph)) / (2 * Math.PI) : 0), q = x - Math.floor(x);
      const v = wave === 'sine' ? Math.sin(2 * Math.PI * q) : wave === 'tri' ? 1 - 4 * Math.abs(q - 0.5) : wave === 'saw' ? 2 * q - 1 : q < 0.5 ? 0.8 : -0.8;
      low += lpA * (v - low);
      const e = i < atk ? i / atk : Math.pow(1 - (i - atk) / Math.max(1, n - atk), curve);
      this.data[s0 + i]! += low * e * o.gain;
    }
    return this;
  }

  /** Corps résonant (bois, cloche, métal) : somme de partiels amortis. */
  modes(o: ModeOpts): this {
    const s0 = Math.floor((o.at ?? 0) * RATE);
    for (const [f, life, g] of o.modes) {
      const w = (2 * Math.PI * Math.min(f, RATE * 0.46)) / RATE, tau = life * RATE, n = Math.min(this.data.length - s0, Math.floor(tau * 6));
      for (let i = 0; i < n; i++) this.data[s0 + i]! += Math.sin(w * i) * Math.exp(-i / tau) * g * o.gain * Math.min(1, i / 12);
    }
    return this;
  }

  /** Corde pincée (Karplus-Strong). `bright` 0..1. */
  pluck(at: number, f: number, dur: number, gain: number, bright = 0.5): this {
    // Le filtre de la boucle retarde un peu : sans cette correction, les notes aiguës sonnent trop bas.
    const period = RATE / f - (0.5 - bright * 0.4), len = Math.floor(period), frac = period - len, line = new Float32Array(len + 1);
    let lp = 0;
    for (let i = 0; i <= len; i++) { lp += (bright * 0.8 + 0.15) * ((this.rnd() * 2 - 1) - lp); line[i] = lp; }
    const s0 = Math.floor(at * RATE), n = Math.floor(dur * RATE), loss = Math.pow(0.001, 1 / (f * dur));
    let p = 0, prev = 0;
    for (let i = 0; i < n && s0 + i < this.data.length; i++) {
      const a = line[p]!, b = line[(p + 1) % (len + 1)]!;
      const y = a + (b - a) * (1 - frac);
      const damp = (y * (0.5 + bright * 0.4) + prev * (0.5 - bright * 0.4)) * loss;
      prev = y; line[p] = damp; p = (p + 1) % (len + 1);
      this.data[s0 + i]! += y * gain * Math.min(1, (n - i) / (0.04 * RATE));
    }
    return this;
  }

  /** Petite pièce : quelques échos courts, pour que rien ne sonne « dans le vide ». */
  room(amount: number, size = 1): this {
    const src = this.data.slice(), taps = [0.0113, 0.0191, 0.0297, 0.0431, 0.0617, 0.0873];
    taps.forEach((t, k) => {
      const d = Math.floor(t * size * RATE), g = amount * Math.pow(0.68, k) * (k % 2 ? -1 : 1);
      let low = 0;
      for (let i = d; i < this.data.length; i++) { low += 0.45 * (src[i - d]! - low); this.data[i]! += low * g; }
    });
    return this;
  }

  /** Retire la composante continue, arrondit les crêtes, cale le niveau et adoucit la fin. */
  finish(peak = 0.85): Float32Array<ArrayBuffer> {
    const d = this.data, n = d.length;
    let hp = 0, prev = 0, max = 1e-6;
    for (let i = 0; i < n; i++) { const x = d[i]!; hp = x - prev + 0.997 * hp; prev = x; d[i] = hp; max = Math.max(max, Math.abs(hp)); }
    const tail = Math.min(n, Math.max(Math.floor(0.012 * RATE), Math.floor(n * 0.18))), out = new Float32Array(n);
    for (let i = 0; i < n; i++) out[i] = (Math.tanh((d[i]! / max) * 1.35) / Math.tanh(1.35)) * peak * Math.min(1, (n - 1 - i) / tail);
    return out;
  }

  /** Boucle sans couture : la fin de la prise est fondue dans son début. */
  loop(crossfade: number, peak = 0.7): Float32Array<ArrayBuffer> {
    const x = Math.floor(crossfade * RATE), n = this.data.length - x, out = new Float32Array(n);
    let max = 1e-6;
    for (let i = 0; i < n; i++) {
      const p = i < x ? i / x : 1;
      out[i] = i < x ? this.data[i]! * Math.sin(p * Math.PI / 2) + this.data[n + i]! * Math.cos(p * Math.PI / 2) : this.data[i]!;
      max = Math.max(max, Math.abs(out[i]!));
    }
    for (let i = 0; i < n; i++) out[i] = (out[i]! / max) * peak;
    return out;
  }
}
