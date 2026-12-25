/** Lancer et reprendre une partie pendant que la réponse du serveur est en route : le vrai déroulé (menus/flow.ts), un faux moteur. */
import { signal } from '@preact/signals';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MatchConfig } from '../../src/sim/types.ts';
import { Browser, PASS, Server, type Tab } from './browser.ts';

type Flow = typeof import('../../src/ui/menus/flow.ts');
const config = (seed: number): MatchConfig => ({ seed, map: { kind: 'fixed', id: 'oasis' }, players: [{ bot: null, race: 'human' }, { bot: 'easy', race: 'elf' }] }) as unknown as MatchConfig;
/** Une partie de `minutes`, dont la sauvegarde dit « id@minutes ». */
function session(cfg: MatchConfig, minutes: number) {
  const state = { config: cfg, tick: minutes * 60 * 20 + 1, scenario: null };
  return { sim: { state, player: () => ({ race: 'human', alive: true }) }, localSlot: 0, result: signal<unknown>(null), save: () => `${cfg.seed}@${Math.floor(state.tick / 1200)}`, dispose: () => undefined };
}
type Fake = ReturnType<typeof session>;
let server: Server, pc: Browser, phone: Browser, a: Tab, b: Tab, flow: Flow;
const live = (): Fake => flow.playing.peek()!.session as unknown as Fake;
const store = (t: Tab, seed: number, minutes: number): boolean => t.store(`solo-${seed.toString(36)}`, minutes, undefined, `${seed}@${minutes}`);

beforeEach(async () => {
  vi.doMock('../../src/ui/hud/GameScreen.tsx', () => ({}));
  vi.doMock('../../src/game/session.ts', () => ({
    startSolo: (c: MatchConfig) => session(c, 0),
    resumeSolo: (data: string) => { const [seed, min] = data.split('@').map(Number); if (min === undefined) throw new Error('autre version'); return session(config(seed!), min); },
  }));
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  server = new Server(); pc = new Browser(server); phone = new Browser(server);
  a = await pc.tab();
  await a.m.account.createAccount('Anne', PASS);
  store(a, 7, 20);
  await a.sync();
  b = await phone.tab();
  await b.m.account.login('Anne', PASS);
  await b.idle();
});
afterEach(() => { vi.doUnmock('../../src/ui/hud/GameScreen.tsx'); vi.doUnmock('../../src/game/session.ts'); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
/** Page rouverte ; la réponse du serveur n'est pas encore arrivée quand le joueur clique. */
async function reopen(): Promise<void> {
  server.offline = true;
  b = await phone.tab();
  flow = await import('../../src/ui/menus/flow.ts');
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('history', { pushState: () => undefined, replaceState: () => undefined });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => undefined }));
  b.m.store.settings.reducedMotion.value = false;
}
/** La réponse arrive pendant que le rideau se ferme. */
async function during(open: Promise<void>): Promise<void> {
  server.offline = false;
  await b.m.account.syncNow();
  // Le rideau (0,5 s) tombe encore : c'est là que la partie du compte arrive.
  expect(flow.playing.peek()).toBeNull();
  b.m.store.settings.reducedMotion.value = true;
  await open;
  expect(flow.playing.peek()).not.toBeNull();
}
const quit = async (): Promise<void> => { await flow.exitMatch(); await b.idle(); };

describe('dès le clic', () => {
  it('« Reprendre » une copie dépassée ne remplace pas la partie plus avancée du compte', async () => {
    store(a, 7, 107);
    await a.sync();
    await reopen();
    await during(flow.resumeSaved());
    live().sim.state.tick = 36 * 1200;
    await quit();
    expect([b.asked, await a.cloud()]).toEqual(['7@36 / 7@107', '7@107']);
  });
  it('une nouvelle partie ne condamne que celle que le joueur a vue', async () => {
    a.use(); a.m.store.clearSolo(); store(a, 9, 90);
    await a.sync();
    await reopen();
    await during(flow.launchSolo(config(11)));
    live().sim.state.tick = 1300;
    await quit();
    expect([b.asked, await a.cloud()]).toEqual(['11@1 / 9@90', '9@90']);
    const m = b.m.profile.readMeta('@anne');
    expect(Object.keys(m.ended)).toEqual(['solo-7']);
  });
  it('un chargement raté rend la place', async () => {
    await reopen();
    phone.disk.set('royality.u.anne.save.v1', JSON.stringify({ data: 'charabia', info: { at: 5, minutes: 3, race: 'human', map: 'oasis', players: 2, game: 'solo-7' } }));
    b.fire('storage', { key: 'royality.u.anne.save.v1' });
    server.offline = false;
    b.m.store.settings.reducedMotion.value = true;
    await flow.resumeSaved();
    expect([flow.playing.peek(), b.m.profile.inPlay.value]).toEqual([null, null]);
    // Illisible ici : elle reste rangée, ici et dans le compte, et n'est plus proposée d'office.
    expect([b.solo, flow.latestSave()]).toEqual(['charabia', null]);
    await b.sync();
    expect(await a.cloud()).not.toBeNull();
  });
});

describe('à la fin', () => {
  it('seule la partie finie est retirée, et une seule fois', async () => {
    await reopen();
    await during(flow.resumeSaved());
    live().sim.state.tick = 25 * 1200;
    live().result.value = { winner: 0 };
    flow.saveNow(); flow.saveNow();
    const n = b.m.profile.readMeta('@anne').boxes.progress.n;
    flow.saveNow();
    expect(b.m.profile.readMeta('@anne').boxes.progress.n).toBe(n);
    await quit();
    expect([b.solo, await a.cloud(), b.state]).toEqual([null, null, 'synced']);
  });
  it('recommencer laisse tomber la partie en cours, pas celle d\'un autre onglet', async () => {
    await reopen();
    await during(flow.resumeSaved());
    // Un autre onglet a pris la place entre-temps.
    phone.disk.set('royality.u.anne.save.v1', JSON.stringify({ data: '12@4', info: { at: Date.now(), minutes: 4, race: 'human', map: 'oasis', players: 2, game: 'solo-c' } }));
    b.fire('storage', { key: 'royality.u.anne.save.v1' });
    flow.restart();
    await b.idle(); await b.idle(); await b.idle();
    expect(flow.playing.peek()!.key).toBe(2);
    expect([b.solo, Object.keys(b.m.profile.readMeta('@anne').ended)]).toEqual(['12@4', ['solo-7']]);
  });
});
