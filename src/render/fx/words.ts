/** Onomatopées des coups et des explosions, dans les deux langues du jeu. */
import type { Lang } from '../../i18n/index.ts';

const NB = '\u202f';
export const WORDS: Record<Lang, readonly string[]> = {
  fr: [`TCHAK${NB}!`, `CLING${NB}!`, `PAF${NB}!`, `BONK${NB}!`, `BOUM${NB}!`, `CRAC${NB}!`, `SPLOTCH${NB}!`, `ZAP${NB}!`, `AÏE${NB}!`, `POUF${NB}!`, `GROAAR${NB}!`],
  en: ['SLASH!', 'CLANG!', 'POW!', 'BONK!', 'BOOM!', 'CRACK!', 'SPLAT!', 'ZAP!', 'OUCH!', 'POOF!', 'ROOAAR!'],
};
export const WORD = { slash: 0, clang: 1, pow: 2, bonk: 3, boom: 4, crack: 5, splat: 6, zap: 7, ouch: 8, poof: 9, roar: 10 } as const;
export type WordName = keyof typeof WORD;
export const WORD_COUNT = 11;
