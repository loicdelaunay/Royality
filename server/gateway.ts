/** Couche WebSocket : ouverture contrôlée (origine, quotas), battement de cœur, freinage des bavards. */
import type { IncomingMessage, Server } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type RawData, type WebSocket } from 'ws';
import type { ServerErrorCode, ServerMsg } from '../src/net/protocol.ts';
import { innerPath, type ServerConfig } from './config.ts';
import type { Hub, Session } from './hub.ts';
import { clientIp, forwardedFor, isLoopbackHost, lanAddresses, networkOf, requestOrigin, trusts, type Network } from './ip.ts';
import { Bucket, KeyedBuckets } from './limits.ts';
import type { Member } from './rooms.ts';

const MAX_FAULTS = 12;

/** Clé de quota : une IPv6 compte par /64, sinon un seul foyer disposerait de milliards d'adresses. */
const quotaKey = (ip: string, net: Network): string => (ip.includes(':') ? net.key : ip);

/** Hôte (avec port) à annoncer aux autres : « localhost » ne vaudrait rien sur leur appareil. */
export function shareableHost(host: string): string {
  if (!isLoopbackHost(host)) return host;
  const lan = lanAddresses()[0];
  return lan ? host.replace(/^(localhost|[\d.]+|\[::1\])/, lan) : host;
}

class WsSession implements Session {
  member: Member | null = null;
  listing = false;
  activeAt = Date.now();
  seenAt = Date.now();
  readonly bornAt = Date.now();
  /** Fermée parce qu'elle ne disait plus rien (téléphone en veille, réseau évanoui). */
  mute = false;
  readonly net: Network;
  readonly ip: string;
  readonly ice: { urls: string[] }[];
  /** Adresse du jeu, dossier compris, sans barre finale. */
  readonly pageOrigin: string;
  readonly ws: WebSocket;
  private readonly cfg: ServerConfig;
  private readonly msgs: Bucket;
  private readonly bytes: Bucket;
  private readonly ipBytes: Bucket;
  private faults = 0;
  private resumeTimer: NodeJS.Timeout | null = null;
  private over = false;

  constructor(ws: WebSocket, cfg: ServerConfig, net: Network, ip: string, ipBytes: Bucket, ice: { urls: string[] }[], pageOrigin: string) {
    this.ws = ws; this.cfg = cfg; this.net = net; this.ip = ip; this.ipBytes = ipBytes; this.ice = ice; this.pageOrigin = pageOrigin;
    this.msgs = new Bucket(cfg.limits.msgRate, cfg.limits.msgBurst);
    this.bytes = new Bucket(cfg.limits.relayRate, cfg.limits.relayBurst);
  }
  send(msg: ServerMsg): void { this.sendRaw(JSON.stringify(msg)); }
  sendRaw(raw: string): void {
    if (this.over || this.ws.readyState !== this.ws.OPEN) return;
    // Un destinataire qui n'absorbe plus rien est coupé : il reviendra avec son jeton et redemandera ce qui manque.
    if (this.ws.bufferedAmount > this.cfg.limits.maxBufferedBytes) { this.over = true; this.ws.terminate(); return; }
    this.ws.send(raw);
  }
  close(code: number, reason: string): void {
    if (this.over) return;
    this.over = true;
    this.ws.close(code, reason);
    setTimeout(() => this.ws.terminate(), 3000).unref();
  }
  get closed(): boolean { return this.over; }

  private expel(code: ServerErrorCode): void { this.send({ t: 'error', code }); this.close(4008, code); }
  /** Suspend la lecture le temps que la réserve se reforme : TCP freine l'émetteur, rien n'est perdu. */
  private brake(ms: number): void {
    if (this.resumeTimer || this.over) return;
    this.ws.pause();
    this.resumeTimer = setTimeout(() => { this.resumeTimer = null; this.seenAt = Date.now(); this.ws.resume(); }, Math.min(ms, 5000));
  }
  chargeMessage(): boolean {
    const left = this.msgs.spend();
    if (left >= 0) return true;
    if (left < -this.cfg.limits.msgBurst) { this.expel('rate'); return false; }
    this.brake(this.msgs.waitMs());
    return true;
  }
  chargeRelay(n: number): boolean {
    const left = this.bytes.spend(n), ipLeft = this.ipBytes.spend(n);
    if (left < -this.cfg.limits.relayBurst || ipLeft < -this.cfg.limits.relayIpBurst) { this.expel('rate'); return false; }
    if (left < 0 || ipLeft < 0) this.brake(Math.max(this.bytes.waitMs(), this.ipBytes.waitMs()));
    return true;
  }
  fault(): void {
    if (++this.faults >= MAX_FAULTS) this.expel('badMessage');
  }
  dispose(): void { this.over = true; if (this.resumeTimer) clearTimeout(this.resumeTimer); }
}

function refuse(socket: Duplex, status: string): void {
  socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
}
const bareHost = (h: string): string => h.replace(/:(80|443)$/, '');

export function originAllowed(req: IncomingMessage, cfg: ServerConfig): boolean {
  const raw = req.headers.origin;
  // Sans Origin ce n'est pas une page web : la règle ne protège que des sites tiers, un programme la contournerait de toute façon.
  if (raw === undefined) return true;
  let o: URL;
  try { o = new URL(raw); } catch { return false; }
  if (cfg.allowedOrigins.length) return cfg.allowedOrigins.includes(o.origin);
  if (cfg.publicUrl === o.origin) return true;
  const host = bareHost(requestOrigin(req, cfg).host);
  // Beaucoup de proxys transmettent Host sans le port (« $host » de Nginx) : on compare alors les noms seuls.
  return o.host !== '' && (bareHost(o.host) === host || o.hostname === host);
}

/** Adresse de la page, pour les liens d'invitation ; null si Host est inexploitable et qu'aucune Origin ne le remplace. */
function pageOf(req: IncomingMessage, cfg: ServerConfig): URL | null {
  const seen = requestOrigin(req, cfg), from = req.headers.origin;
  const page = cfg.publicUrl ?? (from && URL.canParse(from) ? from : `${seen.proto}://${seen.host}`);
  if (!URL.canParse(page)) return null;
  const url = new URL(page);
  url.host = shareableHost(url.host);
  return url;
}

/** Réglage de proxy qui ferait confondre les joueurs entre eux, ou null si tout concorde. */
export function proxyProblem(req: IncomingMessage, cfg: ServerConfig): string | null {
  const said = forwardedFor(req).length;
  if (cfg.trustProxy === 0) return said ? 'Un proxy est devant le serveur mais TRUST_PROXY n’est pas réglé : tous les joueurs semblent avoir la même adresse. Ajoutez TRUST_PROXY=1.' : null;
  if (!trusts(req, cfg) || said >= cfg.trustProxy) return null;
  return `TRUST_PROXY vaut ${cfg.trustProxy}, mais X-Forwarded-For contient ${said} adresse${said > 1 ? 's' : ''} : des joueurs peuvent être confondus. Mettez le nombre exact de proxys et vérifiez que chacun ajoute l’adresse qu’il voit.`;
}

export interface Gateway { readonly connections: number; close(): Promise<void> }

export function attachGateway(http: Server, hub: Hub, cfg: ServerConfig, warn: (msg: string) => void): Gateway {
  const L = cfg.limits;
  const wss = new WebSocketServer({ noServer: true, maxPayload: L.maxMessageBytes, perMessageDeflate: false, clientTracking: false });
  const sessions = new Set<WsSession>();
  const opens = new KeyedBuckets(L.connectRate, L.connectBurst);
  const ipBytes = new KeyedBuckets(L.relayIpRate, L.relayIpBurst);
  let warnedProxy = false;

  http.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    socket.on('error', () => socket.destroy());
    if (innerPath(req.url, cfg.basePath) !== '/ws') return refuse(socket, '404 Not Found');
    if (!originAllowed(req, cfg)) return refuse(socket, '403 Forbidden');
    const page = pageOf(req, cfg);
    if (!page) return refuse(socket, '400 Bad Request');
    const problem = warnedProxy ? null : proxyProblem(req, cfg);
    if (problem) { warnedProxy = true; warn(problem); }
    const ip = clientIp(req, cfg), net = networkOf(ip), key = quotaKey(ip, net);
    let same = 0;
    for (const s of sessions) if (s.ip === key) same++;
    if (sessions.size >= L.maxConnections) return refuse(socket, '503 Service Unavailable');
    if (same >= L.maxConnectionsPerIp || !opens.get(key).allow()) return refuse(socket, '429 Too Many Requests');
    wss.handleUpgrade(req, socket, head, (ws) => {
      const host = shareableHost(requestOrigin(req, cfg).host || 'localhost');
      const stunHost = cfg.stunHost ?? host.replace(/:\d+$/, '');
      const ice = cfg.stunPort ? [{ urls: [`stun:${stunHost}:${cfg.stunPort}`] }] : [];
      const s = new WsSession(ws, cfg, net, key, ipBytes.get(key), ice, page.origin + cfg.basePath);
      sessions.add(s);
      ws.on('message', (data: RawData, binary: boolean) => {
        if (s.closed) return;
        s.seenAt = Date.now();
        if (!s.chargeMessage()) return;
        if (binary) return s.fault();
        // Une erreur imprévue ne doit coûter que la connexion fautive : non rattrapée, elle arrêterait le serveur et toutes les parties.
        try { hub.handle(s, (data as Buffer).toString('utf8')); } catch (e) {
          warn(`Connexion fermée après une erreur : ${e instanceof Error ? e.stack ?? e.message : String(e)}`);
          s.close(1011, 'error');
        }
      });
      ws.on('error', () => { /* 'close' suit toujours */ });
      ws.on('close', () => { s.dispose(); sessions.delete(s); hub.disconnected(s, s.mute ? s.seenAt : Date.now()); });
    });
  });

  const timer = setInterval(() => {
    const now = Date.now();
    for (const s of sessions) {
      if (s.closed) continue;
      if (now - s.seenAt > L.silentMs) { s.mute = true; s.ws.terminate(); }
      else if (!s.member && now - s.bornAt > L.helloMs) s.close(4002, 'hello');
      else if (!s.member?.room && !s.listing && now - s.activeAt > L.idleMs) s.close(4003, 'idle');
    }
    hub.sweep(now);
    opens.sweep(); ipBytes.sweep();
  }, L.sweepMs);

  return {
    get connections() { return sessions.size; },
    async close() {
      clearInterval(timer);
      const all = [...sessions];
      // 1012 = redémarrage du service : les clients se reconnectent d'eux-mêmes.
      for (const s of all) s.close(1012, 'restart');
      await Promise.race([
        Promise.all(all.map((s) => new Promise<void>((ok) => { if (s.ws.readyState === s.ws.CLOSED) ok(); else s.ws.once('close', () => ok()); }))),
        new Promise<void>((ok) => { setTimeout(ok, 1500).unref(); }),
      ]);
      for (const s of all) s.ws.terminate();
      wss.close();
    },
  };
}
