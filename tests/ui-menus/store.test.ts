import { describe, expect, it } from 'vitest';
import { cleanName, sanitizeSettings } from '../../src/ui/store.ts';

describe('réglages', () => {
  it('répare des données abîmées sans perdre ce qui est valable', () => {
    const s = sanitizeSettings({ name: 'Loïc', lang: 'de', music: 7, sfx: 'fort', voice: 0.25, quality: 'ultra', bubbles: 'oui', uiScale: 9, edgeScroll: false });
    expect(s).toMatchObject({ name: 'Loïc', music: 1, voice: 0.25, quality: 'auto', bubbles: true, uiScale: 1.3, edgeScroll: false });
    expect(['fr', 'en']).toContain(s.lang);
    expect(s.sfx).toBeGreaterThan(0);
  });
  it.each([null, undefined, 3, 'x', []])('accepte %s', (raw) => { expect(sanitizeSettings(raw).quality).toBe('auto'); });
  it('nettoie un nom sans gêner la frappe', () => {
    expect(cleanName('  Jean  Le ')).toBe('Jean Le ');
    expect(cleanName('a\u202eb\nc')).toBe('abc');
    expect(cleanName('x'.repeat(50))).toHaveLength(20);
  });
});
