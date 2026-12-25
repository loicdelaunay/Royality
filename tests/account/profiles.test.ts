/** Profils d'un appareil et parcours du compte, avec les vrais modules du jeu : création, connexion, sortie, plusieurs onglets, stockage perdu. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Box, BoxId } from '../../src/net/accountApi.ts';
import { Browser, CODE, PASS, save, Server, type Tab } from './browser.ts';

let server: Server, pc: Browser, phone: Browser;
beforeEach(() => { server = new Server(); pc = new Browser(server); phone = new Browser(server); });
afterEach(() => { vi.unstubAllGlobals(); });

describe('créer un compte', () => {
  it('y déplace la progression déjà acquise, anciennes clés comprises, et la montre sur l\'autre appareil', async () => {
    pc.disk.set('royality.settings.v1', JSON.stringify({ name: 'Reine Anne', lang: 'fr' }));
    pc.disk.set('royality.campaign.v1', JSON.stringify({ missions: { m01: { normal: { best: 500, bonus: ['quick'] } } } }));
    pc.disk.set('royality.save.v1', JSON.stringify(save('solo-a', 5)));
    pc.disk.set('royality.save.campaign.v1', JSON.stringify(save('m02-b', 6, 'm02')));
    const a = await pc.tab();
    expect([a.missions, a.m.profile.chosen.value, a.m.account.service.value, a.state]).toEqual([['m01'], false, 'on', 'local']);
    expect((await a.m.account.createAccount('Anne', PASS)).ok).toBe(true);
    await a.idle();
    expect([a.missions, a.state, a.m.account.freshCode.value, a.m.store.soloSave.value?.data, a.m.store.campaignSave.value?.data]).toEqual([['m01'], 'synced', CODE, 'partie solo-a', 'partie m02-b']);
    expect(pc.keys.filter((k) => !k.startsWith('royality.u.anne.'))).toEqual([]);

    const b = await phone.tab();
    expect((await b.m.account.login('anne', PASS)).ok).toBe(true);
    await b.idle();
    expect([b.missions, b.m.store.settings.name.value, b.m.store.campaignSave.value?.info.mission, b.m.account.offer.value]).toEqual([['m01'], 'Reine Anne', 'm02', null]);
  });
  it('un refus ne change rien', async () => {
    const a = await pc.tab();
    a.win('m01');
    server.accounts.set('anne', { name: 'Anne', password: 'x', boxes: {} as Record<BoxId, Box> });
    expect(await a.m.account.createAccount('ANNE', PASS)).toMatchObject({ ok: false, error: 'nameTaken' });
    expect([a.state, a.missions, pc.disk.has('royality.campaign.v1')]).toEqual(['local', ['m01'], true]);
  });
  it('à nouveau, après une base perdue : la progression gardée ici repart vers le serveur', async () => {
    const a = await pc.tab();
    await a.m.account.createAccount('Anne', PASS);
    a.win('m01'); a.m.store.storeSolo(save('solo-a', 5));
    await a.sync();
    server.accounts.clear(); server.sessions.clear();
    await a.sync();
    expect(a.state).toBe('expired');
    await a.m.account.createAccount('Anne', PASS);
    await a.idle();
    expect([a.state, a.missions, a.m.store.soloSave.value?.data]).toEqual(['synced', ['m01'], 'partie solo-a']);
    expect(server.accounts.get('anne')!.boxes.progress.data).toContain('m01');
    expect(server.accounts.get('anne')!.boxes.skirmish.data).not.toBeNull();
  });
});

describe('se connecter sur un appareil qui a déjà joué', () => {
  let b: Tab;
  beforeEach(async () => {
    const a = await pc.tab();
    await a.m.account.createAccount('Anne', PASS);
    a.win('m01'); a.m.store.storeSolo(save('solo-pc', 5));
    await a.sync();
    b = await phone.tab();
    b.win('m02'); b.m.store.storeSolo(save('solo-tel', 7)); b.m.store.storeSolo(save('m03-t', 8, 'm03'));
    await b.m.account.login('Anne', PASS);
    await b.idle();
  });
  it('demande d\'abord, et ne mélange rien en attendant', () => {
    expect(b.m.account.offer.value).toMatchObject({ missions: 1, stars: 1 });
    expect(b.missions).toEqual(['m01']);
    expect(phone.disk.get('royality.campaign.v1')).toContain('m02');
  });
  it('ajoute au compte, en demandant laquelle des deux parties garder', async () => {
    b.use();
    b.m.account.takeOffer();
    await b.idle();
    expect(b.missions).toEqual(['m01', 'm02']);
    expect(b.m.store.campaignSave.value?.data).toBe('partie m03-t');
    expect(b.m.account.clash.value).toMatchObject({ kind: 'skirmish', mine: { data: 'partie solo-tel' }, theirs: { data: 'partie solo-pc' } });
    b.m.account.answerClash('mine');
    await b.idle();
    expect([b.state, phone.keys.filter((k) => !k.startsWith('royality.u.'))]).toEqual(['synced', []]);
    await pc.tabs[0]!.sync();
    expect([pc.tabs[0]!.missions, pc.tabs[0]!.m.store.soloSave.value?.data]).toEqual([['m01', 'm02'], 'partie solo-tel']);
  });
  it('ou la laisse à part, retrouvée à la déconnexion', async () => {
    b.use();
    b.m.account.leaveOffer();
    await b.m.account.logout();
    expect([b.missions, b.m.store.soloSave.value?.data]).toEqual([['m02'], 'partie solo-tel']);
  });
});

describe('se déconnecter', () => {
  it('ne laisse rien au suivant, et rien n\'est perdu', async () => {
    const a = await pc.tab();
    a.m.store.settings.name.value = 'Loïc';
    await a.m.account.createAccount('Anne', PASS);
    a.m.store.settings.name.value = 'Reine Anne';
    a.win('m01');
    await a.m.account.logout();
    expect([a.missions, a.state, a.m.store.settings.name.value, pc.keys]).toEqual([[], 'local', 'Loïc', []]);
    expect(server.sessions.size).toBe(0);
    // Le suivant joue, puis Anne revient : à chacun la sienne.
    a.win('m05');
    await a.m.account.login('Anne', PASS);
    await a.idle();
    expect([a.missions, a.m.store.settings.name.value]).toEqual([['m01'], 'Reine Anne']);
  });
  it('hors ligne : ce qui n\'est pas parti attend ici, et la session se ferme au retour du réseau', async () => {
    const a = await pc.tab();
    await a.m.account.createAccount('Anne', PASS);
    await a.idle();
    server.offline = true;
    a.win('m07');
    expect(a.m.account.unsent()).toBe(true);
    await a.m.account.logout();
    expect([a.missions, a.state]).toEqual([[], 'local']);
    server.offline = false;
    const again = await pc.tab();
    expect([again.state, again.missions, server.sessions.size]).toEqual(['local', [], 0]);
    await again.m.account.login('Anne', PASS);
    await again.idle();
    expect([again.missions, again.state]).toEqual([['m07'], 'synced']);
  });
  it('supprimer le compte efface aussi ses traces ici', async () => {
    const a = await pc.tab();
    await a.m.account.createAccount('Anne', PASS);
    a.win('m01');
    expect(await a.m.account.removeAccount('faux')).toMatchObject({ error: 'credentials' });
    expect(a.missions).toEqual(['m01']);
    expect((await a.m.account.removeAccount(PASS)).ok).toBe(true);
    expect([a.state, a.missions, pc.keys, server.accounts.size]).toEqual(['local', [], [], 0]);
  });
  it('effacer l\'appareil couvre tous les profils et ferme la session, même plus tard', async () => {
    const a = await pc.tab();
    a.m.account.stayLocal();
    await a.m.account.createAccount('Anne', PASS);
    a.win('m01');
    await a.sync();
    server.offline = true;
    await a.m.account.forgetDevice();
    expect([...pc.disk.keys()]).toEqual(['royality.logout.v1']);
    server.offline = false;
    const again = await pc.tab();
    expect([again.state, again.missions, again.m.profile.chosen.value, server.sessions.size]).toEqual(['local', [], false, 0]);
  });
});

describe('stockage et onglets', () => {
  it('stockage vidé par le navigateur, session encore ouverte : le compte revient tout seul', async () => {
    const a = await pc.tab();
    await a.m.account.createAccount('Anne', PASS);
    a.win('m01');
    await a.sync();
    pc.disk.clear();
    const again = await pc.tab();
    expect([again.state, again.missions, again.m.profile.chosen.value]).toEqual(['synced', ['m01'], true]);
  });
  it('un autre onglet suit le changement de compte, mais jamais au milieu d\'une partie', async () => {
    const a = await pc.tab();
    a.m.account.stayLocal();
    a.win('m09');
    const b = await pc.tab();
    a.use();
    await a.m.account.createAccount('Anne', PASS);
    await a.idle();
    expect([b.missions, b.state]).toEqual([['m09'], 'synced']);
    // L'onglet b joue ; l'onglet a ferme la session d'Anne et ouvre celle de Bob.
    b.use();
    b.m.profile.inPlay.value = 'skirmish';
    b.m.store.storeSolo(save('solo-b', 3));
    a.use();
    await a.m.account.logout();
    await a.m.account.createAccount('Bob', PASS);
    await a.idle();
    b.use();
    b.m.store.storeSolo(save('solo-b2', 4)); b.win('m02');
    await b.sync();
    expect(server.accounts.get('bob')!.boxes.skirmish).toEqual({ rev: 0, data: null });
    expect(server.accounts.get('bob')!.boxes.progress.data).not.toContain('m02');
    expect([a.missions, a.m.store.soloSave.value]).toEqual([[], null]);
    b.m.profile.inPlay.value = null;
    await b.idle();
    expect([b.m.profile.profile.value.id, b.missions]).toEqual(['@bob', []]);
    // La partie d'Anne attend Anne.
    await b.m.account.logout();
    await b.m.account.login('Anne', PASS);
    await b.idle();
    expect([b.missions, b.m.store.soloSave.value?.data]).toEqual([['m02', 'm09'], 'partie solo-b2']);
  });
  it('deux onglets du même compte ne s\'écrasent pas', async () => {
    const a = await pc.tab();
    await a.m.account.createAccount('Anne', PASS);
    const b = await pc.tab();
    a.win('m01'); b.win('m02'); a.win('m03');
    expect([a.missions, b.missions]).toEqual([['m01', 'm02', 'm03'], ['m01', 'm02', 'm03']]);
    await a.sync(); await b.sync();
    expect([a.state, b.state, a.m.account.clash.value, b.m.account.clash.value]).toEqual(['synced', 'synced', null, null]);
  });
  it('sans comptes sur le serveur, ou sans réseau : rien ne bloque', async () => {
    server.enabled = false;
    const a = await pc.tab();
    expect([a.m.account.service.value, a.state]).toEqual(['off', 'local']);
    server.offline = true;
    const b = await phone.tab();
    expect([b.m.account.service.value, b.m.profile.chosen.value]).toEqual(['unknown', false]);
    b.win('m01');
    expect(phone.disk.get('royality.campaign.v1')).toContain('m01');
    expect(await b.m.account.login('Anne', PASS)).toMatchObject({ ok: false, error: 'offline' });
    server.offline = false; server.enabled = true;
    b.fire('online');
    await b.idle();
    expect(b.m.account.service.value).toBe('on');
  });
});
