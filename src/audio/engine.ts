/** Contexte audio unique, bus de volume et compresseur. Rien n'est créé avant le premier geste du joueur. */
import { effect, untracked } from '@preact/signals';
import { settings } from '../ui/store.ts';
import { RATE } from './dsp.ts';

/** L'oreille est logarithmique : un curseur à 50 % doit sembler « moitié moins fort ». */
const curve = (v: number): number => v * v;

export interface Buses { ctx: AudioContext; music: GainNode; duck: GainNode; sfx: GainNode; voice: GainNode }

export class Engine {
  private buses: Buses | null = null;
  private readonly ready = new Set<(b: Buses) => void>();
  private readonly gestures: (() => void)[] = [];
  private installed = false;

  /** Écoute les gestes : les navigateurs (et surtout iOS) n'autorisent le son qu'à partir de là, et le recoupent parfois. */
  install(): void {
    if (this.installed || typeof window === 'undefined') return;
    this.installed = true;
    const poke = (): void => { this.unlock(); };
    for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown']) window.addEventListener(e, poke, { passive: true, capture: true });
    document.addEventListener('visibilitychange', () => {
      const ctx = this.buses?.ctx;
      if (!ctx) return;
      if (document.hidden) void ctx.suspend().catch(() => undefined);
      else void ctx.resume().catch(() => undefined);
    });
  }

  unlock(): void {
    if (!this.buses) this.create();
    const ctx = this.buses?.ctx;
    if (ctx && ctx.state !== 'running' && !document.hidden) void ctx.resume().catch(() => undefined);
    for (const cb of this.gestures) cb();
  }
  /** Appelle `cb` à chaque geste, pendant le geste lui-même. */
  onGesture(cb: () => void): void { this.gestures.push(cb); }

  private create(): void {
    if (typeof AudioContext === 'undefined') return;
    let ctx: AudioContext;
    try { ctx = new AudioContext({ latencyHint: 'interactive' }); } catch { return; }
    const out = ctx.createDynamicsCompressor();
    out.threshold.value = -14; out.knee.value = 14; out.ratio.value = 5; out.attack.value = 0.004; out.release.value = 0.18;
    out.connect(ctx.destination);
    const gain = (to: AudioNode): GainNode => { const g = ctx.createGain(); g.connect(to); return g; };
    const music = gain(out), duck = gain(music), sfx = gain(out), voice = gain(out);
    const b: Buses = { ctx, music, duck, sfx, voice };
    this.buses = b;
    const follow = (node: GainNode, read: () => number, scale: number): void => {
      effect(() => { node.gain.setTargetAtTime(curve(read()) * scale, ctx.currentTime, 0.05); });
    };
    follow(music, () => settings.music.value, 0.8);
    follow(sfx, () => settings.sfx.value, 0.9);
    follow(voice, () => settings.voice.value, 1.1);
    for (const cb of this.ready) cb(b);
    this.ready.clear();
  }

  get current(): Buses | null { return this.buses; }
  /** Appelle `cb` dès que le son est permis (tout de suite s'il l'est déjà). */
  whenReady(cb: (b: Buses) => void): void { if (this.buses) cb(this.buses); else this.ready.add(cb); }
  /** Pareil, mais attend aussi que ce volume ne soit plus à zéro : rien n'est fabriqué pour qui a coupé le son. */
  whenHeard(volume: 'music' | 'sfx' | 'voice', cb: (b: Buses) => void): void {
    this.whenReady((bus) => {
      let done = false;
      effect(() => { if (done || settings[volume].value <= 0) return; done = true; untracked(() => { cb(bus); }); });
    });
  }

  buffer(data: Float32Array<ArrayBuffer>): AudioBuffer | null {
    if (!this.buses) return null;
    const b = this.buses.ctx.createBuffer(1, data.length, RATE);
    b.copyToChannel(data, 0);
    return b;
  }

  /** Baisse musique (et un peu les effets) pendant une réplique. */
  duckMusic(on: boolean): void {
    const b = this.buses;
    if (b) b.duck.gain.setTargetAtTime(on ? 0.3 : 1, b.ctx.currentTime, on ? 0.12 : 0.6);
  }
}
