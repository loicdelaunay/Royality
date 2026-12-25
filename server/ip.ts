/** Adresses : IP réelle derrière un proxy de confiance, et regroupement « même réseau ». */
import type { IncomingMessage } from 'node:http';
import { isIPv4, isIPv6 } from 'node:net';
import { networkInterfaces } from 'node:os';

export interface Network {
  /** Clé de regroupement : IPv4 publique entière, IPv6 par /64, IPv4 privée par /24. */
  readonly key: string;
  readonly kind: 'public' | 'private' | 'loopback';
}

/** « ::ffff:1.2.3.4 » → « 1.2.3.4 » ; retire l'identifiant de zone et les crochets. Rend '' si invalide. */
export function normalizeIp(raw: string): string {
  let ip = raw.trim().replace(/^\[|\]$/g, '').replace(/%.*$/, '').toLowerCase();
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(ip);
  if (mapped) ip = mapped[1]!;
  return isIPv4(ip) || isIPv6(ip) ? ip : '';
}

/** Les 8 groupes d'une IPv6 valide. */
export function ipv6Groups(ip: string): number[] {
  let s = ip;
  const v4 = /^(.*:)(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(s);
  if (v4) s = `${v4[1]}${((Number(v4[2]) << 8) | Number(v4[3])).toString(16)}:${((Number(v4[4]) << 8) | Number(v4[5])).toString(16)}`;
  const [head = '', tail] = s.split('::');
  const h = head ? head.split(':') : [];
  const t = tail ? tail.split(':') : [];
  const mid = tail === undefined ? 0 : 8 - h.length - t.length;
  return [...h, ...Array<string>(mid).fill('0'), ...t].map((g) => parseInt(g, 16) || 0);
}

export function networkOf(raw: string): Network {
  const ip = normalizeIp(raw);
  if (isIPv4(ip)) {
    const [a = 0, b = 0, c = 0] = ip.split('.').map(Number);
    if (a === 127) return { key: 'loopback', kind: 'loopback' };
    // 100.64/10 (NAT d'opérateur) reste « public » : des milliers d'inconnus s'y côtoient.
    if (a === 10 || (a === 172 && b >= 16 && b < 32) || (a === 192 && b === 168) || (a === 169 && b === 254)) return { key: `4p:${a}.${b}.${c}`, kind: 'private' };
    return { key: `4:${ip}`, kind: 'public' };
  }
  if (isIPv6(ip)) {
    const g = ipv6Groups(ip);
    if (g.every((x, i) => x === (i === 7 ? 1 : 0))) return { key: 'loopback', kind: 'loopback' };
    const prefix = g.slice(0, 4).map((x) => x.toString(16)).join(':');
    const local = (g[0]! & 0xfe00) === 0xfc00 || (g[0]! & 0xffc0) === 0xfe80;
    return local ? { key: `6p:${prefix}`, kind: 'private' } : { key: `6:${prefix}`, kind: 'public' };
  }
  return { key: 'unknown', kind: 'public' };
}

/**
 * Même réseau local ? La machine qui héberge le serveur s'y connecte par localhost : elle fait partie du réseau
 * privé des autres. Un appareil en IPv6 locale et un autre en IPv4 privée ne se joignent que sur le même LAN.
 */
export function sameNetwork(a: Network, b: Network): boolean {
  if (a.key === 'unknown' || b.key === 'unknown') return false;
  if (a.key === b.key) return true;
  if (a.kind === 'public' || b.kind === 'public') return false;
  return a.kind === 'loopback' || b.kind === 'loopback' || a.key[0] !== b.key[0];
}

export interface ProxyTrust { trustProxy: number; trustedProxies: readonly string[] }

/** Le saut TCP direct est-il un proxy à croire ? Une connexion venue droit d'Internet ne l'est jamais. */
export function trusts(req: IncomingMessage, cfg: ProxyTrust): boolean {
  if (cfg.trustProxy <= 0) return false;
  const direct = normalizeIp(req.socket.remoteAddress ?? '');
  return networkOf(direct).kind !== 'public' || cfg.trustedProxies.includes(direct);
}
/** Adresses annoncées par X-Forwarded-For, la plus proche de nous en dernier. */
export function forwardedFor(req: IncomingMessage): string[] {
  const raw = req.headers['x-forwarded-for'];
  return (Array.isArray(raw) ? raw.join(',') : raw ?? '').split(',').map((s) => s.trim()).filter(Boolean);
}
export function clientIp(req: IncomingMessage, cfg: ProxyTrust): string {
  const direct = normalizeIp(req.socket.remoteAddress ?? '');
  if (!trusts(req, cfg)) return direct;
  const chain = forwardedFor(req);
  // Seules les `trustProxy` dernières entrées ont été écrites par nos proxys ; tout ce qui précède est falsifiable.
  // Chaîne plus courte qu'annoncé (TRUST_PROXY trop grand) : sa première entrée vaut mieux que l'adresse du proxy, commune à tous.
  const claimed = chain[Math.max(0, chain.length - cfg.trustProxy)];
  return (claimed && normalizeIp(claimed.replace(/^(\d+\.\d+\.\d+\.\d+):\d+$/, '$1'))) || direct;
}

const HOST_RE = /^(\[[0-9a-f:.]+\]|[a-z0-9._-]{1,253})(:\d{1,5})?$/i;
/** Hôte et protocole vus par le navigateur. Rend host '' si l'en-tête est suspect. */
export function requestOrigin(req: IncomingMessage, cfg: ProxyTrust): { proto: 'http' | 'https'; host: string } {
  const trusted = trusts(req, cfg);
  const one = (h: string | string[] | undefined): string => (Array.isArray(h) ? h[0] ?? '' : h ?? '').split(',')[0]!.trim();
  const host = (trusted && one(req.headers['x-forwarded-host'])) || one(req.headers.host);
  const proto = trusted && one(req.headers['x-forwarded-proto']).toLowerCase() === 'https' ? 'https' : 'http';
  return { proto, host: HOST_RE.test(host) ? host.toLowerCase() : '' };
}

/** Adresses IPv4 de cette machine sur ses réseaux locaux, la plus probable d'abord (Wi-Fi/Ethernet avant ponts Docker). */
export function lanAddresses(): string[] {
  const virtual = /^(docker|br-|veth|virbr|vmnet|vEthernet|tun|tap|wg|zt)/i;
  const all = Object.entries(networkInterfaces()).flatMap(([name, list]) =>
    (list ?? []).filter((i) => i.family === 'IPv4' && !i.internal && networkOf(i.address).kind === 'private').map((i) => ({ name, address: i.address })));
  const rank = (e: { name: string; address: string }): number => (virtual.test(e.name) ? 10 : 0) + (e.address.startsWith('192.168.') ? 0 : e.address.startsWith('10.') ? 1 : 2);
  return all.sort((a, b) => rank(a) - rank(b)).map((e) => e.address);
}
export const isLoopbackHost = (host: string): boolean => /^(localhost|127\.\d+\.\d+\.\d+|\[::1\])(:\d+)?$/.test(host);
