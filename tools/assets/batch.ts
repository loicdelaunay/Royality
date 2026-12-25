/**
 * Images en lot sur Vertex AI (moitié prix, 1K).
 *   npx tsx tools/assets/batch.ts plan   [--wave 1|2] [--only motif] [--takes n] [--force]   → liste et coût, n'envoie rien (= --dry-run)
 *   npx tsx tools/assets/batch.ts run    [mêmes options] [--no-wait]                          → envoie, suit, télécharge
 *   npx tsx tools/assets/batch.ts resume [nom]   → reprend un lot interrompu (le dernier par défaut)
 *   npx tsx tools/assets/batch.ts direct --only motif   → sans lot, tout de suite, au double du prix (retouches)
 *   npx tsx tools/assets/batch.ts pick id n             → adopte l'essai n° n d'une image
 * Autres options : --thinking MINIMAL|MEDIUM|HIGH, --no-style (sans image de style). Le plafond du registre (60 $) est le garde-fou.
 */
import { createHash } from 'node:crypto';
import { createReadStream, existsSync } from 'node:fs';
import { copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createInterface } from 'node:readline';
import sharp from 'sharp';
import { SPRITES } from '../../src/assets/catalog.ts';
import { CAP_USD, fileOf, isMain, matcher, MODELS, parseArgs, PRICE, RAW, REFS, ROOT, usd, WORK } from './config.ts';
import { at, callJson, download, generateUrl, gs, HttpError, list, num, upload, vertex } from './gcp.ts';
import { reserve, settle, spent } from './ledger.ts';
import { PROMPTS, type ImagePrompt } from './prompts.ts';

export interface Item { id: string; take: number; text: string; prompt: ImagePrompt; refs: { file: string; type: string }[] }
export type Thinking = 'MINIMAL' | 'MEDIUM' | 'HIGH';
interface JobFile {
  name: string; step: 'uploaded' | 'submitted' | 'ended' | 'extracted';
  ledger: string | null; resource: string | null; state: string; output: string;
  items: { id: string; take: number; hash: string }[];
}
const JOBS = path.join(WORK, 'jobs');
const hash = (s: string | Buffer): string => createHash('sha256').update(s).digest('hex').slice(0, 24);
export const rawFile = (id: string, take = 1): string => fileOf(RAW, take === 1 ? id : `${id}~${take}`, 'png');

// ───────────── Plan ─────────────
/** Image de style : celle déposée dans tools/assets/refs/<race>_<genre>.webp, sinon les références validées. */
export function styleRef(p: ImagePrompt): string | null {
  const kind = SPRITES[p.id]!.kind;
  if (kind === 'texture' || kind === 'scene') return null;
  const group = kind === 'building' ? 'building' : kind === 'unit' || kind === 'portrait' ? 'unit' : 'prop';
  for (const n of [`${p.race ?? 'any'}_${group}`, `any_${group}`]) for (const ext of ['webp', 'png']) { const f = path.join(REFS, `${n}.${ext}`); if (existsSync(f)) return f; }
  const style = path.join(ROOT, 'docs/style');
  return path.join(style, group === 'unit' ? (p.race === 'elf' ? 'ref_archer.webp' : 'ref_knight.webp') : p.race === 'undead' ? 'ref_undead.webp' : 'ref_palace.webp');
}
/** Sujets déjà validés par le propriétaire : on demande de les reproduire, pas seulement d'imiter leur style. */
const APPROVED: Record<string, string> = { 'b/human_palace_1': 'ref_palace.webp', 'b/undead_palace_1': 'ref_undead.webp', 'u/human_knight': 'ref_knight.webp', 'u/elf_archer': 'ref_archer.webp' };
const mime = (f: string): string => (f.endsWith('.webp') ? 'image/webp' : 'image/png');

export interface PlanOptions { only?: string | undefined; wave?: number | undefined; takes: number; force: boolean; style: boolean }
export interface Plan { items: Item[]; done: string[]; waiting: Item[] }
export function plan(o: PlanOptions): Plan {
  const ok = matcher(o.only), items: Item[] = [], done: string[] = [], waiting: Item[] = [];
  for (const p of PROMPTS) {
    if (!ok(p.id) || (o.wave !== undefined && o.wave !== (p.ref ? 2 : 1))) continue;
    if (!o.force && existsSync(rawFile(p.id))) { done.push(p.id); continue; }
    const refs: Item['refs'] = [], list = p.ref && !existsSync(rawFile(p.ref)) ? waiting : items;
    let text = p.text;
    if (p.ref) refs.push({ file: rawFile(p.ref), type: 'image/png' });
    const approved = APPROVED[p.id], style = approved ? path.join(ROOT, 'docs/style', approved) : o.style ? styleRef(p) : null;
    if (approved && style && existsSync(style)) {
      refs.push({ file: style, type: mime(style) });
      text += '\nThe attached reference image is the approved design of this very subject: reproduce it faithfully, in high definition.';
    } else if (style && existsSync(style)) {
      refs.push({ file: style, type: mime(style) });
      text += `\nThe ${p.ref ? 'second' : 'attached'} reference image only shows the expected craft style, simplicity and paper border: do not copy its subject.`;
    }
    for (let take = 1; take <= o.takes; take++) list.push({ id: p.id, take, prompt: p, refs, text });
  }
  return { items, done, waiting };
}

/** Coût estimé d'une image au tarif par lot. ~4 caractères par jeton de texte. */
export function estimate(i: Item): number {
  const input = i.text.length / 4 + i.refs.length * PRICE.tokensPerImage;
  return (input * PRICE.imageInPerM + PRICE.thoughtTokens * PRICE.imageTextOutPerM + PRICE.tokensPerImage * PRICE.imageOutPerM) / 1e6;
}
/** Coût réel d'après les jetons annoncés par la réponse. */
export function actualCost(usage: unknown): number {
  const input = num(at(usage, 'promptTokenCount')), out = num(at(usage, 'candidatesTokenCount')), think = num(at(usage, 'thoughtsTokenCount'));
  return (input * PRICE.imageInPerM + think * PRICE.imageTextOutPerM + out * PRICE.imageOutPerM) / 1e6;
}

/** Corps `generateContent`, identique en lot et en direct. Champs vérifiés dans la doc (images, fond transparent, lot). */
export function requestBody(i: Item, uris: readonly string[], thinking: Thinking): object {
  return {
    contents: [{ role: 'user', parts: [...uris.map((fileUri, k) => ({ fileData: { fileUri, mimeType: i.refs[k]!.type } })), { text: i.text }] }],
    generationConfig: {
      responseModalities: ['IMAGE'],
      thinkingConfig: { thinkingLevel: thinking },
      imageConfig: { aspectRatio: i.prompt.aspect, imageSize: '1K', background: i.prompt.background, imageOutputOptions: { mimeType: 'image/png' } },
    },
  };
}

// ───────────── Images reçues ─────────────
async function saveImage(response: unknown, id: string, take: number): Promise<string | null> {
  const parts = at(response, 'candidates', 0, 'content', 'parts');
  const part = Array.isArray(parts) ? (parts as unknown[]).find((p) => typeof at(p, 'inlineData', 'data') === 'string' && at(p, 'thought') !== true) : undefined;
  if (!part) return String(at(response, 'candidates', 0, 'finishReason') ?? at(response, 'promptFeedback', 'blockReason') ?? 'aucune image');
  const file = rawFile(id, take);
  await mkdir(path.dirname(file), { recursive: true });
  const data = Buffer.from(at(part, 'inlineData', 'data') as string, 'base64');
  // Garde une trace de l'ancienne version avant de l'écraser.
  if (existsSync(file)) await copyFile(file, file.replace(/\.png$/, `.old-${Date.now().toString(36)}.png`));
  if (at(part, 'inlineData', 'mimeType') === 'image/png') await writeFile(file, data); else await sharp(data).png().toFile(file);
  return null;
}

/** Dépouille un fichier de résultats : une ligne par requête, dans un ordre quelconque, reconnue à son texte. */
export async function extract(file: string, items: JobFile['items']): Promise<{ saved: string[]; failed: { id: string; why: string }[]; cost: number }> {
  const queue = new Map<string, JobFile['items']>();
  for (const i of items) queue.set(i.hash, [...(queue.get(i.hash) ?? []), i]);
  const saved: string[] = [], failed: { id: string; why: string }[] = [];
  let cost = 0;
  for await (const line of createInterface({ input: createReadStream(file), crlfDelay: Infinity })) {
    if (!line.trim()) continue;
    const row = JSON.parse(line) as unknown, parts = at(row, 'request', 'contents', 0, 'parts');
    const text = Array.isArray(parts) ? (parts as unknown[]).map((p) => at(p, 'text')).find((t) => typeof t === 'string' && t.length > 0) : undefined;
    const item = queue.get(hash(String(text)))?.shift();
    if (!item) { failed.push({ id: '?', why: 'ligne sans demande correspondante' }); continue; }
    cost += actualCost(at(row, 'response', 'usageMetadata'));
    const status = at(row, 'status'), why = typeof status === 'string' && status ? status.slice(0, 300) : await saveImage(at(row, 'response'), item.id, item.take);
    if (why) failed.push({ id: item.id, why }); else saved.push(item.id);
  }
  return { saved, failed, cost };
}

// ───────────── Lot ─────────────
const jobPath = (name: string): string => path.join(JOBS, `${name}.json`);
const save = async (j: JobFile): Promise<void> => { await mkdir(JOBS, { recursive: true }); await writeFile(jobPath(j.name), JSON.stringify(j, null, 1)); };
const pause = (ms: number): Promise<void> => new Promise((r) => { setTimeout(r, ms); });

async function uploadRefs(items: readonly Item[]): Promise<Map<string, string>> {
  const files = new Set(items.flatMap((i) => i.refs.map((r) => r.file))), uris = new Map<string, string>();
  const there = new Set((await list('refs/')).map((o) => o.name));
  for (const f of files) {
    const name = `refs/${hash(await readFile(f))}${path.extname(f)}`;
    uris.set(f, there.has(name) ? gs(name) : await upload(f, name, mime(f)));
  }
  return uris;
}
async function submit(items: readonly Item[], thinking: Thinking): Promise<JobFile> {
  const total = items.reduce((s, i) => s + estimate(i), 0), name = `images-${new Date().toISOString().replace(/[-:]|\..+/g, '')}`;
  const ledger = reserve('image', name, items.length, total);
  let sent = false;
  try {
    const uris = await uploadRefs(items), dir = path.join(JOBS, name);
    await mkdir(dir, { recursive: true });
    const input = path.join(dir, 'input.jsonl');
    await writeFile(input, items.map((i) => JSON.stringify({ request: requestBody(i, i.refs.map((r) => uris.get(r.file)!), thinking) })).join('\n') + '\n');
    const uri = await upload(input, `jobs/${name}/input.jsonl`, 'application/jsonl');
    const job: JobFile = { name, step: 'uploaded', ledger, resource: null, state: '', output: `jobs/${name}/output`, items: items.map((i) => ({ id: i.id, take: i.take, hash: hash(i.text) })) };
    await save(job);
    // Un envoi qui échoue ici n'a rien consommé. Pas de nouvel essai automatique : il pourrait créer deux lots.
    sent = true;
    const r = await callJson({ method: 'POST', url: vertex('v1', 'batchPredictionJobs'), json: {
      displayName: `royality-${name}`, model: `publishers/google/models/${MODELS.image}`,
      inputConfig: { instancesFormat: 'jsonl', gcsSource: { uris: [uri] } },
      outputConfig: { predictionsFormat: 'jsonl', gcsDestination: { outputUriPrefix: gs(job.output) } },
    } }, 1);
    job.resource = String(at(r, 'name')); job.state = String(at(r, 'state')); job.step = 'submitted';
    await save(job);
    console.log(`Lot envoyé : ${job.resource}`);
    return job;
  } catch (e) {
    if (!sent || e instanceof HttpError) settle(ledger, 0);
    else console.error('Coupure pendant l\'envoi : le lot existe peut-être. Vérifiez la console Google avant de relancer ; la dépense reste réservée.');
    throw e;
  }
}

const ENDED = new Set(['JOB_STATE_SUCCEEDED', 'JOB_STATE_PARTIALLY_SUCCEEDED', 'JOB_STATE_FAILED', 'JOB_STATE_CANCELLED', 'JOB_STATE_EXPIRED', 'JOB_STATE_PAUSED']);
async function follow(job: JobFile): Promise<void> {
  for (let last = ''; job.step === 'submitted';) {
    const id = job.resource!.split('/').pop()!, r = await callJson({ url: vertex('v1', `batchPredictionJobs/${id}`) });
    job.state = String(at(r, 'state'));
    const s = at(r, 'completionStats'), line = `${job.state}  réussies : ${String(at(s, 'successfulCount') ?? 0)}, échouées : ${String(at(s, 'failedCount') ?? 0)}`;
    if (line !== last) { console.log(`${new Date().toISOString().slice(11, 19)}  ${line}`); last = line; }
    if (ENDED.has(job.state)) { job.step = 'ended'; const err = at(r, 'error'); if (err) console.error('Erreur du lot :', JSON.stringify(err)); }
    await save(job);
    if (job.step === 'submitted') await pause(60000);
  }
}
async function collect(job: JobFile): Promise<void> {
  const files = (await list(`${job.output}/`)).filter((f) => f.name.endsWith('.jsonl') && f.size > 0);
  const saved: string[] = [], failed: { id: string; why: string }[] = [];
  let cost = 0, left = job.items;
  for (const [k, f] of files.entries()) {
    const local = path.join(JOBS, job.name, `output-${k}.jsonl`);
    await download(f.name, local);
    const r = await extract(local, left);
    saved.push(...r.saved); failed.push(...r.failed); cost += r.cost;
    left = left.filter((i) => !r.saved.includes(i.id) || i.take > 1);
  }
  if (job.ledger) settle(job.ledger, cost);
  job.step = 'extracted';
  await save(job);
  console.log(`${saved.length} image(s) reçue(s) dans ${RAW}, coût réel ${usd(cost)}.`);
  for (const f of failed) console.warn(`  échec ${f.id} : ${f.why}`);
  if (failed.length) console.log('Relancez la même commande : seules les images manquantes repartiront.');
}

/** Sans lot : réponse immédiate, au tarif normal (le double). Pour refaire deux ou trois images. */
async function direct(items: readonly Item[], thinking: Thinking): Promise<void> {
  const uris = await uploadRefs(items);
  for (const i of items) {
    const id = reserve('image', `${i.id} (direct)`, 1, estimate(i) * 2);
    try {
      const r = await callJson({ method: 'POST', url: generateUrl(MODELS.image), json: requestBody(i, i.refs.map((x) => uris.get(x.file)!), thinking) }, 3);
      settle(id, actualCost(at(r, 'usageMetadata')) * 2);
      const why = await saveImage(r, i.id, i.take);
      console.log(why ? `échec ${i.id} : ${why}` : `reçu ${i.id}${i.take > 1 ? ` (essai ${i.take})` : ''}`);
    } catch (e) { if (e instanceof HttpError) settle(id, 0); console.error(`échec ${i.id} : ${(e as Error).message}`); }
  }
}

export function describe(p: Plan): string {
  const sum = (l: readonly Item[]): number => l.reduce((s, i) => s + estimate(i), 0);
  const byKind = new Map<string, number>();
  for (const i of p.items) { const k = SPRITES[i.id]!.kind; byKind.set(k, (byKind.get(k) ?? 0) + 1); }
  return [
    `À générer : ${p.items.length} (${[...byKind].map(([k, n]) => `${n} ${k}`).join(', ') || 'rien'})`,
    `Déjà là : ${p.done.length}. En attente de leur image modèle (vague 2) : ${p.waiting.length}.`,
    `Coût estimé par lot : ${usd(sum(p.items))}${p.waiting.length ? `, puis ${usd(sum(p.waiting))} pour la vague 2` : ''}. Déjà engagé : ${usd(spent())} sur ${CAP_USD} $.`,
  ].join('\n');
}

async function main(): Promise<void> {
  const { words, opt, flag } = parseArgs(process.argv.slice(2)), cmd = words[0] ?? 'plan', thinking = (opt('thinking') ?? 'MEDIUM') as Thinking;
  if (cmd === 'pick') {
    const [, id, n] = words;
    if (!id || !n) throw new Error('Usage : batch.ts pick <id> <n>');
    await copyFile(rawFile(id, Number(n)), rawFile(id));
    console.log(`${id} ← essai ${n}`);
    return;
  }
  if (cmd === 'resume') {
    const names = (await readdir(JOBS).catch(() => [] as string[])).filter((f) => f.endsWith('.json')).sort(), name = words[1] ?? names.at(-1)?.replace(/\.json$/, '');
    if (!name) throw new Error('Aucun lot à reprendre.');
    const job = JSON.parse(await readFile(jobPath(name), 'utf8')) as JobFile;
    if (job.step === 'uploaded') throw new Error(`Le lot ${name} n'est jamais parti : relancez « run ».`);
    await follow(job);
    await collect(job);
    return;
  }
  const takes = Math.max(1, Number(opt('takes') ?? 1)), wave = opt('wave') && opt('wave') !== 'all' ? Number(opt('wave')) : undefined;
  const p = plan({ only: opt('only'), wave, takes, force: flag('force'), style: !flag('no-style') });
  console.log(describe(p));
  if (cmd === 'plan' || flag('dry-run')) {
    console.log('Simulation : rien n\'a été envoyé.');
    if (p.items[0]) {
      const i = p.items[0], file = path.join(WORK, 'dry-run.jsonl');
      await mkdir(WORK, { recursive: true });
      await writeFile(file, p.items.map((x) => JSON.stringify({ request: requestBody(x, x.refs.map((r) => gs(`refs/${path.basename(r.file)}`)), thinking) })).join('\n') + '\n');
      console.log(`Demandes complètes : ${file}\nPremière image : ${i.id} (${i.refs.map((r) => path.relative(ROOT, r.file)).join(', ') || 'sans modèle'})`);
    }
    return;
  }
  if (!p.items.length) return;
  if (cmd === 'direct') { await direct(p.items, thinking); return; }
  if (cmd !== 'run') throw new Error(`Commande inconnue : ${cmd}`);
  const job = await submit(p.items, thinking);
  if (flag('no-wait')) { console.log('Suivi plus tard : npx tsx tools/assets/batch.ts resume'); return; }
  await follow(job);
  await collect(job);
}
if (isMain(import.meta.url)) main().catch((e: unknown) => { console.error((e as Error).message); process.exitCode = 1; });
