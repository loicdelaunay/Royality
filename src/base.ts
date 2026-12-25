/** Adresse d'un fichier servi avec le jeu, à la racine du site ou dans un sous-dossier (version d'essai publiée ailleurs). */
const BASE = (import.meta.env as { BASE_URL?: string } | undefined)?.BASE_URL ?? '/';
export const at = (path: string): string => `${BASE}${path}`;
/** Version d'essai, sans serveur : solo seulement, ni multijoueur ni installation hors ligne. */
export const DEMO = (import.meta.env as { MODE?: string } | undefined)?.MODE === 'demo';
