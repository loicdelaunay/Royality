/**
 * Voix françaises des quatre conseillers (Gemini 3.8 Flash TTS) : une voix par race, une prise par réplique.
 *   npx tsx tools/assets/voices.ts plan   [--only motif]     → répliques et coût, n'envoie rien (= --dry-run)
 *   npx tsx tools/assets/voices.ts run    [--only motif] [--force]
 *   npx tsx tools/assets/voices.ts finish                    → refait la finition et l'index sans rien racheter
 * Les identifiants sont « race/clé_n », par exemple « dwarf/palaceAttacked_0 ».
 */
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { VoiceIndex } from '../../src/audio/voice.ts';
import { ADVISORS, type AdvisorKey } from '../../src/i18n/content/advisors.ts';
import { RACES, type RaceId } from '../../src/sim/types.ts';
import { finishVoice } from './audio-files.ts';
import { CAP_USD, isMain, matcher, MODELS, OUT, parseArgs, PRICE, usd, WORK } from './config.ts';
import { at, callJson, generateUrl, HttpError, num } from './gcp.ts';
import { reserve, settle, spent } from './ledger.ts';

/** Voix préenregistrées (liste de la doc) et ton de fond : le guide demande des styles courts, l'essentiel vient de la voix. */
const CAST: Record<RaceId, { voice: string; tone: string }> = {
  human: { voice: 'Sadaltager', tone: 'theatrical, pompous' },     // « Knowledgeable »
  elf: { voice: 'Gacrux', tone: 'haughty, languid, elegant' },     // « Mature »
  dwarf: { voice: 'Algenib', tone: 'gruff, hearty, loud' },        // « Gravelly »
  undead: { voice: 'Enceladus', tone: 'deadpan, whispery, very dry' }, // « Breathy »
};
const MOOD: Record<AdvisorKey, string> = {
  welcome: 'welcoming', victory: 'triumphant', defeat: 'crushed, sighing', palaceAttacked: 'panicked, urgent', buildingAttacked: 'indignant, urgent', heroDied: 'mournful',
  collectorKilled: 'outraged', flagDone: 'satisfied', buildDone: 'proud', upgradeDone: 'proud', recruitDone: 'cheerful', researchDone: 'excited', resurrectDone: 'amazed',
  monsterRaid: 'alarmed, urgent', enemySighted: 'wary', allyAttacked: 'worried', gift: 'delighted', notEnoughGold: 'embarrassed',
};
export interface Line { id: string; race: RaceId; key: AdvisorKey; n: number; text: string }
export const LINES: readonly Line[] = RACES.flatMap((race) => (Object.keys(ADVISORS[race]) as AdvisorKey[]).flatMap((key) => ADVISORS[race][key].map((p, n) => ({ id: `${race}/${key}_${n}`, race, key, n, text: p[0] }))));

const rawFile = (l: Line): string => path.join(WORK, 'voice', `${l.id}.wav`), outFile = (l: Line): string => path.join(OUT, 'voice', `${l.id}.mp3`);
/** Débit théâtral : environ 13 caractères par seconde. */
const seconds = (l: Line): number => 0.6 + l.text.length / 13;
export const estimate = (l: Line): number => (l.text.length / 3 * PRICE.voiceInPerM + seconds(l) * PRICE.voiceTokensPerSecond * PRICE.voiceOutPerM) / 1e6;

export const requestBody = (l: Line): object => ({
  contents: [{ role: 'user', parts: [{ text: l.text, speechMetadata: { style: `${CAST[l.race].tone}, ${MOOD[l.key]}` } }] }],
  generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { voice: CAST[l.race].voice } } },
});
async function generate(l: Line): Promise<void> {
  const ledger = reserve('voice', l.id, 1, estimate(l));
  let r: unknown;
  try { r = await callJson({ method: 'POST', url: generateUrl(MODELS.voice), json: requestBody(l) }, 5); } catch (e) { if (e instanceof HttpError) settle(ledger, 0); throw e; }
  const u = at(r, 'usageMetadata'), out = num(at(u, 'candidatesTokenCount'));
  if (out > 0) settle(ledger, (num(at(u, 'promptTokenCount')) * PRICE.voiceInPerM + out * PRICE.voiceOutPerM) / 1e6);
  const data = at(r, 'candidates', 0, 'content', 'parts', 0, 'inlineData', 'data');
  if (typeof data !== 'string') throw new Error(`pas d'audio (${String(at(r, 'candidates', 0, 'finishReason'))})`);
  await mkdir(path.dirname(rawFile(l)), { recursive: true });
  await writeFile(rawFile(l), Buffer.from(data, 'base64'));
}
/** Le jeu lit cet index : un nombre de variantes par clé, comptées sans trou à partir de 0. */
export async function writeIndex(): Promise<VoiceIndex> {
  const index: VoiceIndex = { version: 1, lang: 'fr', lines: {} };
  for (const l of LINES) { const race = (index.lines[l.race] ??= {}); if ((race[l.key] ?? 0) === l.n && existsSync(outFile(l))) race[l.key] = l.n + 1; }
  await mkdir(path.join(OUT, 'voice'), { recursive: true });
  await writeFile(path.join(OUT, 'voice/index.json'), JSON.stringify(index));
  return index;
}
async function each<T>(list: readonly T[], lanes: number, job: (t: T) => Promise<void>): Promise<void> {
  const queue = [...list];
  await Promise.all(Array.from({ length: lanes }, async () => { for (let t = queue.shift(); t !== undefined; t = queue.shift()) await job(t); }));
}
async function main(): Promise<void> {
  const { words, opt, flag } = parseArgs(process.argv.slice(2)), cmd = words[0] ?? 'plan', mine = LINES.filter((l) => matcher(opt('only'))(l.id)), todo = mine.filter((l) => flag('force') || !existsSync(rawFile(l)));
  if (cmd === 'plan' || flag('dry-run')) {
    for (const l of todo) console.log(`${l.id.padEnd(28)} [${CAST[l.race].voice}] ${l.text}`);
    console.log(`${todo.length} réplique(s), environ ${Math.round(todo.reduce((s, l) => s + seconds(l), 0) / 60)} min de voix, ${usd(todo.reduce((s, l) => s + estimate(l), 0))}. Déjà engagé : ${usd(spent())} sur ${CAP_USD} $. Rien n'a été envoyé.`);
    return;
  }
  if (cmd !== 'run' && cmd !== 'finish') throw new Error(`Commande inconnue : ${cmd}`);
  let failed = 0;
  if (cmd === 'run') await each(todo, 3, async (l) => { try { await generate(l); console.log(`reçu ${l.id}`); } catch (e) { failed++; console.error(`échec ${l.id} : ${(e as Error).message}`); } });
  await each(LINES.filter((l) => existsSync(rawFile(l))), 4, async (l) => { await finishVoice(rawFile(l), outFile(l)); });
  const index = await writeIndex(), n = Object.values(index.lines).reduce((s, r) => s + Object.values(r).reduce<number>((a, b) => a + (b ?? 0), 0), 0);
  console.log(`${n} réplique(s) sur ${LINES.length} dans l'index.`);
  if (failed) { console.log('Relancez la même commande : seules les répliques manquantes repartiront.'); process.exitCode = 1; }
}
if (isMain(import.meta.url)) main().catch((e: unknown) => { console.error((e as Error).message); process.exitCode = 1; });
