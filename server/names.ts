/** Pseudos vus par des inconnus : nettoyage et petite liste de grossièretés FR/EN. */
import { cleanName } from '../src/net/text.ts';

/** Assez longs ou assez rares pour être cherchés n'importe où dans le pseudo, même « d é c o u p é ». */
const ANYWHERE = [
  'connard', 'connasse', 'encule', 'salope', 'batard', 'putain', 'pedophile', 'bougnoul', 'youpin', 'tapette',
  'niquer', 'niktamer', 'niquetamer', 'filsdepute', 'hitler', 'fuck', 'nigger', 'nigga', 'faggot', 'asshole', 'bitch', 'motherf', 'whore', 'siegheil',
];
/** Courts ou ambigus (« Nazim », « Montenegro », « Pédro ») : seulement comme mot entier. */
const WHOLE = [
  'con', 'pute', 'putes', 'pd', 'pede', 'pedo', 'bite', 'couille', 'couilles', 'chatte', 'negre', 'negro', 'nazi', 'nazis', 'viol', 'violeur', 'salaud', 'merde', 'fdp', 'ntm', 'tg',
  'cunt', 'dick', 'cock', 'pussy', 'slut', 'fag', 'rape', 'shit', 'cum', 'kike', 'rapist',
];
const LEET: Record<string, string> = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i', '|': 'i' };

const fold = (s: string): string => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[013457@$!|]/g, (c) => LEET[c] ?? c);

export function isRude(raw: string): boolean {
  const s = fold(raw);
  const words = s.split(/[^a-z]+/).filter(Boolean);
  if (words.some((w) => WHOLE.includes(w))) return true;
  const glued = words.join('').replace(/(.)\1{2,}/g, '$1');
  if (ANYWHERE.some((w) => glued.includes(fold(w)))) return true;
  // « p u t e » : une suite de lettres isolées se lit comme un mot.
  return words.length > 2 && words.every((w) => w.length === 1) && WHOLE.includes(glued);
}

/** Pseudo utilisable, ou null s'il est vide ou grossier. */
export function acceptName(raw: unknown): string | null {
  const name = cleanName(raw);
  return name.length > 0 && /[\p{L}\p{N}\p{S}\p{P}]/u.test(name) && !isRude(name) ? name : null;
}
