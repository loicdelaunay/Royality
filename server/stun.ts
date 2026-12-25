/** Répondeur STUN minimal (RFC 5389/8489) : renvoie à chacun l'adresse sous laquelle on le voit. Aucun relais TURN. */
import { createSocket, type RemoteInfo, type Socket } from 'node:dgram';
import { isIPv4 } from 'node:net';
import { ipv6Groups, networkOf, normalizeIp } from './ip.ts';
import { Bucket, KeyedBuckets } from './limits.ts';

const COOKIE = 0x2112a442;
const BINDING_REQUEST = 0x0001;
const BINDING_SUCCESS = 0x0101;
const XOR_MAPPED_ADDRESS = 0x0020;

/** Réponse à un datagramme, ou null s'il n'est pas une demande STUN valide. */
export function stunReply(msg: Buffer, address: string, port: number): Buffer | null {
  if (msg.length < 20 || msg.length > 1024) return null;
  if (msg.readUInt16BE(0) !== BINDING_REQUEST || msg.readUInt32BE(4) !== COOKIE) return null;
  const bodyLen = msg.readUInt16BE(2);
  if (bodyLen % 4 !== 0 || bodyLen + 20 !== msg.length) return null;
  const ip = normalizeIp(address);
  if (!ip) return null;
  const v4 = isIPv4(ip);
  const addr = v4 ? Buffer.from(ip.split('.').map(Number)) : Buffer.alloc(16);
  if (!v4) ipv6Groups(ip).forEach((g, i) => addr.writeUInt16BE(g, i * 2));
  // XOR avec le cookie puis l'identifiant de transaction : octets 4 à 19 de la demande.
  for (let i = 0; i < addr.length; i++) addr[i]! ^= msg[4 + i]!;
  const out = Buffer.alloc(20 + 8 + addr.length);
  out.writeUInt16BE(BINDING_SUCCESS, 0);
  out.writeUInt16BE(8 + addr.length, 2);
  msg.copy(out, 4, 4, 20);
  out.writeUInt16BE(XOR_MAPPED_ADDRESS, 20);
  out.writeUInt16BE(4 + addr.length, 22);
  out.writeUInt8(v4 ? 1 : 2, 25);
  out.writeUInt16BE(port ^ (COOKIE >>> 16), 26);
  addr.copy(out, 28);
  return out;
}

export interface StunServer { readonly port: number; close(): Promise<void> }

function bind(type: 'udp4' | 'udp6', port: number, answer: (s: Socket, m: Buffer, r: RemoteInfo) => void): Promise<Socket> {
  return new Promise((ok, ko) => {
    const s = createSocket(type === 'udp6' ? { type, ipv6Only: true } : { type });
    s.once('error', ko);
    s.on('message', (m, r) => answer(s, m, r));
    s.bind(port, () => { s.off('error', ko); s.on('error', () => { /* paquet refusé : sans conséquence */ }); ok(s); });
  });
}

export async function startStun(port: number): Promise<StunServer> {
  // Les adresses source UDP se falsifient : débit borné par adresse et au total pour ne jamais servir d'amplificateur.
  const perIp = new KeyedBuckets(10, 60);
  const total = new Bucket(2000, 4000);
  const answer = (s: Socket, m: Buffer, r: RemoteInfo): void => {
    const reply = stunReply(m, r.address, r.port);
    if (!reply || !total.allow() || !perIp.get(networkOf(r.address).kind === 'private' ? r.address : networkOf(r.address).key).allow()) return;
    s.send(reply, r.port, r.address);
  };
  const v4 = await bind('udp4', port, answer);
  const actual = v4.address().port;
  const v6 = await bind('udp6', actual, answer).catch(() => null); // machine sans IPv6
  const timer = setInterval(() => perIp.sweep(), 10_000);
  timer.unref();
  return {
    port: actual,
    async close() {
      clearInterval(timer);
      await Promise.all([v4, v6].map((s) => (s ? new Promise<void>((ok) => s.close(() => ok())) : null)));
    },
  };
}
