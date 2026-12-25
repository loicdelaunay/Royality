/**
 * Atelier de la bande-annonce. `?shot=<plan>` charge un plan ; `window.film.frame(t)` le place à l'instant t (secondes).
 * Le découpage est dans dev/trailer/cut.json, partagé avec l'enregistreur et le mixage (tools/trailer).
 */
import '@fontsource/grenze-gotisch/latin.css';
import '@fontsource/grenze-gotisch/latin-700.css';
import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-700.css';
import '@fontsource/caveat-brush/latin.css';
import { lang } from '../../src/i18n/index.ts';
import * as cards from './cards.ts';
import * as gameplay from './gameplay.ts';
import type { MakeShot, Shot } from './kit.ts';

const SHOTS: Record<string, MakeShot> = { ...cards, ...gameplay };

async function main(): Promise<void> {
  lang.value = 'fr';
  const name = new URLSearchParams(location.search).get('shot') ?? 'intro', make = SHOTS[name];
  if (!make) throw new Error(`plan inconnu : ${name}`);
  await Promise.all(['700 80px "Grenze Gotisch"', '700 40px "Alegreya Sans"', '40px "Caveat Brush"'].map((f) => document.fonts.load(f, 'éàçœ’…Aa')));
  const shot: Shot = await make(document.getElementById('film')!);
  shot.frame(0);
  Object.assign(window, { film: { frame: (t: number) => new Promise<void>((r) => { shot.frame(t); requestAnimationFrame(() => r()); }) } });
  document.documentElement.dataset['ready'] = '1';
}
main().catch((e: unknown) => { document.documentElement.dataset['error'] = String(e instanceof Error ? e.stack : e); throw e; });
