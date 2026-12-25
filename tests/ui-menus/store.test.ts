import { afterEach, describe, expect, it, vi } from 'vitest';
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

describe('réduire les animations', () => {
  /** Module neuf, avec un système et un stockage factices. */
  async function open(system: boolean, stored: Record<string, unknown> = {}) {
    const disk = new Map([['royality.settings.v1', JSON.stringify(stored)]]);
    let tell: (e: { matches: boolean }) => void = () => undefined;
    vi.resetModules();
    vi.stubGlobal('localStorage', { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => { disk.set(k, v); }, removeItem: (k: string) => { disk.delete(k); } });
    vi.stubGlobal('matchMedia', () => ({ matches: system, addEventListener: (_: string, f: typeof tell) => { tell = f; } }));
    const { settings } = await import('../../src/ui/store.ts');
    return { motion: settings.reducedMotion, saved: () => (JSON.parse(disk.get('royality.settings.v1')!) as { reducedMotion?: boolean }).reducedMotion, system: (matches: boolean) => tell({ matches }) };
  }
  afterEach(() => { vi.unstubAllGlobals(); });
  it('suit le système tant que le joueur n\'a rien choisi d\'autre', async () => {
    const s = await open(false);
    expect([s.motion.value, s.saved()]).toEqual([false, undefined]);
    s.system(true);
    expect(s.motion.value).toBe(true);
  });
  it('garde le choix du joueur contre celui du système', async () => {
    const s = await open(false);
    s.motion.value = true;
    expect(s.saved()).toBe(true);
    const again = await open(false, { reducedMotion: true });
    again.system(false);
    expect(again.motion.value).toBe(true);
  });
});
