/** Transport d'un instantané : JSON → gzip → base64 → morceaux, et retour. */
import { TICKS_PER_TURN, type MatchConfig } from '../sim/types.ts';
import type { PeerId, PeerMsg } from './protocol.ts';
import { isObj } from './validate.ts';

type Begin = Extract<PeerMsg, { t: 'snapBegin' }>;
type Chunk = Extract<PeerMsg, { t: 'snapChunk' }>;

const CHUNK_BYTES = 9000;        // 12 000 caractères en base64
const MAX_JSON = 64 * 1024 * 1024;

export interface Packed { bytes: number; chunks: string[] }

async function drain(stream: ReadableStream<Uint8Array>, max: number): Promise<Uint8Array<ArrayBuffer>> {
  const parts: Uint8Array[] = [];
  let total = 0;
  const reader = stream.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    // Une archive piégée peut se dilater mille fois.
    if (total > max) { await reader.cancel(); throw new Error('instantané trop volumineux'); }
    parts.push(value);
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
const pipe = (data: Uint8Array<ArrayBuffer>, t: CompressionStream | DecompressionStream): ReadableStream<Uint8Array> =>
  new Blob([data]).stream().pipeThrough(t as unknown as ReadableWritablePair<Uint8Array, Uint8Array<ArrayBuffer>>);

export async function pack(json: string): Promise<Packed> {
  const raw = new TextEncoder().encode(json);
  // Navigateur sans CompressionStream : on envoie tel quel, le destinataire reconnaît le gzip à sa signature.
  const data = typeof CompressionStream === 'function' ? await drain(pipe(raw, new CompressionStream('gzip')), MAX_JSON) : raw;
  const chunks: string[] = [];
  for (let i = 0; i < data.length; i += CHUNK_BYTES) chunks.push(btoa(String.fromCharCode(...data.subarray(i, i + CHUNK_BYTES))));
  return { bytes: data.length, chunks };
}
export async function unpack(p: Packed): Promise<string> {
  const data = new Uint8Array(p.bytes);
  let at = 0;
  for (const c of p.chunks) {
    const bin = atob(c);
    if (at + bin.length > data.length) throw new Error('instantané incohérent');
    for (let i = 0; i < bin.length; i++) data[at++] = bin.charCodeAt(i);
  }
  if (at !== data.length) throw new Error('instantané incomplet');
  const zipped = data[0] === 0x1f && data[1] === 0x8b;
  return new TextDecoder().decode(zipped ? await drain(pipe(data, new DecompressionStream('gzip')), MAX_JSON) : data);
}

export interface Snapshot {
  json: string; turn: number; config: MatchConfig; peers: (PeerId | null)[]; matchId: string; acks: number[]; epoch: number; from: PeerId;
}

/** L'état correspond-il à son en-tête ? Un tick décalé ferait diverger la partie sans que les empreintes le voient. */
function coherent(s: Snapshot): boolean {
  try {
    const st: unknown = JSON.parse(s.json);
    return isObj(st) && st.tick === (s.turn + 1) * TICKS_PER_TURN && Array.isArray(st.players) && st.players.length === s.config.players.length && st.players.every(isObj);
  } catch { return false; }
}

/**
 * Demande un instantané et le reconstitue. Si le premier pair sollicité ne répond pas (hôte à l'onglet caché…),
 * le suivant est essayé.
 */
export class SnapshotFetcher {
  private asked: PeerId[] = [];
  private askedAt = 0;
  private wanted = false;
  private cur: { from: PeerId; begin: Begin; parts: string[] } | null = null;
  private heardAt = 0;
  private job = 0;
  private readonly ask: (peer: PeerId) => void;
  private readonly candidates: () => PeerId[];
  private readonly retryMs: number;
  private readonly done: (s: Snapshot) => boolean;

  constructor(o: { ask(peer: PeerId): void; candidates(): PeerId[]; retryMs: number; /** Rend false si l'état s'avère inutilisable : le pair suivant sera sollicité. */ done(s: Snapshot): boolean }) {
    this.ask = (p) => o.ask(p); this.candidates = () => o.candidates(); this.retryMs = o.retryMs; this.done = (s) => o.done(s);
  }
  get active(): boolean { return this.wanted; }
  want(): void {
    if (this.wanted) return;
    this.wanted = true; this.asked = []; this.askedAt = 0; this.cur = null;
  }
  cancel(): void { this.wanted = false; this.cur = null; this.job++; }

  tick(now: number): void {
    if (!this.wanted || now - Math.max(this.askedAt, this.heardAt) < this.retryMs) return;
    const all = this.candidates();
    if (all.length === 0) return;
    const next = all.find((p) => !this.asked.includes(p));
    if (!next) this.asked = [];
    const peer = next ?? all[0]!;
    this.asked.push(peer);
    this.askedAt = now;
    this.ask(peer);
  }
  /** `trusted` : l'hôte peut envoyer un instantané sans qu'on l'ait demandé (désynchronisation). */
  receive(from: PeerId, msg: Begin | Chunk, trusted: boolean): void {
    if (!trusted && !(this.wanted && this.asked.includes(from))) return;
    if (msg.t === 'snapBegin') { this.cur = { from, begin: msg, parts: [] }; this.heardAt = Date.now(); return; }
    const c = this.cur;
    if (!c || c.from !== from || msg.i !== c.parts.length) return;
    c.parts.push(msg.data);
    this.heardAt = Date.now();
    if (c.parts.length < c.begin.chunks) return;
    this.cur = null;
    const job = ++this.job;
    const b = c.begin;
    unpack({ bytes: b.bytes, chunks: c.parts }).then((json) => {
      if (job !== this.job) return;
      const others = this.wanted ? this.asked.filter((p) => p !== from) : [];
      this.wanted = false; this.askedAt = 0; this.heardAt = 0;
      const s: Snapshot = { json, turn: b.turn, config: b.config, peers: b.peers, matchId: b.matchId, acks: b.acks ?? [], epoch: b.epoch ?? 0, from };
      if (coherent(s) && this.done(s)) return;
      this.wanted = true; this.askedAt = Date.now(); this.asked = [...others, from];
    }, () => { /* illisible : tick() redemandera */ });
  }
}
