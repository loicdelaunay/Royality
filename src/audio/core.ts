/** Le son du jeu, vu de l'interface : effets, musique et voix derrière un seul objet partagé. */
import type { MusicId } from '../assets/catalog.ts';
import type { AdvisorKey } from '../i18n/content/advisors.ts';
import type { RaceId } from '../sim/types.ts';
import { Engine } from './engine.ts';
import { MusicPlayer } from './music.ts';
import type { SfxName } from './recipes.ts';
import { SfxPlayer, type SfxOptions } from './sfx.ts';
import { VoicePlayer } from './voice.ts';

export class GameAudio {
  private readonly engine = new Engine();
  private readonly player = new SfxPlayer(this.engine);
  private readonly tunes = new MusicPlayer(this.engine);
  private readonly speaker = new VoicePlayer(this.engine);
  /** Devient vrai quand l'interface pilote elle-même les voix (pour que voix et texte tirent la même réplique). */
  voicedByUi = false;

  constructor() { this.engine.install(); }

  /** À appeler dans un geste du joueur. Inutile en pratique : le premier clic est déjà écouté. */
  unlock(): void { this.engine.unlock(); }

  playMusic(id: MusicId, fade?: number): void { this.tunes.play(id, fade); }
  stopMusic(fade?: number): void { this.tunes.stop(fade); }
  get currentMusic(): MusicId | null { return this.tunes.current; }

  sfx(name: SfxName, opts?: SfxOptions): void { this.player.play(name, opts); }

  /** Réplique n du conseiller (même n que `tn('advisor.<race>.<clé>', n)`). */
  voice(race: RaceId, key: AdvisorKey, n: number): void { this.voicedByUi = true; void this.speaker.say(race, key, n); }
  /** Réservé à createGameAudio : ne parle que si l'interface ne s'en charge pas. */
  autoVoice(race: RaceId, key: AdvisorKey, n: number): void { if (!this.voicedByUi) void this.speaker.say(race, key, n); }
  /** Réplique de campagne, par sa clé de texte (« campaign.m01.intro.0 »). Coupe la précédente ; rend sa durée en ms, 0 si elle reste muette. */
  line(key: string): Promise<number> { return this.speaker.line(key); }
  stopVoice(): void { this.speaker.stop(); }

  /** Lecteur bas niveau, pour createGameAudio. */
  get effects(): SfxPlayer { return this.player; }
}

export const audio = new GameAudio();
