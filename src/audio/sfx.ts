/** Lecture des effets : tampons fabriqués à la demande, voix limitées, panoramique. */
import type { BiomeId } from '../sim/types.ts';
import { settings } from '../ui/store.ts';
import { bake } from './bake.ts';
import type { Buses, Engine } from './engine.ts';
import { SfxGate } from './gates.ts';
import { RECIPES, SFX_NAMES, type Recipe, type SfxName } from './recipes.ts';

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

/** Un son pas encore fabriqué peut arriver avec ce retard, en ms ; plus tard, il ne correspondrait plus à rien. Une fanfare, si. */
const lateMs = (prio: number): number => (prio >= 5 ? 1500 : 250);
const coarse = (): boolean => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

export class SfxPlayer {
  private readonly engine: Engine;
  private readonly gate = new SfxGate(coarse() ? 14 : 24);
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly making = new Map<string, Promise<AudioBuffer | null>>();
  private readonly turn = new Map<SfxName, number>();
  private readonly playing = new Map<number, GainNode>();
  private ambience: { stop: () => void } | null = null;

  constructor(engine: Engine) {
    this.engine = engine;
    engine.whenHeard('sfx', () => { void this.prewarm(); });
  }

  /** Fabrique les tampons un à un, les plus utiles d'abord ; un son demandé entre-temps passe devant. */
  private async prewarm(): Promise<void> {
    const jobs = SFX_NAMES.flatMap((name) => Array.from({ length: RECIPES[name].n }, (_, v) => ({ name, v, prio: RECIPES[name].prio })))
      .sort((a, b) => a.v - b.v || b.prio - a.prio);
    for (const j of jobs) await this.make(j.name, j.v);
  }
  private make(name: SfxName, v: number, urgent = false): Promise<AudioBuffer | null> {
    const key = `${name}#${v}`;
    let p = this.making.get(key);
    if (!p) {
      p = bake({ k: 'sfx', name, v }, urgent).then((sound) => {
        const b = sound && this.engine.buffer(sound);
        if (b) this.buffers.set(key, b);
        return b;
      });
      this.making.set(key, p);
    }
    return p;
  }

  play(name: SfxName, o: SfxOptions = {}): boolean {
    const bus = this.engine.current;
    if (!bus || bus.ctx.state !== 'running' || (o.gain ?? 1) < 0.02 || settings.sfx.peek() <= 0) return false;
    const rec: Recipe = RECIPES[name], now = performance.now(), delay = o.delay ?? 0;
    const pass = this.gate.ask(name, rec.prio, rec.gap, (rec.dur + delay) * 1000, now);
    if (!pass.ok) return false;
    if (pass.cut !== null) { const g = this.playing.get(pass.cut); if (g) g.gain.setTargetAtTime(0, bus.ctx.currentTime, 0.015); }
    // Les variantes tournent sans se répéter deux fois de suite.
    const v = ((this.turn.get(name) ?? Math.floor(Math.random() * rec.n)) + 1 + (rec.n > 2 ? Math.floor(Math.random() * (rec.n - 1)) : 0)) % rec.n;
    this.turn.set(name, v);
    const buffer = this.buffers.get(`${name}#${v}`);
    if (buffer) this.start(bus, buffer, rec, o, pass.id);
    else void this.make(name, v, true).then((b) => { if (b && performance.now() - now < lateMs(rec.prio)) this.start(bus, b, rec, o, pass.id); });
    return true;
  }
  private start(bus: Buses, buffer: AudioBuffer, rec: Recipe, o: SfxOptions, id: number): void {
    const src = bus.ctx.createBufferSource(), g = bus.ctx.createGain(), at = bus.ctx.currentTime + (o.delay ?? 0);
    src.buffer = buffer;
    const spread = rec.prio >= 4 ? 0.02 : 0.07;
    src.playbackRate.value = (o.rate ?? 1) * (1 + (Math.random() * 2 - 1) * spread);
    g.gain.value = rec.vol * (o.gain ?? 1);
    src.connect(g);
    if (o.pan) { const p = bus.ctx.createStereoPanner(); p.pan.value = o.pan; g.connect(p); p.connect(bus.sfx); } else g.connect(bus.sfx);
    this.playing.set(id, g);
    src.onended = () => { this.playing.delete(id); };
    src.start(at);
  }

  startAmbience(biome: BiomeId): void {
    this.stopAmbience();
    let dead = false, stop = (): void => undefined;
    this.ambience = { stop: () => { dead = true; stop(); } };
    // Le plus long de tous les sons : il ne se fabrique qu'après les premiers utiles, et seulement s'il sera entendu.
    this.engine.whenHeard('sfx', (bus) => {
      setTimeout(() => { if (!dead) void bake({ k: 'ambience', biome }).then((sound) => {
        const buffer = dead || !sound ? null : this.engine.buffer(sound);
        if (!buffer) return;
        const src = bus.ctx.createBufferSource(), g = bus.ctx.createGain();
        src.buffer = buffer; src.loop = true;
        g.gain.setValueAtTime(0, bus.ctx.currentTime);
        g.gain.linearRampToValueAtTime(0.16, bus.ctx.currentTime + 4);
        src.connect(g); g.connect(bus.sfx); src.start();
        stop = () => { g.gain.setTargetAtTime(0, bus.ctx.currentTime, 0.4); src.stop(bus.ctx.currentTime + 2); };
      }); }, 1500);
    });
  }
  stopAmbience(): void { this.ambience?.stop(); this.ambience = null; }
}
