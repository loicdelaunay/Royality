/**
 * Registre des dépenses (tools/assets/ledger.json, versionné). On RÉSERVE un coût estimé avant chaque envoi, puis on le
 * remplace par le coût réel quand la réponse donne les jetons consommés. Au-delà du plafond, rien ne part.
 *   npx tsx tools/assets/ledger.ts                                   → bilan
 *   npx tsx tools/assets/ledger.ts add image "essais de style" 8 0.35 → inscrit une dépense faite sans ces scripts
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { CAP_USD, isMain, LEDGER_FILE, parseArgs, usd } from './config.ts';

export interface LedgerEntry { id: string; at: string; kind: 'image' | 'music' | 'voice'; what: string; units: number; estimated: number; actual: number | null }
export interface LedgerFile { capUsd: number; entries: LedgerEntry[] }

export function readLedger(): LedgerFile {
  try {
    const v = JSON.parse(readFileSync(LEDGER_FILE, 'utf8')) as LedgerFile;
    if (Array.isArray(v.entries)) return { capUsd: CAP_USD, entries: v.entries };
    throw new Error('format inattendu');
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return { capUsd: CAP_USD, entries: [] };
    // Un registre illisible ne doit surtout pas valoir « rien dépensé ».
    throw new Error(`Registre illisible (${LEDGER_FILE}) : ${(e as Error).message}. Corrigez-le avant toute dépense.`);
  }
}
function write(l: LedgerFile): void {
  mkdirSync(path.dirname(LEDGER_FILE), { recursive: true });
  const tmp = `${LEDGER_FILE}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(l, null, 2)}\n`);
  renameSync(tmp, LEDGER_FILE);
}
export const costOf = (e: LedgerEntry): number => e.actual ?? e.estimated;
export const spent = (l: LedgerFile = readLedger()): number => l.entries.reduce((s, e) => s + costOf(e), 0);

/** Inscrit une dépense à venir ; lève une erreur si elle ferait dépasser le plafond. */
export function reserve(kind: LedgerEntry['kind'], what: string, units: number, estimated: number): string {
  const l = readLedger(), total = spent(l);
  if (!(estimated >= 0)) throw new Error(`Estimation invalide : ${estimated}`);
  if (total + estimated > CAP_USD) throw new Error(`Refusé : ${usd(total)} déjà engagés + ${usd(estimated)} pour « ${what} » dépasseraient le plafond de ${CAP_USD} $.`);
  const id = `${kind}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  l.entries.push({ id, at: new Date().toISOString(), kind, what, units, estimated: round(estimated), actual: null });
  write(l);
  return id;
}
/** Remplace l'estimation par le coût réel (0 si l'appel a échoué sans être facturé). */
export function settle(id: string, actual: number): void {
  const l = readLedger(), e = l.entries.find((x) => x.id === id);
  if (!e) throw new Error(`Écriture inconnue : ${id}`);
  e.actual = round(actual);
  write(l);
}
const round = (n: number): number => Math.round(n * 1e5) / 1e5;

if (isMain(import.meta.url)) {
  const [cmd, kind, what, units, cost] = parseArgs(process.argv.slice(2)).words;
  if (cmd === 'add') {
    if (!(kind === 'image' || kind === 'music' || kind === 'voice') || !what || !(Number(units) > 0) || !(Number(cost) >= 0)) throw new Error('Usage : ledger.ts add <image|music|voice> <libellé> <nombre> <dollars>');
    settle(reserve(kind, what, Number(units), Number(cost)), Number(cost));
  }
  const l = readLedger();
  for (const e of l.entries) console.log(`${e.at.slice(0, 16)}  ${e.kind.padEnd(5)}  ${usd(costOf(e)).padStart(9)} ${e.actual === null ? '(estimé)' : '(réel)  '}  ${e.units} × ${e.what}`);
  console.log(`Total : ${usd(spent(l))} sur ${CAP_USD} $ ; reste ${usd(CAP_USD - spent(l))}.`);
}
