/** Nettoyage des textes venus de joueurs. Partagé par le client, l'hôte et le serveur. */
export const NAME_MAX = 20;
export const CHAT_MAX = 200;
/** Alphabet des codes de salon : sans I, L, O, 0 ni 1, qui se confondent à l'oral et à l'écran. */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 5;

/** Une ligne, sans caractère invisible ni pile d'accents, au plus `max` unités UTF-16 sans couper un emoji. */
export function cleanText(raw: unknown, max: number): string {
  if (typeof raw !== 'string') return '';
  const s = raw.slice(0, max * 8)
    .normalize('NFC')
    .replace(/[\p{Zs}\p{Zl}\p{Zp}\t\r\n]+/gu, ' ')
    .replace(/[\p{C}\u115f\u1160\u3164\uffa0]/gu, '')
    .replace(/(\p{M}{2})\p{M}+/gu, '$1')
    .replace(/ {2,}/g, ' ')
    .trim();
  let out = '';
  for (const ch of s) {
    if (out.length + ch.length > max) break;
    out += ch;
  }
  return out.trimEnd();
}
export const cleanName = (raw: unknown): string => cleanText(raw, NAME_MAX);

/** Accepte « ab-cde », les minuscules et les espaces ; rend null si ce n'est pas un code possible. */
export function cleanCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const s = raw.slice(0, 40).toUpperCase().replace(/[\s-]/g, '');
  return s.length === CODE_LENGTH && [...s].every((c) => CODE_ALPHABET.includes(c)) ? s : null;
}

/** Paramètre d'adresse des liens d'invitation : `https://exemple.fr/?join=ABCDE`. */
export const JOIN_PARAM = 'join';
export function joinCodeFromUrl(search: string = typeof location === 'undefined' ? '' : location.search): string | null {
  return cleanCode(new URLSearchParams(search).get(JOIN_PARAM));
}
