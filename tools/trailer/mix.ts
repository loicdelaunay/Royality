/**
 * Bande-son de la bande-annonce : musiques du jeu, commentaire des conseillers et effets sonores synthétisés du jeu.
 *   npx tsx tools/trailer/mix.ts <dossier>     (attend <dossier>/vo/*.wav, écrit <dossier>/mix.wav)
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { RATE } from '../../src/audio/dsp.ts';
import { RECIPES, renderSfx, type SfxName } from '../../src/audio/recipes.ts';

const dir = process.argv[2]!, cut = JSON.parse(readFileSync('dev/trailer/cut.json', 'utf8')) as { shots: { id: string; dur: number }[] };
const start: Record<string, number> = {};
let total = 0;
for (const s of cut.shots) { start[s.id] = total; total += s.dur; }
const at = (shot: string, t: number): number => start[shot]! + t;

const VOICE: [file: string, t: number, vol?: number][] = [
  ['n1', at('intro', 1.2)], ['n2', at('build', 0.4)], ['n3', at('heroes', 0.25)], ['n4', at('bounty', 0.1)],
  ['r1', at('human', 0.3)], ['r2', at('elf', 0.3)], ['r3', at('dwarf', 0.3)], ['r4', at('undead', 0.3)],
  ['n5', at('multi', 0.3)], ['n6', at('face', 0.3)], ['n7', at('fall', 0.05), 1.15], ['n8', at('outro', 0.65)],
];
/** Musique : [fichier, début dans le film, fin, départ dans le morceau, volume]. Fondus d'entrée et de sortie aux raccords. */
const MUSIC: [string, number, number, number, number, number, number][] = [
  // fichier, de, à, depuis, volume, fondu entrée, fondu sortie
  ['menu', at('intro', 3.9), at('human', 0.15), 0, 0.5, 0.25, 0.5],
  ['human_calm', at('human', 0), at('elf', 0.2), 8, 0.5, 0.25, 0.35],
  ['elf_calm', at('elf', 0), at('dwarf', 0.2), 10, 0.6, 0.25, 0.35],
  ['dwarf_calm', at('dwarf', 0), at('undead', 0.2), 8, 0.55, 0.25, 0.35],
  ['undead_calm', at('undead', 0), at('multi', 0.3), 8, 0.55, 0.25, 0.5],
  ['lobby', at('multi', 0), at('face', 0.25), 4, 0.5, 0.3, 0.35],
  ['human_battle', at('storm', -0.12), at('fall', 3.5), 12, 0.85, 0.02, 0.12],
  ['victory', at('outro', 0), total, 0, 0.75, 0.05, 0.9],
];
const FX: [SfxName, number, number?][] = [
  ['ui.open', at('intro', 3.95), 1.2], ['build.upgrade', at('intro', 6.75), 1.2], ['ui.stamp', at('intro', 7.4)],
  ...Array.from({ length: 12 }, (_, i): [SfxName, number, number] => [i % 3 ? 'build.hammer' : 'build.place', at('build', 0.3 + i * 0.36), 0.6]),
  ...Array.from({ length: 6 }, (_, i): [SfxName, number, number] => ['build.done', at('build', 1.0 + i * 0.72), 0.55]),
  ['ui.stamp', at('build', 0.5)], ['ui.stamp', at('build', 1.8)], ['ui.stamp', at('build', 3.4)], ['ui.stamp', at('build', 4.55)],
  ...Array.from({ length: 12 }, (_, i): [SfxName, number, number] => [i % 3 ? 'coin.small' : 'coin.big', at('build', 3.4 + i * 0.24), 0.75]),
  ...[0.3, 1.3, 2.3, 3.4, 4.3].map((t): [SfxName, number] => ['bubble', at('heroes', t)]), ['ui.stamp', at('heroes', 3.8)],
  ['ui.stamp', at('bounty', 0.5)], ['flag.place', at('bounty', 0.6), 1.3], ['coin.big', at('bounty', 0.8)], ['dragon.roar', at('bounty', 1.9), 1], ['ui.stamp', at('bounty', 2.55)],
  ...Array.from({ length: 11 }, (_, i): [SfxName, number, number] => [(['hit.blade', 'shoot.arrow', 'shoot.magic', 'hit.blunt'] as const)[i % 4]!, at('bounty', 2.3 + i * 0.36), 0.6]), ['fx.boom', at('bounty', 3.0), 0.7], ['bubble', at('bounty', 4.9)],
  ...(['human', 'elf', 'dwarf', 'undead'] as const).flatMap((s): [SfxName, number, number?][] => [['ui.open', at(s, 0.02), 0.9], ['ui.stamp', at(s, 0.25)], ['ui.stamp', at(s, 0.8), 0.7]]),
  ['hit.blade', at('human', 2.0), 0.8], ['shoot.arrow', at('human', 2.5), 0.8], ['heal', at('human', 3.05), 0.7], ['shoot.fire', at('human', 3.6), 0.8],
  ['hit.blade', at('elf', 2.0), 0.8], ['shoot.leaf', at('elf', 2.5), 0.9], ['spell.elf', at('elf', 3.05), 0.5], ['levelup', at('elf', 3.6), 0.5],
  ['hit.blunt', at('dwarf', 2.0), 0.9], ['shoot.bolt', at('dwarf', 2.5), 0.9], ['hit.siege', at('dwarf', 3.05), 0.6], ['shoot.cannon', at('dwarf', 3.6), 0.9],
  ['hit.blade', at('undead', 2.0), 0.8], ['monster.growl', at('undead', 2.5), 0.8], ['shoot.bone', at('undead', 3.05), 0.8], ['spell.undead', at('undead', 3.6), 0.5],
  ...Array.from({ length: 6 }, (_, i): [SfxName, number, number] => ['ui.stamp', at('multi', 0.35 + i * 0.13), 0.55]), ['ui.open', at('multi', 1.95)], ['ui.open', at('multi', 4.75)], ['ui.stamp', at('multi', 2.2)], ['ui.stamp', at('multi', 4.8)],
  ['alert.danger', at('face', 2.2), 0.55],
  ['spell.human', at('storm', 0.12), 1], ['fx.boom', at('storm', 0.3), 1], ['fx.boom', at('storm', 0.8), 1], ['spell.human', at('storm', 1.1), 0.9], ['fx.boom', at('storm', 1.35), 1.2],
  ['spell.elf', at('stars', 0.05), 1], ['fx.boom', at('stars', 0.45), 0.8], ['fx.boom', at('stars', 0.8), 0.8], ['shoot.leaf', at('stars', 1.2)],
  ['shoot.cannon', at('quake', 0.05), 1], ['fx.boom', at('quake', 0.35), 1], ['spell.dwarf', at('quake', 0.7), 1], ['fx.boom', at('quake', 1.0), 1.1],
  ...Array.from({ length: 24 }, (_, i): [SfxName, number, number] => [(['hit.blade', 'hit.blunt', 'shoot.arrow', 'hit.pierce', 'shoot.magic', 'hit.wall'] as const)[(i * 5) % 6]!, at('storm', 0.1 + i * 0.36), 0.5]),
  ['alert.danger', at('fall', 0), 0.6], ['build.collapse', at('fall', 3.45), 1.4], ['fx.boom', at('fall', 3.7), 1.3], ['build.collapse', at('fall', 3.8), 1], ['build.collapse', at('fall', 4.05), 0.8],
  ['build.upgrade', at('outro', 0.45), 1], ['ui.stamp', at('outro', 2.0)], ['ui.stamp', at('outro', 3.0)], ['coin.spend', at('outro', 3.05)], ['ui.stamp', at('outro', 3.9)], ['ui.stamp', at('outro', 5.15), 0.6],
];

const OUT = 48000, n = Math.ceil(total * OUT);
/** Effets : mélangés ici, échantillon par échantillon, avec un léger panoramique alterné. */
const L = new Float32Array(n), R = new Float32Array(n);
FX.forEach(([name, t, vol = 1], i) => {
  const r = RECIPES[name], buf = renderSfx(name, i % r.n), g = r.vol * vol, pan = ((i * 37) % 9 - 4) * 0.07, from = Math.round(t * OUT);
  const len = Math.floor(buf.length * (OUT / RATE));
  for (let k = 0; k < len && from + k < n; k++) {
    if (from + k < 0) continue;
    const p = k * (RATE / OUT), a = Math.floor(p), v = (buf[a]! + ((buf[a + 1] ?? 0) - buf[a]!) * (p - a)) * g;
    L[from + k]! += v * (1 - pan); R[from + k]! += v * (1 + pan);
  }
});
mkdirSync(dir, { recursive: true });
const pcm = Buffer.alloc(n * 8);
for (let i = 0; i < n; i++) { pcm.writeFloatLE(L[i]!, i * 8); pcm.writeFloatLE(R[i]!, i * 8 + 4); }
writeFileSync(path.join(dir, 'fx.f32'), pcm);

const inputs = ['-f', 'f32le', '-ar', String(OUT), '-ac', '2', '-i', path.join(dir, 'fx.f32')], graph: string[] = ['[0:a]acompressor=threshold=-14dB:ratio=3:attack=3:release=90,volume=0.85[fx]'];
const ms = (t: number): number => Math.round(Math.max(0, t) * 1000), voices: string[] = [], songs: string[] = [];
let idx = 1;
for (const [f, t, vol = 1] of VOICE) { inputs.push('-i', path.join(dir, 'vo', `${f}.wav`)); graph.push(`[${idx}:a]aresample=${OUT},aformat=channel_layouts=stereo,volume=${vol},adelay=${ms(t)}:all=1[v${idx}]`); voices.push(`[v${idx}]`); idx++; }
for (const [f, a, b, from, vol, fi, fo] of MUSIC) {
  inputs.push('-ss', String(from), '-t', String(b - a), '-i', `public/assets/music/${f}.mp3`);
  graph.push(`[${idx}:a]aresample=${OUT},aformat=channel_layouts=stereo,afade=t=in:d=${fi},afade=t=out:st=${(b - a - fo).toFixed(3)}:d=${fo},volume=${vol},adelay=${ms(a)}:all=1[m${idx}]`); songs.push(`[m${idx}]`); idx++;
}
graph.push(`${voices.join('')}amix=inputs=${voices.length}:normalize=0:duration=longest,apad=whole_dur=${total},asplit[vo][key]`);
graph.push(`${songs.join('')}amix=inputs=${songs.length}:normalize=0:duration=longest,apad=whole_dur=${total}[mu]`);
// La musique s'efface sous la voix.
graph.push('[mu]volume=1.55[mu2];[mu2][key]sidechaincompress=threshold=0.04:ratio=3.2:attack=40:release=320[md]');
graph.push(`[fx][vo][md]amix=inputs=3:normalize=0:duration=longest,atrim=0:${total},loudnorm=I=-15:TP=-1.2:LRA=11[out]`);
execFileSync('ffmpeg', ['-y', '-v', 'error', ...inputs, '-filter_complex', graph.join(';'), '-map', '[out]', '-ar', String(OUT), path.join(dir, 'mix.wav')], { stdio: 'inherit' });
console.log(`mix.wav : ${total.toFixed(1)} s, ${FX.length} effets`);
