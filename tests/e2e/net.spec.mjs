/** Parties en réseau : deux vrais navigateurs, le vrai serveur, WebRTC en privé et relais seul en public. */
import { expect, inGame, PC, PHONE, player, read, test, until } from './game.mjs';

/** Compte les connexions directes tentées par la page. */
const countPeers = (ctx) => ctx.addInitScript(() => {
  const Real = globalThis.RTCPeerConnection;
  globalThis.peersOpened = 0;
  globalThis.RTCPeerConnection = class extends Real { constructor(...a) { super(...a); globalThis.peersOpened++; } };
});
async function online(browser, device, name) {
  const p = await player(browser, device, name);
  await countPeers(p.ctx);
  await p.page.reload();
  await p.press('button:has-text("Multijoueur")');
  await expect(p.page.locator('.netstate--online')).toBeVisible();
  return p;
}
const links = (page) => page.evaluate(() => Object.values(globalThis.royality.net.room.peek()?.links ?? {}).map((l) => l.link));
/** Empreintes gardées par la source réseau : une par seconde de jeu, repérées par le tick. */
const prints = (page) => page.evaluate(() => { const s = globalThis.royality.net.match.peek()?.source; return { all: Object.fromEntries(s?.hashes ?? []), resyncs: s?.resyncs ?? 0 }; });
async function sameHistory(a, b, from = 0) {
  const [x, y] = [await prints(a.page), await prints(b.page)];
  const common = Object.keys(x.all).filter((k) => k in y.all && Number(k) > from);
  expect(common.filter((k) => x.all[k] !== y.all[k]), 'empreintes différentes').toEqual([]);
  return common.length;
}
async function build(p, role) {
  if (p.touch) await p.press('[data-testid=act-build]'); else await p.page.keyboard.press('b');
  await p.press(`[data-testid=build-${role}]`);
  // Au doigt la visée se place seule ; à la souris on lui demande le même service.
  if (p.touch) await p.press('[data-testid=aim-ok]');
  else {
    const at = await p.page.evaluate(() => {
      const { session: s, view } = globalThis.royality, h = s.sim.building(s.sim.player(s.localSlot).palace), type = s.sim.player(s.localSlot).race;
      for (let r = 5; r < 12; r++) for (const [dx, dy] of [[-r, 0], [r, 0], [0, -r], [0, r], [-r, -r]]) if (s.sim.canPlace(s.localSlot, `${type}_market`, h.x + dx, h.y + dy).ok) { view.camera.centerOn(h.x + dx + 1.5, h.y + dy + 1.5, false); return true; }
      return false;
    });
    expect(at).toBe(true);
    await p.page.waitForTimeout(300);
    const { width, height } = p.page.viewportSize();
    await p.page.mouse.move(width / 2, height / 2);
    await p.page.waitForTimeout(200);
    await p.page.mouse.click(width / 2, height / 2);
  }
}

test('privé : liaison directe, même partie partout, discussion, rechargement, départ de l’hôte', async ({ browser }) => {
  test.setTimeout(360_000);
  const a = await online(browser, PC, 'Anne'), b = await online(browser, PHONE, 'Bob');
  await test.step('salon et invitation', async () => {
    await a.press('button:has-text("Entre amis")');
    await a.page.locator('.screen--lobby').waitFor();
    await b.page.goto(await a.page.evaluate(() => globalThis.royality.net.room.peek().joinUrl));
    await b.press('button:has-text("Entrer")');
    await b.page.locator('.screen--lobby').waitFor();
    // Ceux qui étaient déjà là ne « viennent » pas d'entrer.
    await b.page.waitForTimeout(500);
    await expect(b.page.locator('.k-toasts')).not.toContainText('entre dans le salon');
    await expect.poll(() => links(a.page), { message: 'lien direct' }).toEqual(['direct']);
    // Lancer trop tôt s'explique au lieu d'échouer en silence.
    await a.page.locator('button.launch').click({ force: true });
    await expect(a.page.locator('.k-toasts')).toContainText('Bob');
    await b.press('button.launch');
    await expect(a.page.locator('button.launch')).not.toHaveAttribute('aria-disabled', 'true');
  });
  await test.step('lancement', async () => {
    await a.press('button.launch');
    await Promise.all([inGame(a.page), inGame(b.page)]);
    await Promise.all([a, b].map((p) => until(p.page, 'la partie avance', (s) => s.tick > 20)));
    expect((await read(b.page)).net).toBe('direct');
  });
  await test.step('discussion', async () => {
    await a.page.keyboard.press('Enter');
    await a.page.getByTestId('chat-input').fill('Bonjour voisin !');
    await a.page.keyboard.press('Enter');
    await expect(b.page.getByTestId('chat-peek')).toContainText('Bonjour voisin');
    await expect(b.page.locator('.h-chattag__n')).toHaveText('1');
    await b.press('[data-testid=chat]');
    await expect(b.page.locator('.h-chattag__n')).toHaveCount(0);
    await b.page.getByTestId('chat-input').tap();
    await b.page.getByTestId('chat-input').fill('Belle rivière.');
    await b.press('[data-testid=chat-send]');
    await expect(a.page.getByTestId('chat-line')).toHaveCount(2);
    await b.page.getByTestId('chat-input').blur();
    await b.press('.h-chat__head button');
    await a.press('.h-chat__head button');
  });
  await test.step('soixante secondes de jeu, empreintes égales', async () => {
    const t0 = (await read(a.page)).tick;
    await build(a, 'market');
    await build(b, 'guild1');
    for (const p of [a, b]) await until(p.page, 'chaque ordre passe', (s) => s.buildings.length > 1, 20_000);
    await a.page.waitForTimeout(60_000);
    expect((await read(a.page)).tick - t0, 'cadence tenue').toBeGreaterThan(500);
    expect(await sameHistory(a, b, t0)).toBeGreaterThan(40);
    expect((await prints(b.page)).resyncs).toBe(0);
  });
  await test.step('Bob recharge sa page et reprend sa place', async () => {
    const before = await read(b.page);
    await b.page.reload();
    await expect(b.page.getByRole('dialog')).toContainText('Votre trône vous attend');
    await b.press('button:has-text("Reprendre ma place")');
    await inGame(b.page);
    const s = await until(b.page, 'Bob rejoue', (x) => x.tick > before.tick + 20 && !x.bots[x.slot]);
    expect(s.slot).toBe(before.slot);
    expect(s.buildings.length).toBeGreaterThanOrEqual(2);
    await b.page.waitForTimeout(6000);
    expect(await sameHistory(a, b, s.tick)).toBeGreaterThan(2);
  });
  await test.step('Anne, l’hôte, quitte : l’IA la remplace et Bob continue', async () => {
    await a.press('[data-testid=menu]');
    await a.press('.h-menu__pair button:has-text("Quitter la partie")');
    await expect(a.page.getByRole('dialog')).toContainText('L’IA prendra votre place');
    await a.press('.k-modal__foot .k-btn--seal');
    await a.page.locator('.screen--multi').waitFor();
    const t = (await read(b.page)).tick;
    const s = await until(b.page, 'Bob devient l’hôte', (x) => x.tick > t + 60 && x.bots[1 - x.slot]);
    expect(s.isHost).toBe(true);
    expect(s.bots[s.slot]).toBe(false);
  });
  expect(a.errors).toEqual([]);
  expect(b.errors).toEqual([]);
  await a.ctx.close(); await b.ctx.close();
});

test('public : par le relais seulement, avec les phrases toutes faites', async ({ browser }) => {
  const c = await online(browser, PC, 'Chloé'), d = await online(browser, PHONE, 'Dan');
  await c.press('button:has-text("Ouverte à tous")');
  await c.page.locator('.screen--lobby').waitFor();
  await d.page.locator('.room', { hasText: 'Chloé' }).getByRole('button').tap();
  await d.page.locator('.screen--lobby').waitFor();
  await expect.poll(() => links(c.page), { message: 'lien par le relais' }).toEqual(['relay']);
  await d.press('button.launch');
  await expect(c.page.locator('button.launch')).not.toHaveAttribute('aria-disabled', 'true');
  await c.press('button.launch');
  await Promise.all([inGame(c.page), inGame(d.page)]);
  await until(d.page, 'tours reçus', (s) => s.tick > 20 && s.net === 'relay');
  await d.press('[data-testid=chat]');
  await expect(d.page.getByTestId('chat-input')).toHaveCount(0);
  await d.press('[data-testid=phrase-0]');
  await expect(c.page.getByTestId('chat-peek')).toContainText('Mes hommages');
  await until(d.page, 'la partie continue', (s) => s.tick > 60);
  expect(await sameHistory(c, d)).toBeGreaterThan(2);
  for (const p of [c, d]) expect(await p.page.evaluate(() => globalThis.peersOpened), 'aucune connexion directe').toBe(0);
  expect(c.errors).toEqual([]);
  expect(d.errors).toEqual([]);
  await c.ctx.close(); await d.ctx.close();
});
