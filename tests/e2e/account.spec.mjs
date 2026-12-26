/** Comptes, avec le vrai serveur : la progression passe du PC au téléphone, ne fuit pas à la déconnexion, et le code de secours rouvre la porte. */
import { expect, inGame, PC, PHONE, player, test, until } from './game.mjs';

const PASS = 'papier decoupe', NEXT = 'ciseaux et colle';
/** Pseudo neuf à chaque passage : E2E_URL peut viser un serveur qui a déjà servi. */
const fresh = (n) => `${n} ${Date.now().toString(36).slice(-6)}`;
const ONE_STAR = { missions: { m01: { normal: { best: 1234, bonus: [] } } } };

const type = async (p, values) => { for (const [k, v] of Object.entries(values)) await p.page.locator(`.aform [name=${k}]`).fill(v); };
const tag = (p) => p.page.getByTestId('account-tag');
const campaign = (p) => p.page.locator('.title .bill', { hasText: 'Campagne' });
const stored = (p, key) => p.page.evaluate((k) => localStorage.getItem(k), key);
/** Lit le code, vérifie qu'on ne quitte pas la page sans l'avoir noté, puis continue. */
async function noteCode(p) {
  const box = p.page.getByTestId('recovery-code');
  await box.waitFor();
  const code = await box.locator('output').getAttribute('aria-label');
  expect(code).toMatch(/^([0-9A-HJKMNP-TV-Z]{4}-){4}[0-9A-HJKMNP-TV-Z]{4}$/);
  // Indisponible, mais il répond : il explique quoi faire.
  await p.page.getByTestId('code-go').dispatchEvent('click');
  await expect(p.page.locator('.k-toasts')).toContainText('Notez le code');
  await p.page.goBack();
  await expect(box).toBeVisible();
  await p.press('.tick');
  await p.press('[data-testid=code-go]');
  await p.page.locator('.title').waitFor();
  return code;
}
async function create(p, name) {
  await type(p, { name, next: PASS });
  await p.press('[data-testid=submit]');
  return noteCode(p);
}
/** Entrée valide le formulaire, sans toucher au bouton. */
async function login(p, name, password) {
  await type(p, { name, password });
  await p.page.locator('.aform [name=password]').press('Enter');
}
/** Un refus prévu répond 4xx : ce n'est pas une panne de la page. */
const failures = (p) => p.errors.filter((e) => !/^4\d\d .*\/api\/account/.test(e));

test('compte : du PC au téléphone, sans fuite, et le code de secours', async ({ browser }) => {
  const name = fresh('Reine Zoé');
  const pc = await player(browser, PC, 'Zoé', { fresh: true }), phone = await player(browser, PHONE, '', { fresh: true });
  let code;
  await test.step('premier lancement : trois choix, une progression déjà là, un compte', async () => {
    await pc.page.evaluate((c) => localStorage.setItem('royality.campaign.v1', JSON.stringify(c)), ONE_STAR);
    await pc.page.reload();
    const box = pc.page.getByTestId('welcome');
    await expect(box.getByRole('button')).toHaveCount(3);
    await expect(box).toContainText('navigation privée');
    await pc.press('[data-testid=welcome-create]');
    await expect(pc.page.locator('.note')).toContainText('étoiles\u00a0: 1');
    await type(pc, { name: 'x', next: 'azertyuiop' });
    await pc.press('[data-testid=submit]');
    await expect(pc.page.locator('[name=name]')).toHaveAttribute('aria-invalid', 'true');
    await type(pc, { name });
    await pc.press('[data-testid=submit]');
    await expect(pc.page.locator('[name=next]')).toBeFocused();
    await expect(pc.page.locator('.afield .fielderror')).toContainText('Trop facile à deviner');
    // Les gestionnaires de mots de passe se fient à ces noms.
    await expect(pc.page.locator('form [name=name]')).toHaveAttribute('autocomplete', 'username');
    await expect(pc.page.locator('form [name=next]')).toHaveAttribute('autocomplete', 'new-password');
    code = await create(pc, name);
  });
  await test.step('PC : la progression a suivi, l’étiquette le dit', async () => {
    await expect(tag(pc)).toHaveAttribute('data-state', 'synced');
    await expect(tag(pc)).toContainText(name);
    await expect(campaign(pc)).toContainText('Mission 2 sur 12, une étoile');
    expect(await stored(pc, 'royality.campaign.v1')).toBeNull();
  });
  await test.step('téléphone : mauvais mot de passe, puis la même étoile', async () => {
    await phone.press('[data-testid=welcome-login]');
    await login(phone, name, 'pas du tout ça');
    await expect(phone.page.locator('.afield .fielderror')).toContainText('Pseudo ou mot de passe incorrect');
    await login(phone, name.toUpperCase(), PASS);
    await expect(tag(phone)).toHaveAttribute('data-state', 'synced');
    await expect(campaign(phone)).toContainText('Mission 2 sur 12, une étoile');
    await expect(phone.page.locator('.k-modal')).toHaveCount(0);
  });
  await test.step('une vraie partie commencée au téléphone se reprend sur le PC', async () => {
    await phone.press('.title .bill:has-text("Escarmouche")');
    await phone.press('button.launch');
    await inGame(phone.page);
    await until(phone.page, 'le temps passe', (s) => s.tick > 5);
    await phone.press('[data-testid=menu]');
    await phone.press('button:has-text("Sauvegarder et quitter")');
    await phone.page.locator('.title').waitFor();
    await expect(tag(phone)).toHaveAttribute('data-state', 'synced');
    await pc.page.reload();
    await pc.press('.title .bill:has-text("Reprendre la partie")');
    await inGame(pc.page);
    await until(pc.page, 'la partie repart', (s) => s.tick > 5);
    await pc.press('[data-testid=menu]');
    await pc.press('button:has-text("Sauvegarder et quitter")');
    await pc.page.locator('.title').waitFor();
    await expect(tag(pc)).toHaveAttribute('data-state', 'synced');
  });
  await test.step('déconnexion : le suivant ne trouve rien', async () => {
    await pc.press('[data-testid=account-tag]');
    await pc.press('[data-testid=row-out]');
    await expect(tag(pc)).toHaveAttribute('data-state', 'local');
    await expect(campaign(pc)).toContainText('Vingt missions en deux livres');
    await expect(pc.page.locator('.title .bill', { hasText: 'Reprendre' })).toHaveCount(0);
    expect(await pc.page.evaluate(() => Object.keys(localStorage).filter((k) => /\.u\.|campaign|save/.test(k)))).toEqual([]);
    await pc.page.reload();
    await expect(tag(pc)).toHaveAttribute('data-state', 'local');
    await expect(pc.page.getByTestId('welcome')).toHaveCount(0);
  });
  await test.step('mot de passe oublié : le code ouvre, un nouveau le remplace, l’autre appareil doit se reconnecter', async () => {
    const recover = async (given) => {
      await pc.page.evaluate(() => { location.hash = '#/account/recover'; });
      await type(pc, { name, code: given, next: NEXT });
      await pc.press('[data-testid=submit]');
    };
    await recover(code.toLowerCase().replaceAll('-', ' '));
    const again = await noteCode(pc);
    expect(again).not.toBe(code);
    await expect(campaign(pc)).toContainText('Mission 2 sur 12, une étoile');
    await phone.page.reload();
    await expect(tag(phone)).toHaveAttribute('data-state', 'expired');
    await expect(campaign(phone)).toContainText('Mission 2 sur 12, une étoile');
    await phone.press('[data-testid=account-tag]');
    await expect(phone.page.locator('[name=name]')).toHaveValue(name);
    await login(phone, name, NEXT);
    await expect(tag(phone)).toHaveAttribute('data-state', 'synced');
    await pc.press('[data-testid=account-tag]');
    await pc.press('[data-testid=row-out]');
    await expect(tag(pc)).toHaveAttribute('data-state', 'local');
    await recover(code);
    await expect(pc.page.locator('.afield .fielderror')).toContainText('Pseudo ou code de secours incorrect');
  });
  await test.step('télécharger ses données, puis tout supprimer', async () => {
    await phone.press('[data-testid=account-tag]');
    const [file] = await Promise.all([phone.page.waitForEvent('download'), phone.press('[data-testid=row-data]')]);
    expect(file.suggestedFilename()).toBe('royality.json');
    await phone.press('[data-testid=row-delete]');
    await type(phone, { password: NEXT });
    await phone.press('[data-testid=submit]');
    await expect(tag(phone)).toHaveAttribute('data-state', 'local');
    await expect(campaign(phone)).toContainText('Vingt missions en deux livres');
  });
  expect([failures(pc), failures(phone)]).toEqual([[], []]);
  await pc.ctx.close(); await phone.ctx.close();
});

test('compte : sans compte, l’avertissement, et l’appareil ne se mélange pas', async ({ browser }) => {
  const p = await player(browser, PHONE, 'Loïc', { fresh: true });
  await test.step('une invitation passe avant la question', async () => {
    await p.page.goto(`${process.env.E2E_URL}/?join=KRB7X`);
    await p.page.locator('.joinbox').waitFor();
    await p.page.waitForTimeout(800);
    await expect(p.page.getByTestId('welcome')).toHaveCount(0);
  });
  await test.step('continuer sur cet appareil, une fois pour toutes', async () => {
    await p.page.goto(process.env.E2E_URL);
    await p.press('[data-testid=welcome-local]');
    await expect(p.page.getByTestId('welcome')).toHaveCount(0);
    await p.page.reload();
    await expect(tag(p)).toContainText('Sur cet appareil seulement');
    await p.page.waitForTimeout(500);
    await expect(p.page.getByTestId('welcome')).toHaveCount(0);
    await p.press('[data-testid=account-tag]');
    await expect(p.page.locator('.risks')).toContainText('iPhone');
  });
  await test.step('le clavier du téléphone ne cache ni le champ ni le bouton', async () => {
    await p.press('[data-testid=go-create]');
    // La page s'ouvre et place elle-même le focus : on touche le champ ensuite, comme quelqu'un.
    await p.page.waitForTimeout(600);
    await p.page.locator('.aform [name=next]').focus();
    await p.page.evaluate(() => {
      Object.defineProperty(visualViewport, 'height', { configurable: true, value: 190 });
      visualViewport.dispatchEvent(new Event('resize'));
    });
    const bottom = (sel) => p.page.locator(sel).evaluate((n) => Math.round(n.getBoundingClientRect().bottom));
    await expect.poll(() => bottom('.aform [type=submit]')).toBeLessThanOrEqual(190);
    expect(await bottom('.aform [name=next]')).toBeLessThanOrEqual(190);
    expect(await p.page.locator('.aform [name=next]').evaluate((n) => n.getBoundingClientRect().top)).toBeGreaterThan(0);
  });
  await test.step('se connecter ici propose d’ajouter la progression, sans l’imposer', async () => {
    await p.page.goto(`${process.env.E2E_URL}/#/account/create`);
    await p.page.reload();
    const name = fresh('Bob');
    await create(p, name);
    await p.press('[data-testid=account-tag]');
    await p.press('[data-testid=row-out]');
    await expect(tag(p)).toHaveAttribute('data-state', 'local');
    await p.page.evaluate((c) => localStorage.setItem('royality.campaign.v1', JSON.stringify(c)), ONE_STAR);
    await p.page.reload();
    const back = async () => { await p.press('[data-testid=account-tag]'); await p.press('[data-testid=go-login]'); await login(p, name, PASS); await p.page.getByTestId('offer').waitFor(); };
    await back();
    await p.press('[data-testid=offer-leave]');
    await expect(campaign(p)).toContainText('Vingt missions en deux livres');
    expect(await stored(p, 'royality.campaign.v1')).toContain('m01');
    await p.press('[data-testid=account-tag]');
    await p.press('[data-testid=row-out]');
    await expect(campaign(p)).toContainText('Mission 2 sur 12');
    await back();
    await p.press('[data-testid=offer-take]');
    await expect(campaign(p)).toContainText('Mission 2 sur 12');
    await expect(tag(p)).toHaveAttribute('data-state', 'synced');
    expect(await stored(p, 'royality.campaign.v1')).toBeNull();
  });
  expect(failures(p)).toEqual([]);
  await p.ctx.close();
});

/** Avancée de l'escarmouche rangée sur l'appareil. */
const savedTick = (p) => p.page.evaluate(() => {
  const raw = localStorage.getItem(Object.keys(localStorage).find((k) => /\.save\.v1$/.test(k)) ?? ''), sim = raw && JSON.parse(JSON.parse(raw).data).sim, snap = typeof sim === 'string' ? JSON.parse(sim) : sim;
  return (snap?.state ?? snap)?.tick ?? 0;
});
const RESUME = '.title .bill:has-text("Reprendre la partie")';
/** Joue jusqu'au tick voulu, puis enregistre et revient à l'accueil. */
async function playTo(p, tick) {
  await inGame(p.page);
  await until(p.page, `tick ${tick}`, (s) => s.tick > tick);
  await p.press('[data-testid=menu]');
  await p.press('button:has-text("Sauvegarder et quitter")');
  await p.page.locator('.title').waitFor();
}
test('compte : une partie n’est jamais remplacée sans question, ni une progression effacée sans prévenir', async ({ browser }) => {
  const name = fresh('Zoé');
  const pc = await player(browser, PC, 'Zoé', { fresh: true }), phone = await player(browser, PHONE, '', { fresh: true });
  await test.step('page rechargée avant d’avoir noté le code : l’écran Compte le rappelle', async () => {
    await pc.press('[data-testid=welcome-create]');
    await type(pc, { name, next: PASS });
    await pc.press('[data-testid=submit]');
    await pc.page.getByTestId('recovery-code').waitFor();
    pc.page.once('dialog', (d) => void d.accept());
    await pc.page.reload();
    await pc.page.evaluate(() => { location.hash = '#/account'; });
    await pc.press('[data-testid=code-due]');
    await type(pc, { password: PASS });
    await pc.press('[data-testid=submit]');
    await pc.page.getByTestId('recovery-code').waitFor();
    await pc.press('.tick');
    await pc.press('[data-testid=code-go]');
    await expect(pc.page.getByTestId('sync-state')).toHaveAttribute('data-state', 'synced');
    await expect(pc.page.getByTestId('code-due')).toHaveCount(0);
  });
  await test.step('« Reprendre » cliqué avant la réponse du serveur : la vieille copie n’écrase pas la suite', async () => {
    await pc.page.evaluate(() => { location.hash = '#/solo'; });
    await pc.press('button.launch');
    await playTo(pc, 5);
    await phone.press('[data-testid=welcome-login]');
    await login(phone, name, PASS);
    await phone.page.locator(RESUME).waitFor();
    const early = await savedTick(phone);
    await pc.press(RESUME);
    await playTo(pc, early + 60);
    await expect(tag(pc)).toHaveAttribute('data-state', 'synced');
    const late = await savedTick(pc);
    expect(late).toBeGreaterThan(early);
    let answer = () => undefined;
    const clicked = new Promise((r) => { answer = r; });
    await phone.page.route('**/api/boxes', async (r) => { await clicked; await r.continue(); });
    await phone.page.reload();
    await phone.press(RESUME);
    answer();
    await inGame(phone.page);
    expect((await until(phone.page, 'la vieille copie', () => true)).tick).toBeLessThan(late);
    await playTo(phone, early + 5);
    const box = phone.page.getByTestId('clash');
    await expect(box).toBeVisible();
    // Au lecteur d'écran, chaque bouton dit quelle partie il garde.
    await expect(box.getByRole('button', { name: /^Garder celle-ci.*Sur cet appareil/ })).toHaveCount(1);
    await expect(box.getByRole('button', { name: /^Garder celle-ci.*Dans le compte/ })).toHaveCount(1);
    await phone.press('[data-testid=keep-theirs]');
    await expect(tag(phone)).toHaveAttribute('data-state', 'synced');
    expect(await savedTick(phone)).toBe(late);
    await phone.page.unroute('**/api/boxes');
  });
  await test.step('serveur sans place : dit clairement, et la déconnexion prévient', async () => {
    const full = (r) => (r.request().method() === 'PUT' ? r.fulfill({ status: 507, contentType: 'application/json', body: '{"error":"full"}' }) : r.continue());
    await phone.page.route('**/api/boxes/skirmish', full);
    await phone.press(RESUME);
    await playTo(phone, await savedTick(phone) + 5);
    await phone.press('[data-testid=account-tag]');
    await expect(phone.page.getByTestId('stays-full')).toBeVisible();
    await expect(phone.page.getByTestId('sync-state')).toHaveAttribute('data-state', 'synced');
    await phone.press('[data-testid=row-out]');
    await expect(phone.page.locator('.k-modal')).toContainText('n’ont pas encore atteint');
    await phone.press('.k-modal .k-btn:has-text("Annuler")');
    await phone.page.unroute('**/api/boxes/skirmish', full);
    await phone.press('button:has-text("Synchroniser")');
    await expect(phone.page.getByTestId('stays-full')).toHaveCount(0);
  });
  await test.step('session fermée d’un autre appareil : la première demande le montre, et rien n’est effacé', async () => {
    await phone.press('[data-testid=row-pass]');
    await type(phone, { password: PASS, next: NEXT });
    await phone.press('[data-testid=submit]');
    await phone.page.getByTestId('recovery-code').waitFor();
    await pc.page.evaluate(() => { location.hash = '#/account'; });
    await pc.press('[data-testid=row-data]');
    await expect(pc.page.getByTestId('form-login')).toBeVisible();
    await pc.press('[data-testid=without]');
    await pc.press('[data-testid=leave-keep]');
    await expect(tag(pc)).toHaveAttribute('data-state', 'local');
    await expect(pc.page.locator(RESUME)).toBeVisible();
    await pc.page.reload();
    await expect(pc.page.locator(RESUME)).toBeVisible();
  });
  await test.step('téléphone debout, clavier sorti : le code de secours tient dans son champ', async () => {
    const p = await player(browser, { ...PHONE, viewport: { width: 390, height: 480 } });
    await p.page.evaluate(() => { location.hash = '#/account/recover'; });
    await type(p, { code: '9K1M-64A5-6EFQ-VPNS-3JKD' });
    const room = await p.page.locator('.aform [name=code]').evaluate((n) => n.clientWidth - n.scrollWidth);
    expect(room).toBeGreaterThanOrEqual(0);
    await p.ctx.close();
  });
  // Les 507 sont ceux de l'essai.
  expect([failures(pc), failures(phone).filter((e) => !e.startsWith('507 '))]).toEqual([[], []]);
  await pc.ctx.close(); await phone.ctx.close();
});
