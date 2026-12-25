/** Campagne, comme un joueur : la carte, la première mission jusqu'à la victoire (accélérée), l'étoile, la relique et la mission suivante. */
import { expect, inGame, PHONE, player, read, test, until } from './game.mjs';

/** Assez large pour voir la carte et la fiche côte à côte. */
const WIDE = { viewport: { width: 1280, height: 720 } };
/** Le conseiller parle à l'ouverture et à la fin, partie arrêtée : on tourne ses pages. */
async function listen(p) {
  const box = p.page.getByTestId('dialog');
  await box.waitFor();
  for (let i = 0; i < 12 && await box.count(); i++) {
    await p.press('[data-testid=dialog] .k-btn');
    await p.page.waitForTimeout(250);
  }
  await expect(box).toHaveCount(0);
}
/** Joue m01 par les vrais ordres du jeu, le plus vite possible : une guilde, des héros, une prime sur le terrier. */
const autoplay = (page) => page.evaluate(() => {
  const { session: s } = globalThis.royality, me = s.localSlot;
  let sent = -99;
  clearInterval(globalThis.autoplay);
  globalThis.autoplay = setInterval(() => {
    const { sim } = s, st = sim.state, order = (cmd) => { sent = st.tick; s.send(cmd); };
    if (st.winner !== -1) { clearInterval(globalThis.autoplay); return; }
    if (s.paused.peek()) return;
    s.speed.value = 40;
    if (st.tick - sent < 10) return;
    const mine = st.buildings.filter((b) => b.owner === me), palace = mine.find((b) => b.type === 'human_palace'), guild = mine.find((b) => b.type === 'human_guild1');
    if (!guild) {
      for (let r = 4; r < 12; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const x = palace.x + dx, y = palace.y + dy;
        if (sim.canPlace(me, 'human_guild1', x, y).ok) { order({ t: 'build', type: 'human_guild1', x, y }); return; }
      }
      return;
    }
    if (guild.progress < 1) return;
    if (sim.canRecruit(me, guild.id).ok) { order({ t: 'recruit', id: guild.id }); return; }
    const goal = st.scenario.objectives.find((o) => o.id === 'burrow'), lair = sim.building(goal.target);
    if (goal.status === 'active' && lair && !st.flags.length && sim.player(me).gold >= 200) order({ t: 'flag', kind: 'attack', x: lair.x, y: lair.y, target: lair.id, gold: 200 });
  }, 60);
});
const goals = (page) => page.evaluate(() => Object.fromEntries(globalThis.royality.session.sim.state.scenario.objectives.map((o) => [o.id, o.status])));

for (const [label, device] of [['PC', WIDE], ['téléphone', PHONE]]) {
  test(`campagne : ${label}`, async ({ browser }) => {
    const p = await player(browser, device, 'Loïc');
    const { page } = p, step = (id) => page.getByTestId(`step-${id}`);
    await test.step('la carte : une seule mission ouverte', async () => {
      await p.press('.title .bill:has-text("Campagne")');
      await expect(step('m01')).toHaveAttribute('data-state', 'now');
      await expect(page.locator('.step[data-state=locked]')).toHaveCount(11);
      await p.press('[data-testid=step-m02]');
      await expect(page.locator('.brief, .msheet')).toContainText('Un notaire à découvert');
      await expect(page.locator('.brief, .msheet')).toContainText('Réussissez la mission 1');
      // Au clavier aussi : les flèches suivent le chemin.
      if (!p.touch) { await step('m02').focus(); await page.keyboard.press('ArrowLeft'); await expect(step('m01')).toBeFocused(); } else await p.press('[data-testid=step-m01]');
      await expect(page.locator('.brief, .msheet')).toContainText('Un trône à dépoussiérer');
    });
    await test.step('la fiche, puis la partie', async () => {
      if (p.touch) await p.press('[data-testid=prepare]');
      await p.press('[data-testid=diff-heroic]');
      await expect(page.getByTestId('diff-heroic')).toHaveAttribute('aria-checked', 'true');
      await p.press('[data-testid=diff-normal]');
      await p.press('[data-testid=launch]');
      await inGame(page);
      await listen(p);
      await until(page, 'le temps passe', (s) => s.tick > 5);
    });
    let before;
    await test.step('quitter en route, puis reprendre la mission', async () => {
      await autoplay(page);
      await until(page, 'une guilde debout', (s) => s.buildings.some((b) => b.type === 'human_guild1' && b.done), 90_000);
      await page.evaluate(() => { clearInterval(globalThis.autoplay); globalThis.royality.session.speed.value = 1; });
      await p.press('[data-testid=menu]');
      await page.getByTestId('pause-menu').waitFor();
      before = await read(page);
      await p.press('button:has-text("Sauvegarder et quitter")');
      await expect(page.locator('.screen--campaign')).toContainText('Reprendre');
      await p.press('.screen__bar .k-btn');
      await page.locator('.title').waitFor();
      await page.reload();
      await p.press('.title .bill:has-text("Reprendre la partie"):has-text("Mission 1")');
      await inGame(page);
      const s = await read(page);
      expect(s.tick).toBeGreaterThanOrEqual(before.tick);
      expect((await goals(page)).guild).toBe('done');
    });
    await test.step('jouer jusqu’à la victoire', async () => {
      await autoplay(page);
      await expect.poll(() => page.evaluate(() => globalThis.royality.session.result.peek()?.won ?? null), { timeout: 150_000 }).toBe(true);
      expect(await goals(page)).toMatchObject({ guild: 'done', recruit: 'done', burrow: 'done' });
      await listen(p);
      await page.getByTestId('mission-end').waitFor();
      await expect(page.getByTestId('mission-reward')).toContainText('Étendard des rois perdus');
    });
    await test.step('la suite : m02 ouverte, une étoile, une relique à emporter', async () => {
      await p.press('[data-testid=mission-end] button:has-text("Mission suivante")');
      await expect(page.getByTestId('mission')).toHaveAttribute('data-mission', 'm02');
      await expect(page.getByTestId('launch')).toBeEnabled();
      await p.press('.setup__relic button');
      await p.press('[role=option]:has-text("Étendard des rois perdus")');
      await expect(page.locator('.setup__chosen')).toContainText('Étendard des rois perdus');
      if (p.touch) await p.press('.screen__bar .k-btn');
      await expect(step('m01')).toHaveAttribute('data-state', 'done');
      await expect(step('m01')).toHaveAttribute('aria-label', /Étoiles\u00a0: [123] sur 3/);
      await expect(step('m02')).toHaveAttribute('data-state', 'now');
      await expect(step('m03')).toHaveAttribute('data-state', 'locked');
    });
    await test.step('rien ne se perd en rechargeant la page', async () => {
      await page.evaluate(() => { location.hash = '#/'; });
      await page.reload();
      const bill = page.locator('.title .bill', { hasText: 'Campagne' });
      await expect(bill).toContainText('Mission 2 sur 12');
      await expect(page.locator('.title .bill', { hasText: 'Reprendre' })).toHaveCount(0);
    });
    expect(p.errors).toEqual([]);
    await p.ctx.close();
  });
}
