import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { transform } from 'lightningcss';
import { describe, expect, it } from 'vitest';

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith('.css') ? [join(dir, e.name)] : []));

/** La minification de Vite (lightningcss) a déjà vidé des « border-image: none » : le défaut n'existait qu'en production. */
describe('styles après minification', () => {
  it.each(files('src'))('%s ne perd aucune valeur', (f) => {
    const out = transform({ filename: f, code: readFileSync(f), minify: true }).code.toString();
    expect(out.match(/[{;]\s*[a-z-]+:\s*(?=[;}])/g) ?? []).toEqual([]);
  });
});
