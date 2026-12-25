/** Une partie solo entière, comme un joueur : titre, salon, guilde, recrue, prime, sort, sauvegarde, reprise. */
import { expect, inGame, PC, PHONE, player, read, test, until } from './game.mjs';

/** Cherche à l'écran un point accepté par la visée, en partant du centre, puis valide. */
async function placeSomewhere(p, size) {
  const { page, touch } = p;
  await page.getByTestId('aim').waitFor();
  const cx = size.width * 0.45, cy = size.height * 0.5, step = Math.min(size.width, size.height) / 9;
  const fine = async () => (await page.locator('.h-aim--bad').count()) === 0;
  if (touch) {
    // Au doigt, la visée se place d'elle-même au premier endroit valable.
    await expect(page.getByTestId('aim-ok')).not.toHaveAttribute('aria-disabled', 'true');
    return p.press('[data-testid=aim-ok]');
  }
  for (let r = 1; r < 6; r++) for (let a = 0; a < 12; a++) {
    const x = cx + Math.cos(a * 0.5236) * r * step * 1.3, y = cy + Math.sin(a * 0.5236) * r * step * 0.8;
    if (x < 220 || y < 90 || x > size.width - 40 || y > size.height - 130) continue;
    await page.mouse.move(x, y);
    await page.waitForTimeout(150);
    if (await fine()) { await page.mouse.click(x, y); return undefined; }
  }
  throw new Error('aucun emplacement accepté à l’écran');
}
/** Ouvre la fiche d'un bâtiment à soi en le touchant sur la carte. */
async function openBuilding(p, role) {
  const at = await p.page.evaluate((r) => {
    const { session: s, view } = globalThis.royality;
    const b = s.sim.state.buildings.find((x) => x.owner === s.localSlot && x.type.endsWith(`_${r}`)), half = s.sim.buildingDef(b).size / 2;
    view.camera.centerOn(b.x + half, b.y + half, false);
    return { x: innerWidth / 2, y: innerHeight / 2 };
  }, role);
  await p.page.waitForTimeout(400);
  if (await p.page.getByTestId('selection').count()) await p.press('.h-sel__btns button:last-child');
  if (p.touch) await p.page.touchscreen.tap(at.x, at.y); else await p.page.mouse.click(at.x, at.y);
  await p.page.locator('[data-testid=selection][data-kind=building]').waitFor();
}

for (const [label, device] of [['PC, souris et clavier', PC], ['téléphone, au doigt', PHONE]]) {
  test(`solo : ${label}`, async ({ browser }) => {
    const p = await player(browser, device, 'Loïc');
    const { page } = p;
    await test.step('titre → salon → partie', async () => {
      await p.press('button:has-text("Escarmouche")');
      await page.locator('.screen--lobby').waitFor();
      await p.press('button.launch');
      await inGame(page);
      await until(page, 'le temps passe', (s) => s.tick > 5);
    });
    await page.evaluate(() => { globalThis.royality.session.speed.value = 3; });
    await test.step('bâtir une guilde', async () => {
      if (p.touch) await p.press('[data-testid=act-build]'); else await page.keyboard.press('b');
      await p.press('[data-testid=build-guild1]');
      await placeSomewhere(p, device.viewport);
      await until(page, 'chantier posé', (s) => s.buildings.some((b) => b.type.endsWith('_guild1')));
      await until(page, 'guilde debout', (s) => s.buildings.some((b) => b.type.endsWith('_guild1') && b.done), 120_000);
    });
    await test.step('recruter', async () => {
      await openBuilding(p, 'guild1');
      await p.press('[data-testid=recruit]');
      await until(page, 'un héros arrive', (s) => s.heroes >= 1, 90_000);
      await p.press('.h-sel__btns button:last-child');
    });
    await test.step('poser une prime d’exploration', async () => {
      const spent = await page.evaluate(() => globalThis.royality.session.sim.player(0).stats.goldSpent);
      if (p.touch) await p.press('[data-testid=act-flags]'); else await page.keyboard.press('f');
      await p.press('[data-testid=flag-explore]');
      // En terrain connu elle serait refusée : à la souris, on amène d'abord l'inconnu le plus proche à l'écran.
      if (!p.touch) {
        await page.evaluate(() => {
          const { session: { sim, localSlot }, view } = globalThis.royality, h = sim.building(sim.player(localSlot).palace), { w, terrain } = sim.map;
          let best = [h.x, h.y], far = Infinity;
          sim.visibility(sim.player(localSlot).team).forEach((v, i) => {
            const x = i % w, y = Math.floor(i / w), d = Math.hypot(x - h.x, y - h.y);
            if (v === 0 && terrain[i] <= 2 && d < far) { far = d; best = [x, y]; }
          });
          view.camera.centerOn(best[0], best[1], false);
        });
        await page.waitForTimeout(400);
      }
      await placeSomewhere(p, device.viewport);
      await expect.poll(() => page.evaluate(() => globalThis.royality.session.sim.player(0).stats.goldSpent)).toBeGreaterThan(spent);
    });
    await test.step('lancer un sort', async () => {
      if (p.touch) { await p.press('[data-testid=act-spells]'); await p.press('[data-testid=spellrow-1]'); } else await page.keyboard.press('Digit2');
      if (p.touch) await p.press('[data-testid=aim-ok]'); else await page.mouse.click(device.viewport.width * 0.5, device.viewport.height * 0.4);
      await until(page, 'sort lancé', (s) => s.spells === 1);
    });
    let before;
    await test.step('sauvegarder et quitter', async () => {
      await p.press('[data-testid=menu]');
      await page.getByTestId('pause-menu').waitFor();
      before = await read(page);
      await page.waitForTimeout(500);
      expect((await read(page)).tick, 'le menu arrête le temps').toBe(before.tick);
      await p.press('[data-testid=save]');
      await p.press('button:has-text("Sauvegarder et quitter")');
      await page.locator('.title').waitFor();
    });
    await test.step('reprendre après avoir rechargé la page', async () => {
      await page.reload();
      await p.press('button:has-text("Reprendre la partie")');
      await inGame(page);
      const s = await read(page);
      expect(s.tick).toBeGreaterThanOrEqual(before.tick);
      expect(s.tick).toBeLessThan(before.tick + 300);
      expect(s.buildings.filter((b) => b.done).length).toBeGreaterThanOrEqual(before.buildings.filter((b) => b.done).length);
      expect(s.heroes).toBeGreaterThanOrEqual(1);
      await until(page, 'la partie repart', (x) => x.tick > s.tick + 10);
    });
    expect(p.errors).toEqual([]);
    await p.ctx.close();
  });
}
