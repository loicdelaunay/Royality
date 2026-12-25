/** Finition audio par ffmpeg : silences coupés, volume égalisé (EBU R128 en deux passes), compression. */
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

function run(cmd: string, args: readonly string[]): Promise<{ out: Buffer; err: string }> {
  return new Promise((ok, ko) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] }), out: Buffer[] = [];
    let err = '';
    p.stdout.on('data', (d: Buffer) => { out.push(d); });
    p.stderr.on('data', (d: Buffer) => { err += d.toString(); });
    p.on('error', ko);
    p.on('close', (code) => { if (code === 0) ok({ out: Buffer.concat(out), err }); else ko(new Error(`${cmd} a échoué (${code}) : ${err.slice(-600)}`)); });
  });
}
const RATE = 8000, STEP = 0.1;
/** Niveau moyen par tranche de 100 ms. */
export async function envelope(file: string): Promise<number[]> {
  const { out } = await run('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-']);
  const f = new Float32Array(out.buffer.slice(out.byteOffset, out.byteOffset + out.length - (out.length % 4))), n = Math.floor(RATE * STEP), env: number[] = [];
  for (let i = 0; i + n <= f.length; i += n) { let s = 0; for (let k = 0; k < n; k++) s += f[i + k]! ** 2; env.push(Math.sqrt(s / n)); }
  return env;
}
/** Début et fin utiles, en secondes : on écarte ce qui reste sous `floor` × niveau médian. */
export function usefulSpan(env: readonly number[], floorStart: number, floorEnd: number): { from: number; to: number } {
  const med = [...env].sort((a, b) => a - b)[env.length >> 1] ?? 0;
  let a = 0, b = env.length - 1;
  while (a < b && env[a]! < med * floorStart) a++;
  while (b > a && env[b]! < med * floorEnd) b--;
  return { from: a * STEP, to: (b + 1) * STEP };
}
const field = (json: string, k: string): string => {
  const m = new RegExp(`"${k}"\\s*:\\s*"(-?[\\d.]+|-?inf)"`).exec(json);
  if (!m || m[1]!.includes('inf')) throw new Error(`mesure de volume impossible (${k})`);
  return m[1]!;
};
interface Finish { lufs: number; kbps: number; channels: 1 | 2; from: number; to: number; fadeOut: number }
async function encode(src: string, dst: string, o: Finish): Promise<void> {
  await mkdir(path.dirname(dst), { recursive: true });
  const len = o.to - o.from, cut = `atrim=${o.from.toFixed(3)}:${o.to.toFixed(3)},asetpts=PTS-STARTPTS`, target = `loudnorm=I=${o.lufs}:TP=-1.5:LRA=11`;
  const { err } = await run('ffmpeg', ['-hide_banner', '-nostats', '-i', src, '-af', `${cut},${target}:print_format=json`, '-f', 'null', '-']);
  const json = err.slice(err.lastIndexOf('{'));
  const second = `${target}:linear=true:measured_I=${field(json, 'input_i')}:measured_TP=${field(json, 'input_tp')}:measured_LRA=${field(json, 'input_lra')}:measured_thresh=${field(json, 'input_thresh')}:offset=${field(json, 'target_offset')}`;
  const fades = `afade=t=in:d=0.01,afade=t=out:st=${Math.max(0, len - o.fadeOut).toFixed(3)}:d=${o.fadeOut}`;
  await run('ffmpeg', ['-v', 'error', '-y', '-i', src, '-af', `${cut},${second},${fades}`, '-map_metadata', '-1', '-ar', '44100', '-ac', String(o.channels), '-c:a', 'libmp3lame', '-b:a', `${o.kbps}k`, dst]);
}
/**
 * Musique. Boucle : on coupe l'introduction muette et toute fin qui s'éteint, car le jeu enchaîne la fin sur le début
 * avec un fondu de 3 s ; un morceau qui retombe y ferait un trou.
 */
export async function finishMusic(src: string, dst: string, loop: boolean): Promise<number> {
  const span = usefulSpan(await envelope(src), 0.12, loop ? 0.55 : 0.03);
  await encode(src, dst, { lufs: -18, kbps: 112, channels: 2, ...span, fadeOut: loop ? 0.02 : 1.2 });
  return span.to - span.from;
}
export async function finishVoice(src: string, dst: string): Promise<number> {
  const span = usefulSpan(await envelope(src), 0.08, 0.05), from = Math.max(0, span.from - 0.05), to = span.to + 0.1;
  await encode(src, dst, { lufs: -16, kbps: 64, channels: 1, from, to, fadeOut: 0.05 });
  return to - from;
}
