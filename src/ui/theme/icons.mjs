/**
 * Icône de l'application : le R du logo et sa couronne, posés sur la scène. Papier uni, ombres nettes, aucun trait.
 * Écrit public/icons/favicon.svg, puis les PNG si Playwright est installé : node src/ui/theme/icons.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('../../../public/icons/', import.meta.url));
const R = /ch: 'R'.*?d: '([^']+)'/.exec(readFileSync(new URL('./logo-paths.ts', import.meta.url), 'utf8'))[1];
const CROWN = 'M-24 2L-30-31L-13-17L0-42L13-17L30-31L24 2Z';

/** `round` = arrondi du fond ; `zoom` < 1 garde le sujet dans la zone sûre des icônes masquées. */
function icon({ round, zoom = 1 }) {
  const layer = (attrs, dx = 0, dy = 0) => `<g ${attrs}><path transform="translate(${98 + dx} ${424 + dy}) scale(5)" d="${R}"/><path transform="translate(${284 + dx} ${112 + dy}) rotate(8) scale(1.7)" d="${CROWN}"/></g>`;
  const rim = (c, extra = '') => `fill="${c}" stroke="${c}" stroke-linejoin="round" ${extra}`;
  // Le bord de papier est un trait épais de la même couleur ; il est mis à l'échelle avec chaque pièce.
  const fat = (c, dx, dy, o) => `<g ${rim(c, o ? `opacity="${o}"` : '')}><path stroke-width="10.5" transform="translate(${98 + dx} ${424 + dy}) scale(5)" d="${R}"/><path stroke-width="26" transform="translate(${284 + dx} ${112 + dy}) rotate(8) scale(1.7)" d="${CROWN}"/></g>`;
  const subject = fat('#23170a', 7, 15, 0.32) + fat('#fbf5e8', 0, 0) + layer('fill="#23170a" opacity=".26"', 4, 9)
    + `<path transform="translate(98 424) scale(5)" fill="#2d4057" d="${R}"/><path transform="translate(284 112) rotate(8) scale(1.7)" fill="#e4ab30" d="${CROWN}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">${round ? `<clipPath id="c"><rect width="512" height="512" rx="${round}"/></clipPath>` : ''}<g${round ? ' clip-path="url(#c)"' : ''}>`
    + '<path fill="#9b3a2c" d="M0 0H512V512H0z"/><path fill="#6f261c" d="M0 424C120 380 220 450 330 420S470 380 512 398V512H0z"/>'
    + `<g transform="translate(${256 * (1 - zoom)} ${256 * (1 - zoom)}) scale(${zoom})">${subject}</g></g></svg>\n`;
}
writeFileSync(`${OUT}favicon.svg`, icon({ round: 96 }));

let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { console.log('Playwright absent : PNG inchangés.'); }
if (chromium) {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const [name, size, o] of [['icon-192', 192, { round: 96 }], ['icon-512', 512, { round: 96 }], ['icon-maskable-192', 192, { zoom: 0.74 }], ['icon-maskable-512', 512, { zoom: 0.74 }], ['apple-touch-icon', 180, { zoom: 0.9 }]]) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${icon(o)}`);
    await page.screenshot({ path: `${OUT}${name}.png`, omitBackground: true });
  }
  await browser.close();
}
