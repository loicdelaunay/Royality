/** Lot d'images, musique et voix contre un faux Google local : format des demandes, reprise, coûts réels. Rien n'est facturé. */
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const dir = mkdtempSync(path.join(tmpdir(), 'royality-google-')), root = path.resolve(import.meta.dirname, '../..');
const objects = new Map<string, Buffer>(), calls: { method: string; url: string; auth: string; json: unknown }[] = [];
let server: Server, base = '', polls = 0, refuse = '';
const png = await sharp({ create: { width: 64, height: 64, channels: 4, background: { r: 255, g: 0, b: 255, alpha: 0.5 } } }).png().toBuffer();
const usage = { promptTokenCount: 1000, candidatesTokenCount: 1120, thoughtsTokenCount: 600 };

interface Row { request: { contents: { parts: { text?: string; fileData?: { fileUri: string; mimeType: string } }[] }[]; generationConfig: Record<string, unknown> } }
/** Exécute le « lot » : réponses dans le désordre, et une ligne en échec si `refuse` apparaît dans la consigne. */
function runBatch(input: string, prefix: string): void {
  const rows = objects.get(input)!.toString().trim().split('\n').map((l) => JSON.parse(l) as Row).reverse();
  const out = rows.map((r) => {
    const parts = r.request.contents[0]!.parts.map((p) => ({ fileData: p.fileData ?? null, text: p.text ?? null })), bad = refuse && parts.some((p) => p.text?.includes(refuse));
    return JSON.stringify({ status: bad ? 'Bad Request: {"error": {"code": 400}}' : '', processed_time: 'x', request: { contents: [{ role: 'user', parts }] }, response: bad ? {} : { candidates: [{ content: { role: 'model', parts: [{ inlineData: { mimeType: 'image/png', data: png.toString('base64') } }] }, finishReason: 'STOP' }], usageMetadata: usage } });
  });
  objects.set(`${prefix}/prediction-model-x/predictions.jsonl`, Buffer.from(out.join('\n') + '\n'));
}
let tone: Buffer = Buffer.alloc(0);

beforeAll(async () => {
  tone = await new Promise<Buffer>((ok, ko) => {
    const p = spawn('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=330:duration=6', '-af', 'afade=t=in:d=0.5,afade=t=out:st=4.5:d=1.5,adelay=500', '-f', 'mp3', '-']), out: Buffer[] = [];
    p.stdout.on('data', (d: Buffer) => { out.push(d); }); p.on('error', ko); p.on('close', () => { ok(Buffer.concat(out)); });
  });
  server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (d: Buffer) => { chunks.push(d); });
    req.on('end', () => {
      const body = Buffer.concat(chunks), u = new URL(req.url!, 'http://x'), media = u.searchParams.get('uploadType') === 'media', json: unknown = !media && body.length ? JSON.parse(body.toString()) : null;
      calls.push({ method: req.method!, url: u.pathname, auth: String(req.headers.authorization), json });
      const send = (v: unknown): void => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(v)); };
      if (media) { objects.set(u.searchParams.get('name')!, body); send({}); return; }
      if (u.pathname.startsWith('/storage.googleapis.com/')) {
        if (u.searchParams.get('alt') === 'media') { res.end(objects.get(decodeURIComponent(u.pathname.split('/o/')[1]!))); return; }
        const prefix = u.searchParams.get('prefix') ?? '';
        send({ items: [...objects].filter(([k]) => k.startsWith(prefix)).map(([name, b]) => ({ name, size: String(b.length) })) });
        return;
      }
      const job = 'projects/p/locations/global/batchPredictionJobs/42';
      if (u.pathname.endsWith('/batchPredictionJobs') && req.method === 'POST') {
        const j = json as { inputConfig: { gcsSource: { uris: string[] } }; outputConfig: { gcsDestination: { outputUriPrefix: string } } }, key = (s: string): string => s.replace(/^gs:\/\/[^/]+\//, '');
        runBatch(key(j.inputConfig.gcsSource.uris[0]!), key(j.outputConfig.gcsDestination.outputUriPrefix)); polls = 0;
        send({ name: job, state: 'JOB_STATE_PENDING' }); return;
      }
      if (u.pathname.endsWith('/batchPredictionJobs/42')) { polls++; send({ name: job, state: 'JOB_STATE_SUCCEEDED', completionStats: { successfulCount: '1' } }); return; }
      if (u.pathname.endsWith('/interactions')) { send({ status: 'completed', steps: [{ type: 'model_output', content: [{ type: 'text', text: 'desc' }] }, { type: 'model_output', content: [{ type: 'audio', mime_type: 'audio/mpeg', data: tone.toString('base64') }] }] }); return; }
      if (u.pathname.endsWith(':generateContent')) { send({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/wav', data: tone.toString('base64') } }] } }], usageMetadata: { promptTokenCount: 20, candidatesTokenCount: 100 } }); return; }
      res.statusCode = 404; res.end('{}');
    });
  });
  await new Promise<void>((ok) => { server.listen(0, '127.0.0.1', ok); });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => { server.close(); rmSync(dir, { recursive: true, force: true }); });

function tool(script: string, ...args: string[]): Promise<{ code: number; out: string }> {
  return new Promise((ok) => {
    const p = spawn(process.execPath, [path.join(root, 'node_modules/tsx/dist/cli.mjs'), path.join(root, 'tools/assets', script), ...args], { cwd: root, env: { ...process.env, ROYALITY_FAKE_GOOGLE: base, NO_PROXY: '127.0.0.1', no_proxy: '127.0.0.1', GOOGLE_ACCESS_TOKEN: '', ROYALITY_WORK: `${dir}/work`, ROYALITY_OUT: `${dir}/out`, ROYALITY_LEDGER: `${dir}/ledger.json` } });
    let out = '';
    p.stdout.on('data', (d: Buffer) => { out += d.toString(); }); p.stderr.on('data', (d: Buffer) => { out += d.toString(); });
    p.on('close', (code) => { ok({ code: code ?? 1, out }); });
  });
}
const ledger = (): { entries: { kind: string; actual: number | null; estimated: number }[] } => JSON.parse(readFileSync(`${dir}/ledger.json`, 'utf8')) as ReturnType<typeof ledger>;
const raw = (id: string): boolean => existsSync(`${dir}/work/raw/${id}.png`);

describe('génération (faux Google)', () => {
  it('--dry-run n’envoie rien', async () => {
    for (const s of ['batch.ts', 'music.ts', 'voices.ts']) { const r = await tool(s, 'run', '--dry-run'); expect(r.code, r.out).toBe(0); expect(r.out).toMatch(/\$/); }
    expect(calls).toHaveLength(0);
    expect(existsSync(`${dir}/ledger.json`)).toBe(false);
  });
  it('envoie un lot, récupère les images, puis ne relance que les manquantes et la vague 2', async () => {
    refuse = 'grumpy yellow-green';
    const a = await tool('batch.ts', 'run', '--only', 'u/human_knight*,u/mon_slime,t/paper');
    expect(a.out).toMatch(/échec u\/mon_slime/);
    expect([raw('u/human_knight'), raw('u/human_knight_atk'), raw('u/mon_slime'), raw('t/paper')]).toEqual([true, false, false, true]);
    const post = calls.find((c) => c.method === 'POST' && c.url.endsWith('/batchPredictionJobs'))!;
    expect(post.url).toBe('/aiplatform.googleapis.com/v1/projects/galaxyvoyager/locations/global/batchPredictionJobs');
    expect(post.auth).toBe('Bearer proxy-injected');
    expect(post.json).toMatchObject({ model: 'publishers/google/models/gemini-nano-banana-3', inputConfig: { instancesFormat: 'jsonl' }, outputConfig: { predictionsFormat: 'jsonl' } });
    const rows = [...objects].find(([k]) => k.endsWith('input.jsonl'))![1].toString().trim().split('\n').map((l) => JSON.parse(l) as Row), sent = rows.find((r) => JSON.stringify(r).includes('chubby knight'))!;
    expect(sent.request.generationConfig).toEqual({ responseModalities: ['IMAGE'], thinkingConfig: { thinkingLevel: 'MEDIUM' }, imageConfig: { aspectRatio: '1:1', imageSize: '1K', background: 'TRANSPARENT', imageOutputOptions: { mimeType: 'image/png' } } });
    // Paramètres que le modèle refuse par une erreur 400.
    expect(JSON.stringify(rows)).not.toMatch(/temperature|topP|topK|"seed"/);
    const cost = (1000 * 0.75 + 600 * 3.75 + 1120 * 15) / 1e6;
    expect(ledger().entries[0]!.actual).toBeCloseTo(2 * cost, 4);

    refuse = '';
    const b = await tool('batch.ts', 'run', '--only', 'u/human_knight*,u/mon_slime,t/paper');
    expect(b.out).toMatch(/À générer : 2/);
    expect([raw('u/human_knight_atk'), raw('u/mon_slime')]).toEqual([true, true]);
    const wave2 = [...objects].filter(([k]) => k.endsWith('input.jsonl')).at(-1)![1].toString();
    expect(wave2).toMatch(/gs:\/\/galaxyvoyager-royality\/refs\/[0-9a-f]+\.png/);
    expect((await tool('batch.ts', 'run', '--only', 'u/human_knight*')).out).toMatch(/À générer : 0/);
  });
  it('reprend un lot envoyé sans attendre', async () => {
    const a = await tool('batch.ts', 'run', '--only', 'i/gold', '--no-wait');
    expect(a.out).toMatch(/resume/);
    expect(raw('i/gold')).toBe(false);
    expect(ledger().entries.at(-1)!.actual).toBeNull();
    const b = await tool('batch.ts', 'resume');
    expect(b.code, b.out).toBe(0);
    expect(raw('i/gold')).toBe(true);
    expect(ledger().entries.at(-1)!.actual).not.toBeNull();
  });
  it('produit musiques et voix prêtes à jouer', async () => {
    const m = await tool('music.ts', 'run', '--only', 'menu,victory');
    expect(m.code, m.out).toBe(0);
    expect(existsSync(`${dir}/out/music/menu.mp3`)).toBe(true);
    // La boucle perd son silence et sa fin qui s'éteint ; le final garde la sienne.
    const len = (id: string): number => Number(new RegExp(`${id}\\.mp3 : (\\d+) s`).exec(m.out)?.[1]);
    expect(len('menu')).toBeLessThan(6);
    expect(len('victory')).toBeGreaterThanOrEqual(len('menu'));
    const v = await tool('voices.ts', 'run', '--only', 'dwarf/palaceAttacked_*,elf/gift_1,campaign/m04.scribe.*');
    expect(v.code, v.out).toBe(0);
    const index = JSON.parse(readFileSync(`${dir}/out/voice/index.json`, 'utf8')) as unknown;
    // elf/gift_1 seul ne compte pas : sans la réplique 0, le jeu ne saurait pas laquelle manque.
    expect(index).toEqual({ version: 1, lang: 'fr', lines: { human: {}, elf: {}, dwarf: { palaceAttacked: 3 }, undead: {} }, campaign: ['m04.scribe.0'] });
    expect(existsSync(`${dir}/out/voice/campaign/m04.scribe.0.mp3`)).toBe(true);
    const say = calls.find((c) => c.url.endsWith('gemini-3.8-flash-tts:generateContent') && JSON.stringify(c.json).includes('Algenib'))!;
    expect(say.json).toMatchObject({ contents: [{ parts: [{ speechMetadata: { style: 'gruff, hearty, loud, panicked, urgent' } }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { voice: 'Algenib' } } } });
    expect(ledger().entries.filter((e) => e.kind === 'voice').every((e) => e.actual === (20 * 1 + 100 * 18) / 1e6)).toBe(true);
  });
});
