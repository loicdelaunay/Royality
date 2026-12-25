/**
 * Comptes : contrat HTTP entre le jeu (src/account) et le serveur (server/accounts). Types, limites et règles de saisie communes.
 * Toutes les routes sont en JSON, même origine, `Cache-Control: no-store`. La session est un cookie HttpOnly : le jeu ne voit jamais de jeton.
 * Voir docs/COMPTES.md.
 */
export const ACCOUNT_LIMITS = {
  nameMin: 3, nameMax: 20, passwordMin: 8, passwordMax: 128,
  /** Corps d'une requête d'authentification, progression en JSON, partie compressée en base64. En octets. */
  authBytes: 4 * 1024, progressBytes: 64 * 1024, saveBytes: 384 * 1024,
} as const;

/** Ce qu'un appareil range dans le compte. Chaque rangement a sa révision, pour ne jamais écraser ce qu'un autre appareil vient d'écrire. */
export type BoxId = 'progress' | 'skirmish' | 'campaign';
export const BOXES: readonly BoxId[] = ['progress', 'skirmish', 'campaign'];
/** Contenu opaque pour le serveur : JSON pour 'progress', gzip en base64 pour les deux parties en cours ; null = vidé (partie finie). */
export interface Box { rev: number; data: string | null }

export interface AccountInfo { name: string; /** ms depuis 1970, à la journée près. */ createdAt: number }
export type AccountError =
  | 'invalid'          // requête mal formée
  | 'name' | 'nameTaken' | 'nameRude'
  | 'password'         // trop court, trop long
  | 'passwordWeak'     // trop courant, ou identique au pseudo
  | 'credentials'      // pseudo, mot de passe ou code faux : jamais lequel
  | 'session'          // pas ou plus connecté
  | 'origin' | 'tooBig' | 'full'
  | 'slowDown'         // `retry` = secondes à attendre
  | 'disabled' | 'server';
export interface Failure { error: AccountError; retry?: number }

/**
 *  GET    /api/account                                        → Me                (200 même sans session)
 *  POST   /api/account            { name, password }          → Created      201  (crée et connecte)
 *  POST   /api/account/login      { name, password }          → Me
 *  POST   /api/account/logout     {}                          → Me                (cette session)
 *  POST   /api/account/recover    { name, code, password }    → Created           (nouveau code ; ferme toutes les autres sessions)
 *  POST   /api/account/password   { password, next }          → Created           (nouveau code ; ferme toutes les autres sessions)
 *  POST   /api/account/code       { password }                → { code }          (l'ancien code ne vaut plus rien)
 *  POST   /api/account/delete     { password }                → Me                (efface tout, tout de suite)
 *  GET    /api/account/export                                 → fichier JSON : tout ce que le serveur sait du joueur
 *  GET    /api/boxes                                          → Record<BoxId, Box>
 *  PUT    /api/boxes/:id          { base: number, data }      → Box, ou 409 + Box actuelle si `base` n'est plus la révision en place
 * Les routes qui demandent une session (password, code, delete, export, boxes) exigent aussi l'en-tête OWNER_HEADER, sinon 400.
 * Une erreur répond `Failure` avec le code HTTP qui convient (400, 401, 403, 404, 409, 413, 429, 503, 507).
 */
export interface Me { enabled: boolean; account: AccountInfo | null }
export interface Created { enabled: true; account: AccountInfo; code: string }

/** Pseudo présentable : lettres et chiffres de toute langue, espace, tiret, point, souligné, apostrophe. */
export const tidyAccountName = (raw: string): string => raw.normalize('NFKC').replace(/\s+/g, ' ').trim();
const NAME = /^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._'’-]*[\p{L}\p{M}\p{N}]$/u;
export function checkName(raw: string): 'name' | null {
  const n = tidyAccountName(raw), len = [...n].length;
  return len >= ACCOUNT_LIMITS.nameMin && len <= ACCOUNT_LIMITS.nameMax && NAME.test(n) ? null : 'name';
}
/** Deux pseudos qui se lisent pareil sont le même compte : « Loïc », « loic » et « LOÏC ». */
export const nameKey = (raw: string): string => tidyAccountName(raw).normalize('NFKD').replace(/[\p{M}\s._'’-]/gu, '').toLowerCase();
/**
 * Le compte auquel cet onglet croit parler. Le cookie, commun à tous les onglets, peut être passé à quelqu'un d'autre entre-temps :
 * s'il ne désigne pas ce compte, le serveur répond « session » et ne touche à rien.
 */
export const OWNER_HEADER = 'X-Royality-Account';
export const ownerTag = (name: string): string => encodeURIComponent(nameKey(name));
export function checkPassword(password: string, name: string): 'password' | 'passwordWeak' | null {
  const len = [...password].length;
  if (len < ACCOUNT_LIMITS.passwordMin || len > ACCOUNT_LIMITS.passwordMax) return 'password';
  const flat = password.toLowerCase();
  return new Set(flat).size < 4 || COMMON.has(flat) || nameKey(password) === nameKey(name) ? 'passwordWeak' : null;
}
/** Les premiers mots de passe qu'un robot essaie. */
const COMMON = new Set([
  'password', 'password1', 'passw0rd', 'motdepasse', 'motdepasse1', '12345678', '123456789', '1234567890', '87654321', 'azertyuiop', 'azerty123', 'azertyui', 'qwertyuiop', 'qwerty123', 'qwertyui',
  'iloveyou', 'jetaime1', 'doudou123', 'chouchou', 'loulou123', 'soleil123', 'bonjour1', 'bonjour123', 'football', 'football1', 'baseball', 'princess', 'princesse', 'sunshine', 'superman', 'batman123',
  'pokemon1', 'pokemon123', 'minecraft', 'fortnite', 'starwars', 'dragon123', 'abcd1234', '1q2w3e4r', '1qaz2wsx', 'letmein1', 'welcome1', 'admin123', 'marseille', 'toulouse', 'nicolas1', 'camille1',
  'royality', 'royality1', 'royality123', 'trustno1', 'computer', 'internet', 'whatever', 'michelle', 'jennifer',
]);

/** Code de secours : 20 signes sans I, L, O ni U, par groupes de 4. 100 bits : il ne se devine pas. */
export const CODE_SIGNS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const tidyCode = (raw: string): string => [...raw.toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1')].filter((c) => CODE_SIGNS.includes(c)).join('');
export const showCode = (code: string): string => (tidyCode(code).match(/.{1,4}/g) ?? []).join('-');
