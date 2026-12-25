/**
 * Administration des comptes, serveur allumé ou non : npm run admin -- list
 * Avec Docker : docker compose exec royality node dist-server/admin.js reset "Pseudo"
 */
import { chmodSync, createReadStream, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pipeline } from 'node:stream/promises';
import type { DatabaseSync } from 'node:sqlite';
import { showCode } from '../src/net/accountApi.ts';
import { DbError, openDb, pragma, transaction } from './accounts/db.ts';
import { codeHash, newCode } from './accounts/secrets.ts';
import { Store, type Account } from './accounts/store.ts';

const HELP = `Comptes de Royality

  list                      liste des joueurs : pseudo, création, dernière visite, sessions, place occupée
  stats                     nombre de comptes, place occupée, état de la base
  reset <pseudo>            donne un nouveau code de secours et ferme toutes les sessions du joueur
  delete <pseudo> --yes     efface le compte et sa progression, sans retour possible
  backup <fichier>          copie la base, même pendant que le serveur tourne (« - » : vers la sortie standard)

La base est cherchée dans DATA_DIR (ici : ${resolve(process.env.DATA_DIR?.trim() || 'data')}).`;

class Usage extends Error {}
const day = (ms: number): string => new Date(ms).toISOString().slice(0, 10);
const size = (n: number): string => (n < 1024 * 1024 ? `${Math.ceil(n / 1024)} Ko` : `${(n / 1024 / 1024).toFixed(1)} Mo`);

function find(store: Store, name: string | undefined): Account {
  if (!name) throw new Usage('Il manque le pseudo.');
  const a = store.find(name);
  if (!a) throw new Usage(`Aucun compte ne porte le pseudo « ${name} ».`);
  return a;
}

function list(store: Store): void {
  const rows = store.list();
  if (!rows.length) return console.log('Aucun compte.');
  const width = Math.max(...rows.map((r) => [...r.name].length), 6);
  const pad = (s: string): string => s + ' '.repeat(width - [...s].length);
  console.log(`${pad('Pseudo')}  Création    Visite      Sessions  Place`);
  for (const r of rows) console.log(`${pad(r.name)}  ${day(r.created)}  ${day(r.seen)}  ${String(r.sessions).padStart(8)}  ${size(r.bytes)}`);
}

function stats(store: Store): void {
  const rows = store.list(), active = (days: number): number => rows.filter((r) => Date.now() - r.seen < (days + 1) * 86_400_000).length;
  console.log(`Comptes : ${rows.length}, dont ${active(7)} venus depuis 7 jours et ${active(30)} depuis 30 jours.`);
  console.log(`Sessions ouvertes : ${rows.reduce((n, r) => n + r.sessions, 0)}.`);
  console.log(`Place occupée : ${size(store.usedBytes())}.`);
  const state = store.db.prepare('PRAGMA quick_check(1)').get()?.quick_check;
  console.log(state === 'ok' ? 'Base saine.' : `BASE ABÎMÉE : ${String(state)}. Restaurez une sauvegarde.`);
  if (state !== 'ok') process.exitCode = 1;
}

function reset(store: Store, name: string | undefined): void {
  const account = find(store, name), code = newCode();
  transaction(store.db, () => {
    store.db.prepare('UPDATE accounts SET code = ? WHERE id = ?').run(codeHash(code), account.id);
    store.closeOthers(account.id);
  });
  console.log(`Nouveau code de secours de « ${account.name} » : ${showCode(code)}`);
  console.log('À lui transmettre : « Mot de passe oublié », puis ce code et un nouveau mot de passe. L’ancien code ne vaut plus rien, ses appareils sont déconnectés.');
}

function remove(store: Store, name: string | undefined, sure: boolean): void {
  const account = find(store, name);
  if (!sure) throw new Usage(`Ceci effacera « ${account.name} » (créé le ${day(account.created)}, vu le ${day(account.seen)}) et sa progression, sans retour possible. Ajoutez --yes pour confirmer.`);
  store.remove(account.id);
  store.flush();
  console.log(`Compte « ${account.name} » effacé.`);
}

/** VACUUM INTO : copie cohérente et compacte, sans arrêter le serveur ni bloquer les joueurs. */
function copyTo(db: DatabaseSync, file: string): void {
  if (existsSync(file)) throw new Usage(`« ${file} » existe déjà : choisissez un autre nom.`);
  db.prepare('VACUUM INTO ?').run(file);
  chmodSync(file, 0o600);
}
async function backup(store: Store, dir: string, target: string | undefined): Promise<void> {
  if (!target) throw new Usage('Il manque le fichier de sauvegarde.');
  if (target !== '-') {
    const file = resolve(target);
    copyTo(store.db, file);
    return console.log(`Sauvegarde écrite : ${file} (${size(pragma(store.db, 'page_count') * pragma(store.db, 'page_size'))} au plus).`);
  }
  if (process.stdout.isTTY) throw new Usage('Redirigez la sortie vers un fichier : backup - > sauvegarde.db');
  // Passage par le dossier des données : dans le conteneur, c'est le seul où l'on puisse écrire.
  const temp = mkdtempSync(join(dir, 'tmp-'));
  try {
    copyTo(store.db, join(temp, 'copie.db'));
    await pipeline(createReadStream(join(temp, 'copie.db')), process.stdout);
  } finally { rmSync(temp, { recursive: true, force: true }); }
}

async function main(args: string[]): Promise<void> {
  const words = args.filter((a) => a !== '--yes'), [cmd, arg] = words;
  if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') return console.log(HELP);
  if (words.length > 2) throw new Usage('Trop de mots : mettez le pseudo entre guillemets s’il contient une espace.');
  if (!['list', 'stats', 'reset', 'delete', 'backup'].includes(cmd)) throw new Usage(`Commande inconnue : « ${cmd} ».\n\n${HELP}`);
  process.umask(0o077);
  const dir = resolve(process.env.DATA_DIR?.trim() || 'data'), store = new Store(openDb(dir, true));
  try {
    if (cmd === 'list') list(store);
    else if (cmd === 'stats') stats(store);
    else if (cmd === 'reset') reset(store, arg);
    else if (cmd === 'delete') remove(store, arg, args.includes('--yes'));
    else await backup(store, dir, arg);
  } finally { store.close(); }
}

main(process.argv.slice(2)).catch((e: unknown) => {
  const msg = e instanceof Error ? e.message : String(e);
  console.error(e instanceof Usage ? msg : `Échec : ${msg}${e instanceof DbError ? '.' : ''}`);
  process.exitCode = 1;
});
