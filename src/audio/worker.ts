/** Atelier de synthèse hors du fil principal. */
import { synthesize, type SoundJob } from './synthesize.ts';

self.onmessage = (e: MessageEvent<SoundJob>): void => {
  const sound = synthesize(e.data);
  self.postMessage(sound, { transfer: [sound.buffer] });
};
