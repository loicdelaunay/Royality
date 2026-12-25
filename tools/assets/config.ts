/** Réglages communs de la chaîne d'assets : projet, modèles, tarifs, dossiers. Tout se surcharge par variable d'environnement. */
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const env = (k: string, d: string): string => process.env[k]?.trim() || d;

export const PROJECT = env('ROYALITY_PROJECT', 'galaxyvoyager');
export const BUCKET = env('ROYALITY_BUCKET', 'galaxyvoyager-royality');
/** Dossiers. `WORK` n'est pas versionné ; `OUT` est ce que sert le jeu. */
export const WORK = path.resolve(env('ROYALITY_WORK', path.join(ROOT, 'tools/assets/work')));
export const OUT = path.resolve(env('ROYALITY_OUT', path.join(ROOT, 'public/assets')));
export const LEDGER_FILE = path.resolve(env('ROYALITY_LEDGER', path.join(ROOT, 'tools/assets/ledger.json')));
export const RAW = path.join(WORK, 'raw');
export const REFS = path.join(ROOT, 'tools/assets/refs');

export const MODELS = { image: 'gemini-nano-banana-3', music: 'lyria-3-pro-preview', voice: 'gemini-3.8-flash-tts' } as const;

/** Plafond fixé avec le propriétaire du projet. Le registre refuse toute dépense qui le dépasserait. */
export const CAP_USD = 60;

/**
 * Tarifs publics relevés le 25/12/2026 sur cloud.google.com/model-garden/pricing (USD).
 * Image : colonne « Flex/Batch ». Voix : tarif plein applicable au 01/01/2027 (le tarif promotionnel est de moitié, sous forme d'avoir).
 */
export const PRICE = {
  imageInPerM: 0.75, imageTextOutPerM: 3.75, imageOutPerM: 15,
  /** Une image 1K : 1120 jetons, en entrée (référence) comme en sortie. */
  tokensPerImage: 1120,
  /** Réflexion du modèle au niveau MEDIUM : 540 à 690 jetons dans les exemples de la doc ; marge prise. */
  thoughtTokens: 900,
  song: 0.08,
  voiceInPerM: 1, voiceOutPerM: 18,
  /** HYPOTHÈSE (non écrite dans la doc) : 25 jetons par seconde d'audio. Le coût réel vient d'usageMetadata. */
  voiceTokensPerSecond: 25,
} as const;

/** Petit lecteur d'arguments : --cle valeur, --drapeau, et mots seuls. */
export function parseArgs(argv: readonly string[]): { words: string[]; opt: (k: string) => string | undefined; flag: (k: string) => boolean } {
  const words: string[] = [], opts = new Map<string, string>();
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (!a.startsWith('--')) { words.push(a); continue; }
    const [k, v] = a.slice(2).split('=', 2) as [string, string | undefined], next = argv[i + 1];
    if (v !== undefined) opts.set(k, v);
    else if (next !== undefined && !next.startsWith('--')) { opts.set(k, next); i++; } else opts.set(k, 'true');
  }
  return { words, opt: (k) => opts.get(k), flag: (k) => opts.has(k) && opts.get(k) !== 'false' };
}
/** `--only` accepte des motifs séparés par des virgules, avec * : « b/human_*,u/*_atk ». */
export function matcher(only: string | undefined): (id: string) => boolean {
  if (!only || only === 'true') return () => true;
  const res = only.split(',').map((p) => new RegExp(`^${p.trim().replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`));
  return (id) => res.some((r) => r.test(id));
}
/** « b/human_palace_1 » → chemin sûr dans un dossier. */
export const fileOf = (dir: string, id: string, ext: string): string => path.join(dir, `${id}.${ext}`);
export const usd = (n: number): string => `${n.toFixed(n < 0.1 ? 4 : 2)} $`;
/** Lancé directement (et non importé) ? */
export const isMain = (url: string): boolean => process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(url);
