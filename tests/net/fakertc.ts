/** RTCPeerConnection en mémoire : même enchaînement que le vrai (offre, réponse, candidats, ouverture), avec pannes à la demande. */
type Handler<E> = ((e: E) => void) | null;
let nextId = 1;
const all = new Map<number, FakePc>();
/** Paires de réseaux qui ne se joignent pas (NAT strict, pare-feu). */
export const network = { blocked: false, latency: 3 };

class FakeDc {
  readyState: 'connecting' | 'open' | 'closed' = 'connecting';
  onopen: Handler<unknown> = null; onclose: Handler<unknown> = null; onerror: Handler<unknown> = null; onmessage: Handler<{ data: unknown }> = null;
  other: FakeDc | null = null;
  /** Trous noirs : les données partent mais n'arrivent plus, sans aucune erreur. */
  void = false;
  send(data: string): void {
    if (this.readyState !== 'open') throw new Error('canal fermé');
    const o = this.other;
    if (this.void || !o) return;
    setTimeout(() => { if (o.readyState === 'open') o.onmessage?.({ data }); }, network.latency);
  }
  close(): void { this.end(); const o = this.other; setTimeout(() => o?.end(), network.latency); }
  end(): void { if (this.readyState === 'closed') return; this.readyState = 'closed'; this.onclose?.({}); }
}
export class FakePc {
  readonly id = nextId++;
  signalingState = 'stable'; connectionState = 'new';
  localDescription: { type: string; sdp: string } | null = null;
  dc: FakeDc | null = null;
  peer: FakePc | null = null;
  onicecandidate: Handler<{ candidate: null }> = null; onconnectionstatechange: Handler<unknown> = null; ondatachannel: Handler<{ channel: unknown }> = null;
  constructor() { all.set(this.id, this); }
  createDataChannel(): FakeDc { return this.dc = new FakeDc(); }
  createOffer(): Promise<{ type: string; sdp: string }> { return Promise.resolve({ type: 'offer', sdp: String(this.id) }); }
  createAnswer(): Promise<{ type: string; sdp: string }> { return Promise.resolve({ type: 'answer', sdp: String(this.id) }); }
  setLocalDescription(d: { type: string; sdp: string }): Promise<void> {
    this.localDescription = d;
    this.signalingState = d.type === 'offer' ? 'have-local-offer' : 'stable';
    setTimeout(() => this.onicecandidate?.({ candidate: null }), 1);
    return Promise.resolve();
  }
  setRemoteDescription(d: { type: string; sdp: string }): Promise<void> {
    this.peer = all.get(Number(d.sdp)) ?? null;
    this.signalingState = 'stable';
    if (d.type === 'answer' && this.peer && !network.blocked) setTimeout(() => this.join(this.peer!), network.latency);
    return Promise.resolve();
  }
  addIceCandidate(): Promise<void> { return Promise.resolve(); }
  private join(o: FakePc): void {
    if (this.connectionState === 'closed' || o.connectionState === 'closed' || !this.dc) return;
    const far = new FakeDc();
    o.dc = far; far.other = this.dc; this.dc.other = far;
    this.connectionState = o.connectionState = 'connected';
    o.ondatachannel?.({ channel: far });
    for (const d of [this.dc, far]) { d.readyState = 'open'; d.onopen?.({}); }
  }
  close(): void { this.connectionState = 'closed'; this.dc?.close(); all.delete(this.id); }
}
export function installFakeRtc(): () => void {
  const g = globalThis as { RTCPeerConnection?: unknown };
  const old = g.RTCPeerConnection;
  g.RTCPeerConnection = FakePc;
  network.blocked = false;
  return () => { g.RTCPeerConnection = old; for (const p of all.values()) p.close(); all.clear(); };
}
/** Coupe tous les canaux ouverts : brutalement, ou en silence. */
export function breakChannels(silent: boolean): number {
  let n = 0;
  for (const p of all.values()) if (p.dc?.readyState === 'open') { n++; if (silent) p.dc.void = true; else p.dc.end(); }
  return n;
}
