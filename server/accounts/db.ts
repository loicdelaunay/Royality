/** Fichier SQLite des comptes : ouverture prudente, droits, migrations. Node ≥ 22.13 le fournit d'office, sans dépendance. */
import { accessSync, chmodSync, closeSync, constants, existsSync, mkdirSync, openSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';

export const DB_NAME = 'royality.db';
/** Raison lisible par l'exploitant ; jamais montrée aux joueurs. */
export class DbError extends Error {}

/**
 * Une entrée par version du schéma, jamais modifiée après coup : on en ajoute une à la fin.
 * AUTOINCREMENT : le numéro d'un compte effacé ne ressert pas, une requête en cours ne peut donc pas viser le suivant.
 */
const MIGRATIONS: readonly string[] = [
  `CREATE TABLE accounts (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     key TEXT NOT NULL UNIQUE,
     name TEXT NOT NULL,
     pass TEXT NOT NULL,
     code BLOB NOT NULL,
     created INTEGER NOT NULL,
     seen INTEGER NOT NULL
   ) STRICT;
   CREATE INDEX accounts_seen ON accounts(seen);
   CREATE TABLE sessions (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     hash BLOB NOT NULL UNIQUE,
     account INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
     seen INTEGER NOT NULL
   ) STRICT;
   CREATE INDEX sessions_account ON sessions(account);
   CREATE INDEX sessions_seen ON sessions(seen);
   CREATE TABLE boxes (
     account INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
     box TEXT NOT NULL,
     rev INTEGER NOT NULL,
     data TEXT,
     PRIMARY KEY (account, box)
   ) STRICT;`,
];

type Sqlite = typeof import('node:sqlite');
/** Charge node:sqlite sans son avertissement « expérimental » ; les autres avertissements passent. */
function loadSqlite(): Sqlite {
  const emit = process.emitWarning;
  process.emitWarning = ((warning: string | Error, ...rest: never[]): void => {
    if (!/SQLite/i.test(String(warning))) Reflect.apply(emit, process, [warning, ...rest]);
  }) as typeof process.emitWarning;
  try {
    const lib = process.getBuiltinModule?.('node:sqlite') as Sqlite | undefined;
    if (lib) return lib;
  } finally { process.emitWarning = emit; }
  throw new DbError(`les comptes demandent Node 22.13 ou plus récent (ici : ${process.versions.node})`);
}

/** Code d'erreur principal de SQLite, 0 si l'erreur ne vient pas de lui. */
export const errcode = (e: unknown): number => (e instanceof Error && 'errcode' in e ? Number(e.errcode) & 0xff : 0);
const reason = (e: unknown): string => (e instanceof Error ? (e as NodeJS.ErrnoException).code ?? e.message : String(e));

/** L'option « recursive » de Node tourne sans fin là où le système répond « introuvable » (/proc) : on remonte nous-mêmes. */
function makeDir(dir: string): void {
  if (existsSync(dir)) return;
  makeDir(dirname(dir));
  mkdirSync(dir, { mode: 0o700 });
}
function prepareDir(dir: string): void {
  try {
    makeDir(dir);
    // Dossier déjà là : on ne le referme que s'il ne contient rien d'autre que nous (DATA_DIR peut viser un dossier partagé).
    if (readdirSync(dir).every((f) => f.startsWith(DB_NAME))) { try { chmodSync(dir, 0o700); } catch { /* pas à nous : le fichier reste protégé */ } }
    accessSync(dir, constants.W_OK);
  } catch (e) { throw new DbError(`le dossier « ${dir} » n’est pas utilisable (${reason(e)}). Vérifiez DATA_DIR et ses droits`); }
}

/** Ouvre la base, la crée au besoin (sauf `mustExist`) et la met à la dernière version. Lève DbError avec un message clair. */
export function openDb(dir: string, mustExist = false): DatabaseSync {
  const { DatabaseSync } = loadSqlite();
  const file = join(dir, DB_NAME);
  if (mustExist && !existsSync(file)) throw new DbError(`aucune base de comptes dans « ${dir} ». Indiquez son dossier avec DATA_DIR`);
  prepareDir(dir);
  let db: DatabaseSync | null = null;
  try {
    // Créé par nous et non par SQLite, pour ses droits ; les fichiers -wal et -shm prennent les mêmes.
    closeSync(openSync(file, 'a', 0o600));
    try { chmodSync(file, 0o600); } catch { /* système sans droits Unix */ }
    db = new DatabaseSync(file, { timeout: 3000 });
    db.exec(`PRAGMA auto_vacuum = INCREMENTAL; PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON;
      PRAGMA temp_store = MEMORY; PRAGMA secure_delete = ON; PRAGMA journal_size_limit = 16777216; PRAGMA trusted_schema = OFF;`);
    migrate(db);
    return db;
  } catch (e) {
    try { db?.close(); } catch { /* déjà fermée */ }
    if (e instanceof DbError) throw e;
    const why = e instanceof Error ? e.message : String(e);
    // 11 = SQLITE_CORRUPT, 26 = SQLITE_NOTADB.
    if ([11, 26].includes(errcode(e))) throw new DbError(`la base « ${file} » est abîmée (${why}). Rien n’y a été changé : restaurez une sauvegarde, ou déplacez-la pour repartir de zéro`);
    throw new DbError(`la base « ${file} » ne s’ouvre pas (${why})`);
  }
}

export const pragma = (db: DatabaseSync, name: string): number => Number(Object.values(db.prepare(`PRAGMA ${name}`).get() ?? {})[0] ?? 0);

function migrate(db: DatabaseSync): void {
  transaction(db, () => {
    const from = pragma(db, 'user_version');
    if (from > MIGRATIONS.length) throw new DbError('la base vient d’une version plus récente du jeu. Mettez le serveur à jour');
    MIGRATIONS.slice(from).forEach((sql, i) => db.exec(`${sql} PRAGMA user_version = ${from + i + 1};`));
  });
}

/** Tout ou rien. IMMEDIATE : le verrou d'écriture est pris d'emblée, la commande d'administration peut tourner en même temps. */
export function transaction<T>(db: DatabaseSync, job: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const out = job();
    db.exec('COMMIT');
    return out;
  } catch (e) {
    // Une erreur grave (disque plein) a pu déjà tout annuler.
    try { db.exec('ROLLBACK'); } catch { /* plus de transaction */ }
    throw e;
  }
}
