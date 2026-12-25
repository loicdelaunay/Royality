/** Textes du jeu. Clés plates « zone.sujet.champ ». Une valeur peut être un tableau (répliques tirées au sort). */
import { signal } from '@preact/signals';
import { content } from './content.ts';
import { menu } from './menu.ts';
import { hud } from './hud.ts';

export type Lang = 'fr' | 'en';
export type Dict = Record<string, string | readonly string[]>;
export type Bundle = Record<Lang, Dict>;

const DICTS: Record<Lang, Dict> = {
  fr: { ...content.fr, ...menu.fr, ...hud.fr },
  en: { ...content.en, ...menu.en, ...hud.en },
};
export const lang = signal<Lang>('fr');

const fill = (s: string, vars?: Record<string, string | number>): string =>
  vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s;

/** Lire `lang.value` ici rend tout composant abonné : l'interface change de langue sans rechargement. */
export function t(key: string, vars?: Record<string, string | number>): string {
  const v = DICTS[lang.value][key] ?? DICTS.fr[key];
  return v === undefined ? key : fill(typeof v === 'string' ? v : v[0] ?? key, vars);
}
/** Réplique n° n (modulo) d'une clé à plusieurs variantes. */
export function tn(key: string, n: number, vars?: Record<string, string | number>): string {
  const v = DICTS[lang.value][key] ?? DICTS.fr[key];
  if (v === undefined) return key;
  return fill(typeof v === 'string' ? v : v[n % v.length] ?? key, vars);
}
export const has = (key: string): boolean => key in DICTS.fr;
export const allKeys = (l: Lang): string[] => Object.keys(DICTS[l]);
