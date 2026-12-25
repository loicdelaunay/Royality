/** Voix enregistrées des conseillers. Sans fichier, rien ne se passe : le texte et le jingle suffisent. */
import { at } from '../base.ts';
import type { RaceId } from '../sim/types.ts';
import { lang } from '../i18n/index.ts';
import type { AdvisorKey } from '../i18n/content/advisors.ts';
import { settings } from '../ui/store.ts';
import type { Engine } from './engine.ts';
import { VoiceGate, type VoiceRank } from './gates.ts';

/** /assets/voice/index.json, écrit par tools/assets/voices.ts : nombre de variantes enregistrées par race et par clé. */
export interface VoiceIndex {
  version: 1; lang: 'fr' | 'en'; lines: Partial<Record<RaceId, Partial<Record<string, number>>>>;
  /** Répliques de campagne enregistrées, « m01.intro.0 » : fichiers campaign/<clé>.mp3. */
  campaign?: string[];
  /** Version d'essai : les répliques d'une race (ou d'une mission, « campaign-m01 ») mises bout à bout dans un seul fichier, avec leur place [début, longueur]. */
  packs?: Partial<Record<string, Record<string, [number, number]>>>;
}

const RANK: Partial<Record<AdvisorKey, VoiceRank>> = { palaceAttacked: 1, victory: 2, defeat: 2 };
const isIndex = (v: unknown): v is VoiceIndex => v !== null && typeof v === 'object' && (v as VoiceIndex).version === 1 && typeof (v as VoiceIndex).lines === 'object';

export class VoicePlayer {
  private readonly engine: Engine;
  private readonly gate = new VoiceGate();
  private index: Promise<VoiceIndex | null> | null = null;
  private readonly clips = new Map<string, Promise<AudioBuffer | null>>();
  private live: { src: AudioBufferSourceNode; g: GainNode } | null = null;
  /** Change à chaque réplique de campagne et à chaque arrêt : une voix chargée trop tard se tait. */
  private turn = 0;
  constructor(engine: Engine) { this.engine = engine; }

  private load(): Promise<VoiceIndex | null> {
    this.index ??= fetch(at('assets/voice/index.json'))
      .then(async (r) => { const v: unknown = r.ok && /json/.test(r.headers.get('content-type') ?? '') ? await r.json() : null; return isIndex(v) ? v : null; })
      .catch(() => null);
    return this.index;
  }
  private readonly packs = new Map<string, Promise<ArrayBuffer>>();
  private async bytes(url: string, part?: [number, number]): Promise<ArrayBuffer> {
    const get = async (): Promise<ArrayBuffer> => { const r = await fetch(url); if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); };
    if (!part) return get();
    let p = this.packs.get(url);
    if (!p) { p = get(); p.catch(() => this.packs.delete(url)); this.packs.set(url, p); }
    return (await p).slice(part[0], part[0] + part[1]);
  }
  private clip(url: string, part?: [number, number]): Promise<AudioBuffer | null> {
    const id = part ? `${url}#${part[0]}` : url;
    let p = this.clips.get(id);
    if (!p) {
      p = this.bytes(url, part).then((b) => this.engine.current?.ctx.decodeAudioData(b) ?? null).catch(() => null);
      this.clips.set(id, p);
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
    const line = `${key}_${((n % count) + count) % count}`, part = idx.packs?.[race]?.[line];
    const buffer = await (part ? this.clip(at(`assets/voice/${race}.mp3`), part) : this.clip(at(`assets/voice/${race}/${line}.mp3`)));
    if (!buffer || !this.gate.ask(rank, performance.now())) return false;
    this.start(buffer, rank);
    return true;
  }
  /**
   * Joue une réplique de campagne (« campaign.m01.intro.0 »), en coupant ce qui parlait : le dialogue affiché fait foi.
   * Rend sa durée en ms, 0 si elle ne se joue pas (pas de voix, muet, autre langue, ou déjà passée à la suite).
   */
  async line(key: string): Promise<number> {
    const id = key.replace(/^campaign\./, ''), turn = ++this.turn, bus = this.engine.current;
    if (this.live) this.cut(0.12);
    if (!bus || settings.voice.peek() <= 0) return 0;
    const idx = await this.load();
    if (!idx?.campaign?.includes(id) || idx.lang !== lang.peek()) return 0;
    const buffer = await this.campaignClip(idx, id);
    if (!buffer || turn !== this.turn || bus.ctx.state !== 'running') return 0;
    this.start(buffer, 2);
    // La réponse suit de près : on la prépare pendant que la première parle.
    const next = id.replace(/\d+$/, (n) => String(Number(n) + 1));
    if (idx.campaign.includes(next)) void this.campaignClip(idx, next);
    return buffer.duration * 1000;
  }
  private campaignClip(idx: VoiceIndex, id: string): Promise<AudioBuffer | null> {
    const pack = `campaign-${id.slice(0, id.indexOf('.'))}`, part = idx.packs?.[pack]?.[id];
    return part ? this.clip(at(`assets/voice/${pack}.mp3`), part) : this.clip(at(`assets/voice/campaign/${id}.mp3`));
  }
  private start(buffer: AudioBuffer, rank: VoiceRank): void {
    const bus = this.engine.current;
    if (!bus) return;
    this.cut(0.08);
    const src = bus.ctx.createBufferSource(), g = bus.ctx.createGain();
    src.buffer = buffer; src.connect(g); g.connect(bus.voice);
    const me = { src, g };
    this.live = me;
    this.gate.started(rank, buffer.duration * 1000, performance.now());
    this.engine.duckMusic(true);
    src.onended = () => { if (this.live === me) { this.live = null; this.engine.duckMusic(false); } };
    src.start();
  }
  stop(fade = 0.2): void {
    this.turn++;
    if (!this.live) return;
    this.cut(fade);
    this.gate.started(0, 0, performance.now());
  }
  private cut(fade: number): void {
    const l = this.live, bus = this.engine.current;
    if (!l || !bus) return;
    this.live = null;
    l.g.gain.setTargetAtTime(0, bus.ctx.currentTime, fade / 3);
    l.src.stop(bus.ctx.currentTime + fade);
    this.engine.duckMusic(false);
  }
}
