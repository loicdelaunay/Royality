/** Compression des parties en cours, faite par le navigateur hors du fil du jeu. Absente (navigateur ancien), les parties restent sur l'appareil. */
export const canZip = (): boolean => typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
/** Une partie dépliée au-delà est un piège ou une panne. */
const MAX_CHARS = 24 * 1024 * 1024;

export async function pack(text: string): Promise<string> {
  const bytes = new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
/** null si le contenu est abîmé. */
export async function unpack(data: string): Promise<string | null> {
  try {
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).pipeThrough(new TextDecoderStream()).getReader();
    let text = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return text;
      text += value;
      if (text.length > MAX_CHARS) { void reader.cancel(); return null; }
    }
  } catch { return null; }
}
