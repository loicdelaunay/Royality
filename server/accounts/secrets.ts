/** Mots de passe (scrypt, en file bornée), codes de secours et jetons de session. */
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { CODE_SIGNS, tidyCode } from '../../src/net/accountApi.ts';
import { ApiError, Gone } from './http.ts';
import type { Tuning } from './tuning.ts';

const KEY_BYTES = 32, SALT_BYTES = 16, CODE_LENGTH = 20;

export const sha256 = (s: string): Buffer => createHash('sha256').update(s).digest();
export const newToken = (): string => randomBytes(32).toString('base64url');
/** 32 signes : un octet sur 8 tombe juste, sans favoriser aucun signe. */
export const newCode = (): string => [...randomBytes(CODE_LENGTH)].map((b) => CODE_SIGNS[b & 31]).join('');
export const codeHash = (raw: string): Buffer => sha256(`code:${tidyCode(raw)}`);
export const same = (a: Uint8Array, b: Uint8Array): boolean => a.length === b.length && timingSafeEqual(a, b);

interface Cost { logN: number; r: number; p: number }
interface Job { net: string; gone: () => boolean; run: () => Promise<void>; drop: (e: Error) => void }

/** « é » se tape d'un ou de deux signes selon l'appareil : même mot de passe partout. */
const flat = (password: string): string => password.normalize('NFKC');

function derive(password: string, salt: Buffer, c: Cost): Promise<Buffer> {
  return new Promise((ok, ko) => {
    scrypt(flat(password), salt, KEY_BYTES, { N: 2 ** c.logN, r: c.r, p: c.p, maxmem: 256 * 2 ** c.logN * c.r }, (e, key) => { if (e) ko(e); else ok(key); });
  });
}
const write = (c: Cost, salt: Buffer, key: Buffer): string => ['scrypt', c.logN, c.r, c.p, salt.toString('base64'), key.toString('base64')].join('$');
function read(stored: string): Cost & { salt: Buffer; key: Buffer } {
  const [kind, logN, r, p, salt = '', key = ''] = stored.split('$');
  if (kind !== 'scrypt') throw new Error('empreinte de mot de passe inconnue');
  return { logN: Number(logN), r: Number(r), p: Number(p), salt: Buffer.from(salt, 'base64'), key: Buffer.from(key, 'base64') };
}

/** File des calculs : bornée, et servie à tour de rôle entre réseaux pour qu'un bavard ne fasse pas attendre les autres. */
export class Vault {
  private readonly t: Tuning;
  private readonly lines = new Map<string, Job[]>();
  private waiting = 0;
  private busy = 0;
  /** Pseudo inconnu : on calcule quand même contre cette empreinte, pour répondre aussi lentement. */
  private readonly decoy: string;
  constructor(t: Tuning) { this.t = t; this.decoy = write(t, randomBytes(SALT_BYTES), randomBytes(KEY_BYTES)); }

  hash(password: string, net: string, gone: () => boolean): Promise<string> {
    const salt = randomBytes(SALT_BYTES);
    return this.queue(net, gone, async () => write(this.t, salt, await derive(password, salt, this.t)));
  }
  /** `stored` null = compte inexistant : même durée, toujours faux. */
  verify(password: string, stored: string | null, net: string, gone: () => boolean): Promise<boolean> {
    const ref = read(stored ?? this.decoy);
    return this.queue(net, gone, async () => same(await derive(password, ref.salt, ref), ref.key) && stored !== null);
  }
  /** Empreinte faite avec d'anciens réglages : à refaire à la prochaine connexion réussie. */
  stale(stored: string): boolean { const c = read(stored); return c.logN !== this.t.logN || c.r !== this.t.r || c.p !== this.t.p; }

  private queue<T>(net: string, gone: () => boolean, work: () => Promise<T>): Promise<T> {
    const line = this.lines.get(net) ?? [];
    if (this.waiting >= this.t.hashQueue || line.length >= this.t.hashQueuePerNet) throw new ApiError('slowDown', 503, 5);
    return new Promise<T>((ok, drop) => {
      line.push({ net, gone, drop, run: () => work().then(ok, drop) });
      this.lines.set(net, line);
      this.waiting++;
      this.next();
    });
  }
  private next(): void {
    while (this.busy < this.t.hashAtOnce && this.waiting > 0) {
      const [net, line] = this.lines.entries().next().value!;
      const job = line.shift()!;
      this.waiting--;
      // Le réseau servi repasse derrière les autres.
      this.lines.delete(net);
      if (line.length) this.lines.set(net, line);
      if (job.gone()) { job.drop(new Gone()); continue; }
      this.busy++;
      void job.run().finally(() => { this.busy--; this.next(); });
    }
  }
}
