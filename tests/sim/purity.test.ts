import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? files(p) : p.endsWith('.ts') ? [p] : []; });
/** Commentaires et chaînes retirés, pour ne juger que le code. */
const strip = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '').replace(/'(?:[^'\\\n]|\\.)*'/g, "''");
const FORBIDDEN: [RegExp, string][] = [
  [/Math\s*\.\s*(random|sin|cos|tan|asin|acos|atan2?|sinh|cosh|tanh|exp|expm1|log|log2|log10|log1p|pow|hypot|cbrt)\b/, 'fonction Math interdite'],
  [/\bDate\b/, 'Date'], [/\bperformance\b/, 'performance'], [/\bIntl\b/, 'Intl'], [/localeCompare|toLocale/, 'dépend de la langue'],
  [/\*\*/, 'opérateur **'], [/\b(document|window|navigator|setTimeout|setInterval|requestAnimationFrame|crypto)\b/, 'API du navigateur'],
  [/:\s*any\b|\bas any\b/, 'any'],
];

describe('pureté de src/sim et src/bot', () => {
  const root = join(import.meta.dirname, '../../src');
  for (const f of [...files(join(root, 'sim')), ...files(join(root, 'bot'))]) {
    it(f.slice(root.length + 1), () => {
      const src = readFileSync(f, 'utf8');
      const hits = strip(src).split('\n').flatMap((l, i) => FORBIDDEN.filter(([re]) => re.test(l)).map(([, why]) => `${i + 1}: ${why} — ${l.trim()}`));
      expect(hits).toEqual([]);
      expect(src.split('\n').length).toBeLessThan(600);
    });
  }
});
