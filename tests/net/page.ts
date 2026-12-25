/** Page minimale de l'essai P2P dans un vrai navigateur (tests/net/p2p.e2e.mjs) : vrai client, vraie session, sans rendu. */
import { startNet } from '../../src/game/session.ts';
import type { GameSession } from '../../src/game/contracts.ts';
import { createNetClient, joinCodeFromUrl, pendingResume } from '../../src/net/client.ts';
import type { MatchNet } from '../../src/net/match.ts';

let viaChannel = 0, turnsViaChannel = 0, connections = 0;
const hook = (ch: RTCDataChannel): void => ch.addEventListener('message', (e: MessageEvent<string>) => { viaChannel++; if (e.data.includes('"t":"turns"')) turnsViaChannel++; });
const Native = window.RTCPeerConnection;
// Compte ce qui arrive réellement par les canaux, sans rien changer au client testé.
window.RTCPeerConnection = class extends Native {
  constructor(c?: RTCConfiguration) { super(c); connections++; this.addEventListener('datachannel', (e) => hook(e.channel)); }
  override createDataChannel(label: string, init?: RTCDataChannelInit): RTCDataChannel { const ch = super.createDataChannel(label, init); hook(ch); return ch; }
};

const net = createNetClient();
let session: GameSession | null = null;
const hashes: Record<number, number> = {};
net.match.subscribe((m) => {
  if (!m) return;
  session = startNet(m);
  const done = m.source.onTurnDone!.bind(m.source);
  m.source.onTurnDone = (t, sim) => { hashes[t.n] = sim.hash(); done(t, sim); };
});
let at = performance.now();
const frame = (): void => { const now = performance.now(); session?.advance(now - at); at = now; };
const loop = (): void => { frame(); requestAnimationFrame(loop); };
loop();
setInterval(() => { if (document.hidden) frame(); }, 250);

const api = {
  net,
  code: joinCodeFromUrl(),
  ping: (x: number): void => session?.send({ t: 'ping', x, y: 3 }),
  report: () => ({
    status: net.status.peek(), error: net.error.peek(), room: net.room.peek(), lobby: net.lobby.peek()?.slots.map((s) => s.kind + (s.ready ? '+' : '')),
    turn: session ? session.sim.state.tick / 2 : -1, netState: session?.net.peek() ?? null, isHost: net.match.peek()?.source.isHost.peek() ?? false,
    resyncs: (net.match.peek()?.source as MatchNet | undefined)?.resyncs ?? 0, viaChannel, turnsViaChannel, connections, resumable: pendingResume(), hashes,
  }),
};
export type PageApi = typeof api;
(window as unknown as { royality: PageApi }).royality = api;
