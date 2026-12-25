/** Configuration du serveur, lue dans l'environnement. Toutes les limites ont une valeur sûre par défaut. */
import { resolve } from 'node:path';
import { DEFAULT_TUNING, type AccountsConfig } from './accounts/tuning.ts';

export interface Limits {
  /** Connexions WebSocket. */
  maxConnections: number; maxConnectionsPerIp: number;
  /** Ouverture de connexions par IP : débit (par seconde) et réserve. */
  connectRate: number; connectBurst: number;
  /** Messages par connexion. */
  msgRate: number; msgBurst: number;
  /** Octets relayés (en sortie) par connexion et par IP. */
  relayRate: number; relayBurst: number; relayIpRate: number; relayIpBurst: number;
  maxMessageBytes: number; maxSignalBytes: number;
  /** Retard d'envoi toléré vers un destinataire trop lent. */
  maxBufferedBytes: number;
  maxRooms: number; maxRoomsPerIp: number;
  /** Créations de salon et essais de code par IP. */
  createRate: number; createBurst: number; joinRate: number; joinBurst: number;
  helloMs: number;               // délai pour se présenter
  silentMs: number;              // sans aucun message : connexion considérée comme morte
  idleMs: number;                // hors salon et sans rien demander
  resumeMs: number;              // place gardée après une coupure, au salon
  resumeStartedMs: number;       // idem, partie en cours
  emptyRoomMs: number;           // salon dont plus personne n'est connecté
  hostGraceMs: number;           // coupure de l'hôte avant d'en désigner un autre
  maxLobbyMs: number; maxMatchMs: number;
  sweepMs: number; listPushMs: number;
}
export const DEFAULT_LIMITS: Limits = {
  maxConnections: 2000, maxConnectionsPerIp: 24,
  connectRate: 1, connectBurst: 40,
  msgRate: 80, msgBurst: 400,
  relayRate: 128 * 1024, relayBurst: 2 * 1024 * 1024, relayIpRate: 512 * 1024, relayIpBurst: 6 * 1024 * 1024,
  maxMessageBytes: 64 * 1024, maxSignalBytes: 24 * 1024, maxBufferedBytes: 4 * 1024 * 1024,
  maxRooms: 500, maxRoomsPerIp: 6,
  createRate: 1 / 30, createBurst: 10, joinRate: 1 / 2, joinBurst: 30,
  helloMs: 10_000, silentMs: 12_000, idleMs: 15 * 60_000,
  resumeMs: 90_000, resumeStartedMs: 20 * 60_000, emptyRoomMs: 90_000, hostGraceMs: 6_000,
  maxLobbyMs: 3 * 3600_000, maxMatchMs: 8 * 3600_000,
  sweepMs: 1000, listPushMs: 1000,
};

export interface ServerConfig {
  host: string; port: number;
  distDir: string;
  /** Adresse publique (« https://jeu.exemple.fr »), sinon déduite de chaque requête. */
  publicUrl: string | null;
  /** Dossier du site où vit le jeu (« /royality »), ou '' à la racine. Vient du chemin de PUBLIC_URL. */
  basePath: string;
  /** Origines acceptées pour le WebSocket ; vide = même hôte que la page. */
  allowedOrigins: readonly string[];
  /** Nombre de proxys de confiance devant le serveur ; 0 = ne jamais lire X-Forwarded-*. */
  trustProxy: number;
  /** IP de proxys distants à croire en plus des adresses privées et locales. */
  trustedProxies: readonly string[];
  stunPort: number;              // 0 = désactivé
  stunHost: string | null;
  quiet: boolean;
  /** Null = ACCOUNTS=off : ni compte, ni fichier. */
  accounts: AccountsConfig | null;
  limits: Limits;
}

type Env = Record<string, string | undefined>;
function int(env: Env, key: string, def: number, min: number, max: number): number {
  const raw = env[key]?.trim();
  if (!raw) return def;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) throw new Error(`${key} doit être un entier entre ${min} et ${max} (reçu : « ${raw} »)`);
  return n;
}
const list = (raw: string | undefined): string[] => (raw ?? '').split(',').map((s) => s.trim()).filter(Boolean);

function origin(raw: string, key: string): string {
  try {
    const u = new URL(raw);
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.origin;
  } catch { /* message ci-dessous */ }
  throw new Error(`${key} : « ${raw} » n’est pas une adresse complète (exemple : https://jeu.exemple.fr)`);
}
/** Dossier du jeu, sans barre finale. Il finit dans un cookie et des liens : rien d'exotique. */
function folder(raw: string): string {
  const path = new URL(raw).pathname.replace(/\/+$/, '');
  if (path && !/^(\/[A-Za-z0-9_-]+)+$/.test(path)) throw new Error(`PUBLIC_URL : le dossier « ${path} » ne peut contenir que des lettres sans accent, des chiffres, « - » et « _ »`);
  if (/^\/(api|ws|assets|icons)(\/|$)/.test(path)) throw new Error(`PUBLIC_URL : le dossier « ${path} » porte un nom réservé au jeu`);
  return path;
}
/** Adresse demandée, vue depuis le dossier du jeu. Un proxy peut l'avoir déjà retiré : les deux formes sont comprises. */
export function innerPath(url: string | undefined, basePath: string): string {
  const path = (url ?? '/').split(/[?#]/)[0]!;
  return basePath && (path === basePath || path.startsWith(`${basePath}/`)) ? path.slice(basePath.length) : path;
}
function hops(raw: string | undefined): number {
  const v = (raw ?? '').trim().toLowerCase();
  if (v === '' || v === '0' || v === 'false' || v === 'non' || v === 'no') return 0;
  if (v === 'true' || v === 'oui' || v === 'yes') return 1;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > 5) throw new Error(`TRUST_PROXY doit valoir 0, 1 ou le nombre de proxys (reçu : « ${raw} »)`);
  return n;
}

export function loadConfig(env: Env = process.env): ServerConfig {
  const no = /^(0|off|non|no|false)$/i;
  const stunOff = no.test((env.STUN ?? '').trim()) || no.test((env.STUN_PORT ?? '').trim());
  return {
    host: env.HOST?.trim() || '::',
    port: int(env, 'PORT', 8787, 0, 65535),
    distDir: resolve(env.DIST_DIR?.trim() || 'dist'),
    publicUrl: env.PUBLIC_URL?.trim() ? origin(env.PUBLIC_URL.trim(), 'PUBLIC_URL') : null,
    basePath: env.PUBLIC_URL?.trim() ? folder(env.PUBLIC_URL.trim()) : '',
    allowedOrigins: list(env.ALLOWED_ORIGINS).map((o) => origin(o, 'ALLOWED_ORIGINS')),
    trustProxy: hops(env.TRUST_PROXY),
    trustedProxies: list(env.TRUSTED_PROXIES),
    stunPort: stunOff ? 0 : int(env, 'STUN_PORT', 3478, 1, 65535),
    stunHost: env.STUN_HOST?.trim() || null,
    quiet: false,
    accounts: no.test((env.ACCOUNTS ?? '').trim()) ? null : {
      dataDir: resolve(env.DATA_DIR?.trim() || 'data'),
      maxAccounts: int(env, 'MAX_ACCOUNTS', 5000, 1, 10_000_000),
      dataMaxBytes: int(env, 'DATA_MAX_MB', 1024, 1, 1_000_000) * 1024 * 1024,
      tuning: DEFAULT_TUNING,
    },
    limits: {
      ...DEFAULT_LIMITS,
      maxConnections: int(env, 'MAX_CONNECTIONS', DEFAULT_LIMITS.maxConnections, 1, 100_000),
      maxConnectionsPerIp: int(env, 'MAX_CONNECTIONS_PER_IP', DEFAULT_LIMITS.maxConnectionsPerIp, 1, 10_000),
      maxRooms: int(env, 'MAX_ROOMS', DEFAULT_LIMITS.maxRooms, 1, 100_000),
      maxRoomsPerIp: int(env, 'MAX_ROOMS_PER_IP', DEFAULT_LIMITS.maxRoomsPerIp, 1, 1000),
    },
  };
}
