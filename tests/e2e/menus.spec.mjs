/** Tour des menus sur le build de production : rien ne manque, rien ne déborde, aucune violation de la politique de sécurité. */
import { expect, PC, PHONE, player, test } from './game.mjs';

const PAGES = ['', 'campaign', 'campaign/m01', 'campaign/m07', 'solo', 'multi', 'options', 'help', 'races', 'races/undead', 'races/items', 'legal', 'legal/privacy', 'account', 'account/create', 'account/login', 'account/recover'];

for (const [label, device] of [['PC', PC], ['téléphone', PHONE]]) {
  test(`menus : ${label}`, async ({ browser }) => {
    const p = await player(browser, device, 'Loïc');
    for (const lang of ['fr', 'en']) {
      await p.page.evaluate((l) => { const s = JSON.parse(localStorage.getItem('royality.settings.v1')); localStorage.setItem('royality.settings.v1', JSON.stringify({ ...s, lang: l })); }, lang);
      await p.page.reload();
      for (const hash of PAGES) {
        await p.page.evaluate((h) => { location.hash = `#/${h}`; }, hash);
        await p.page.locator(hash ? '.screen' : '.title').waitFor();
        const seen = await p.page.evaluate(() => ({ wide: document.documentElement.scrollWidth - innerWidth, text: document.body.innerText }));
        expect(seen.wide, `#/${hash} déborde en largeur`).toBeLessThanOrEqual(0);
        expect(seen.text, `#/${hash} montre une clé de texte brute`).not.toMatch(/\b(menu|title|account|welcome|privacy|offer|clash|camp|campaign|edict|item|lobby|multi|options|help|races|legal|hud|net)\.[a-z]\w*/);
      }
    }
    expect(p.errors).toEqual([]);
    await p.ctx.close();
  });
}

test('petite carte au hasard : quatre royaumes au plus', async ({ browser }) => {
  const p = await player(browser, { viewport: { width: 1440, height: 900 } }, 'Loïc');
  await p.page.evaluate(() => { location.hash = '#/solo'; });
  await p.press('button:has-text("Changer de carte")');
  const box = p.page.getByRole('dialog');
  await box.getByRole('button', { name: /^Carte au hasard/ }).click();
  // De vrais clics : une liste déroulante doit s'ouvrir au-dessus de la fenêtre qui la contient.
  const pick = async (list, option) => { await box.getByRole('button', { name: list }).click(); await p.page.getByRole('option', { name: option }).click({ timeout: 5000 }); };
  await pick(/^Taille/, 'Petite');
  await pick(/^Royaumes/, '6');
  await expect(box.getByRole('button', { name: /^Taille/ })).toContainText('Moyenne');
  await box.getByRole('button', { name: /^Taille/ }).click();
  await expect(p.page.getByRole('option', { name: /Petite/ })).toHaveAttribute('aria-disabled', 'true');
  expect(p.errors).toEqual([]);
  await p.ctx.close();
});
