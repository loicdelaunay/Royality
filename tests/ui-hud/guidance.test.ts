/** Ce que l'écran de partie explique au joueur : visée qui reste sous les yeux, gains d'une amélioration, sujets des alertes, ferveur de siège. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameView } from '../../src/game/contracts.ts';
import { lang } from '../../src/i18n/index.ts';
import { RULES, SHOP, UNITS, siegeFervor } from '../../src/sim/content/index.ts';
import { levelMul } from '../../src/sim/systems/stats.ts';
import { alertDetail } from '../../src/ui/hud/alertText.ts';
import { AlertQueue } from '../../src/ui/hud/alerts.ts';
import { evaluateAim, nearestUnknown, rejectKey } from '../../src/ui/hud/aim.ts';
import { NewsDesk } from '../../src/ui/hud/Banners.tsx';
import { activityText, buildCards, deadRows, flagRows, selectionVM } from '../../src/ui/hud/derive.ts';
import { incomeOf, upgradeGains } from '../../src/ui/hud/gains.ts';
import { HudState } from '../../src/ui/hud/state.ts';
import { tipDone, tipTimely } from '../../src/ui/hud/Tips.tsx';
import { mockSession } from './mock-session.ts';
import { MockSim, mockConfig } from './mock-sim.ts';
import { dress } from './scenes.ts';

const W = 844, H = 390, PX = 20;
beforeEach(() => { lang.value = 'fr'; vi.stubGlobal('innerWidth', W); vi.stubGlobal('innerHeight', H); });
afterEach(() => { vi.unstubAllGlobals(); });

/** Vue plate, 20 px par tuile : juste de quoi savoir ce qui est à l'écran. */
function flatView(x: number, y: number): GameView {
  const camera = { x, y, zoom: 0.5, panPixels: (dx: number, dy: number) => { camera.x -= dx / PX; camera.y -= dy / PX; }, zoomAt: () => undefined, centerOn: (nx: number, ny: number) => { camera.x = nx; camera.y = ny; }, footprint: () => [] };
  return {
    camera, fps: 60, frame: () => undefined, resize: () => undefined, dispose: () => undefined, setGhost: () => undefined, setAim: () => undefined, setSelection: () => undefined, setHover: () => undefined, setQuality: () => undefined, setResolution: () => undefined, pixels: { w: 1280, h: 720 },
    groundToScreen: (gx, gy) => ({ x: W / 2 + (gx - camera.x) * PX, y: H / 2 + (gy - camera.y) * PX }),
    screenToGround: (sx, sy) => ({ x: camera.x + (sx - W / 2) / PX, y: camera.y + (sy - H / 2) / PX }),
    pick: (sx, sy) => ({ k: 'ground', x: camera.x + (sx - W / 2) / PX, y: camera.y + (sy - H / 2) / PX }),
  };
}
function playing(touch: boolean, lit = true): { hud: HudState; view: GameView; sent: unknown[] } {
  const sim = new MockSim(), session = mockSession(sim), hud = new HudState(session), view = flatView(14, 50);
  if (lit) sim.visibility().fill(2);
  hud.view.value = view; hud.touch.value = touch;
  return { hud, view, sent: session.sent };
}
const frame = (hud: HudState): void => hud.frame(16, 0, W, H);

describe('la visée reste sous les yeux', () => {
  const eye = { k: 'spell', spell: 'human_eye' } as const;
  it('la mini-carte emmène l’outil avec elle', () => {
    const { hud, sent } = playing(true);
    hud.setTool(eye);
    frame(hud);
    hud.jump({ x: 40, y: 20 });
    frame(hud);
    hud.confirm();
    expect(sent).toEqual([{ t: 'cast', spell: 'human_eye', x: 40, y: 20, target: 0 }]);
  });
  it('au doigt, glisser la carte loin de la visée la ramène au centre', () => {
    const { hud, view } = playing(true);
    hud.setTool({ k: 'flag', flag: 'defend', gold: 100 });
    frame(hud);
    const before = { ...hud.aimAt! };
    hud.pan(-200, 0); frame(hud);
    expect(hud.aimAt, 'encore visible : elle ne bouge pas').toEqual(before);
    hud.pan(-600, 0); frame(hud);
    expect(hud.aimAt).toEqual({ x: view.camera.x, y: view.camera.y });
  });
  it('tant que le doigt tient la visée, elle ne lui échappe pas', () => {
    const { hud } = playing(true);
    hud.setTool({ k: 'flag', flag: 'defend', gold: 100 });
    frame(hud);
    hud.grabbing = true;
    hud.moveAim({ x: 14 + 30, y: 50 }); frame(hud);
    expect(hud.aimAt).toEqual({ x: 44, y: 50 });
  });
  it('au clavier, les flèches la déplacent et la carte suit', () => {
    const { hud, view, sent } = playing(false);
    hud.setTool(eye);
    expect(hud.steering.value).toBe(true);
    for (let i = 0; i < 60; i++) { hud.stepAim('right'); frame(hud); }
    expect(hud.aimAt).toEqual({ x: 44, y: 20 });
    const s = view.groundToScreen(44, 20);
    expect(s.x > 0 && s.x < W && s.y > 0 && s.y < H).toBe(true);
    expect(hud.confirm()).toBe(true);
    expect(sent).toHaveLength(1);
    expect(hud.steering.value).toBe(false);
  });
  it('la souris reprend la main dès qu’elle survole la carte', () => {
    const { hud } = playing(false);
    hud.setTool(eye);
    hud.hover(100, 100);
    expect(hud.steering.value).toBe(false);
    hud.mouse.inside = true;
    hud.setTool(eye);
    expect(hud.steering.value).toBe(false);
  });
});

describe('explorer', () => {
  it('refuse là où il n’y a rien à découvrir, et propose l’inconnu le plus proche', () => {
    const sim = new MockSim(), tool = { k: 'flag', flag: 'explore', gold: 100 } as const, home = sim.map.starts[0]!;
    expect(rejectKey(evaluateAim(sim, 0, tool, home, 0))).toBe('hud.target.known');
    const spot = nearestUnknown(sim, 0, home)!;
    expect(evaluateAim(sim, 0, tool, spot, 0)).toMatchObject({ ok: true });
    expect(sim.visibility()[Math.floor(spot.y) * sim.map.w + Math.floor(spot.x)]).toBe(0);
    sim.visibility().fill(1);
    expect(nearestUnknown(sim, 0, home)).toBeNull();
  });
  it('au doigt, la prime d’exploration démarre dans l’inconnu', () => {
    const { hud } = playing(true, false);
    hud.setTool({ k: 'flag', flag: 'explore', gold: 100 });
    expect(hud.aim.value).toMatchObject({ ok: true });
  });
});

describe('ce que l’on achète', () => {
  it('une amélioration dit ce qu’elle débloque', () => {
    const real = new MockSim(), palace = upgradeGains(real, 0, 'human_palace', 2);
    expect(palace).toContain('Chapelle des miracles');
    expect(palace).toContain('Académie de magie appliquée');
    expect(palace).toMatch(/niveau 2 de \d+ bâtiments/);
    expect(upgradeGains(real, 0, 'human_sanctum', 2)).toContain('Jugement céleste');
    expect(upgradeGains(real, 0, 'human_market', 2)).toContain('Amulettes');
    expect(upgradeGains(real, 0, 'human_guild1', 2)).toContain('4 places au lieu de 3');
  });
  it('les chiffres d’une fiche sont ceux de la partie', () => {
    expect(incomeOf('dwarf_post', 1)).toBe(incomeOf('human_post', 1) * RULES.dwarfPostMultiplier);
    const sim = new MockSim(), u = sim.addUnit(0, 'human_knight', 10, 10), def = UNITS['human_knight']!;
    Object.assign(u.hero!, { level: 4, weapon: 2, armor: 2 });
    const vm = selectionVM(sim, 0, u.id), k = levelMul(u.type, u.hero) * (1 + 2 * SHOP.weaponBonus);
    expect(vm).toMatchObject({ k: 'unit', damage: `${Math.round(def.attack!.min * k)}\u2013${Math.round(def.attack!.max * k)}`, armor: def.armor + 2 * SHOP.armorBonus });
  });
  it('un comptoir sans gisement connu, une échoppe sans article et une guilde pleine s’expliquent', () => {
    const sim = new MockSim();
    dress(sim, 'mid');
    const post = (): ReturnType<typeof buildCards>[number]['lock'] => buildCards(sim, 0).find((c) => c.type === 'human_post')!.lock;
    sim.canPlace = () => ({ ok: true });
    expect(post()).toBeNull();
    sim.canPlace = () => ({ ok: false, reason: 'fog' });
    expect(post()!.text).toContain('Aucun gisement libre connu');
    const market = sim.state.buildings.find((b) => b.type === 'human_market')!;
    expect(selectionVM(sim, 0, market.id)).toMatchObject({ noStock: false });
    sim.player(0).research.length = 0;
    expect(selectionVM(sim, 0, market.id)).toMatchObject({ noStock: true });
    sim.canResurrect = () => ({ ok: false, reason: 'limit' });
    expect(deadRows(sim, 0)[0]!.lock!.text).toBe('Plus de place à la guilde');
  });
  it('une prime ignorée dit pourquoi, un pillage dit chez qui', () => {
    const sim = new MockSim();
    dress(sim, 'mid');
    const f = sim.addFlag(0, 'defend', 40, 40, 0, 50), row = (): string => flagRows(sim, 0).find((r) => r.id === f.id)!.lonely;
    expect(row()).toBe('thinking');
    f.bornAt -= 200;
    expect(row()).toBe('nobody');
    sim.state.units = sim.state.units.filter((u) => !u.hero);
    expect(row()).toBe('noHero');
    const u = sim.addUnit(0, 'human_knight', 30, 30, 'raid');
    u.target = sim.player(1).palace;
    expect(activityText(sim, u)).toContain(`(${sim.player(1).name})`);
  });
  it('le guide parle de recherche une fois l’échoppe debout', () => {
    const sim = new MockSim(), b = sim.addBuilding(0, 'market', 8, 50, undefined, 0.5);
    expect(tipTimely('research', sim, 0)).toBe(false);
    b.progress = 1;
    expect(tipTimely('research', sim, 0)).toBe(true);
    expect(tipDone('research', sim, 0)).toBe(false);
    b.queue.push({ kind: 'research', what: 'potions', ticksLeft: 5, ticksTotal: 5, paid: 0 });
    expect(tipDone('research', sim, 0)).toBe(true);
  });
});

describe('qui, quoi', () => {
  it('nomme les sujets regroupés, sans se répéter ni s’étendre', () => {
    const sim = new MockSim(), q = new AlertQueue(() => 3);
    dress(sim, 'mid');
    for (const ref of ['human_forge', 'human_market', 'human_forge']) q.push({ kind: 'buildingAttacked', x: 5, y: 5, ref }, 0);
    q.update(0);
    expect(alertDetail(sim, 0, q.shown[0]!)).toBe('Forge royale, Place du marché');
    expect(alertDetail(sim, 0, { kind: 'heroDied', refs: ['Maude l’Égarée'] })).toBe('Maude l’Égarée, niveau 4');
    expect(alertDetail(sim, 0, { kind: 'palaceAttacked', refs: ['human_palace'] })).toBe('');
    expect(alertDetail(sim, 0, { kind: 'buildingLost', refs: ['human_inn', 'human_forge', 'human_tower', 'human_post'] })).toMatch(/…$/);
  });
});

describe('ferveur de siège', () => {
  const at = (tick: number): { desk: NewsDesk; sim: MockSim } => { const sim = new MockSim(mockConfig()); sim.state.tick = tick; return { sim, desk: new NewsDesk(mockSession(sim)) }; };
  it('est annoncée une seule fois, au moment où elle commence', () => {
    const { desk, sim } = at(RULES.siegeFrom);
    desk.tick(0);
    expect(desk.items.value).toHaveLength(0);
    sim.state.tick = RULES.siegeFrom + 1;
    expect(siegeFervor(sim.state.tick)).toBeGreaterThan(1);
    desk.tick(200); desk.tick(400);
    expect(desk.items.value.map((n) => n.key)).toEqual(['hud.banner.siege']);
  });
  it('une partie reprise plus tard ne la réannonce pas', () => {
    const { desk } = at(RULES.siegeFrom + 3000);
    desk.tick(0); desk.tick(200);
    expect(desk.items.value).toHaveLength(0);
  });
});
