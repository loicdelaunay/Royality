/** Ce qui a failli se perdre : chaque essai part d'une perte constatée, avec les vrais modules, deux appareils ou deux onglets. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BOXES } from '../../src/net/accountApi.ts';
import { Browser, CODE, PASS, Server, type Tab } from './browser.ts';

let server: Server, pc: Browser, phone: Browser, a: Tab, b: Tab;
const DAY = 86_400_000;
const clock = (ms: number): void => { vi.setSystemTime(Date.now() + ms); };
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  server = new Server(); pc = new Browser(server); phone = new Browser(server);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

/** Anne sur le PC, avec une escarmouche envoyée ; le téléphone est connecté et l'a reçue. */
async function pair(game = 'solo-a', minutes = 20): Promise<void> {
  a = await pc.tab();
  await a.m.account.createAccount('Anne', PASS);
  a.store(game, minutes);
  await a.sync();
  b = await phone.tab();
  await b.m.account.login('Anne', PASS);
  await b.idle();
  expect(b.solo).toBe(`${game}@${minutes}`);
  clock(1000);
}
const finish = (t: Tab, game: string, minutes: number): void => { t.use(); t.m.store.clearSolo('skirmish', { game, minutes, at: Date.now() }); };
/** Lance une nouvelle partie à la place de celle que le joueur voit. */
async function replace(t: Tab, game: string, minutes = 1): Promise<void> {
  await t.play('skirmish');
  t.m.store.clearSolo('skirmish');
  clock(1000);
  t.store(game, minutes);
}

describe('la partie ouverte garde sa place', () => {
  it('reprise d\'une vieille copie avant la réponse du serveur : la question est posée à la fin', async () => {
    await pair();
    a.store('solo-a', 107);
    await a.sync();
    // Le téléphone a déjà réservé le rangement quand la réponse arrive.
    b.use(); b.m.profile.inPlay.value = 'skirmish';
    await b.sync();
    clock(1000);
    b.store('solo-a', 36);
    await b.play(null);
    expect([b.asked, await a.cloud()]).toEqual(['solo-a@36 / solo-a@107', 'solo-a@107']);
  });
  it('nouvelle partie lancée sans avoir rien vu : celle du compte n\'est pas dite finie', async () => {
    await pair('solo-a', 90);
    const tablet = new Browser(server), t = await tablet.tab();
    server.offline = true;
    t.use();
    t.m.profile.switchTo({ id: '@anne', account: { name: 'Anne', createdAt: 0 } });
    tablet.jar.sid = phone.jar.sid;
    await replace(t, 'solo-n');
    server.offline = false;
    await t.sync();
    await t.play(null);
    expect([t.asked, await t.cloud()]).toEqual(['solo-n@1 / solo-a@90', 'solo-a@90']);
  });
  it('un autre onglet adopte une partie par-dessus celle qui est en pause ici : la nôtre n\'écrase rien', async () => {
    await pair();
    const tab2 = await pc.tab();
    await tab2.play('skirmish');
    tab2.store('solo-a', 21);
    await tab2.sync();
    b.use(); await b.sync(); b.store('solo-a', 90); await b.sync();
    clock(60_000);
    await a.sync();
    expect(a.solo).toBe('solo-a@90');
    tab2.store('solo-a', 22);
    await tab2.play(null);
    expect([tab2.asked, await a.cloud()]).toEqual(['solo-a@22 / solo-a@90', 'solo-a@90']);
  });
  it('réponse perdue en pleine partie : les envois continuent, sans question', async () => {
    a = await pc.tab();
    await a.m.account.createAccount('Anne', PASS);
    await a.idle();
    await a.play('skirmish');
    server.lose = 'PUT boxes/skirmish';
    a.store('solo-s', 1);
    await a.sync();
    for (const m of [2, 3, 4]) { clock(31_000); a.store('solo-s', m); await a.sync(); }
    expect([await a.cloud(), a.state, a.m.account.unsent()]).toEqual(['solo-s@4', 'synced', false]);
    await a.play(null);
    expect([a.asked, a.state]).toEqual([null, 'synced']);
  });
  it('ce qui attend la fin de la partie n\'est pas dit synchronisé', async () => {
    await pair();
    await b.play('skirmish');
    a.store('solo-a', 50); await a.sync();
    b.store('solo-a', 21); await b.sync();
    expect([b.state, b.m.account.unsent()]).toEqual(['busy', true]);
  });
  it('horloge corrigée après un onglet tué : la partie du compte arrive quand même', async () => {
    await pair();
    const key = 'royality.u.anne.sync.v1', m = JSON.parse(phone.disk.get(key)!) as { boxes: { skirmish: object } };
    m.boxes.skirmish = { ...m.boxes.skirmish, tab: 'tue', at: Date.now() + 30 * DAY };
    phone.disk.set(key, JSON.stringify(m));
    a.store('solo-a', 60); await a.sync();
    await b.sync();
    expect(b.solo).toBe('solo-a@60');
  });
});

describe('finie, remplacée', () => {
  it('finir une partie ne condamne pas celle d\'un autre onglet', async () => {
    a = await pc.tab();
    await a.m.account.createAccount('Anne', PASS);
    await a.play('skirmish');
    a.store('solo-s', 5);
    const tab2 = await pc.tab();
    await replace(tab2, 'solo-n', 40);
    finish(a, 'solo-s', 6);
    await a.play(null);
    expect(a.solo).toBe('solo-n@40');
    tab2.store('solo-n', 41);
    await tab2.play(null);
    expect([tab2.solo, await tab2.cloud(), tab2.state]).toEqual(['solo-n@41', 'solo-n@41', 'synced']);
  });
  it('remplacée ici, continuée ailleurs hors ligne : on demande', async () => {
    await pair();
    server.offline = true;
    b.store('solo-a', 80); await b.sync();
    server.offline = false;
    await replace(a, 'solo-n'); await a.play(null);
    expect(await a.cloud()).toBe('solo-n@1');
    await b.sync();
    expect(b.asked).toBe('solo-a@80 / solo-n@1');
  });
  it('la vieille copie est remplacée hors ligne, la suite est déjà dans le compte : on demande', async () => {
    await pair('solo-n', 2);
    b.store('solo-n', 90); await b.sync();
    server.offline = true;
    await replace(a, 'solo-m'); await a.play(null);
    server.offline = false;
    await a.sync();
    expect([a.asked, await a.cloud()]).toEqual(['solo-m@1 / solo-n@90', 'solo-n@90']);
  });
  it('finie ici, menée plus loin ailleurs sans réseau : la suite n\'est pas jetée', async () => {
    await pair();
    server.offline = true;
    b.store('solo-a', 80); await b.sync();
    server.offline = false;
    clock(1000);
    finish(a, 'solo-a', 25); await a.sync();
    expect(await a.cloud()).toBeNull();
    await b.sync();
    expect([b.solo, await b.cloud(), b.asked]).toEqual(['solo-a@80', 'solo-a@80', null]);
  });
  it('et les copies plus anciennes disparaissent bien partout', async () => {
    await pair();
    server.offline = true;
    b.store('solo-a', 21); await b.sync();
    server.offline = false;
    clock(1000);
    finish(a, 'solo-a', 25); await a.sync();
    await b.sync();
    expect([b.solo, await b.cloud(), b.state]).toEqual([null, null, 'synced']);
  });
});

describe('le serveur a reculé (copie de secours remise en place)', () => {
  const backup = () => structuredClone(server.accounts.get('anne')!.boxes);
  const restore = (x: ReturnType<typeof backup>): void => { for (const k of BOXES) server.accounts.get('anne')!.boxes[k] = structuredClone(x[k]); };
  it('ce que l\'appareil a de plus repart, au lieu d\'être écrasé', async () => {
    a = await pc.tab();
    await a.m.account.createAccount('Anne', PASS);
    a.win('m01'); a.store('m02-a', 5, 'm02');
    await a.sync();
    const old = backup();
    clock(1000);
    a.win('m02'); a.store('m02-a', 40, 'm02'); a.store('solo-b', 70);
    await a.sync();
    restore(old);
    await a.sync(); await a.sync();
    expect([a.solo, a.m.store.campaignSave.value?.data, a.missions]).toEqual(['solo-b@70', 'm02-a@40', ['m01', 'm02']]);
    expect([await a.cloud(), await a.cloud('campaign'), a.state]).toEqual(['solo-b@70', 'm02-a@40', 'synced']);
  });
  it('une autre partie y est : on demande, même si la révision a rattrapé la nôtre', async () => {
    await pair();
    const old = backup();
    a.store('solo-a', 30); await a.sync();
    restore(old);
    await b.sync(); b.store('solo-z', 3); await b.sync();
    expect(await a.cloud()).toBe('solo-z@3');
    await a.sync();
    expect(a.asked).toBe('solo-a@30 / solo-z@3');
  });
});

describe('stockage plein', () => {
  it('partie envoyée sans avoir pu être écrite ici : après rechargement, c\'est la bonne qui revient', async () => {
    a = await pc.tab();
    await a.m.account.createAccount('Anne', PASS);
    a.store('solo-s', 10);
    await a.sync();
    pc.quota = [...pc.disk].reduce((n, [k, v]) => n + k.length + v.length, 0) + 200;
    const big = 'x'.repeat(5000);
    expect(a.store('solo-s', 60, undefined, big)).toBe(false);
    await a.sync();
    expect(await a.cloud()).toBe(big);
    // Tant que la page vit, on continue sans question.
    a.store('solo-s', 61, undefined, `${big}y`); await a.sync();
    expect([await a.cloud(), a.asked]).toEqual([`${big}y`, null]);
    const again = await pc.tab();
    expect([again.solo, again.asked, again.state]).toEqual([`${big}y`, null, 'synced']);
  });
  it('« L\'ajouter à mon compte » ne retire la progression locale qu\'une fois à l\'abri', async () => {
    a = await pc.tab();
    await a.m.account.createAccount('Anne', PASS);
    a.win('m01');
    await a.sync();
    b = await phone.tab();
    for (const m of ['m02', 'm03', 'm04']) b.win(m);
    await b.m.account.login('Anne', PASS);
    await b.idle();
    phone.quota = 0;
    server.offline = true;
    b.use(); b.m.account.takeOffer();
    await b.idle();
    expect(b.missions).toHaveLength(4);
    expect(phone.disk.get('royality.campaign.v1')).toContain('m04');
    server.offline = false;
    await b.sync();
    const again = await phone.tab();
    expect(again.missions.length + (again.m.account.offer.value?.missions ?? 0)).toBeGreaterThanOrEqual(4);
  });
});

describe('sortir d\'un compte qu\'on ne peut plus joindre', () => {
  beforeEach(async () => {
    a = await pc.tab();
    await a.m.account.createAccount('Anne', PASS);
    a.win('m01'); a.win('m02'); a.store('solo-a', 50);
    await a.sync();
    server.accounts.clear(); server.sessions.clear();
    await a.sync();
    expect([a.state, a.m.account.unsent()]).toEqual(['expired', false]);
  });
  it('garder la progression pour jouer sans compte', async () => {
    a.use();
    await a.m.account.logout(true);
    expect([a.state, a.missions, a.solo]).toEqual(['local', ['m01', 'm02'], 'solo-a@50']);
    expect(pc.disk.get('royality.campaign.v1')).toContain('m02');
  });
  it('la mettre de côté : l\'appareil ne l\'efface pas', async () => {
    a.use();
    await a.m.account.logout();
    expect([a.state, a.missions, a.solo]).toEqual(['local', [], null]);
    expect(pc.disk.get('royality.u.anne.campaign.v1')).toContain('m02');
    await a.m.account.createAccount('Anne', PASS);
    await a.idle();
    expect([a.missions, a.solo, await a.cloud()]).toEqual([['m01', 'm02'], 'solo-a@50', 'solo-a@50']);
  });
});

describe('la progression laissée sans compte', () => {
  beforeEach(async () => {
    a = await pc.tab();
    await a.m.account.createAccount('Anne', PASS);
    a.win('m01'); await a.sync();
    b = await phone.tab();
    b.win('m02'); b.store('solo-l', 30);
    await b.m.account.login('Anne', PASS);
    await b.idle();
    expect(b.m.account.offer.value?.missions).toBe(1);
  });
  it('page rechargée avant la réponse : la question revient', async () => {
    const again = await phone.tab();
    expect(again.m.account.offer.value).toMatchObject({ missions: 1 });
  });
  it('laissée à part : plus de question, mais l\'écran Compte s\'en souvient, jusqu\'à ce qu\'elle change', async () => {
    b.use(); b.m.account.leaveOffer();
    const again = await phone.tab();
    expect([again.m.account.offer.value, again.m.account.apart.value?.missions]).toEqual([null, 1]);
    phone.disk.set('royality.campaign.v1', JSON.stringify({ missions: { m02: { normal: { best: 5, bonus: [] } }, m03: { normal: { best: 5, bonus: [] } } } }));
    const later = await phone.tab();
    expect(later.m.account.offer.value?.missions).toBe(2);
    later.use(); later.m.account.takeOffer();
    await later.idle();
    expect([later.missions, later.solo, later.m.account.apart.value, phone.disk.has('royality.campaign.v1')]).toEqual([['m01', 'm02', 'm03'], 'solo-l@30', null, false]);
  });
  it('gagnée sans compte dans un onglet pendant qu\'un autre crée le compte', async () => {
    const tablet = new Browser(server), t1 = await tablet.tab(), t2 = await tablet.tab();
    t1.use(); t1.m.account.stayLocal();
    await t2.play('campaign');
    t1.use(); await t1.m.account.createAccount('Bob', PASS); await t1.idle();
    t2.win('m02');
    await t2.play(null);
    expect([t2.state, t2.m.account.offer.value?.missions]).toEqual(['synced', 1]);
  });
});

describe('écran Compte', () => {
  it('session fermée ailleurs : la première demande refusée le fait savoir', async () => {
    for (const ask of ['changePassword', 'renewCode', 'exportData', 'removeAccount'] as const) {
      a = await new Browser(server).tab();
      server.accounts.clear();
      await a.m.account.createAccount('Anne', PASS);
      await a.idle();
      server.sessions.clear();
      a.use();
      expect(await (ask === 'exportData' ? a.m.account.exportData() : a.m.account[ask](PASS, 'autre phrase'))).toMatchObject({ error: 'session' });
      expect([ask, a.state]).toEqual([ask, 'expired']);
    }
  });
  it('code de secours jamais noté : on s\'en souvient, même si la réponse s\'est perdue', async () => {
    a = await pc.tab();
    server.lose = 'POST account';
    expect(await a.m.account.createAccount('Carla', PASS)).toMatchObject({ error: 'offline' });
    expect(await a.m.account.createAccount('Carla', PASS)).toMatchObject({ error: 'nameTaken' });
    expect((await a.m.account.login('Carla', PASS)).ok).toBe(true);
    expect(a.m.account.codeDue.value).toBe(true);
    const again = await pc.tab();
    expect(again.m.account.codeDue.value).toBe(true);
    again.use();
    expect(await again.m.account.renewCode('faux')).toMatchObject({ error: 'credentials' });
    expect(again.m.account.codeDue.value).toBe(true);
    await again.m.account.renewCode(PASS);
    expect(again.m.account.freshCode.value).toBe(CODE);
    again.m.account.codeNoted();
    expect([again.m.account.codeDue.value, again.m.account.freshCode.value, [...pc.disk.values()].some((v) => v.includes(CODE))]).toEqual([false, null, false]);
    // Un simple refus ne laisse pas de rappel.
    await again.m.account.renewCode('faux');
    expect((await pc.tab()).m.account.codeDue.value).toBe(false);
  });
});
