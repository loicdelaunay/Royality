/**
 * Écoute de contrôle : personne n'entend 430 répliques une à une, un modèle les transcrit et dit dans quelle langue elles sont dites.
 *
 *   npx tsx tools/assets/check-voices.ts [--only motif]   → liste les répliques qui ne sonnent pas français, écrit tools/assets/work/voices-check.json
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { isMain, matcher, OUT, parseArgs, WORK } from './config.ts';
import { at, callJson, generateUrl } from './gcp.ts';
import { LINES } from './voices.ts';

export interface Heard { spoken: string; accent: string; heard: string; match: number }
const ASK = 'Listen to this voice clip from a video game. The script it should read is French and is given below. Judge only what you hear. '
  + 'spoken: the language actually pronounced, "fr", "en" or "mixed" (mixed if some words that should be French are read as English). '
  + 'accent: "native" if it sounds like a native speaker from France, "foreign" if French is read with a clear foreign (for instance English) accent, "english" if the words are pronounced as English. '
  + 'heard: exact transcription of what you hear. match: 0 to 100, how faithfully the clip reads the script.\nScript: ';
const SCHEMA = { type: 'OBJECT', required: ['spoken', 'accent', 'heard', 'match'], properties: { spoken: { type: 'STRING', enum: ['fr', 'en', 'mixed'] }, accent: { type: 'STRING', enum: ['native', 'foreign', 'english'] }, heard: { type: 'STRING' }, match: { type: 'INTEGER' } } };

export async function listen(file: string, text: string): Promise<Heard> {
  const r = await callJson({ method: 'POST', url: generateUrl('gemini-3.8-flash'), json: {
    contents: [{ role: 'user', parts: [{ inlineData: { mimeType: 'audio/mpeg', data: readFileSync(file).toString('base64') } }, { text: ASK + text }] }],
    generationConfig: { responseMimeType: 'application/json', responseSchema: SCHEMA, temperature: 0 },
  } }, 5);
  return JSON.parse(String(at(r, 'candidates', 0, 'content', 'parts', 0, 'text'))) as Heard;
}
async function main(): Promise<void> {
  const ok = matcher(parseArgs(process.argv.slice(2)).opt('only')), file = path.join(WORK, 'voices-check.json');
  const all: Record<string, Heard> = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) as Record<string, Heard> : {};
  const queue = LINES.filter((l) => ok(l.id) && existsSync(path.join(OUT, 'voice', `${l.id}.mp3`)));
  await Promise.all(Array.from({ length: 12 }, async () => {
    for (let l = queue.shift(); l; l = queue.shift()) try { all[l.id] = await listen(path.join(OUT, 'voice', `${l.id}.mp3`), l.text); } catch (e) { console.error(`échec ${l.id} : ${(e as Error).message}`); }
  }));
  writeFileSync(file, JSON.stringify(all, null, 1));
  const bad = Object.entries(all).filter(([id, h]) => ok(id) && (h.spoken !== 'fr' || h.accent !== 'native' || h.match < 85));
  for (const [id, h] of bad) console.log(`${id.padEnd(30)} ${h.spoken} / ${h.accent} / ${h.match} : ${h.heard}`);
  console.log(`${bad.length} réplique(s) à reprendre sur ${Object.keys(all).filter(ok).length}.`);
}
if (isMain(import.meta.url)) main().catch((e: unknown) => { console.error((e as Error).message); process.exitCode = 1; });
