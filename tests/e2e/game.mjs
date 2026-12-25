/** Outils communs : ouvrir une page prête à jouer, lire l'état de la partie, attendre en surveillant les erreurs. */
import { createRequire } from 'node:module';

// Par `require` : le paquet peut être installé dans le projet (@playwright/test) ou seulement sur la machine (NODE_PATH).
export const { test, expect } = createRequire(import.meta.url)('playwright/test');

export const PC = { viewport: { width: 1024, height: 640 } };
export const PHONE = { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 };

/** Une page = un joueur, avec son propre stockage. `errors` recueille tout ce qui ressemble à une panne. */
/**
 * `fresh` : navigateur neuf, qui verra le premier lancement. Sinon le joueur a déjà choisi de continuer sans compte : la question
 * a ses propres essais (account.spec.mjs).
 */
export async function player(browser, device, name = '', { fresh = false } = {}) {
  const ctx = await browser.newContext({ ...device, locale: 'fr-FR' });
  await ctx.addInitScript(({ n, fresh }) => {
    if (localStorage.getItem('royality.debug')) return;
    localStorage.setItem('royality.debug', 'true');
    // Rendu logiciel : le strict nécessaire, pour que la partie avance.
    localStorage.setItem('royality.settings.v1', JSON.stringify({ name: n, lang: 'fr', quality: 'low', music: 0, sfx: 0, voice: 0, reducedMotion: true, edgeScroll: false }));
    localStorage.setItem('royality.tips', '"off"');
    if (!fresh) localStorage.setItem('royality.profile.v1', '{"id":"local"}');
  }, { n: name, fresh });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  // Images, voix et musiques définitives sont facultatives (le jeu a un repli dessiné) ; tout autre fichier absent est une panne.
  page.on('response', (r) => { if (r.status() >= 400 && !/\/assets\/(atlas|voice|music)[./]/.test(r.url())) errors.push(`${r.status()} ${r.url()}`); });
  await page.goto(process.env.E2E_URL);
  const touch = Boolean(device.hasTouch);
  return { ctx, page, errors, touch, press: (sel) => (touch ? page.locator(sel).first().tap() : page.locator(sel).first().click()) };
}

export const inGame = (page) => page.waitForSelector('[data-phase=ready]', { timeout: 90_000 });

/** Résumé de la partie en cours, vue par le joueur de la page. */
export const read = (page) => page.evaluate(() => {
  const { session: s, net } = globalThis.royality, st = s.sim.state, me = st.players[s.localSlot];
  return {
    tick: st.tick, gold: me.gold, spells: me.stats.spellsCast, paused: s.paused.peek(), net: s.net.peek(), slot: s.localSlot, isHost: net?.room.peek()?.isHost ?? null,
    buildings: st.buildings.filter((b) => b.owner === s.localSlot).map((b) => ({ type: b.type, done: b.progress >= 1, queue: b.queue.length })),
    heroes: st.units.filter((u) => u.owner === s.localSlot && u.hero).length, flags: st.flags.filter((f) => f.owner === s.localSlot).length,
    bots: st.players.map((p) => p.bot !== null),
  };
});

/** Attend qu'une lecture de la partie satisfasse `test`. */
export async function until(page, what, test, ms = 60_000) {
  const end = Date.now() + ms;
  for (;;) {
    const s = await read(page);
    if (test(s)) return s;
    if (Date.now() > end) throw new Error(`délai dépassé : ${what}\n${JSON.stringify(s)}`);
    await page.waitForTimeout(200);
  }
}
