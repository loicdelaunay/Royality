/** Planche de relecture : chaque image sur fond d'herbe, teintée en bleu, avec son ancrage et ses avertissements. */
import sharp, { type OverlayOptions } from 'sharp';
import { toSharp } from './clean.ts';
import { keyOf, type Img } from './pixels.ts';

export interface Cell { id: string; img: Img; ax: number; ay: number; warnings: string[]; team: boolean }
const BLUE = [47, 111, 209] as const, CELL = 236, LABEL = 34, COLS = 8;
const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** Même remplacement que le shader : la clé m est retirée puis rendue dans la couleur du joueur. */
export function tint(i: Img, [R, G, B]: readonly [number, number, number]): Img {
  const o: Img = { data: new Uint8ClampedArray(i.data), w: i.w, h: i.h };
  for (let p = 0; p < o.data.length; p += 4) {
    const r = o.data[p]!, g = o.data[p + 1]!, b = o.data[p + 2]!, m = keyOf(r, g, b), k = m / 255;
    if (m > 0) { o.data[p] = r - m + R * k; o.data[p + 1] = g + G * k; o.data[p + 2] = b - m + B * k; }
  }
  return o;
}

export async function sheet(file: string, title: string, cells: readonly Cell[], tiled = false): Promise<void> {
  const rows = Math.ceil(cells.length / COLS), W = COLS * CELL, H = rows * (CELL + LABEL) + 40, layers: OverlayOptions[] = [], svg: string[] = [];
  for (const [n, c] of cells.entries()) {
    const x = (n % COLS) * CELL, y = Math.floor(n / COLS) * (CELL + LABEL) + 40, max = CELL - 20;
    const f = Math.min(max / c.img.w, max / c.img.h), w = Math.max(1, Math.round(c.img.w * f)), h = Math.max(1, Math.round(c.img.h * f)), left = x + ((CELL - w) >> 1), top = y + ((CELL - h) >> 1);
    if (tiled) {
      const half = await toSharp(c.img).resize(max / 2, max / 2).png().toBuffer();
      for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) layers.push({ input: half, left: x + 10 + (i * max) / 2, top: y + 10 + (j * max) / 2 });
    } else layers.push({ input: await toSharp(c.team ? tint(c.img, BLUE) : c.img).resize(w, h).png().toBuffer(), left, top });
    if (c.ax >= 0) { const ax = left + c.ax * w, ay = top + c.ay * h; svg.push(`<path d="M${ax - 12} ${ay}H${ax + 12}M${ax} ${ay - 8}V${ay + 8}" stroke="#e00" stroke-width="2"/>`, `<rect x="${left}" y="${top}" width="${w}" height="${h}" fill="none" stroke="#0003"/>`); }
    svg.push(`<text x="${x + CELL / 2}" y="${y + CELL + 8}" text-anchor="middle" font-size="13" fill="${c.warnings.length ? '#a00' : '#222'}">${esc(c.id)}</text>`);
    if (c.warnings.length) svg.push(`<text x="${x + CELL / 2}" y="${y + CELL + 24}" text-anchor="middle" font-size="10" fill="#a00">${esc(c.warnings.join(' ; ').slice(0, 46))}</text>`);
  }
  const over = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="sans-serif"><text x="12" y="27" font-size="20" fill="#222">${esc(title)}</text>${svg.join('')}</svg>`;
  await sharp({ create: { width: W, height: H, channels: 3, background: '#93a878' } }).composite([...layers, { input: Buffer.from(over), left: 0, top: 0 }]).png().toFile(file);
}
