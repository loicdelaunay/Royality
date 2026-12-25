/**
 * Lien vers un pair : choisit le transport (direct sinon relais) et garantit que les messages importants arrivent
 * une seule fois et dans l'ordre, même si le transport change en route.
 *
 * Trame : [incarnation, flux, q, fluxAcquitté, acquitté, message]
 *  - incarnation : tirée en entrant au salon ; elle change si la page du pair a été rechargée ;
 *  - flux : augmente quand l'émetteur repart de zéro (pair rechargé, file trop longue) ;
 *  - q : numéro du message dans le flux, 0 = volatil (jamais renvoyé : tours numérotés, statut, ping).
 */
import type { PeerId, PeerMsg } from './protocol.ts';
import type { NetTimings } from './timings.ts';
import { parsePeerMsg } from './validate.ts';
import { RtcChannel, parseSignal, type RtcSignal } from './rtc.ts';

export type LinkState = 'direct' | 'relay' | 'connecting' | 'lost';
export type Volatile = Extract<PeerMsg, { t: 'turns' | 'status' | 'ping' | 'pong' }>;

export interface LinkServices {
  /** Relais du serveur utilisable vers ce pair en ce moment ? */
  canRelay(peer: PeerId): boolean;
  relay(to: PeerId, raw: string): void;
  signal(to: PeerId, data: RtcSignal): void;
  deliver(from: PeerId, msg: PeerMsg): void;
  /** La page du pair a été rechargée : tout ce qu'il savait est perdu. */
  fresh(peer: PeerId): void;
  changed(): void;
}

const MAX_OUT = 3000;
const MAX_OUT_BYTES = 3_000_000;
const MAX_AHEAD = 4000;
const ACK_EVERY = 16;
const ACK_MS = 250;
/** Canal ouvert mais silencieux : il est cassé (les pings passent toutes les 2 s). */
const SILENT_CHANNEL_MS = 7000;

const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;

export class PeerLink {
  readonly peer: PeerId;
  name: string;
  /** Avis du serveur : ce pair a perdu sa connexion au serveur. */
  lost = false;
  heardAt = 0;
  rtt = 0;
  /** Messages non conformes reçus. */
  faults = 0;
  private readonly inc: string;
  private readonly sv: LinkServices;
  private readonly tm: NetTimings;
  private rtc: RtcChannel | null = null;
  // Émission
  private stream = 1;
  private q = 0;
  private out: { q: number; body: string }[] = [];
  private outBytes = 0;
  private sentAt = 0;
  // Réception
  private remote = '';
  private remoteStream = 0;
  private got = 0;
  private ahead = new Map<number, PeerMsg | null>();
  private ackDue = 0;
  private unacked = 0;
  private pingAt = 0;
  private last: LinkState = 'lost';

  constructor(peer: PeerId, name: string, inc: string, sv: LinkServices, tm: NetTimings) {
    this.inc = inc; this.peer = peer; this.name = name; this.sv = sv; this.tm = tm;
  }

  // ───────────────────────────── Transport ─────────────────────────────
  enableRtc(initiator: boolean, ice: RTCIceServer[]): void {
    if (this.rtc) return;
    this.rtc = new RtcChannel(initiator, ice, {
      signal: (d) => this.sv.signal(this.peer, d),
      // À l'ouverture rien n'est à renvoyer : ce qui est parti par le relais arrivera, et les numéros remettent l'ordre.
      open: () => { this.pingAt = 0; if (this.last === 'lost') this.resend(); this.refresh(); },
      close: () => { this.resend(); this.refresh(); },
      message: (raw) => this.receive(raw, true),
    });
  }
  disableRtc(): void {
    if (!this.rtc) return;
    this.rtc.dispose(); this.rtc = null;
    this.resend(); this.refresh();
  }
  onSignal(data: unknown): void {
    const sig = parseSignal(data);
    if (sig) void this.rtc?.accept(sig);
  }
  get direct(): boolean { return this.rtc?.open === true; }
  get up(): boolean { return this.direct || this.sv.canRelay(this.peer); }
  get relayed(): boolean { return !this.direct && this.sv.canRelay(this.peer); }
  get state(): LinkState {
    if (this.direct) return 'direct';
    if (!this.sv.canRelay(this.peer)) return 'lost';
    return this.rtc?.trying ? 'connecting' : 'relay';
  }
  private refresh(): void {
    const s = this.state;
    if (s !== this.last) { this.last = s; this.sv.changed(); }
  }
  /** Le relais vient de (re)devenir disponible. */
  relayUp(): void { this.rtc?.retrySoon(); this.pingAt = 0; this.resend(); this.refresh(); }

  private frame(q: number, body: string): string {
    return `["${this.inc}",${this.stream},${q},${this.remoteStream},${this.got},${body}]`;
  }
  private transmit(raw: string): boolean {
    if (this.rtc?.send(raw)) return true;
    if (!this.sv.canRelay(this.peer)) return false;
    this.sv.relay(this.peer, raw);
    return true;
  }

  // ───────────────────────────── Émission ─────────────────────────────
  send(msg: PeerMsg): void {
    const body = JSON.stringify(msg);
    // Pair absent trop longtemps : on jette la file, il redemandera l'état complet en revenant.
    if (this.out.length >= MAX_OUT || this.outBytes + body.length > MAX_OUT_BYTES) this.restart();
    const q = ++this.q;
    this.out.push({ q, body });
    this.outBytes += body.length;
    if (this.out.length === 1) this.sentAt = Date.now();
    if (this.transmit(this.frame(q, body))) this.acked();
  }
  sendVolatile(msg: Volatile): void {
    if (this.transmit(this.frame(0, JSON.stringify(msg)))) this.acked();
  }
  private acked(): void { this.ackDue = 0; this.unacked = 0; }
  private restart(): void { this.stream++; this.q = 0; this.out = []; this.outBytes = 0; }
  private resend(): void {
    this.sentAt = Date.now();
    if (this.out.length === 0 || !this.up) return;
    for (const m of this.out) if (!this.transmit(this.frame(m.q, m.body))) return;
  }

  tick(now: number): void {
    this.rtc?.tick(now, this.sv.canRelay(this.peer));
    if (this.direct && this.rtc && now - this.rtc.heardAt > SILENT_CHANNEL_MS) this.rtc.drop();
    if (this.up) {
      if (now - this.pingAt >= this.tm.pingMs) { this.pingAt = now; this.sendVolatile({ t: 'ping', at: Math.round(now) }); }
      if (this.out.length && now - this.sentAt > this.tm.resendMs) this.resend();
      if (this.ackDue && now >= this.ackDue) this.sendVolatile({ t: 'ping', at: Math.round(now) });
    }
    this.refresh();
  }

  // ───────────────────────────── Réception ─────────────────────────────
  receive(raw: string, direct = false): void {
    let f: unknown;
    try { f = JSON.parse(raw); } catch { this.faults++; return; }
    if (!Array.isArray(f) || f.length !== 6) { this.faults++; return; }
    const [inc, stream, q, ackStream, ack, body] = f as unknown[];
    if (typeof inc !== 'string' || inc.length > 24 || !isInt(stream) || !isInt(q) || !isInt(ackStream) || !isInt(ack)) { this.faults++; return; }
    const now = Date.now();
    this.heardAt = now;
    let reborn = false;
    if (inc !== this.remote) {
      reborn = this.remote !== '';
      this.remote = inc;
      this.listenTo(stream);
      if (reborn) this.restart();
    } else if (stream > this.remoteStream) this.listenTo(stream);
    if (ackStream === this.stream && this.out.length) this.forget(ack);
    if (reborn) {
      // Le canal ouvert menait à l'ancienne page.
      if (!direct && this.rtc) { this.rtc.drop(); this.rtc.retrySoon(); }
      this.sv.fresh(this.peer);
    }
    if (q !== 0) {
      if (stream < this.remoteStream) return;
      if (q <= this.got) { this.wantAck(now); return; }
    }
    const msg = parsePeerMsg(body);
    if (!msg) this.faults++;
    if (q === 0) {
      if (msg?.t === 'ping') this.sendVolatile({ t: 'pong', at: msg.at });
      else if (msg?.t === 'pong') { const d = now - msg.at; if (d >= 0 && d < 60_000) this.rtt = this.rtt ? this.rtt * 0.7 + d * 0.3 : d; }
      else if (msg) this.sv.deliver(this.peer, msg);
      return;
    }
    this.wantAck(now);
    if (q > this.got + 1) { if (this.ahead.size < MAX_AHEAD) this.ahead.set(q, msg); return; }
    this.got = q;
    if (msg) this.sv.deliver(this.peer, msg);
    while (this.ahead.has(this.got + 1)) {
      const next = this.ahead.get(++this.got);
      this.ahead.delete(this.got);
      if (next) this.sv.deliver(this.peer, next);
    }
  }
  private listenTo(stream: number): void { this.remoteStream = stream; this.got = 0; this.ahead.clear(); }
  private forget(ack: number): void {
    let i = 0;
    while (i < this.out.length && this.out[i]!.q <= ack) this.outBytes -= this.out[i++]!.body.length;
    if (i) { this.out.splice(0, i); this.sentAt = Date.now(); }
  }
  private wantAck(now: number): void {
    this.ackDue ||= now + ACK_MS;
    if (++this.unacked >= ACK_EVERY) this.ackDue = now;
  }
  dispose(): void { this.rtc?.dispose(); this.rtc = null; this.out = []; this.ahead.clear(); }
}
/** Trame d'une diffusion par le relais : ni flux ni acquittement, le même texte part à tous. */
export const broadcastFrame = (inc: string, msg: Volatile): string => `["${inc}",0,0,0,0,${JSON.stringify(msg)}]`;
