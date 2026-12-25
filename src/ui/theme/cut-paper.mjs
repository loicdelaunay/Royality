/**
 * Découpe les cadres de papier (images 9 morceaux pour border-image) dans ./svg.
 * À relancer à la main après un changement : node src/ui/theme/cut-paper.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('./svg/', import.meta.url));
mkdirSync(OUT, { recursive: true });

const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const f = (n) => String(Math.round(n * 10) / 10);

/** Contour irrégulier d'un rectangle : `amp` = écart maximal, `step` = distance entre deux coups de ciseaux. */
function outline(x, y, w, h, { seed, amp, step, corner }) {
  const r = rng(seed);
  const pts = [];
  const side = (x0, y0, x1, y1, nx, ny) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(2, Math.round(len / step));
    for (let i = 0; i < n; i++) {
      // Les tranches se raccordent aux coins : on y ramène l'écart vers 0.
      const t = (i + (i ? (r() - 0.5) * 0.7 : 0)) / n;
      const calm = Math.min(1, Math.min(t, 1 - t) * 8);
      const d = (r() - 0.5) * 2 * amp * calm;
      pts.push([x0 + (x1 - x0) * t + nx * d, y0 + (y1 - y0) * t + ny * d]);
    }
  };
  const c = corner;
  side(x + c, y, x + w - c * 0.8, y, 0, 1);
  side(x + w, y + c * 0.7, x + w, y + h - c, 1, 0);
  side(x + w - c * 0.9, y + h, x + c, y + h, 0, 1);
  side(x, y + h - c * 0.7, x, y + c, 1, 0);
  return `M${pts.map(([a, b]) => `${f(a)} ${f(b)}`).join('L')}Z`;
}

const svg = (size, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${body}</svg>\n`;
const write = (name, s) => writeFileSync(`${OUT}${name}.svg`, s);

const INK = '#2b2118';

/** Grande feuille déchirée : ombre portée nette, fibre claire sur le bord, papier, filet d'encre facultatif. */
function sheet(name, { fill, fibre, seed, frame, shadow = 0.34 }) {
  const S = 360, m = 12;
  const outer = outline(m, m, S - 2 * m, S - 2 * m, { seed, amp: 2.2, step: 7, corner: 5 });
  const inner = outline(m + 2.6, m + 2.6, S - 2 * m - 5.2, S - 2 * m - 5.2, { seed: seed + 9, amp: 1.5, step: 9, corner: 5 });
  const line = outline(m + 10, m + 10, S - 2 * m - 20, S - 2 * m - 20, { seed: seed + 21, amp: 0.7, step: 26, corner: 2 });
  write(name, svg(S,
    `<path d="${outer}" transform="translate(4 6)" fill="#120d08" fill-opacity="${shadow}"/>`
    + `<path d="${outer}" fill="${fibre}"/><path d="${inner}" fill="${fill}"/>`
    + (frame ? `<path d="${line}" fill="none" stroke="${frame}" stroke-width="1.6" stroke-linejoin="round"/>` : '')));
}
sheet('sheet', { fill: '#f6efdf', fibre: '#fffdf7', seed: 11 });
sheet('sheet-framed', { fill: '#f6efdf', fibre: '#fffdf7', seed: 17, frame: '#8d7a5e' });
sheet('sheet-kraft', { fill: '#e6d6b4', fibre: '#f8efd9', seed: 23 });
sheet('sheet-night', { fill: '#24344a', fibre: '#e9dfca', seed: 31 });

/** Étiquette découpée aux ciseaux : bord blanc, trait d'encre, aplat. Sert aux boutons, pastilles et champs. */
function tag(name, { fill, rim = '#fffaf0', ink = INK, seed, shadow = 0.4, lift = 3, rimW = 2.4 }) {
  const S = 120, m = 8;
  const cut = outline(m, m, S - 2 * m, S - 2 * m, { seed, amp: 0.9, step: 21, corner: 4 });
  const inner = outline(m + rimW, m + rimW, S - 2 * (m + rimW), S - 2 * (m + rimW), { seed: seed + 5, amp: 0.7, step: 19, corner: 3 });
  write(name, svg(S,
    (lift ? `<path d="${cut}" transform="translate(${lift * 0.7} ${lift})" fill="#120d08" fill-opacity="${shadow}"/>` : '')
    + (rim ? `<path d="${cut}" fill="${rim}"/>` : '')
    + `<path d="${inner}" fill="${fill}" stroke="${ink}" stroke-width="1.5" stroke-linejoin="round"/>`));
}
const TAGS = { gold: '#e8b23c', paper: '#f8f1e2', seal: '#b3372b', night: '#2d4057', moss: '#5d7c3f', kraft: '#e3d2ad' };
let seed = 101;
for (const [n, fill] of Object.entries(TAGS)) {
  tag(`tag-${n}`, { fill, seed: seed += 7 });
  tag(`tag-${n}-down`, { fill, seed, lift: 1 });
}
tag('tag-off', { fill: '#ddd2ba', ink: '#8b7c64', rim: '#f4ecda', seed: 211, lift: 1.5, shadow: 0.2 });
/** Champ creusé : l'ombre est à l'intérieur, comme une fenêtre découpée dans la feuille. */
{
  const S = 120, m = 8;
  const cut = outline(m, m, S - 2 * m, S - 2 * m, { seed: 307, amp: 0.8, step: 22, corner: 3 });
  write('well', svg(S, `<path d="${cut}" fill="#cdbb95"/><path d="${cut}" transform="translate(1.6 2.4) scale(.985 .98)" fill="#fffaf0"/><path d="${cut}" fill="none" stroke="#6b5a43" stroke-width="1.4" stroke-linejoin="round"/>`));
  write('well-night', svg(S, `<path d="${cut}" fill="#101a28"/><path d="${cut}" transform="translate(1.6 2.4) scale(.985 .98)" fill="#1b2a3d"/><path d="${cut}" fill="none" stroke="#0c141f" stroke-width="1.4" stroke-linejoin="round"/>`));
}
/** Languette d'onglet : pas de bord bas, elle se fond dans la feuille. */
for (const [n, fill, ink] of [['tab', '#d8c7a1', '#8b7c64'], ['tab-on', '#f6efdf', INK]]) {
  const S = 120;
  const d = outline(8, 8, 104, 130, { seed: 401, amp: 0.9, step: 21, corner: 6 });
  write(n, svg(S, `<path d="${d}" fill="#fffaf0"/><path d="${outline(10.4, 10.4, 99.2, 130, { seed: 407, amp: 0.7, step: 19, corner: 5 })}" fill="${fill}" stroke="${ink}" stroke-width="1.3"/>`));
}

/** Grain de papier répétable, posé en multiply par-dessus les aplats. */
write('grain', `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><filter id="g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".7 .85" numOctaves="3" seed="4" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .3  0 0 0 0 .22  0 0 0 0 .12  .9 0 0 0 -.38"/></filter><rect width="240" height="240" filter="url(#g)"/></svg>\n`);
