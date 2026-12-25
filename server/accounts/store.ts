/** Lectures et écritures de la base des comptes. Aucune règle de sécurité ici : voir routes.ts. */
import type { DatabaseSync } from 'node:sqlite';
import { BOXES, nameKey, type AccountInfo, type Box, type BoxId } from '../../src/net/accountApi.ts';
import { pragma, transaction } from './db.ts';

export interface Account { readonly id: number; readonly key: string; readonly name: string; readonly pass: string; readonly code: Uint8Array; readonly created: number; readonly seen: number }
export interface Session { readonly id: number; readonly account: number; readonly seen: number }
export interface Listed { name: string; created: number; seen: number; sessions: number; bytes: number }

export const DAY = 86_400_000;
/** Dates à la journée près : on ne tient pas le journal des habitudes de quelqu'un. */
export const today = (now = Date.now()): number => Math.floor(now / DAY) * DAY;
export const infoOf = (a: Account): AccountInfo => ({ name: a.name, createdAt: a.created });

export class Store {
  readonly db: DatabaseSync;
  private readonly q;
  constructor(db: DatabaseSync) {
    this.db = db;
    this.q = {
      count: db.prepare('SELECT count(*) AS n FROM accounts'),
      byKey: db.prepare('SELECT * FROM accounts WHERE key = ?'),
      byId: db.prepare('SELECT * FROM accounts WHERE id = ?'),
      insert: db.prepare('INSERT INTO accounts (key, name, pass, code, created, seen) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (key) DO NOTHING RETURNING *'),
      setPass: db.prepare('UPDATE accounts SET pass = ? WHERE id = ? AND pass = ?'),
      setCode: db.prepare('UPDATE accounts SET code = ? WHERE id = ? AND code = ?'),
      remove: db.prepare('DELETE FROM accounts WHERE id = ?'),
      touch: db.prepare('UPDATE accounts SET seen = ? WHERE id = ?'),
      session: db.prepare('SELECT id, account, seen FROM sessions WHERE hash = ? AND seen > ?'),
      openSession: db.prepare('INSERT INTO sessions (hash, account, seen) VALUES (?, ?, ?)'),
      renew: db.prepare('UPDATE sessions SET seen = ? WHERE id = ?'),
      trim: db.prepare('DELETE FROM sessions WHERE account = ? AND id NOT IN (SELECT id FROM sessions WHERE account = ? ORDER BY seen DESC, id DESC LIMIT ?)'),
      closeSession: db.prepare('DELETE FROM sessions WHERE hash = ?'),
      closeOthers: db.prepare('DELETE FROM sessions WHERE account = ? AND id <> ?'),
      sessionsOf: db.prepare('SELECT seen FROM sessions WHERE account = ? ORDER BY seen DESC'),
      boxes: db.prepare('SELECT box, rev, data FROM boxes WHERE account = ?'),
      box: db.prepare('SELECT rev, data FROM boxes WHERE account = ? AND box = ?'),
      boxBytes: db.prepare('SELECT coalesce(sum(octet_length(data)), 0) AS n FROM boxes WHERE account = ? AND box = coalesce(?, box)'),
      firstBox: db.prepare('INSERT INTO boxes (account, box, rev, data) VALUES (?, ?, 1, ?) ON CONFLICT (account, box) DO NOTHING'),
      nextBox: db.prepare('UPDATE boxes SET rev = rev + 1, data = ? WHERE account = ? AND box = ? AND rev = ?'),
      oldSessions: db.prepare('DELETE FROM sessions WHERE seen <= ?'),
      oldAccounts: db.prepare('DELETE FROM accounts WHERE seen <= ?'),
      list: db.prepare(`SELECT name, created, seen, (SELECT count(*) FROM sessions s WHERE s.account = a.id) AS sessions,
        (SELECT coalesce(sum(octet_length(data)), 0) FROM boxes b WHERE b.account = a.id) AS bytes FROM accounts a ORDER BY seen DESC, key`),
    };
  }

  count(): number { return Number(this.q.count.get()?.n ?? 0); }
  find(name: string): Account | null { return (this.q.byKey.get(nameKey(name)) as unknown as Account | undefined) ?? null; }
  account(id: number): Account | null { return (this.q.byId.get(id) as unknown as Account | undefined) ?? null; }
  /** Null si un pseudo qui se lit pareil existe déjà : l'index unique tranche, même entre deux créations simultanées. */
  create(name: string, pass: string, code: Uint8Array): Account | null {
    const day = today();
    return (this.q.insert.get(nameKey(name), name, pass, code, day, day) as unknown as Account | undefined) ?? null;
  }
  /** Remplacements conditionnels : faux si l'empreinte a changé entre-temps (deux demandes à la fois). */
  setPass(a: Account, pass: string): boolean { return Number(this.q.setPass.run(pass, a.id, a.pass).changes) === 1; }
  setCode(a: Account, code: Uint8Array): boolean { return Number(this.q.setCode.run(code, a.id, a.code).changes) === 1; }
  /** À faire suivre de flush(), hors transaction. */
  remove(id: number): void { this.q.remove.run(id); }

  session(hash: Uint8Array, days: number): Session | null { return (this.q.session.get(hash, today() - days * DAY) as unknown as Session | undefined) ?? null; }
  openSession(account: number, hash: Uint8Array, keep: number): void {
    const day = today();
    this.q.openSession.run(hash, account, day);
    this.q.trim.run(account, account, keep);
    this.q.touch.run(day, account);
  }
  renew(s: Session): void { const day = today(); this.q.renew.run(day, s.id); this.q.touch.run(day, s.account); }
  closeSession(hash: Uint8Array): void { this.q.closeSession.run(hash); }
  /** Ferme toutes les sessions d'un compte, sauf celle-ci. */
  closeOthers(account: number, but = 0): void { this.q.closeOthers.run(account, but); }
  sessionDays(account: number): number[] { return this.q.sessionsOf.all(account).map((r) => Number(r.seen)); }

  boxes(account: number): Record<BoxId, Box> {
    const out: Record<BoxId, Box> = { progress: { rev: 0, data: null }, skirmish: { rev: 0, data: null }, campaign: { rev: 0, data: null } };
    for (const r of this.q.boxes.all(account)) {
      const id = BOXES.find((b) => b === r.box);
      if (id) out[id] = { rev: Number(r.rev), data: r.data === null ? null : String(r.data) };
    }
    return out;
  }
  box(account: number, id: BoxId): Box { return (this.q.box.get(account, id) as unknown as Box | undefined) ?? { rev: 0, data: null }; }
  /** Octets d'un rangement, ou de tous : SQLite les connaît sans lire le contenu. */
  boxBytes(account: number, id: BoxId | null = null): number { return Number(this.q.boxBytes.get(account, id)?.n ?? 0); }
  /** Écrit seulement si `base` est la révision en place. Une seule instruction : rien ne se glisse entre la vérification et l'écriture. */
  putBox(account: number, id: BoxId, base: number, data: string | null): boolean {
    const r = base === 0 ? this.q.firstBox.run(account, id, data) : this.q.nextBox.run(data, account, id, base);
    return Number(r.changes) === 1;
  }

  /** Octets réellement occupés, pages libres déduites. */
  usedBytes(): number { return (pragma(this.db, 'page_count') - pragma(this.db, 'freelist_count')) * pragma(this.db, 'page_size'); }
  list(): Listed[] { return this.q.list.all() as unknown as Listed[]; }

  /** Efface les sessions expirées et les comptes délaissés, puis rend la place au disque. */
  sweep(sessionDays: number, idleDays: number): { sessions: number; accounts: number } {
    const day = today();
    const gone = transaction(this.db, () => ({
      sessions: Number(this.q.oldSessions.run(day - sessionDays * DAY).changes),
      accounts: Number(this.q.oldAccounts.run(day - idleDays * DAY).changes),
    }));
    // 40 Mo au plus par jour : au-delà, le jeu ferait une pause. Le reste est réutilisé d'ici là.
    this.db.exec('PRAGMA incremental_vacuum(10000)');
    this.flush();
    return gone;
  }
  /** Reporte le journal WAL dans la base et le vide : ce qui vient d'être effacé ne traîne plus nulle part. Sans attendre une sauvegarde en cours. */
  flush(): void { this.db.exec('PRAGMA busy_timeout = 0; PRAGMA wal_checkpoint(TRUNCATE); PRAGMA busy_timeout = 3000'); }
  close(): void { if (this.db.isOpen) this.db.close(); }
}
