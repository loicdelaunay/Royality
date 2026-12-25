/** Fausses images brutes, pour éprouver la chaîne sans rien payer : découpes, fonds blancs, poussières, violets parasites. */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import type { SpriteSpec } from '../../src/assets/catalog.ts';
import { makeRng } from '../../src/audio/dsp.ts';

export interface Flaws { background?: string; dust?: boolean; violet?: boolean; noMagenta?: boolean; noEdge?: boolean; cropped?: boolean }
const INKS = ['#c9b58a', '#6f8f4e', '#2d4057', '#8c8f96', '#b3372b', '#e0a526'];

export function fakeSvg(s: SpriteSpec, f: Flaws = {}): string {
  const r = makeRng([...s.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)), W = s.aspect >= 1.5 ? 1344 : s.aspect < 0.7 ? 832 : 1024, H = s.aspect >= 1.5 ? 756 : s.aspect < 0.7 ? 1248 : 1024;
  const ink = (): string => INKS[Math.floor(r() * INKS.length)]!, key = f.noMagenta || !s.team ? '#b3372b' : '#ff00ff', parts: string[] = [];
  if (!s.cutout) {
    parts.push(`<rect width="${W}" height="${H}" fill="${ink()}"/>`);
    for (let i = 0; i < 60; i++) parts.push(`<circle cx="${r() * W}" cy="${r() * H}" r="${8 + r() * 26}" fill="#fff" fill-opacity=".12"/>`);
  } else if (s.kind === 'unit') {
    const atk = s.id.endsWith('_atk'), x = atk ? 380 : 512;
    parts.push(`<path d="M${x - 150} 900 L${x - 170} 480 L${x} 380 L${x + 170} 480 L${x + 150} 900 L${x + 40} 900 L${x} 700 L${x - 40} 900Z" fill="${ink()}"/>`, `<path d="M${x - 110} 520H${x + 110}V760H${x - 110}Z" fill="${key}"/>`, `<circle cx="${x}" cy="290" r="140" fill="#e8c9a0"/>`);
    parts.push(atk ? `<path d="M${x + 120} 520 L${x + 560} 430 L${x + 570} 470 L${x + 130} 580Z" fill="#8c8f96"/>` : `<path d="M${x + 170} 820 L${x + 230} 420 L${x + 260} 430 L${x + 215} 830Z" fill="#8c8f96"/>`);
  } else {
    const w = W * (0.3 + r() * 0.12), top = H * (0.15 + r() * 0.2), base = H * 0.88, c = W / 2;
    parts.push(`<path d="M${c - w} ${base - 60} L${c} ${base} L${c + w} ${base - 60} L${c + w * 0.9} ${top + 220} L${c} ${top} L${c - w * 0.9} ${top + 220}Z" fill="${ink()}"/>`, `<path d="M${c - w * 0.5} ${top + 260}h${w * 0.6}v${H * 0.2}h${-w * 0.6}Z" fill="${key}"/>`);
  }
  const g = parts.join(''), edge = s.cutout && !f.noEdge ? `<g stroke="#f6efdf" stroke-width="34" stroke-linejoin="round">${g}</g>` : '';
  const bg = f.background ? `<rect width="${W}" height="${H}" fill="${f.background}"/>` : '';
  const dust = f.dust ? '<circle cx="90" cy="120" r="5" fill="#333"/><circle cx="930" cy="80" r="4" fill="#444"/>' : '';
  const violet = f.violet ? `<circle cx="${W / 2}" cy="${H / 2 + 120}" r="90" fill="#7a35c8"/>` : '';
  const cut = f.cropped ? `<rect x="0" y="600" width="${W}" height="120" fill="#6f8f4e"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${bg}${edge}${cut}${g}${violet}${dust}</svg>`;
}
export async function writeFake(dir: string, s: SpriteSpec, f: Flaws = {}): Promise<void> {
  const file = path.join(dir, `${s.id}.png`);
  await mkdir(path.dirname(file), { recursive: true });
  await sharp(Buffer.from(fakeSvg(s, f))).png().toFile(file);
}
