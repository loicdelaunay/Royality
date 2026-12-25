import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanName, sanitizeSettings } from '../../src/ui/store.ts';

describe('réglages', () => {
  it('répare des données abîmées sans perdre ce qui est valable', () => {
    const s = sanitizeSettings({ name: 'Loïc', lang: 'de', music: 7, sfx: 'fort', voice: 0.25, quality: 'ultra', bubbles: 'oui', uiScale: 9, edgeScroll: false });
    expect(s).toMatchObject({ name: 'Loïc', music: 1, voice: 0.25, quality: 'auto', bubbles: true, uiScale: 1.3, edgeScroll: false });
    expect(['fr', 'en']).toContain(s.lang);
    expect(s.sfx).toBeGreaterThan(0);
  });
  it('résolution : automatique par défaut, sinon entre la moitié et la totalité des points', () => {
    expect(sanitizeSettings({ quality: 'high' })).toMatchObject({ quality: 'high', autoRes: true, resolution: 1 });
    expect(sanitizeSettings({ autoRes: false, resolution: 0.7 })).toMatchObject({ autoRes: false, resolution: 0.7 });
    expect(sanitizeSettings({ autoRes: 'non', resolution: 0.1 })).toMatchObject({ autoRes: true, resolution: 0.5 });
    expect(sanitizeSettings({ resolution: 4 }).resolution).toBe(1);
    expect(sanitizeSettings({ resolution: NaN }).resolution).toBe(1);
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

describe('sauvegardes solo', () => {
  const disk = new Map<string, string>();
  const open = async () => { vi.resetModules(); return import('../../src/ui/store.ts'); };
  const save = (at: number, mission?: string) => ({ data: `partie ${at}`, info: { at, minutes: 3, race: 'human', map: 'oasis', players: 2, ...(mission ? { mission } : {}) } });
  beforeEach(() => {
    disk.clear();
    vi.stubGlobal('localStorage', { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => { disk.set(k, v); }, removeItem: (k: string) => { disk.delete(k); } });
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('l\'escarmouche et la mission ont chacune leur place', async () => {
    const s = await open();
    s.storeSolo(save(1));
    s.storeSolo(save(2, 'm03'));
    expect([s.soloSave.value?.data, s.campaignSave.value?.data]).toEqual(['partie 1', 'partie 2']);
    s.clearSolo('campaign');
    const again = await open();
    expect([again.soloSave.value?.data, again.campaignSave.value]).toEqual(['partie 1', null]);
  });
  it('relit les sauvegardes d\'avant la campagne, et ignore ce qui est abîmé', async () => {
    disk.set('royality.save.v1', JSON.stringify(save(1)));
    disk.set('royality.save.campaign.v1', JSON.stringify({ data: 3 }));
    const s = await open();
    expect(s.soloSave.value?.info.minutes).toBe(3);
    expect(s.campaignSave.value).toBeNull();
  });
  it('un stockage plein n\'empêche pas de reprendre tant que la page vit', async () => {
    const s = await open();
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => { throw new Error('plein'); }, removeItem: () => undefined });
    expect(s.storeSolo(save(4, 'm01'))).toBe(false);
    expect(s.campaignSave.value?.data).toBe('partie 4');
  });
});
