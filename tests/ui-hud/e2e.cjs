/**
 * Essai de bout en bout de l'écran de partie avec la VRAIE simulation, à la souris puis au doigt.
 *   node tests/ui-hud/e2e.cjs [http://127.0.0.1:8860] [dossier de captures] [real|mock] [partie|mission] [souris|doigt]
 * Il faut un serveur Vite ouvert sur la racine du projet (la page est dev/hud.html).
 */
const { chromium } = require('playwright');
const base = process.argv[2] ?? 'http://127.0.0.1:8860';
const shots = process.argv[3];
const viewKind = process.argv[4] ?? 'mock', only = process.argv.slice(5);
const wanted = (what) => { const set = only.filter((o) => (what === 'souris' || what === 'doigt' ? ['souris', 'doigt'] : ['partie', 'mission']).includes(o)); return !set.length || set.includes(what); };

const fails = [];
const check = (ok, what) => { console.log(`${ok ? 'ok ' : 'NON'}  ${what}`); if (!ok) fails.push(what); };

/** Fonctions exécutées dans la page : état du jeu, et emplacement libre le plus proche du palais. */
const state = (p) => p.evaluate(() => {
  const s = window.session.sim.state, me = s.players[0];
  return {
    tick: s.tick, gold: me.gold, spent: me.stats.goldSpent, winner: s.winner, alive: me.alive,
    mine: s.buildings.filter((b) => b.owner === 0).map((b) => ({ id: b.id, type: b.type, progress: b.progress, queue: b.queue.length })),
    heroes: s.units.filter((u) => u.owner === 0 && u.hero).map((u) => ({ id: u.id, activity: u.activity })), flags: s.flags.filter((f) => f.owner === 0).map((f) => ({ kind: f.kind, gold: f.gold })),
    spells: me.stats.spellsCast, edict: me.edict?.id ?? null, doctrines: [...me.doctrines],
  };
});
const spotFor = (p, type, size) => p.evaluate(([type, size]) => {
  const { sim } = window.session, h = sim.building(sim.player(0).palace), out = [];
  for (let y = h.y - 12; y < h.y + 14; y++) for (let x = h.x - 12; x < h.x + 14; x++) if (sim.canPlace(0, type, x, y).ok) out.push([x, y]);
  const cx = window.view.camera.x, cy = window.view.camera.y;
  out.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy));
  const [x, y] = out[0];
  return window.view.groundToScreen(x + size / 2, y + size / 2);
}, [type, size]);
const onScreen = (p, id) => p.evaluate((id) => {
  const { sim } = window.session, b = sim.building(id), u = sim.unit(id);
  if (b) { const s = sim.buildingDef(b).size / 2; return window.view.groundToScreen(b.x + s, b.y + s, 0.4); }
  return window.view.groundToScreen(u.x, u.y, 0.3);
}, id);
const until = async (p, test, ms, what) => {
  // Le rendu logiciel tourne à quelques images par seconde : la partie avance alors bien moins vite que l'horloge.
  const end = Date.now() + ms * (viewKind === 'real' ? 5 : 1);
  while (Date.now() < end) { const s = await state(p); if (test(s)) { check(true, what); return s; } await p.waitForTimeout(250); }
  check(false, `${what} (délai dépassé)`);
  return state(p);
};

async function play(browser, mode, size) {
  let page = null;
  try { await scenario(browser, mode, size, (p) => { page = p; }); } catch (e) {
    if (shots && page) await page.screenshot({ path: `${shots}/${mode}-echec.png` });
    check(false, `[${mode}] interrompu : ${e.message.split('\n').slice(0, 3).join(' ')}`);
  }
}
async function scenario(browser, mode, size, expose) {
  const touch = mode === 'doigt';
  const ctx = await browser.newContext({ viewport: size, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
  const p = await ctx.newPage();
  expose(p);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const press = (sel) => (touch ? p.tap(sel) : p.click(sel));
  const at = (x, y) => (touch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y));
  const shot = (n) => (shots ? p.screenshot({ path: `${shots}/${mode}-${n}.png` }) : undefined);
  const say = (s) => `[${mode}] ${s}`;

  await p.goto(`${base}/dev/hud.html?sim=real&view=${viewKind}&gold=6000&monsters=low&tips=1`);
  await p.waitForSelector('[data-phase=ready]', { timeout: 120000 });
  await p.waitForTimeout(800);
  await p.waitForSelector('[data-testid=tip]', { timeout: 5000 }).then(() => check(true, say('bulle de première partie')), () => check(false, say('bulle de première partie')));
  await shot('0-debut');

  // ── Caméra
  const cam = () => p.evaluate(() => ({ x: window.view.camera.x, y: window.view.camera.y, zoom: window.view.camera.zoom }));
  const c0 = await cam();
  const cdp = touch ? await ctx.newCDPSession(p) : null;
  const fire = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const mid = { x: size.width * 0.42, y: size.height * 0.5 };
  if (touch) {
    await fire('touchStart', [[mid.x, mid.y]]);
    for (let i = 1; i <= 8; i++) await fire('touchMove', [[mid.x + i * 9, mid.y + i * 4]]);
    await p.waitForTimeout(120);
    await fire('touchEnd', []);
    const c1 = await cam();
    check(Math.hypot(c1.x - c0.x, c1.y - c0.y) > 0.5, say('glisser un doigt déplace la carte'));
    await fire('touchStart', [[mid.x - 40, mid.y], [mid.x + 40, mid.y]]);
    for (let i = 1; i <= 8; i++) await fire('touchMove', [[mid.x - 40 - i * 8, mid.y], [mid.x + 40 + i * 8, mid.y]]);
    await fire('touchEnd', []);
    await p.waitForTimeout(500);
    check((await cam()).zoom > c1.zoom + 0.03, say('pincer rapproche'));
    check((await p.evaluate(() => window.visualViewport.scale)) === 1, say('la page elle-même ne zoome pas'));
    check(await p.locator('[data-testid=selection]').count() === 0, say('ni glisser ni pincer ne sélectionnent'));
    await fire('touchStart', [[mid.x - 110, mid.y], [mid.x + 110, mid.y]]);
    for (let i = 1; i <= 8; i++) await fire('touchMove', [[mid.x - 110 + i * 9, mid.y], [mid.x + 110 - i * 9, mid.y]]);
    await fire('touchEnd', []);
  } else {
    for (const button of ['left', 'right', 'middle']) {
      const a = await cam();
      await p.mouse.move(mid.x, mid.y); await p.mouse.down({ button });
      await p.mouse.move(mid.x + 60, mid.y + 30, { steps: 5 }); await p.mouse.up({ button });
      const b = await cam();
      check(Math.hypot(b.x - a.x, b.y - a.y) > 0.5, say(`glisser (${button}) déplace la carte`));
    }
    const a = await cam();
    await p.mouse.wheel(0, -300); await p.waitForTimeout(500);
    check((await cam()).zoom > a.zoom + 0.02, say('la molette rapproche'));
    await p.mouse.wheel(0, 300); await p.waitForTimeout(500);
    const k = await cam();
    await p.keyboard.down('KeyD'); await p.waitForTimeout(250); await p.keyboard.up('KeyD');
    const k1 = await cam();
    check(k1.x - k1.y > k.x - k.y + 0.3, say('D (ou flèche droite) va à droite'));
  }
  await press('[data-testid=stage] ~ .h-hud .h-tags:first-child .h-tag:nth-child(3)');
  await p.waitForTimeout(900);
  check(await p.locator('[data-testid=selection][data-kind=building]').count() === 1, say('l’enseigne du palais le sélectionne'));
  await press('.h-sel__btns button:last-child');

  // ── Bâtir une guilde
  const place = async (role, type, dim) => {
    if (touch) await press('[data-testid=act-build]'); else await p.keyboard.press('b');
    await p.locator(`[data-testid=build-${role}]`).scrollIntoViewIfNeeded();
    await press(`[data-testid=build-${role}]`);
    await p.waitForSelector('[data-testid=aim]');
    const s = await spotFor(p, type, dim);
    if (!touch) { await p.mouse.move(s.x, s.y, { steps: 3 }); await p.waitForTimeout(120); }
    await at(s.x, s.y);
    if (touch) {
      await p.waitForTimeout(250);
      const before = await cam();
      await fire('touchStart', [[s.x + 12, s.y + 8]]);
      for (const d of [15, 30, 45, 30, 15, 0]) await fire('touchMove', [[s.x + 12 + d, s.y + 8]]);
      await fire('touchEnd', []);
      await p.waitForTimeout(200);
      const after = await cam();
      check(Math.hypot(after.x - before.x, after.y - before.y) < 0.05, say('le doigt posé sur le fantôme déplace le fantôme, pas la carte'));
      await shot(`1-vise-${role}`);
      await press('[data-testid=aim-ok]');
    }
    await p.waitForTimeout(500);
  };
  await place('guild1', 'human_guild1', 3);
  let s = await state(p);
  check(s.mine.some((b) => b.type === 'human_guild1'), say('la guilde est posée'));
  check(s.spent >= 450, say('elle est payée'));
  await shot('2-chantier');
  // Un placement refusé explique pourquoi : on vise le palais lui-même.
  if (touch) await press('[data-testid=act-build]'); else await p.keyboard.press('b');
  await press('[data-testid=build-market]');
  const home = await onScreen(p, await p.evaluate(() => window.session.sim.player(0).palace));
  if (!touch) await p.mouse.move(home.x, home.y);
  await at(home.x, home.y);
  await p.waitForTimeout(250);
  check(await p.locator('.h-aim--bad').count() === 1, say('la visée dit pourquoi on ne peut pas bâtir ici'));
  await shot('3-refus');
  if (touch) await press('.h-aim__no'); else await p.keyboard.press('Escape');
  check(await p.locator('[data-testid=aim]').count() === 0, say('la visée s’annule'));

  await p.evaluate(() => { window.session.speed.value = 3; });
  s = await until(p, (x) => x.mine.some((b) => b.type === 'human_guild1' && b.progress >= 1), 60000, say('la guilde sort de terre'));
  const guild = s.mine.find((b) => b.type === 'human_guild1');

  // ── Recruter (vitesse normale : sur une machine lente, une recrue sortirait avant qu'on ait pu l'annuler)
  await p.evaluate(() => { window.session.speed.value = 1; });
  if (await p.locator('[data-testid=selection]').count()) await press('.h-sel__btns button:last-child');
  const g = await onScreen(p, guild.id);
  await at(g.x, g.y);
  await p.waitForSelector('[data-testid=selection] .h-roster', { timeout: 4000 }).catch(() => check(false, say('toucher la guilde ouvre sa fiche')));
  await press('[data-testid=recruit]'); await p.waitForTimeout(150); await press('[data-testid=recruit]');
  await p.waitForTimeout(400);
  await shot('4-recrute');
  check((await state(p)).mine.find((b) => b.id === guild.id).queue === 2, say('deux recrues dans la file'));
  await press('.h-queue li:last-child button');
  await p.waitForTimeout(400);
  check((await state(p)).mine.find((b) => b.id === guild.id).queue === 1, say('on peut en annuler une'));
  await p.evaluate(() => { window.session.speed.value = 3; });
  s = await until(p, (x) => x.heroes.length >= 1, 60000, say('le héros arrive'));

  // ── Édits : choisir, proclamer, annuler, recommencer
  if (await p.locator('[data-testid=selection]').count()) await press('.h-sel__btns button:last-child');
  await p.evaluate(() => { window.session.speed.value = 1; });
  if (touch) await press('[data-testid=act-edicts]'); else await p.keyboard.press('r');
  await p.waitForSelector('[data-testid=edicts]');
  const box = await p.locator('.h-tree__grid').evaluate((el) => ({ over: el.scrollWidth - el.clientWidth, right: el.getBoundingClientRect().right, w: innerWidth }));
  check(box.over <= 1 && box.right <= box.w, say('l’arbre tient sans défilement horizontal'));
  await press('[data-testid=edict-human_war1]');
  check(await p.locator('[data-testid=edict-human_war2a]').getAttribute('data-state') === 'locked' && await p.locator('[data-testid=edict-human_war3]').getAttribute('data-state') === 'locked', say('les rangs suivants sont verrouillés'));
  const before = (await state(p)).gold;
  await press('[data-testid=proclaim]');
  await p.waitForTimeout(500);
  s = await state(p);
  check(s.edict === 'human_war1' && s.gold <= before - 250, say('l’édit se prépare, payé d’avance'));
  await shot('4b-edits');
  await press('.h-decree__now .k-btn');
  await p.waitForTimeout(500);
  s = await state(p);
  check(s.edict === null && s.gold >= before - 5, say('l’annuler le rembourse'));
  await press('[data-testid=proclaim]');
  if (touch) await press('.h-decree__x'); else await p.keyboard.press('r');
  await p.evaluate(() => { window.session.speed.value = 3; });
  s = await until(p, (x) => x.doctrines.includes('human_war1'), 40000, say('il est proclamé'));

  // ── Prime d'exploration, assez grasse pour être suivie
  if (await p.locator('[data-testid=selection]').count()) await press('.h-sel__btns button:last-child');
  if (touch) await press('[data-testid=act-flags]'); else await p.keyboard.press('f');
  for (let i = 0; i < 6; i++) await press('.h-flags__amount .h-stepper button:last-child');
  const amount = Number((await p.locator('.h-flags__amount [data-testid=flag-gold]').textContent()).replace(/\D/g, ''));
  const spent = (await state(p)).spent;
  await press('[data-testid=flag-explore]');
  // L'inconnu visible à l'écran le plus proche du palais : en terrain connu la prime serait refusée.
  const where = await p.evaluate(() => {
    const { sim } = window.session, h = sim.building(sim.player(0).palace), { w, terrain } = sim.map, vis = sim.visibility(sim.player(0).team);
    let best = null, far = Infinity;
    vis.forEach((v, i) => {
      const x = i % w, y = Math.floor(i / w), d = Math.hypot(x - h.x - 2, y - h.y - 2);
      if (v !== 0 || terrain[i] > 2 || d >= far) return;
      const s = window.view.groundToScreen(x + 0.5, y + 0.5);
      if (s.x > 230 && s.y > 95 && s.x < innerWidth - 60 && s.y < innerHeight - 140) { best = s; far = d; }
    });
    return best;
  });
  if (!touch) await p.mouse.move(where.x, where.y);
  await at(where.x, where.y);
  if (touch) { await p.waitForTimeout(200); await press('[data-testid=aim-ok]'); }
  await p.waitForTimeout(400);
  s = await state(p);
  check(amount === 400 && s.spent >= spent + amount, say(`prime d’exploration de ${amount} or posée`));
  await shot('5-prime');
  await until(p, (x) => x.heroes.some((h) => h.activity === 'flagExplore') || x.flags.length === 0, 40000, say('un héros suit la prime'));

  // ── Sort de soin sur le palais
  if (touch) { await press('[data-testid=act-spells]'); await press('[data-testid=spellrow-0]'); } else await p.keyboard.press('Digit1');
  const heal = await onScreen(p, await p.evaluate(() => window.session.sim.player(0).palace));
  if (!touch) await p.mouse.move(heal.x, heal.y);
  await at(heal.x, heal.y);
  if (touch) { await p.waitForTimeout(200); await press('[data-testid=aim-ok]'); }
  await p.waitForTimeout(500);
  check((await state(p)).spells === 1, say('le sort est lancé'));
  if (touch) await press('[data-testid=act-spells]');
  await shot('6-sort');
  if (touch) await press('[data-testid=act-spells]');

  // ── Liste des héros, suivi
  if (touch) await press('[data-testid=act-heroes]'); else await p.keyboard.press('h');
  await press('.h-heroes .h-row');
  await p.waitForTimeout(600);
  check((await p.locator('[data-testid=activity]').textContent()).length > 3, say('la fiche du héros dit ce qu’il fait'));
  await shot('7-heros');

  // ── Menu, sauvegarde, abandon, fin
  await press('[data-testid=menu]');
  await p.waitForSelector('[data-testid=pause-menu]');
  const t0 = (await state(p)).tick;
  await p.waitForTimeout(600);
  check((await state(p)).tick === t0, say('le menu suspend la partie en solo'));
  await press('[data-testid=save]');
  check(await p.evaluate(() => { const v = JSON.parse(localStorage.getItem('royality.save.v1') ?? 'null'); return typeof v?.data === 'string' && v.data.length > 500; }), say('la sauvegarde est écrite'));
  await shot('8-menu');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(500);
  check((await state(p)).tick > t0, say('fermer le menu relance la partie'));
  await p.evaluate(() => { const st = window.session.sim.state; window.session.speed.value = 3; st.players[0].gold += 0; });
  await press('[data-testid=menu]');
  await press('.h-menu button:has-text("Abandonner")');
  await press('.k-modal__foot .k-btn--seal');
  await p.waitForSelector('[data-testid=end]', { timeout: 15000 }).then(() => check(true, say('écran de fin')), () => check(false, say('écran de fin')));
  await p.waitForTimeout(900);
  await shot('9-fin');
  await press('.h-end__foot button:first-child');
  await p.waitForTimeout(400);
  check(await p.locator('.h-banners button').count() >= 1, say('on peut regarder la carte puis revenir au bilan'));
  await press('.h-banners button');
  await press('.h-end__foot .k-btn--gold');
  await p.waitForSelector('[data-phase=ready]', { timeout: 60000 });
  await p.waitForTimeout(500);
  s = await state(p);
  check(s.alive && s.winner === -1 && s.tick < 200, say('la revanche ouvre une partie neuve'));
  check(errors.length === 0, say(`aucune erreur dans la console ${errors.slice(0, 3).join(' | ')}`));
  await ctx.close();
}

/** Première mission de campagne, du dialogue d'ouverture au rideau, avec un objet du reliquaire confié en route. */
async function mission(browser, mode, size) {
  const touch = mode === 'doigt', say = (s) => `[mission, ${mode}] ${s}`;
  const ctx = await browser.newContext({ viewport: size, hasTouch: touch, isMobile: touch });
  const p = await ctx.newPage(), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  const press = (sel) => (touch ? p.tap(sel) : p.click(sel));
  const shot = (n) => (shots ? p.screenshot({ path: `${shots}/${mode}-m-${n}.png` }) : undefined);
  const read = () => p.evaluate(() => { const st = window.session.sim.state; return { tick: st.tick, winner: st.winner, goals: st.scenario.objectives.map((o) => [o.id, o.status]), relics: st.players[0].relics.length, bearer: st.units.some((u) => u.owner === 0 && u.hero?.item) }; });
  const heard = [];
  const keyOf = () => p.locator('.h-talk').getAttribute('data-key', { timeout: 200 }).catch(() => null);
  /** Tourne les pages jusqu'au bout, en notant chaque réplique. */
  const skip = async () => { for (let i = 0; i < 12; i++) { const k = await keyOf(); if (!k) return; heard.push(k); await press('.h-talk .k-btn--gold'); await p.waitForTimeout(150); } };
  try {
    await p.goto(`${base}/dev/hud.html?mission=m01&level=story&relic=titan_hammer&view=${viewKind}`);
    await p.waitForSelector('.h-talk--hold', { timeout: 120000 });
    const t0 = (await read()).tick;
    await p.waitForTimeout(700);
    check((await read()).tick === t0, say('le dialogue d’ouverture arrête le temps'));
    await shot('1-ouverture');
    await skip();
    await p.waitForTimeout(500);
    check((await read()).tick > t0 && await p.locator('.h-talk').count() === 0, say('il se passe, et la partie part'));
    check(await p.locator('[data-testid=goal-mission]').count() === 1 && await p.locator('[data-testid=act-edicts]').count() === 0, say('feuille d’objectifs, et pas encore d’édits'));
    await p.evaluate(() => {
      const { session } = window, { sim } = session, h = sim.building(sim.player(0).palace);
      session.speed.value = 3;
      for (let r = 4; r < 10; r++) for (const [dx, dy] of [[r, 0], [-r, 0], [0, r], [0, -r]]) if (sim.canPlace(0, 'human_guild1', h.x + dx, h.y + dy).ok) { session.send({ t: 'build', type: 'human_guild1', x: h.x + dx, y: h.y + dy }); return; }
    });
    let given = false, hush = false;
    for (let i = 0; i < 70; i++) {
      await p.evaluate(() => {
        const { session } = window, { sim } = session;
        for (let k = 0; k < 20; k++) session.advance(250);
        for (const b of sim.state.buildings) if (b.owner === 0 && b.type === 'human_guild1' && sim.canRecruit(0, b.id).ok) session.send({ t: 'recruit', id: b.id });
        const prey = sim.state.buildings.find((b) => b.owner < 0) ?? sim.state.units.find((u) => u.owner < 0 && sim.isVisible(0, u.x, u.y));
        if (prey && !sim.state.flags.length && sim.player(0).gold > 300) session.send({ t: 'flag', kind: 'attack', x: 1, y: 1, target: prey.id, gold: 300 });
      });
      await p.waitForTimeout(260);
      const talk = await keyOf();
      if (talk) { if (/outro/.test(talk)) { hush = await p.evaluate(() => window.session.paused.value); await shot('3-fin'); } await skip(); continue; }
      if (!given && await p.locator('[data-testid=reveal]').count()) {
        await p.waitForTimeout(900);
        await shot('2-objet');
        await press('.h-reveal__go');
        await press('[data-testid=give] .k-btn--gold');
        await p.waitForTimeout(400);
        given = (await read()).bearer;
        if (await p.locator('.h-drawer').count()) await press('.h-drawer__head button');
      }
      if (await p.locator('[data-testid=mission-end]').count()) break;
    }
    const s = await read();
    check(given, say('l’objet du reliquaire se confie dès qu’un héros est là'));
    check(['guild', 'flag', 'blot', 'outro'].every((d) => heard.some((h) => h.includes(`.${d}.`))), say(`les dialogues s’enchaînent (${heard.length})`));
    check(hush, say('le mot de la fin arrête le temps'));
    check(s.winner === 0 && s.goals.filter(([id]) => id !== 'quick' && id !== 'no_loss').every(([, st]) => st === 'done'), say('mission gagnée'));
    await p.waitForTimeout(1800);
    await shot('4-rideau');
    check(await p.locator('.h-stars .on').count() >= 1 && await p.locator('[data-testid=mission-reward]').count() === 1, say('étoiles et objet gagné'));
    await press('.h-end__foot .k-btn--l');
    check(await p.title() === 'next', say('« Mission suivante » répond'));
    check(errors.length === 0, say(`aucune erreur ${errors.slice(0, 3).join(' | ')}`));
  } catch (e) { await shot('echec'); check(false, say(`interrompu : ${e.message.split('\n').slice(0, 3).join(' ')}`)); }
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch(viewKind === 'real' ? { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } : {});
  try {
    for (const [what, run] of [['partie', play], ['mission', mission]]) for (const [mode, width, height] of [['souris', 1440, 900], ['doigt', 844, 390]]) {
      if (wanted(what) && wanted(mode)) await run(browser, mode, { width, height });
    }
  } finally { await browser.close(); }
  console.log(fails.length ? `\n${fails.length} échec(s)` : '\nTout passe.');
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
