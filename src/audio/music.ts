/** Musique : fichiers enregistrés s'ils existent (deux lecteurs qui se relaient en fondu), sinon petit orchestre de secours. */
import { computed, effect, untracked } from '@preact/signals';
import { at } from '../base.ts';
import type { MusicId } from '../assets/catalog.ts';
import { settings } from '../ui/store.ts';
import { bake } from './bake.ts';
import { compose, type Instrument, type Note } from './compose.ts';
import { DeckPool, type Pair } from './decks.ts';
import type { Buses, Engine } from './engine.ts';
import { midiHz, nearestRef, VOICES } from './instruments.ts';

interface Track { fadeIn(s: number): void; stop(s: number): void }
/** Recouvrement entre la fin d'un passage et le début du suivant. */
const OVERLAP = 3;

class FileTrack implements Track {
  private readonly out: GainNode;
  private readonly bus: Buses;
  private readonly pair: Pair;
  private cur = 0;
  private readonly timer: number;
  private last = 0;
  constructor(bus: Buses, pair: Pair, url: string, loop: boolean, fail: () => void) {
    this.bus = bus; this.pair = pair;
    this.out = bus.ctx.createGain(); this.out.gain.value = 0; this.out.connect(bus.duck);
    pair.release = () => { this.end(); }; pair.until = Infinity;
    for (const d of loop ? pair.decks : pair.decks.slice(0, 1)) { d.load(url); d.g.connect(this.out); d.onfail = fail; }
    pair.decks[0].start(0);
    this.timer = window.setInterval(() => {
      const d = pair.decks[this.cur]!, { left } = d;
      if (!loop || left === null || left > OVERLAP) return;
      ramp(d.g, bus, 0, OVERLAP);
      this.last = window.setTimeout(() => { d.rest(); }, OVERLAP * 1000);
      this.cur = 1 - this.cur;
      pair.decks[this.cur]!.start(OVERLAP);
    }, 200);
  }
  fadeIn(s: number): void { ramp(this.out, this.bus, 1, s); }
  stop(s: number): void {
    if (!this.pair.release) return;
    ramp(this.out, this.bus, 0, s);
    window.clearInterval(this.timer);
    window.clearTimeout(this.last);
    this.pair.until = performance.now() + s * 1000 + 100;
    this.last = window.setTimeout(() => { this.end(); }, s * 1000 + 100);
  }
  private end(): void {
    window.clearInterval(this.timer); window.clearTimeout(this.last);
    for (const d of this.pair.decks) d.eject();
    this.pair.release = null; this.pair.until = 0;
    this.out.disconnect();
  }
}

const ramp = (g: GainNode, bus: Buses, to: number, s: number): void => {
  const t = bus.ctx.currentTime;
  g.gain.cancelScheduledValues(t);
  g.gain.setValueAtTime(g.gain.value, t);
  g.gain.linearRampToValueAtTime(to, t + Math.max(0.05, s));
};

class ScoreTrack implements Track {
  /** Notes de référence, gardées pour la session ; null tant que l'atelier y travaille. */
  private static readonly bank = new Map<string, AudioBuffer | null>();
  private readonly out: GainNode;
  private readonly bus: Buses;
  private readonly engine: Engine;
  private readonly id: MusicId;
  private readonly seed: number;
  private timer = 0;
  private section = 0;
  private notes: Note[] = [];
  private at = 0;
  /** Heure du premier temps de la section ; Infinity tant que ses notes ne sont pas prêtes. */
  private next = Infinity;
  private spb = 0.5;
  private beats = 0;
  constructor(engine: Engine, bus: Buses, id: MusicId) {
    this.engine = engine; this.bus = bus; this.id = id;
    this.seed = 1000 + [...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 100000;
    this.out = bus.ctx.createGain(); this.out.gain.value = 0; this.out.connect(bus.duck);
    void this.load().then(() => { this.next = bus.ctx.currentTime + 0.25; });
    this.timer = window.setInterval(() => { this.pump(); }, 110);
  }
  /** Section suivante. Ses notes encore inconnues sont fabriquées d'avance ; une note en retard est sautée. */
  private async load(): Promise<void> {
    const s = compose(this.id, this.seed, this.section++);
    this.notes = s.notes; this.at = 0; this.spb = 60 / s.bpm; this.beats = s.beats;
    await Promise.all(s.notes.map(async ({ inst, midi }) => {
      const ref = nearestRef(inst, midi), key = `${inst}${ref}`;
      if (ScoreTrack.bank.has(key)) return;
      ScoreTrack.bank.set(key, null);
      const sound = await bake({ k: 'note', inst, ref });
      if (sound) ScoreTrack.bank.set(key, this.engine.buffer(sound));
    }));
  }
  private pump(): void {
    const { ctx } = this.bus;
    if (ctx.state !== 'running' || this.next === Infinity) return;
    // Après une mise en veille, on repart proprement plutôt que de rattraper cent notes d'un coup.
    const behind = ctx.currentTime - (this.next + (this.notes[this.at]?.beat ?? 0) * this.spb);
    if (behind > 0.5) this.next += behind + 0.1;
    for (;;) {
      const n = this.notes[this.at];
      if (!n) { this.next += this.beats * this.spb; void this.load(); continue; }
      const t = this.next + n.beat * this.spb;
      if (t > ctx.currentTime + 0.4) return;
      this.at++;
      this.play(n, t);
    }
  }
  private sample(inst: Instrument, midi: number): { b: AudioBuffer; ref: number } | null {
    const ref = nearestRef(inst, midi), b = ScoreTrack.bank.get(`${inst}${ref}`);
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
  private pool: DeckPool | null = null;
  private track: Track | null = null;
  private wanted: MusicId | null = null;
  /** Morceau de `track`. */
  private playing: MusicId | null = null;
  private soon = 0;
  constructor(engine: Engine) {
    this.engine = engine;
    const heard = computed(() => settings.music.value > 0);
    engine.whenReady((bus) => {
      this.pool = new DeckPool(bus.ctx);
      // Volume à zéro : la piste est rendue et plus rien ne se télécharge.
      effect(() => { const on = heard.value; untracked(() => { if (on) this.arrive(2.5); else this.hush(0.3); }); });
    });
    engine.onGesture(() => { this.pool?.gesture(); });
  }

  get current(): MusicId | null { return this.wanted; }

  play(id: MusicId, fade = 2.5): void {
    if (this.wanted === id) return;
    this.wanted = id;
    this.arrive(fade);
  }
  stop(fade = 2): void { this.wanted = null; this.hush(fade); }

  private hush(fade: number): void { window.clearTimeout(this.soon); this.track?.stop(fade); this.track = this.playing = null; }
  /** Le premier geste ouvre souvent un autre écran, qui a sa propre musique : un instant de patience évite de télécharger la première pour rien. */
  private arrive(fade: number): void { window.clearTimeout(this.soon); this.soon = window.setTimeout(() => { this.begin(fade); }, 300); }
  private begin(fade: number): void {
    const id = this.wanted, bus = this.engine.current;
    if (!id || id === this.playing || !bus || !this.pool || settings.music.peek() <= 0) return;
    this.hush(fade);
    // Fichier absent, hors ligne ou coupure en cours de lecture : l'orchestre de secours prend la suite, pour ce morceau seulement.
    const track = new FileTrack(bus, this.pool.take(), at(`assets/music/${id}.mp3`), id !== 'victory' && id !== 'defeat', () => {
      if (this.track !== track) return;
      track.stop(0);
      this.track = new ScoreTrack(this.engine, bus, id);
      this.track.fadeIn(1);
    });
    this.track = track; this.playing = id;
    track.fadeIn(fade);
  }
}
