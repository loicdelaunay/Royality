/** Canal direct vers un pair (WebRTC DataChannel fiable et ordonné). La signalisation passe par le serveur. */
import { isObj } from './validate.ts';

export type RtcSignal =
  | { k: 'offer'; n: number; sdp: string }
  | { k: 'answer'; n: number; sdp: string }
  | { k: 'ice'; n: number; c: RTCIceCandidateInit | null };

export interface RtcEvents {
  signal(data: RtcSignal): void;
  open(): void;
  /** Le canal ouvert vient de tomber. */
  close(): void;
  message(raw: string): void;
}

/** Temps laissé à une tentative, puis pauses entre deux tentatives (réseaux qui bloquent l'UDP : inutile d'insister). */
const ATTEMPT_MS = 15_000;
const RETRY_MS = [1500, 5000, 15_000, 45_000, 120_000];
/** « disconnected » se répare souvent seul (changement de point d'accès Wi-Fi). */
const DISCONNECT_GRACE_MS = 5000;

export function parseSignal(v: unknown): RtcSignal | null {
  if (!isObj(v) || typeof v.n !== 'number' || !Number.isSafeInteger(v.n)) return null;
  if ((v.k === 'offer' || v.k === 'answer') && typeof v.sdp === 'string' && v.sdp.length < 20_000) return { k: v.k, n: v.n, sdp: v.sdp };
  if (v.k !== 'ice') return null;
  if (v.c === null) return { k: 'ice', n: v.n, c: null };
  if (!isObj(v.c) || typeof v.c.candidate !== 'string' || v.c.candidate.length > 1000) return null;
  return { k: 'ice', n: v.n, c: {
    candidate: v.c.candidate,
    sdpMid: typeof v.c.sdpMid === 'string' ? v.c.sdpMid : null,
    sdpMLineIndex: typeof v.c.sdpMLineIndex === 'number' ? v.c.sdpMLineIndex : null,
  } };
}

export class RtcChannel {
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  /** Numéro de tentative, croissant même après un rechargement de page : écarte les signaux attardés. */
  private n = 0;
  private startedAt = 0;
  private retryAt = 0;
  private fails = 0;
  private brokenAt = 0;
  private pendingIce: (RTCIceCandidateInit | null)[] = [];
  private hasRemote = false;
  private disposed = false;
  heardAt = 0;
  private readonly initiator: boolean;
  private readonly ice: RTCIceServer[];
  private readonly on: RtcEvents;

  constructor(initiator: boolean, ice: RTCIceServer[], on: RtcEvents) {
    this.initiator = initiator; this.ice = ice; this.on = on;
  }
  get open(): boolean { return this.dc?.readyState === 'open'; }
  /** Première tentative encore en cours : on espère mieux que le relais. */
  get trying(): boolean { return this.pc !== null && !this.open && this.fails === 0; }

  send(raw: string): boolean {
    if (!this.dc || this.dc.readyState !== 'open') return false;
    try { this.dc.send(raw); return true; } catch { this.drop(); return false; }
  }

  tick(now: number, canSignal: boolean): void {
    if (this.disposed) return;
    if (this.pc && !this.open && now - this.startedAt > ATTEMPT_MS) this.drop();
    if (this.brokenAt && now - this.brokenAt > DISCONNECT_GRACE_MS) this.drop();
    if (!this.pc && this.initiator && canSignal && now >= this.retryAt) void this.offer(now);
  }
  /** Le réseau vient de changer, ou le pair est revenu : on retente sans attendre. */
  retrySoon(): void { if (!this.open) { this.fails = 0; this.retryAt = 0; } }

  private build(n: number): RTCPeerConnection {
    this.teardown();
    this.n = n;
    this.startedAt = Date.now();
    this.hasRemote = false;
    this.pendingIce = [];
    const pc = new RTCPeerConnection({ iceServers: this.ice });
    this.pc = pc;
    pc.onicecandidate = (e) => { if (this.pc === pc) this.on.signal({ k: 'ice', n, c: e.candidate ? { candidate: e.candidate.candidate, sdpMid: e.candidate.sdpMid, sdpMLineIndex: e.candidate.sdpMLineIndex } : null }); };
    pc.onconnectionstatechange = () => {
      if (this.pc !== pc) return;
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') this.drop();
      else if (pc.connectionState === 'disconnected') this.brokenAt = Date.now();
      else if (pc.connectionState === 'connected') this.brokenAt = 0;
    };
    pc.ondatachannel = (e) => { if (this.pc === pc && !this.initiator) this.adopt(e.channel, pc); };
    return pc;
  }
  private adopt(dc: RTCDataChannel, pc: RTCPeerConnection): void {
    this.dc = dc;
    dc.onopen = () => {
      if (this.pc !== pc) return;
      this.fails = 0; this.brokenAt = 0; this.heardAt = Date.now();
      this.on.open();
    };
    dc.onmessage = (e: MessageEvent<unknown>) => {
      if (this.pc !== pc || typeof e.data !== 'string') return;
      this.heardAt = Date.now();
      this.on.message(e.data);
    };
    dc.onclose = () => { if (this.pc === pc) this.drop(); };
    dc.onerror = () => { if (this.pc === pc && dc.readyState !== 'open') this.drop(); };
  }

  private async offer(now: number): Promise<void> {
    const pc = this.build(Math.max(this.n + 1, now));
    const n = this.n;
    try {
      this.adopt(pc.createDataChannel('royality', { ordered: true }), pc);
      await pc.setLocalDescription(await pc.createOffer());
      if (this.pc === pc && pc.localDescription) this.on.signal({ k: 'offer', n, sdp: pc.localDescription.sdp });
    } catch { if (this.pc === pc) this.drop(); }
  }

  async accept(sig: RtcSignal): Promise<void> {
    if (this.disposed) return;
    try {
      if (sig.k === 'offer') {
        // Pas plus d'une connexion neuve toutes les 300 ms : une rafale d'offres étoufferait l'onglet.
        if (this.initiator || sig.n <= this.n || Date.now() - this.startedAt < 300) return;
        const pc = this.build(sig.n);
        await pc.setRemoteDescription({ type: 'offer', sdp: sig.sdp });
        await this.remoteReady(pc);
        await pc.setLocalDescription(await pc.createAnswer());
        if (this.pc === pc && pc.localDescription) this.on.signal({ k: 'answer', n: sig.n, sdp: pc.localDescription.sdp });
        return;
      }
      const pc = this.pc;
      if (!pc || sig.n !== this.n) return;
      if (sig.k === 'answer') {
        if (!this.initiator || pc.signalingState !== 'have-local-offer') return;
        await pc.setRemoteDescription({ type: 'answer', sdp: sig.sdp });
        await this.remoteReady(pc);
      } else if (this.hasRemote) await pc.addIceCandidate(sig.c ?? undefined);
      else if (this.pendingIce.length < 64) this.pendingIce.push(sig.c);
    } catch { /* signal périmé ou incompatible : le délai de tentative fera le ménage */ }
  }
  private async remoteReady(pc: RTCPeerConnection): Promise<void> {
    if (this.pc !== pc) return;
    this.hasRemote = true;
    const list = this.pendingIce;
    this.pendingIce = [];
    for (const c of list) await pc.addIceCandidate(c ?? undefined).catch(() => { /* candidat inutilisable */ });
  }

  /** Abandonne la connexion courante et programme la suivante. */
  drop(): void {
    if (!this.pc) return;
    const wasOpen = this.dc !== null && this.dc.readyState !== 'connecting' && this.heardAt > 0;
    this.teardown();
    this.retryAt = Date.now() + (wasOpen ? 500 : RETRY_MS[Math.min(this.fails, RETRY_MS.length - 1)]!);
    if (!wasOpen) this.fails++;
    this.heardAt = 0;
    if (wasOpen) this.on.close();
  }
  private teardown(): void {
    const { pc, dc } = this;
    this.pc = null; this.dc = null; this.brokenAt = 0;
    if (dc) { dc.onopen = dc.onclose = dc.onmessage = dc.onerror = null; try { dc.close(); } catch { /* déjà fermé */ } }
    if (pc) { pc.onicecandidate = pc.onconnectionstatechange = pc.ondatachannel = null; pc.close(); }
  }
  dispose(): void { this.disposed = true; this.teardown(); }
}
