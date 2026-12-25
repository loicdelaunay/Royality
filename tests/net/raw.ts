/** Client WebSocket nu : parle au serveur (ou triche) sans passer par src/net/client.ts. */
import { PROTOCOL_VERSION } from '../../src/net/protocol.ts';
import { WebSocket } from 'ws';
import type { ClientMsg, ServerMsg } from '../../src/net/protocol.ts';
import { until } from './harness.ts';

type Of<T extends ServerMsg['t']> = Extract<ServerMsg, { t: T }>;
export class Raw {
  readonly got: ServerMsg[] = [];
  closed: number | null = null;
  readonly ws: WebSocket;
  constructor(port: number, headers: Record<string, string> = {}, path = '/ws') {
    this.ws = new WebSocket(`ws://127.0.0.1:${port}${path}`, { headers });
    this.ws.on('message', (d: Buffer) => this.got.push(JSON.parse(d.toString()) as ServerMsg));
    this.ws.on('close', (c) => { this.closed = c; });
    this.ws.on('error', () => { /* 'close' suit */ });
  }
  static async open(port: number, name: string, headers: Record<string, string> = {}): Promise<Raw> {
    const r = new Raw(port, headers);
    await until('ouverture', () => r.ws.readyState === 1 || r.closed !== null);
    r.send({ t: 'hello', v: PROTOCOL_VERSION, name });
    return r;
  }
  send(m: ClientMsg): void { this.ws.send(JSON.stringify(m)); }
  text(s: string): void { this.ws.send(s); }
  /** Attend (et retire) le prochain message de ce type. */
  async take<T extends ServerMsg['t']>(t: T, ok: (m: Of<T>) => boolean = () => true): Promise<Of<T>> {
    let found: Of<T> | undefined;
    await until(`message « ${t} »`, () => {
      const i = this.got.findIndex((m) => m.t === t && ok(m as Of<T>));
      if (i < 0) return false;
      found = this.got.splice(i, 1)[0] as Of<T>;
      return true;
    }, 4000);
    return found!;
  }
  none(t: ServerMsg['t']): boolean { return !this.got.some((m) => m.t === t); }
  async ping(): Promise<void> { this.send({ t: 'ping', at: 1 }); await this.take('pong'); }
  close(): void { this.ws.terminate(); }
}
