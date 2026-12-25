/** Connexion au serveur : ouverture, présentation, battement, reconnexion exponentielle. */
import { signal } from '@preact/signals';
import type { ClientMsg, ServerMsg } from './protocol.ts';
import type { NetTimings } from './timings.ts';
import { isObj } from './validate.ts';

export interface SocketEvents {
  /** Message de présentation, reconstruit à chaque tentative (jeton de reprise). */
  hello(): Extract<ClientMsg, { t: 'hello' }>;
  message(msg: ServerMsg): void;
  /** Connexion perdue (elle sera retentée, sauf `final`). */
  down(final: null | 'version' | 'replaced' | 'idle' | 'rate'): void;
}
const FINAL: Record<number, 'version' | 'replaced' | 'idle'> = { 4000: 'version', 4001: 'replaced', 4003: 'idle' };

export class ServerSocket {
  readonly status = signal<'offline' | 'connecting' | 'online'>('offline');
  private ws: WebSocket | null = null;
  private wanted = false;
  private tries = 0;
  private retryAt = 0;
  private openedAt = 0;
  private heardAt = 0;
  private pingAt = 0;
  private readonly url: string;
  private readonly on: SocketEvents;
  private readonly tm: NetTimings;

  constructor(url: string, tm: NetTimings, on: SocketEvents) { this.url = url; this.tm = tm; this.on = on; }

  open(): void {
    if (this.wanted) return;
    this.wanted = true; this.tries = 0;
    this.dial();
  }
  close(): void {
    this.wanted = false;
    this.drop();
    this.status.value = 'offline';
  }
  get online(): boolean { return this.status.peek() === 'online'; }

  private dial(): void {
    this.status.value = 'connecting';
    this.openedAt = this.heardAt = Date.now();
    let ws: WebSocket;
    try { ws = new WebSocket(this.url); } catch { this.lost(0); return; }
    this.ws = ws;
    ws.onopen = () => { if (this.ws === ws) ws.send(JSON.stringify(this.on.hello())); };
    ws.onmessage = (e: MessageEvent<unknown>) => {
      if (this.ws !== ws || typeof e.data !== 'string') return;
      this.heardAt = Date.now();
      let msg: unknown;
      try { msg = JSON.parse(e.data); } catch { return; }
      if (!isObj(msg) || typeof msg.t !== 'string') return;
      if (msg.t === 'pong') return;
      if (msg.t === 'welcome') { this.tries = 0; this.pingAt = Date.now(); this.status.value = 'online'; }
      this.on.message(msg as unknown as ServerMsg);
    };
    ws.onclose = (e: CloseEvent) => { if (this.ws === ws) { this.ws = null; this.lost(e.code); } };
    ws.onerror = () => { /* 'close' suit toujours */ };
  }
  private lost(code: number): void {
    const final = FINAL[code] ?? null;
    if (final) this.wanted = false;
    const wait = code === 4008 ? 6000 : Math.min(this.tm.backoffMaxMs, this.tm.backoffMs * 2 ** this.tries) * (0.7 + Math.random() * 0.6);
    this.tries++;
    this.retryAt = Date.now() + wait;
    this.status.value = this.wanted ? 'connecting' : 'offline';
    this.on.down(final ?? (code === 4008 ? 'rate' : null));
  }
  private drop(): void {
    const ws = this.ws;
    this.ws = null;
    if (!ws) return;
    ws.onopen = ws.onmessage = ws.onclose = null;
    try { ws.close(); } catch { /* déjà fermée */ }
  }

  send(msg: ClientMsg): boolean {
    if (!this.online || this.ws?.readyState !== 1) return false;
    this.ws.send(JSON.stringify(msg));
    return true;
  }
  /** Le réseau est revenu ou l'onglet redevient visible : vérifier tout de suite plutôt qu'au prochain battement. */
  nudge(): void {
    if (!this.wanted) return;
    if (!this.ws) { this.tries = 0; this.retryAt = 0; return; }
    if (this.online) { this.pingAt = Date.now(); this.heardAt = Math.min(this.heardAt, Date.now() - this.tm.serverSilentMs + 2500); this.send({ t: 'ping', at: 0 }); }
  }
  tick(now: number): void {
    if (!this.wanted) return;
    if (!this.ws) { if (now >= this.retryAt) this.dial(); return; }
    if (this.online) {
      if (now - this.pingAt >= this.tm.serverPingMs) { this.pingAt = now; this.send({ t: 'ping', at: Math.round(now) }); }
      if (now - this.heardAt > this.tm.serverSilentMs) { this.drop(); this.lost(0); }
    } else if (now - this.openedAt > this.tm.connectMs) { this.drop(); this.lost(0); }
  }
}
