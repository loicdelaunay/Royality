import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { has } from '../../src/i18n/index.ts';
import { menu } from '../../src/i18n/menu.ts';
import type { NetError } from '../../src/net/api.ts';
import { cleanCode, parseHash, toHash } from '../../src/ui/menus/route.ts';
import { parseLegal } from '../../src/ui/menus/Legal.tsx';

const flat = (v: string | readonly string[]): readonly string[] => (typeof v === 'string' ? [v] : v);
const sources = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? sources(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : []));

describe('textes des menus', () => {
  it('existent dans les deux langues, avec les mêmes variables', () => {
    expect(Object.keys(menu.en).sort()).toEqual(Object.keys(menu.fr).sort());
    const vars = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const [k, v] of Object.entries(menu.fr)) expect(vars(flat(menu.en[k]!)[0]!), k).toEqual(vars(flat(v)[0]!));
  });
  it('suivent la typographie française', () => {
    for (const [k, v] of Object.entries(menu.fr)) for (const s of flat(v)) {
      expect(s, k).not.toMatch(/'/);
      expect(s, k).not.toMatch(/[^\u00a0;!?][;!?](?=\s|$)/);
      expect(s, k).not.toMatch(/ [;:!?]/);
    }
  });
  it('sont tous définis là où le code les demande', () => {
    const missing = new Set<string>();
    for (const f of [...sources('src/ui/menus'), ...sources('src/ui/kit'), 'src/ui/app.tsx']) {
      for (const m of readFileSync(f, 'utf8').matchAll(/\bt\('([\w.]+)'/g)) if (!has(m[1]!)) missing.add(`${f} : ${m[1]}`);
    }
    expect([...missing]).toEqual([]);
  });
});

describe('messages du réseau', () => {
  const codes: Record<NetError, true> = { version: true, badName: true, noRoom: true, roomFull: true, started: true, kicked: true, rate: true, tooManyRooms: true, notHost: true, badMessage: true, offline: true, lost: true, gone: true };
  it.each(Object.keys(codes))('explique « %s »', (c) => { expect(has(`net.error.${c}`)).toBe(true); });
});

describe('adresses', () => {
  it('fait l\'aller-retour', () => {
    for (const [p, a] of [['title', ''], ['campaign', ''], ['campaign', 'm07'], ['solo', ''], ['join', 'KRB7X'], ['races', 'elf']] as const) expect(parseHash(toHash(p, a))).toEqual({ page: p, arg: a });
  });
  it('tolère les liens abîmés', () => {
    expect(parseHash('#/join/krb7x')).toEqual({ page: 'join', arg: 'KRB7X' });
    expect(parseHash('#/join/%E0%A4%A')).toEqual({ page: 'multi', arg: '' });
    expect(parseHash('#/nimporte')).toEqual({ page: 'title', arg: '' });
    expect(cleanCode(' kr-b7x9 ')).toBe('KRB7X');
    expect(cleanCode('O0I1L')).toBe('');
  });
});

describe('mentions légales', () => {
  it('ne garde que les champs connus et remplis', () => {
    expect(parseLegal({ editor: { name: ' Moi ', email: '', autre: 'x' }, host: 5, logs: ' 12 mois ', backups: '30 jours ' })).toEqual({ editor: { name: 'Moi' }, host: {}, logs: '12 mois', backups: '30 jours' });
    expect(parseLegal(null)).toEqual({ editor: {}, host: {}, logs: '', backups: '' });
    expect(parseLegal(JSON.parse(readFileSync('public/legal.json', 'utf8')) as unknown)).toBeTruthy();
  });
});

describe('contraste des couleurs de texte (AA)', () => {
  const css = readFileSync('src/ui/theme/index.css', 'utf8');
  const hex = (name: string): string => new RegExp(`--${name}: (#[0-9a-f]{6})`).exec(css)![1]!;
  const lum = (h: string): number => {
    const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a: string, b: string): number => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p) as [number, number]; return (x + 0.05) / (y + 0.05); };
  it.each([
    ['ink', 'paper'], ['ink-2', 'paper'], ['ink-2', 'kraft'], ['gold-text', 'paper'], ['seal-text', 'paper'], ['moss-text', 'paper'], ['on-night', 'night'], ['on-night-2', 'night'], ['on-night', 'night-3'], ['ink', 'gold'],
  ])('%s sur %s', (a, b) => { expect(ratio(hex(a), hex(b))).toBeGreaterThanOrEqual(4.5); });
  it.each([['#fffaf0', '#b3372b'], ['#fffaf0', '#5d7c3f'], ['#5f513e', '#ddd2ba'], ['#ffcf8a', '#182536'], ['#75674f', '#fffaf0'], ['#5a4a38', '#d8c7a1']])('%s sur %s (étiquettes)', (a, b) => { expect(ratio(a, b)).toBeGreaterThanOrEqual(4.5); });
});
