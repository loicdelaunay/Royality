/**
 * Petite trousse d'écriture des textes : chaque ligne porte le français ET l'anglais côte à côte,
 * ce qui rend impossible d'oublier une langue. La typographie est posée ici, pas à la main.
 */
import type { Bundle } from '../index.ts';

export type Pair = readonly [fr: string, en: string];
/** Une valeur simple, ou plusieurs répliques tirées au sort. */
export type Entry = Pair | readonly Pair[];
export type Entries = Record<string, Entry>;
export type Vars = Record<string, number | string>;

const NBSP = '\u00a0';
const common = (s: string): string => s.replace(/'/g, '’').replace(/\.\.\./g, '…');
/** Espaces insécables et apostrophes : le texte source peut rester au clavier. */
export const typoFr = (s: string): string => common(s)
  .replace(/ ([;:!?»])/g, `${NBSP}$1`)
  .replace(/« /g, `«${NBSP}`)
  .replace(/\b([01],\d+) cases\b/g, '$1 case')
  .replace(/([\d}]) (%|PV|or\b|s\b|cases?\b)/g, `$1${NBSP}$2`);
export const typoEn = common;

const number = (n: number, fr: boolean): string => {
  const s = String(Math.round(n * 100) / 100);
  return fr ? s.replace('.', ',') : s;
};
export const fill = (s: string, vars: Vars, fr: boolean): string => s.replace(/\{(\w+)\}/g, (m, k: string) => {
  const v = vars[k];
  return v === undefined ? m : typeof v === 'number' ? number(v, fr) : v;
});

const isPair = (e: Entry): e is Pair => typeof e[0] === 'string';

/** Convertit des paires en lot de traduction. `vars` remplace {x} par une valeur lue dans les données de jeu. */
export function bundle(entries: Entries, prefix = '', vars: (key: string) => Vars = () => ({})): Bundle {
  const out: Bundle = { fr: {}, en: {} };
  for (const [key, e] of Object.entries(entries)) {
    const v = vars(key);
    const fr = (p: Pair): string => typoFr(fill(p[0], v, true));
    const en = (p: Pair): string => typoEn(fill(p[1], v, false));
    out.fr[prefix + key] = isPair(e) ? fr(e) : e.map(fr);
    out.en[prefix + key] = isPair(e) ? en(e) : e.map(en);
  }
  return out;
}

export const merge = (...parts: Bundle[]): Bundle => ({
  fr: Object.assign({}, ...parts.map((p) => p.fr)) as Bundle['fr'],
  en: Object.assign({}, ...parts.map((p) => p.en)) as Bundle['en'],
});

/** Fiche « nom + description » : la forme de presque tout le contenu. */
export type Card = readonly [nameFr: string, nameEn: string, descFr: string, descEn: string];
export function cards(prefix: string, list: Record<string, Card>, vars: (id: string) => Vars = () => ({})): Bundle {
  const e: Entries = {};
  for (const [id, c] of Object.entries(list)) {
    e[`${id}.name`] = [c[0], c[1]];
    e[`${id}.desc`] = [c[2], c[3]];
  }
  return bundle(e, `${prefix}.`, (key) => vars(key.slice(0, key.lastIndexOf('.'))));
}
