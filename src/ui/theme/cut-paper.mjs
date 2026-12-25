/**
 * Découpe les feuilles de l'interface (images 9 morceaux pour border-image) dans ./svg.
 * Une seule recette : un aplat coupé aux ciseaux et son ombre nette d'un ton. Ni trait, ni filet, ni dégradé.
 * À relancer à la main après un changement : node src/ui/theme/cut-paper.mjs
 */
import { writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('./svg/', import.meta.url));
mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(OUT)) rmSync(OUT + f);

const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const f = (n) => String(Math.round(n * 10) / 10);

/**
 * Rectangle coupé aux ciseaux : de longs pans presque droits qui changent à peine de direction, et des coins francs.
 * `amp` = écart maximal, `cuts` = nombre de reprises par côté, `nip` = petit pan coupé à chaque coin.
 */
function cut(x, y, w, h, { seed, amp, cuts, nip }) {
  const r = rng(seed);
  const d = () => (r() - 0.5) * 2 * amp;
  const pts = [];
  const side = (x0, y0, x1, y1, nx, ny) => {
    const len = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / len, uy = (y1 - y0) / len;
    const a = nip * (0.4 + r() * 0.8), b = nip * (0.4 + r() * 0.8);
    pts.push([x0 + ux * a, y0 + uy * a]);
    // Les reprises restent loin des coins : la partie centrale d'une image 9 morceaux est étirée sans se casser.
    for (let i = 1; i <= cuts; i++) {
      const t = 0.12 + (0.76 * (i - 0.5 + (r() - 0.5) * 0.5)) / cuts, off = d();
      pts.push([x0 + (x1 - x0) * t + nx * off, y0 + (y1 - y0) * t + ny * off]);
    }
    pts.push([x1 - ux * b, y1 - uy * b]);
  };
  side(x, y, x + w, y, 0, 1);
  side(x + w, y, x + w, y + h, 1, 0);
  side(x + w, y + h, x, y + h, 0, 1);
  side(x, y + h, x, y, 1, 0);
  return `M${pts.map(([a, b]) => `${f(a)} ${f(b)}`).join('L')}Z`;
}

const svg = (size, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${body}</svg>\n`;
const write = (name, s) => writeFileSync(`${OUT}${name}.svg`, s);
/** L'ombre est un aplat brun unique : posée sur n'importe quel papier, elle donne « un ton plus sombre ». */
const SHADE = '#23170a';
const shade = (d, dx, dy, o) => `<path d="${d}" transform="translate(${dx} ${dy})" fill="${SHADE}" fill-opacity="${o}"/>`;
const flat = (d, fill, o) => `<path d="${d}" fill="${fill}"${o === undefined ? '' : ` fill-opacity="${o}"`}/>`;

// ───────── Grandes feuilles (tranche 24 px, débord 10 px : voir kit.css)
const S = 360, M = 12;
const big = (seed, amp = 1.5) => cut(M, M, S - 2 * M, S - 2 * M, { seed, amp, cuts: 3, nip: 3 });
const sheet = (name, fill, seed) => { const d = big(seed); write(name, svg(S, shade(d, 3, 6, 0.3) + flat(d, fill))); };
sheet('sheet', '#f6efdf', 11);
sheet('sheet-kraft', '#ead9b5', 23);
sheet('sheet-night', '#24344a', 31);
/** Feuille doublée : une seconde feuille ocre dépasse dessous. Réservée à ce qui demande l'attention (fenêtres, bulles d'aide). */
{
  const top = big(17), under = big(41, 2);
  write('sheet-stack', svg(S, shade(under, 5, 9, 0.3) + `<path d="${under}" transform="translate(2.5 4.5)" fill="#d9a441"/>` + shade(top, 1.2, 2.2, 0.28) + flat(top, '#f6efdf')));
}

// ───────── Petites pièces (tranche 22, affichée à 15 px)
const T = 120, m = 8;
const small = (seed, amp = 1.3) => cut(m, m, T - 2 * m, T - 2 * m, { seed, amp, cuts: 1, nip: 3 });
const TAGS = { gold: '#e4ab30', paper: '#faf4e6', seal: '#b3372b', night: '#2d4057', moss: '#56743a', kraft: '#e8d6ae' };
let seed = 101;
for (const [n, fill] of Object.entries(TAGS)) {
  const d = small(seed += 7);
  write(`tag-${n}`, svg(T, shade(d, 2, 4.6, 0.3) + flat(d, fill)));
  write(`tag-${n}-down`, svg(T, shade(d, 0.8, 1.6, 0.34) + flat(d, fill)));
}
/** Sans relief : choix et réglages posés à plat, d'un ton plus sombre que la feuille qui les porte, quelle qu'elle soit. */
write('chip', svg(T, flat(small(171), '#94641a', 0.17)));
write('chip-on', svg(T, flat(small(171), '#94641a', 0.3)));
write('chip-night', svg(T, flat(small(171), '#ffffff', 0.09)));
/** Champ : une fenêtre découpée dans la feuille, l'ombre tombe à l'intérieur. */
{
  const d = small(307, 1), lit = small(307, 1);
  const hole = (deep, floor) => svg(T, `<clipPath id="h"><path d="${d}"/></clipPath>${flat(d, deep)}<g clip-path="url(#h)"><path d="${lit}" transform="translate(2.4 4.2)" fill="${floor}"/></g>`);
  write('well', hole('#cdb98d', '#fffaf0'));
  write('well-night', hole('#111b29', '#1a2738'));
}
/** Onglets : l'actif est de la même feuille que le panneau, les autres sont glissés derrière. */
{
  const d = cut(8, 8, 104, 134, { seed: 401, amp: 1.2, cuts: 1, nip: 5 });
  write('tab', svg(T, flat(d, '#cdb98d')));
  write('tab-on', svg(T, flat(d, '#f6efdf')));
}

/** Grain de papier répétable, très léger, posé une seule fois par-dessus les menus. */
write('grain', `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><filter id="g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".62 .8" numOctaves="3" seed="4" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .2  0 0 0 0 .14  0 0 0 0 .07  .55 0 0 0 -.24"/></filter><rect width="240" height="240" filter="url(#g)"/></svg>\n`);
