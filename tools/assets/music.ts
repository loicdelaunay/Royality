/**
 * Musiques (Lyria 3 Pro, 0,08 $ pièce).
 *   npx tsx tools/assets/music.ts plan   [--only motif]      → liste, consignes et coût, n'envoie rien (= --dry-run)
 *   npx tsx tools/assets/music.ts run    [--only motif] [--force]
 *   npx tsx tools/assets/music.ts finish [--only motif]      → refait la finition ffmpeg sans rien racheter
 */
import { existsSync } from 'node:fs';
import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { MUSIC, type MusicId } from '../../src/assets/catalog.ts';
import { finishMusic } from './audio-files.ts';
import { CAP_USD, isMain, matcher, MODELS, OUT, parseArgs, PRICE, usd, WORK } from './config.ts';
import { at, callJson, HttpError, vertex } from './gcp.ts';
import { reserve, settle, spent } from './ledger.ts';

/** Structure conseillée par le guide : genre, humeur, instruments, tempo, déroulé. L'étiquette « boucle » exige un niveau constant. */
const LOOP = 'Instrumental only, absolutely no vocals, no choir words, no spoken voice. Continuous background loop for a video game: starts immediately with the full groove, keeps a steady level and the same key and tempo throughout, no fade-in, no fade-out, no big final chord, the last bars lead naturally back to the first bars. Clean acoustic recording, warm small room, dynamics gentle enough to sit under sound effects. Duration about 2 minutes 30 seconds.';
const calm = (s: string): string => `${s} Intensity: 3/10 (low), relaxed, with a memorable little melody that is easy to hum and leaves plenty of space. ${LOOP}`;
const battle = (s: string): string => `${s} Intensity: 7/10, driving and playful rather than dark, clear pulse, short punchy phrases, never harsh. ${LOOP}`;

export const MUSIC_PROMPTS: Record<MusicId, string> = {
  menu: `Whimsical storybook overture for a paper-theatre fantasy kingdom, half royal, half clumsy. Mood: warm, mischievous, inviting. Instruments: recorder melody, plucked lute, pizzicato strings, small hand drum, tambourine, a slightly pompous bassoon answering the recorder. 92 BPM, 4/4, D mixolydian. ${LOOP}`,
  lobby: `Light tongue-in-cheek waiting-room music at a royal court, like plotting behind a curtain. Mood: sneaky, amused. Instruments: pizzicato strings, bassoon staccato, woodblock, tiny glockenspiel. 104 BPM, 4/4, G major. ${LOOP}`,
  human_calm: calm('Gentle medieval folk for a prosperous little human kingdom. Mood: sunny, proud, a bit naive. Instruments: recorder lead, lute arpeggios, soft fiddle, light frame drum. 84 BPM, 3/4, D major.'),
  human_battle: battle('Energetic medieval skirmish music for brave and slightly incompetent knights. Mood: heroic with a wink. Instruments: field drums, natural trumpets, fast fiddles, strummed lute, tambourine. 132 BPM, 4/4, D dorian, built on a heroic variation of a simple folk melody.'),
  elf_calm: calm('Airy elven forest music. Mood: serene, elegant, faintly smug. Instruments: Celtic harp, wooden flute, soft hammered dulcimer, glassy wind chimes, low strings held very softly. 72 BPM, 4/4, E lydian.'),
  elf_battle: battle('Quick-footed elven skirmish dance. Mood: graceful, precise, urgent. Instruments: rapid harp figures, staccato wooden flutes, light hand percussion, shakers, agile violins. 126 BPM, 6/8, E dorian.'),
  dwarf_calm: calm('Cosy dwarven work song without words from deep inside a mountain. Mood: hearty, stubborn, content. Instruments: low bassoon and tuba melody, plucked cittern, soft anvil on beat three, deep frame drum, concertina. 92 BPM, 4/4, G dorian.'),
  dwarf_battle: battle('Stomping dwarven war march. Mood: massive, gleeful, unstoppable. Instruments: big drums, anvil hits in rhythm, low brass, bagpipe drone, hurdy-gurdy. 116 BPM, 4/4, G minor.'),
  undead_calm: calm('Comical macabre waltz for polite skeletons. Mood: spooky, dry, charming. Instruments: music box melody, pizzicato double bass, soft xylophone like bones, muted cello, distant glass harmonica. 96 BPM, 3/4, C sharp harmonic minor.'),
  undead_battle: battle('Frantic danse macabre. Mood: mischievous, eerie, exhilarating. Instruments: rattling xylophone, fast solo violin, staccato low strings, tuned bells, snare with brushes, harpsichord. 152 BPM, 3/4, C sharp harmonic minor.'),
  campaign: `Travelling storybook music for unfolding a big paper map: setting off on a long road with a riddle in the pocket. Mood: curious, amused mystery, quietly adventurous. Instruments: walking pizzicato double bass, clarinet carrying a sly tiptoe melody, recorder answering it, celesta sparkles, brushed frame drum like footsteps, soft hurdy-gurdy drone. 96 BPM, 4/4, D dorian with a few playful chromatic steps. Intensity: 4/10, forward-moving, with a memorable little theme. ${LOOP}`,
  boss: battle('Mischievous giant-monster music: an enormous blob of spilled ink wobbles towards the castle, swallowing the furniture. Mood: menacing but funny, sticky, unstoppable, never horror. Instruments: heavy tuba and contrabassoon ostinato that slides like dripping ink, big slow drums, xylophone and bass clarinet runs climbing underneath, urgent staccato strings, short brass stabs, tuned bells marking alarm. 138 BPM, 4/4, C minor with a creeping chromatic bass line.'),
  blank: battle('Obsessively tidy villain music: an over-polite inspector in white gloves is wiping a paper world clean. Mood: cold, elegant, comically meticulous, quietly menacing, never horror. Instruments: ticking woodblock and metronome-like rim clicks, music box playing a too-perfect little melody, staccato clarinets, icy celesta, plucked violins, a big soft bass drum for giant footsteps, sudden short silences filled by one tidy bell. 126 BPM, 4/4, C lydian.'),
  victory: 'Triumphant but comical royal fanfare followed by a joyful village dance. Instruments: natural trumpets, field drums, fiddles, recorders, hand claps, bells. 112 BPM, 4/4, C major. [0:00 - 0:10] Grand fanfare, slightly too proud. [0:10 - 1:00] Lively dance with full ensemble, intensity 8/10. [1:00 - 1:20] Broad happy ending with a clear final chord. Instrumental only, no vocals. Duration 1 minute 20 seconds.',
  defeat: 'Melancholic yet gently funny lament for a small king who lost his palace. Instruments: solo cello, sighing recorder that cracks once, slow harp, soft funeral drum. 58 BPM, 4/4, A minor. Intensity 2/10. A resigned, tender ending with a tiny hopeful last note. Instrumental only, no vocals. Duration 1 minute 10 seconds.',
};
const loops = (id: MusicId): boolean => id !== 'victory' && id !== 'defeat';
const rawFile = (id: MusicId): string => path.join(WORK, 'music', `${id}.mp3`);

async function generate(id: MusicId): Promise<void> {
  const ledger = reserve('music', id, 1, PRICE.song);
  let r: unknown;
  try {
    r = await callJson({ method: 'POST', url: vertex('v1beta1', 'interactions'), timeout: 600, json: { model: MODELS.music, input: [{ type: 'user_input', content: [{ type: 'text', text: MUSIC_PROMPTS[id] }] }] } }, 4);
  } catch (e) { if (e instanceof HttpError) settle(ledger, 0); throw e; }
  settle(ledger, PRICE.song);
  // v1 répond « completed » sans le son (constaté le 25/12/2026) ; v1beta1 le rend dans `outputs`, la doc annonce `steps[].content`.
  const list = (v: unknown): unknown[] => (Array.isArray(v) ? v as unknown[] : []);
  const audio = [...list(at(r, 'outputs')), ...list(at(r, 'steps')).flatMap((s) => list(at(s, 'content')))].filter((c) => at(c, 'type') === 'audio' && typeof at(c, 'data') === 'string').at(-1);
  if (!audio) throw new Error(`pas d'audio dans la réponse (état : ${String(at(r, 'status'))})`);
  await mkdir(path.dirname(rawFile(id)), { recursive: true });
  if (existsSync(rawFile(id))) await copyFile(rawFile(id), rawFile(id).replace(/\.mp3$/, `.old-${Date.now().toString(36)}.mp3`));
  await writeFile(rawFile(id), Buffer.from(at(audio, 'data') as string, 'base64'));
}
async function main(): Promise<void> {
  const { words, opt, flag } = parseArgs(process.argv.slice(2)), cmd = words[0] ?? 'plan', ids = MUSIC.filter(matcher(opt('only'))), todo = ids.filter((id) => flag('force') || !existsSync(rawFile(id)));
  if (cmd === 'plan' || flag('dry-run')) {
    for (const id of todo) console.log(`── ${id}\n${MUSIC_PROMPTS[id]}\n`);
    console.log(`${todo.length} morceau(x), ${usd(todo.length * PRICE.song)}. Déjà engagé : ${usd(spent())} sur ${CAP_USD} $. Rien n'a été envoyé.`);
    return;
  }
  if (cmd !== 'run' && cmd !== 'finish') throw new Error(`Commande inconnue : ${cmd}`);
  let failed = 0;
  if (cmd === 'run') for (const id of todo) try { await generate(id); console.log(`reçu ${id}`); } catch (e) { failed++; console.error(`échec ${id} : ${(e as Error).message}`); }
  for (const id of ids) if (existsSync(rawFile(id))) console.log(`${id}.mp3 : ${(await finishMusic(rawFile(id), path.join(OUT, 'music', `${id}.mp3`), loops(id))).toFixed(0)} s`);
  if (failed) { console.log('Relancez la même commande : seuls les morceaux manquants repartiront.'); process.exitCode = 1; }
}
if (isMain(import.meta.url)) main().catch((e: unknown) => { console.error((e as Error).message); process.exitCode = 1; });
