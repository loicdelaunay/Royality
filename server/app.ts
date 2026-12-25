/** Assemble HTTP, WebSocket et STUN. Utilisé par server/index.ts et par les tests. */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { PROTOCOL_VERSION } from '../src/net/protocol.ts';
import type { ServerConfig } from './config.ts';
import { attachGateway } from './gateway.ts';
import { Hub } from './hub.ts';
import { requestOrigin } from './ip.ts';
import { createStaticSite } from './static.ts';
import { startStun, type StunServer } from './stun.ts';

export interface App {
  readonly port: number;
  readonly stunPort: number;     // 0 si désactivé ou indisponible
  readonly hub: Hub;
  readonly connections: number;
  close(): Promise<void>;
}

export async function startApp(cfg: ServerConfig): Promise<App> {
  const log = (m: string): void => { if (!cfg.quiet) console.log(m); };
  const hub = new Hub(cfg.limits);
  const site = createStaticSite(cfg.distDir);
  const bornAt = Date.now();

  const http = createServer((req: IncomingMessage, res: ServerResponse) => {
    if ((req.url ?? '').split('?')[0] === '/api/health') {
      const body = JSON.stringify({ ok: true, protocol: PROTOCOL_VERSION, uptime: Math.round((Date.now() - bornAt) / 1000), rooms: hub.rooms.size, players: hub.playersOnline });
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(body) });
      res.end(req.method === 'HEAD' ? undefined : body);
      return;
    }
    site.handle(req, res, requestOrigin(req, cfg).host).catch((e: unknown) => {
      console.error('Erreur HTTP :', e instanceof Error ? e.message : e);
      if (!res.headersSent) res.statusCode = 500;
      res.end();
    });
  });
  http.keepAliveTimeout = 65_000; // au-delà des 60 s des proxys courants, pour ne pas couper sous leur nez
  http.headersTimeout = 70_000;

  let stun: StunServer | null = null;
  if (cfg.stunPort) {
    stun = await startStun(cfg.stunPort).catch((e: Error) => {
      console.warn(`STUN indisponible sur le port UDP ${cfg.stunPort} (${e.message}) : les parties privées passeront par le relais.`);
      return null;
    });
  }
  const gateway = attachGateway(http, hub, { ...cfg, stunPort: stun?.port ?? 0 }, (m) => console.warn(m));

  await new Promise<void>((ok, ko) => {
    http.once('error', (e: NodeJS.ErrnoException) => {
      // Machine sans IPv6 : « :: » est refusé, on retombe sur IPv4.
      if (cfg.host === '::' && (e.code === 'EAFNOSUPPORT' || e.code === 'EADDRNOTAVAIL')) { http.once('error', ko); http.listen(cfg.port, '0.0.0.0', ok); } else ko(e);
    });
    http.listen(cfg.port, cfg.host, ok);
  });
  site.warm().then(() => log('Fichiers du jeu compressés.'), () => { /* la compression à la volée prend le relais */ });

  return {
    port: (http.address() as AddressInfo).port,
    stunPort: stun?.port ?? 0,
    hub,
    get connections() { return gateway.connections; },
    async close() {
      const done = new Promise<void>((ok) => http.close(() => ok()));
      await gateway.close();
      http.closeAllConnections();
      await stun?.close();
      await done;
    },
  };
}
