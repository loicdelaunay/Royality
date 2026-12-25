/** Voix enregistrées des conseillers. Sans fichier, rien ne se passe : le texte et le jingle suffisent. */
import type { RaceId } from '../sim/types.ts';
import { lang } from '../i18n/index.ts';
import type { AdvisorKey } from '../i18n/content/advisors.ts';
import { settings } from '../ui/store.ts';
import type { Engine } from './engine.ts';
import { VoiceGate, type VoiceRank } from './gates.ts';

/** /assets/voice/index.json, écrit par tools/assets/voices.ts : nombre de variantes enregistrées par race et par clé. */
export interface VoiceIndex { version: 1; lang: 'fr' | 'en'; lines: Partial<Record<RaceId, Partial<Record<string, number>>>> }

const RANK: Partial<Record<AdvisorKey, VoiceRank>> = { palaceAttacked: 1, victory: 2, defeat: 2 };
const isIndex = (v: unknown): v is VoiceIndex => v !== null && typeof v === 'object' && (v as VoiceIndex).version === 1 && typeof (v as VoiceIndex).lines === 'object';

export class VoicePlayer {
  private readonly engine: Engine;
  private readonly gate = new VoiceGate();
  private index: Promise<VoiceIndex | null> | null = null;
  private readonly clips = new Map<string, Promise<AudioBuffer | null>>();
  private live: { src: AudioBufferSourceNode; g: GainNode } | null = null;
  constructor(engine: Engine) { this.engine = engine; }

  private load(): Promise<VoiceIndex | null> {
    this.index ??= fetch('/assets/voice/index.json')
      .then(async (r) => { const v: unknown = r.ok && /json/.test(r.headers.get('content-type') ?? '') ? await r.json() : null; return isIndex(v) ? v : null; })
      .catch(() => null);
    return this.index;
  }
  private clip(url: string): Promise<AudioBuffer | null> {
    let p = this.clips.get(url);
    if (!p) {
      p = fetch(url).then(async (r) => (r.ok && this.engine.current ? await this.engine.current.ctx.decodeAudioData(await r.arrayBuffer()) : null)).catch(() => null);
      this.clips.set(url, p);
      // Quelques répliques suffisent en mémoire ; le navigateur garde les fichiers en cache.
      if (this.clips.size > 24) { const first = this.clips.keys().next().value; if (first !== undefined) this.clips.delete(first); }
    }
    return p;
  }

  /** Dit la réplique n° n (modulo). Rend false si la voix manque, si une autre parle, ou si c'est trop tôt. */
  async say(race: RaceId, key: AdvisorKey, n: number): Promise<boolean> {
    const rank = RANK[key] ?? 0, bus = this.engine.current;
    if (!bus || bus.ctx.state !== 'running' || settings.voice.peek() <= 0 || !this.gate.ask(rank, performance.now())) return false;
    const idx = await this.load(), count = idx?.lines[race]?.[key] ?? 0;
    // La voix suit la langue des textes : un conseiller qui dit autre chose que sa bulle embrouille.
    if (!idx || count < 1 || idx.lang !== lang.peek()) return false;
    const buffer = await this.clip(`/assets/voice/${race}/${key}_${((n % count) + count) % count}.mp3`);
    if (!buffer || !this.gate.ask(rank, performance.now())) return false;
    this.stop(0.08);
    const src = bus.ctx.createBufferSource(), g = bus.ctx.createGain();
    src.buffer = buffer; src.connect(g); g.connect(bus.voice);
    const me = { src, g };
    this.live = me;
    this.gate.started(rank, buffer.duration * 1000, performance.now());
    this.engine.duckMusic(true);
    src.onended = () => { if (this.live === me) { this.live = null; this.engine.duckMusic(false); } };
    src.start();
    return true;
  }
  stop(fade = 0.2): void {
    const l = this.live, bus = this.engine.current;
    if (!l || !bus) return;
    this.live = null;
    l.g.gain.setTargetAtTime(0, bus.ctx.currentTime, fade / 3);
    l.src.stop(bus.ctx.currentTime + fade);
    this.engine.duckMusic(false);
  }
}
