/** Lecture des effets : tampons fabriqués à la demande, voix limitées, panoramique. */
import type { BiomeId } from '../sim/types.ts';
import { renderAmbience } from './ambience.ts';
import type { Engine } from './engine.ts';
import { SfxGate } from './gates.ts';
import { RECIPES, renderSfx, SFX_NAMES, type Recipe, type SfxName } from './recipes.ts';

export interface SfxOptions {
  /** 0..1, multiplie le volume de mixage. */
  gain?: number;
  /** -1 gauche .. 1 droite. */
  pan?: number;
  /** Vitesse de lecture (hauteur). */
  rate?: number;
  /** Retard en secondes. */
  delay?: number;
}

const coarse = (): boolean => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

export class SfxPlayer {
  private readonly engine: Engine;
  private readonly gate = new SfxGate(coarse() ? 14 : 24);
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly turn = new Map<SfxName, number>();
  private readonly playing = new Map<number, GainNode>();
  private ambience: { stop: () => void } | null = null;

  constructor(engine: Engine) {
    this.engine = engine;
    engine.whenReady(() => { this.prewarm(); });
  }

  /** Fabrique les tampons petit à petit, les plus utiles d'abord, sans jamais bloquer une image. */
  private prewarm(): void {
    const jobs = SFX_NAMES.flatMap((name) => Array.from({ length: RECIPES[name].n }, (_, v) => ({ name, v, prio: RECIPES[name].prio })))
      .sort((a, b) => a.v - b.v || b.prio - a.prio);
    const step = (): void => {
      const t0 = performance.now();
      while (jobs.length && performance.now() - t0 < 6) { const j = jobs.shift()!; this.get(j.name, j.v); }
      if (jobs.length) setTimeout(step, 40);
    };
    setTimeout(step, 200);
  }
  private get(name: SfxName, v: number): AudioBuffer | null {
    const key = `${name}#${v}`;
    let b = this.buffers.get(key) ?? null;
    if (!b) { b = this.engine.buffer(renderSfx(name, v)); if (b) this.buffers.set(key, b); }
    return b;
  }

  play(name: SfxName, o: SfxOptions = {}): boolean {
    const bus = this.engine.current;
    if (!bus || bus.ctx.state !== 'running' || (o.gain ?? 1) < 0.02) return false;
    const rec: Recipe = RECIPES[name], now = performance.now(), delay = o.delay ?? 0;
    const pass = this.gate.ask(name, rec.prio, rec.gap, (rec.dur + delay) * 1000, now);
    if (!pass.ok) return false;
    if (pass.cut !== null) { const g = this.playing.get(pass.cut); if (g) g.gain.setTargetAtTime(0, bus.ctx.currentTime, 0.015); }
    // Les variantes tournent sans se répéter deux fois de suite.
    const v = ((this.turn.get(name) ?? Math.floor(Math.random() * rec.n)) + 1 + (rec.n > 2 ? Math.floor(Math.random() * (rec.n - 1)) : 0)) % rec.n;
    this.turn.set(name, v);
    const buffer = this.get(name, v);
    if (!buffer) return false;
    const src = bus.ctx.createBufferSource(), g = bus.ctx.createGain(), at = bus.ctx.currentTime + delay;
    src.buffer = buffer;
    const spread = rec.prio >= 4 ? 0.02 : 0.07;
    src.playbackRate.value = (o.rate ?? 1) * (1 + (Math.random() * 2 - 1) * spread);
    g.gain.value = rec.vol * (o.gain ?? 1);
    src.connect(g);
    if (o.pan) { const p = bus.ctx.createStereoPanner(); p.pan.value = o.pan; g.connect(p); p.connect(bus.sfx); } else g.connect(bus.sfx);
    const id = pass.id;
    this.playing.set(id, g);
    src.onended = () => { this.playing.delete(id); };
    src.start(at);
    return true;
  }

  startAmbience(biome: BiomeId): void {
    this.stopAmbience();
    let dead = false, stop = (): void => undefined;
    this.ambience = { stop: () => { dead = true; stop(); } };
    this.engine.whenReady((bus) => {
      // Laisse passer les sons utiles d'abord : ce tampon est le plus long de tous.
      setTimeout(() => {
        if (dead) return;
        const buffer = this.engine.buffer(renderAmbience(biome));
        if (!buffer) return;
        const src = bus.ctx.createBufferSource(), g = bus.ctx.createGain();
        src.buffer = buffer; src.loop = true;
        g.gain.setValueAtTime(0, bus.ctx.currentTime);
        g.gain.linearRampToValueAtTime(0.16, bus.ctx.currentTime + 4);
        src.connect(g); g.connect(bus.sfx); src.start();
        stop = () => { g.gain.setTargetAtTime(0, bus.ctx.currentTime, 0.4); src.stop(bus.ctx.currentTime + 2); };
      }, 1500);
    });
  }
  stopAmbience(): void { this.ambience?.stop(); this.ambience = null; }
}
