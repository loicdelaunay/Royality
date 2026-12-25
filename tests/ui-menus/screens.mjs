/**
 * Passe tous les écrans des menus en revue, dans les deux langues et à cinq tailles : captures, débordements, textes coupés, cibles trop petites.
 *   npx vite --port 8860          puis, dans un autre terminal :
 *   node tests/ui-menus/screens.mjs [http://127.0.0.1:8860] [dossier des captures] [largeur seule, ex. 667]
 * Le réseau est simulé (tests/ui-menus/demo.tsx). Rend 1 si un écran a un défaut.
 */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.argv[2] ?? 'http://127.0.0.1:8860', out = process.argv[3] ?? '/tmp/royality-ecrans';
mkdirSync(out, { recursive: true });
const only = Number(process.argv[4] ?? 0);

const SIZES = [[1440, 900, false], [1024, 640, false], [844, 390, true], [667, 375, true], [390, 844, true]];
const tab = (re) => async (p) => { const t = p.getByRole('tab', { name: re }); if (await t.count()) await t.click(); };
const click = (re) => (p) => p.getByRole('button', { name: re }).first().click();
const host = click(/Entre amis|With friends/), open = click(/Ouverte à tous|Open to all/), map = tab(/^(Carte|Map)$/);
/** Téléphone : bouton du bandeau. Ailleurs : l'étagère sous la carte. */
const relics = (p) => p.locator('.screen__tools button, .shelf__slot').first().click();
/** Une campagne bien avancée : sept missions réussies, sept reliques. */
const FAR = JSON.stringify({ missions: Object.fromEntries(['m01', 'm02', 'm03', 'm04', 'm05', 'm06', 'm07'].map((m, i) => [m, { normal: { best: 3000, bonus: i % 2 ? [] : ['quick', 'lairs', 'veteran'] } }])), last: { difficulty: 'heroic', relic: 'lost_banner' } });
const SCREENS = {
  titre: ['', []], campagne: ['campaign', []], campagne2: ['campaign', [], 'online', true], fiche: ['campaign/m07', [], 'online', true], fiche1: ['campaign/m01', []], verrou: ['campaign/m11', []],
  reliquaire: ['campaign', [relics], 'online', true], solo: ['solo', []], carte: ['solo', [map]], choix: ['solo', [map, click(/Changer de carte|Change map/)]],
  multi: ['multi', []], horsligne: ['multi', [], 'offline'], invitation: ['join/KRB7X', []], salon: ['multi', [host]], public: ['multi', [open, tab(/Discussion|Chat/)]],
  discussion: ['multi', [host, tab(/Discussion|Chat/)]], inviter: ['multi', [host, tab(/KRB7X/)]], invite: ['join/KRB7X', [click(/^(Entrer|Enter)$/)], 'guest'],
  options: ['options', []], races: ['races/elf', []], batiments: ['races/dwarf', [tab(/Bâtiments|Buildings/)]], sorts: ['races/undead', [tab(/Sorts|Spells/)]], edits: ['races/human', [tab(/Édits|Edicts/)]], legendes: ['races/items', []],
  credits: ['legal/credits', []], mentions: ['legal/notice', []], donnees: ['legal/privacy', []], compte: ['account', []], creer: ['account/create', []], connexion: ['account/login', []], oubli: ['account/recover', []],
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => [`aide${n}`, ['help', Array.from({ length: n - 1 }, () => click(/Suivant|Next/))]])),
};

const inspect = () => {
  const bad = new Set(), text = (n) => (n.textContent ?? '').trim().slice(0, 40), page = document.scrollingElement;
  if (page.scrollWidth > innerWidth || page.scrollHeight > innerHeight) bad.add(`la page défile (${page.scrollWidth}x${page.scrollHeight})`);
  for (const n of document.querySelectorAll('button, input, h1, h2, h3, p, span, b, small, label, dt, dd, li')) {
    if (!n.offsetParent || n.closest('.sr-only, .theatre, .help__stage')) continue;
    const r = n.getBoundingClientRect(), st = getComputedStyle(n);
    // Libellé réservé au lecteur d'écran : le pictogramme suffit à l'œil.
    if (st.clipPath !== 'none') continue;
    if (!n.closest('.scroll, .mpick') && r.width && (r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.left < -1 || r.top < -1)) bad.add(`hors écran : ${text(n)}`);
    if (n.clientWidth && n.scrollWidth > n.clientWidth + 1 && st.overflowX !== 'visible' && !/auto|scroll/.test(st.overflowX) && n.tagName !== 'INPUT') bad.add(`coupé : ${text(n)}`);
    if (n.matches('button, input') && r.height < 43.5) bad.add(`cible de ${Math.round(r.width)}x${Math.round(r.height)} : ${text(n)}`);
  }
  return [...bad];
};

let failed = 0;
const browser = await chromium.launch();
try {
  for (const [w, h, touch] of SIZES.filter(([w]) => !only || w === only)) for (const lang of ['fr', 'en']) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch });
    await ctx.addInitScript((l) => localStorage.setItem('royality.settings.v1', JSON.stringify({ name: 'Loïc', lang: l, reducedMotion: true })), lang);
    const visit = async (name, [hash, steps, net = 'online', far = false]) => {
      const page = await ctx.newPage(), errors = [];
      try {
        page.setDefaultTimeout(15_000);
        await page.addInitScript((p) => { if (p) localStorage.setItem('royality.campaign.v1', p); else localStorage.removeItem('royality.campaign.v1'); }, far ? FAR : '');
        page.on('pageerror', (e) => errors.push(e.message));
        await page.goto(`${base}/tests/ui-menus/demo.html?net=${net}#/${hash}`);
        await page.waitForSelector('main');
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(250);
        for (const s of steps) { await s(page); await page.waitForTimeout(120); }
        await page.waitForTimeout(150);
        const bad = [...errors, ...await page.evaluate(inspect)];
        await page.screenshot({ path: `${out}/${w}-${lang}-${name}.png` });
        return bad;
      } finally { await page.close(); }
    };
    for (const [name, screen] of Object.entries(SCREENS)) {
      // Un fichier enregistré pendant la visite recharge la page : on revient une fois sur l'écran.
      const bad = await visit(name, screen).catch(() => visit(name, screen));
      if (bad.length) { failed++; console.log(`${w}x${h} ${lang} ${name} : ${bad.slice(0, 6).join(' | ')}`); }
    }
    await ctx.close();
  }
} finally { await browser.close(); }
console.log(failed ? `${failed} écran(s) à revoir` : 'Tous les écrans tiennent.');
process.exit(failed ? 1 : 0);
