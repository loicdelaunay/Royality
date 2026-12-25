/** Tampon d'instances réécrit à chaque image. Sa plage à envoyer est gardée d'une image à l'autre : rien n'est alloué. */
import { DynamicDrawUsage, InstancedInterleavedBuffer } from 'three';

export interface Stream { buffer: InstancedInterleavedBuffer; range: { start: number; count: number } }

export function stream(data: Float32Array, stride: number): Stream {
  const buffer = new InstancedInterleavedBuffer(data, stride, 1), range = { start: 0, count: 0 };
  buffer.setUsage(DynamicDrawUsage);
  buffer.updateRanges.push(range);
  // three vide cette liste après chaque envoi ; on garde la nôtre.
  buffer.clearUpdateRanges = () => undefined;
  return { buffer, range };
}
/** Envoie les `count` premiers nombres. */
export function send(s: Stream, count: number): void {
  s.range.start = 0; s.range.count = count;
  s.buffer.needsUpdate = true;
}
