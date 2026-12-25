/**
 * Lecteurs <audio> de la musique, créés une fois pour toutes. iOS n'autorise la lecture qu'élément par élément, et seulement
 * si un geste l'a lancée : on les débloque donc tous aux premiers gestes, puis on ne change plus que leur source.
 */

/** Un dixième de seconde de silence (WAV mono 8 kHz, 16 bits) : de quoi débloquer un lecteur qui n'a encore rien à jouer. */
function silence(): string {
  const n = 1600, v = new DataView(new ArrayBuffer(44 + n)), text = (at: number, s: string): void => { for (let i = 0; i < s.length; i++) v.setUint8(at + i, s.charCodeAt(i)); };
  text(0, 'RIFF'); v.setUint32(4, 36 + n, true); text(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 16000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); text(36, 'data'); v.setUint32(40, n, true);
  return `data:audio/wav;base64,${btoa(String.fromCharCode(...new Uint8Array(v.buffer)))}`;
}

export class Deck {
  readonly g: GainNode;
  /** Doit être en train de jouer. */
  live = false;
  /** Le fichier manque, ou le réseau a lâché pendant la lecture. */
  onfail: (() => void) | null = null;
  private readonly el = new Audio();
  private readonly ctx: AudioContext;
  private unlocked = false;
  constructor(ctx: AudioContext) {
    this.ctx = ctx;
    this.g = ctx.createGain(); this.g.gain.value = 0;
    this.el.preload = 'auto';
    ctx.createMediaElementSource(this.el).connect(this.g);
    this.el.addEventListener('error', () => { if (this.live) this.onfail?.(); });
  }
  load(url: string): void { this.el.src = url; }
  /** Depuis le début, en fondu ou d'un coup. */
  start(fade: number): void {
    const t = this.ctx.currentTime, { gain } = this.g;
    if (this.el.error) this.el.load(); // une erreur passée ferait échouer en silence
    this.el.currentTime = 0;
    gain.cancelScheduledValues(t);
    gain.setValueAtTime(fade > 0 ? 0 : 1, t);
    if (fade > 0) gain.linearRampToValueAtTime(1, t + fade * 0.7);
    this.live = true;
    if (!document.hidden) this.play();
  }
  private play(): void {
    this.el.play().then(() => { this.unlocked = true; if (!this.live) this.el.pause(); }, () => undefined); // refusé : on réessaiera au prochain geste
  }
  rest(): void {
    this.live = false;
    this.el.pause();
    this.g.gain.cancelScheduledValues(0); this.g.gain.value = 0;
  }
  eject(): void { this.rest(); this.onfail = null; this.g.disconnect(); this.el.removeAttribute('src'); this.el.load(); }
  hold(): void { if (this.live) this.el.pause(); }
  /** Dans un geste, ou au retour sur la page : relance ce qui devrait jouer. */
  resume(): void { if (this.live && this.el.paused && !this.el.ended && !document.hidden) this.play(); }
  /** Dans un geste. */
  unlock(): void {
    if (this.live || this.unlocked) return;
    if (!this.el.src) this.el.src = SILENCE;
    this.play();
  }
  /** Secondes restantes, ou null si la durée n'est pas encore connue. */
  get left(): number | null { return Number.isFinite(this.el.duration) ? this.el.duration - this.el.currentTime : null; }
}
const SILENCE = typeof btoa === 'undefined' ? '' : silence();

/** Les deux lecteurs d'une piste : ils se relaient en fondu pour boucler. */
export interface Pair {
  readonly decks: readonly [Deck, Deck];
  /** Rend les lecteurs sur-le-champ ; null s'ils sont libres. */
  release: (() => void) | null;
  /** Heure à laquelle le fondu de sortie s'achève. */
  until: number;
}

/** Deux pistes au plus se croisent : la nouvelle, et la précédente qui s'éteint. */
export class DeckPool {
  private readonly pairs: readonly Pair[];
  constructor(ctx: AudioContext) {
    this.pairs = [0, 1].map((): Pair => ({ decks: [new Deck(ctx), new Deck(ctx)], release: null, until: 0 }));
    document.addEventListener('visibilitychange', () => { this.each((d) => { if (document.hidden) d.hold(); else d.resume(); }); });
  }
  private each(f: (d: Deck) => void): void { for (const p of this.pairs) for (const d of p.decks) f(d); }
  gesture(): void { this.each((d) => { d.resume(); d.unlock(); }); }
  /** Une paire libre, sinon celle qui allait se taire la première. */
  take(): Pair {
    const p = this.pairs.find((q) => !q.release) ?? this.pairs.reduce((a, b) => (b.until < a.until ? b : a));
    p.release?.();
    return p;
  }
}
