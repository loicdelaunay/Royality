import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { has } from '../../src/i18n/index.ts';
import { CHANGELOG, VERSION } from '../../src/ui/menus/changelog.ts';

const parts = (v: string): number[] => v.split('.').map(Number);
describe('journal des versions', () => {
  it('la version publiée dit ce qu’elle change', () => { expect(VERSION).toBe((JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version); });
  it('de la plus récente à la plus ancienne, datées, dans les deux langues', () => {
    CHANGELOG.forEach((r, i) => {
      expect(r.version).toMatch(/^\d+\.\d+\.\d+$/); expect(new Date(r.date).toISOString().slice(0, 10)).toBe(r.date); expect(r.notes.length).toBeGreaterThan(0);
      r.notes.forEach((n, k) => { expect(n[0] && n[1]).toBeTruthy(); expect(has(`changelog.${r.version}.${k}`)).toBe(true); });
      const older = CHANGELOG[i + 1];
      if (older) { const [a, b] = [parts(r.version), parts(older.version)], at = a.findIndex((x, j) => x !== b[j]); expect(a[at]!).toBeGreaterThan(b[at]!); expect(r.date >= older.date).toBe(true); }
    });
  });
});
