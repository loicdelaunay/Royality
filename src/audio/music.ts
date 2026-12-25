/** Musique : fichiers enregistrés s'ils existent (deux lecteurs qui se relaient en fondu), sinon petit orchestre de secours. */
import type { MusicId } from '../assets/catalog.ts';
import { compose, type Instrument, type Note } from './compose.ts';
import type { Buses, Engine } from './engine.ts';
import { midiHz, nearestRef, renderNote, VOICES } from './instruments.ts';

interface Track { fadeIn(s: number): void; stop(s: number): void }
/** Recouvrement entre la fin d'un passage et le début du suivant. */
const OVERLAP = 3;

class FileTrack implements Track {
  private readonly out: GainNode;
  private readonly bus: Buses;
  private readonly decks: { el: HTMLAudioElement; g: GainNode; live: boolean }[];
  private cur = 0;
  private timer = 0;
  private readonly onHide = (): void => {
    for (const d of this.decks) if (d.live) { if (document.hidden) d.el.pause(); else void d.el.play().catch(() => undefined); }
  };
  constructor(bus: Buses, url: string, loop: boolean) {
    this.bus = bus;
    this.out = bus.ctx.createGain(); this.out.gain.value = 0; this.out.connect(bus.duck);
    this.decks = [0, 1].map(() => {
      const el = new Audio(url), g = bus.ctx.createGain();
      el.preload = 'auto';
      bus.ctx.createMediaElementSource(el).connect(g); g.connect(this.out);
      return { el, g, live: false };
    });
    this.start(0, 0);
    document.addEventListener('visibilitychange', this.onHide);
    this.timer = window.setInterval(() => {
      const d = this.decks[this.cur]!;
      if (!loop || !Number.isFinite(d.el.duration) || d.el.currentTime < d.el.duration - OVERLAP) return;
      ramp(d.g, bus, 0, OVERLAP);
      window.setTimeout(() => { d.live = false; d.el.pause(); }, OVERLAP * 1000);
      this.cur = 1 - this.cur;
      this.start(this.cur, OVERLAP);
    }, 200);
  }
  private start(i: number, fade: number): void {
    const d = this.decks[i]!, t = this.bus.ctx.currentTime;
    d.live = true; d.el.currentTime = 0;
    d.g.gain.cancelScheduledValues(t);
    d.g.gain.setValueAtTime(fade > 0 ? 0 : 1, t);
    if (fade > 0) d.g.gain.linearRampToValueAtTime(1, t + fade * 0.7);
    void d.el.play().catch(() => undefined);
  }
  fadeIn(s: number): void { ramp(this.out, this.bus, 1, s); }
  stop(s: number): void {
    ramp(this.out, this.bus, 0, s);
    window.clearInterval(this.timer);
    document.removeEventListener('visibilitychange', this.onHide);
    window.setTimeout(() => {
      for (const d of this.decks) { d.live = false; d.el.pause(); d.el.removeAttribute('src'); d.el.load(); }
      this.out.disconnect();
    }, s * 1000 + 100);
  }
}

const ramp = (g: GainNode, bus: Buses, to: number, s: number): void => {
  const t = bus.ctx.currentTime;
  g.gain.cancelScheduledValues(t);
  g.gain.setValueAtTime(g.gain.value, t);
  g.gain.linearRampToValueAtTime(to, t + Math.max(0.05, s));
};

class ScoreTrack implements Track {
  private static readonly bank = new Map<string, AudioBuffer>();
  private readonly out: GainNode;
  private readonly bus: Buses;
  private readonly engine: Engine;
  private readonly id: MusicId;
  private readonly seed: number;
  private timer = 0;
  private section = 0;
  private notes: Note[] = [];
  private at = 0;
  private next: number;
  private spb = 0.5;
  private beats = 0;
  constructor(engine: Engine, bus: Buses, id: MusicId) {
    this.engine = engine; this.bus = bus; this.id = id;
    this.seed = 1000 + [...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 100000;
    this.out = bus.ctx.createGain(); this.out.gain.value = 0; this.out.connect(bus.duck);
    this.next = bus.ctx.currentTime + 0.25;
    this.load();
    this.timer = window.setInterval(() => { this.pump(); }, 110);
  }
  private load(): void {
    const s = compose(this.id, this.seed, this.section++);
    this.notes = s.notes; this.at = 0; this.spb = 60 / s.bpm; this.beats = s.beats;
  }
  private pump(): void {
    const { ctx } = this.bus;
    if (ctx.state !== 'running') return;
    // Après une mise en veille, on repart proprement plutôt que de rattraper cent notes d'un coup.
    const behind = ctx.currentTime - (this.next + (this.notes[this.at]?.beat ?? 0) * this.spb);
    if (behind > 0.5) this.next += behind + 0.1;
    for (;;) {
      const n = this.notes[this.at];
      if (!n) { this.next += this.beats * this.spb; this.load(); continue; }
      const t = this.next + n.beat * this.spb;
      if (t > ctx.currentTime + 0.4) return;
      this.at++;
      this.play(n, t);
    }
  }
  private sample(inst: Instrument, midi: number): { b: AudioBuffer; ref: number } | null {
    const ref = nearestRef(inst, midi), key = `${inst}${ref}`;
    let b = ScoreTrack.bank.get(key) ?? null;
    if (!b) { b = this.engine.buffer(renderNote(inst, ref)); if (b) ScoreTrack.bank.set(key, b); }
    return b ? { b, ref } : null;
  }
  private play(n: Note, t: number): void {
    const s = this.sample(n.inst, n.midi);
    if (!s) return;
    const { ctx } = this.bus, v = VOICES[n.inst], src = ctx.createBufferSource(), g = ctx.createGain(), at = Math.max(t, ctx.currentTime);
    src.buffer = s.b; src.playbackRate.value = midiHz(n.midi) / midiHz(s.ref);
    const level = n.vel * v.gain, end = at + (v.sustained ? n.dur * this.spb : v.dur);
    g.gain.setValueAtTime(level, at);
    if (v.sustained) { g.gain.setValueAtTime(level, end); g.gain.setTargetAtTime(0, end, 0.09); }
    src.connect(g); g.connect(this.out);
    src.start(at); src.stop(end + (v.sustained ? 0.5 : 0.1));
  }
  fadeIn(s: number): void { ramp(this.out, this.bus, 2, s); }
  stop(s: number): void {
    ramp(this.out, this.bus, 0, s);
    window.setTimeout(() => { window.clearInterval(this.timer); this.out.disconnect(); }, s * 1000 + 700);
  }
}

export class MusicPlayer {
  private readonly engine: Engine;
  private readonly files = new Map<MusicId, Promise<boolean>>();
  private track: Track | null = null;
  private wanted: MusicId | null = null;
  constructor(engine: Engine) { this.engine = engine; }

  get current(): MusicId | null { return this.wanted; }

  /** Un serveur de développement répond la page d'accueil aux chemins inconnus : on exige donc un vrai type audio. */
  private exists(id: MusicId): Promise<boolean> {
    let p = this.files.get(id);
    if (!p) {
      p = fetch(`/assets/music/${id}.mp3`, { method: 'HEAD' })
        .then((r) => r.ok && /audio|mpeg|octet-stream/.test(r.headers.get('content-type') ?? ''), () => false);
      this.files.set(id, p);
    }
    return p;
  }
  play(id: MusicId, fade = 2.5): void {
    if (this.wanted === id) return;
    this.wanted = id;
    this.engine.whenReady((bus) => {
      if (this.wanted !== id) return;
      void this.exists(id).then((file) => {
        if (this.wanted !== id) return;
        this.track?.stop(fade);
        this.track = file ? new FileTrack(bus, `/assets/music/${id}.mp3`, id !== 'victory' && id !== 'defeat') : new ScoreTrack(this.engine, bus, id);
        this.track.fadeIn(fade);
      });
    });
  }
  stop(fade = 2): void { this.wanted = null; this.track?.stop(fade); this.track = null; }
}
