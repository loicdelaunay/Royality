/** Synchronisation : plusieurs appareils, coupures, conflits, reprises. Le serveur est faux, tout le reste est vrai. */
import { beforeEach, describe, expect, it } from 'vitest';
import { decodeShared } from '../../src/account/shared.ts';
import { ACCOUNT_LIMITS } from '../../src/net/accountApi.ts';
import { Clock, Device, FakeServer, game, settle } from './fake.ts';

let clock: Clock, server: FakeServer, pc: Device, phone: Device;
beforeEach(() => {
  clock = new Clock();
  server = new FakeServer();
  pc = new Device(server, clock);
  phone = new Device(server, clock);
});
const cloud = (): string[] => Object.keys(decodeShared(server.boxes.progress.data).shared.campaign.missions);

describe('progression', () => {
  it('passe d\'un appareil à l\'autre, et se fusionne quand les deux ont avancé', async () => {
    await pc.go(); await phone.go();
    pc.win('m01', 900, ['quick']);
    phone.win('m01', 700, ['no_loss']);
    phone.win('m02');
    await clock.run(5000);
    expect(cloud()).toEqual(['m01', 'm02']);
    await pc.sync.flush(true); await phone.sync.flush(true);
    for (const d of [pc, phone]) {
      expect(d.shared.campaign.missions.m01!.normal).toEqual({ best: 700, bonus: ['no_loss', 'quick'] });
      expect(d.missions).toEqual(['m01', 'm02']);
      expect([d.dirty, d.sync.state.value]).toEqual([false, 'synced']);
    }
  });
  it('regroupe les envois', async () => {
    await pc.go();
    const before = server.puts('progress');
    for (const m of ['m01', 'm02', 'm03']) { pc.win(m); await clock.run(200); }
    await clock.run(5000);
    expect(server.puts('progress') - before).toBe(1);
  });
  it('un changement pendant l\'envoi part ensuite', async () => {
    await pc.go();
    pc.win('m01');
    server.before = () => { server.before = null; pc.win('m02'); };
    await clock.run(10_000);
    expect(cloud()).toEqual(['m01', 'm02']);
    expect(pc.dirty).toBe(false);
  });
  it('un appareil neuf reçoit tout, un compte neuf aussi', async () => {
    pc.win('m01', 1000, [], false);
    await pc.go();
    expect(cloud()).toEqual(['m01']);
    await phone.go();
    expect(phone.missions).toEqual(['m01']);
    expect(server.puts('progress')).toBe(1);
  });
  it('écrit au milieu de la nôtre : 409, fusion, nouvel essai', async () => {
    await pc.go(); await phone.go();
    phone.win('m05', 1000, [], false);
    server.before = (b) => { if (b === 'progress') { server.before = null; void phone.sync.flush(); } };
    pc.win('m02');
    await clock.run(20_000);
    await phone.sync.flush(true);
    expect(cloud()).toEqual(['m02', 'm05']);
    expect([pc.missions, phone.missions]).toEqual([['m02', 'm05'], ['m02', 'm05']]);
  });
  it('le nom choisi en dernier gagne partout', async () => {
    await pc.go(); await phone.go();
    pc.shared = { ...pc.shared, name: { value: 'Reine Anne', at: 5 } };
    pc.win('m01');
    await clock.run(3000);
    await phone.sync.flush(true);
    expect(phone.shared.name.value).toBe('Reine Anne');
  });
});

describe('pannes', () => {
  it('hors ligne : on joue, l\'attente s\'allonge, tout repart au retour du réseau', async () => {
    await pc.go();
    server.offline = true;
    pc.win('m01');
    await clock.run(600_000);
    const tries = server.log.length;
    expect(tries).toBeLessThan(18);
    expect([pc.sync.state.value, pc.dirty]).toEqual(['offline', true]);
    server.offline = false;
    pc.sync.wake();
    await settle();
    expect([pc.sync.state.value, cloud()]).toEqual(['synced', ['m01']]);
  });
  it('page fermée hors ligne : le lendemain, rien ne manque', async () => {
    await pc.go();
    server.offline = true;
    pc.win('m01'); pc.store('skirmish', game('solo-a', 4));
    await clock.run(10_000);
    server.offline = false;
    phone.win('m02', 1000, [], false);
    await phone.go();
    await pc.reload();
    await clock.run(40_000);
    expect(cloud()).toEqual(['m01', 'm02']);
    expect(server.save('skirmish')?.data).toBe('solo-a@4');
  });
  it('session expirée : on garde tout, on n\'insiste pas, et la reconnexion envoie le reste', async () => {
    await pc.go();
    server.account = null;
    pc.win('m01');
    await clock.run(3000);
    expect(pc.sync.state.value).toBe('expired');
    const n = server.log.length;
    pc.win('m02'); pc.sync.wake(0);
    await clock.run(600_000);
    expect(server.log.length).toBe(n);
    expect(pc.missions).toEqual(['m01', 'm02']);
    server.account = 'Anne';
    await pc.reload();
    expect(cloud()).toEqual(['m01', 'm02']);
  });
  it('n\'envoie jamais rien avec la session d\'un autre', async () => {
    server.account = 'Bob';
    pc.win('m01', 1000, [], false);
    await pc.go();
    expect(pc.sync.state.value).toBe('expired');
    expect(server.puts('progress')).toBe(0);
    // Un autre onglet a changé de compte pendant que celui-ci restait ouvert.
    server.account = 'Anne';
    await phone.go();
    const n = server.log.length;
    phone.mine = false;
    phone.win('m02');
    await clock.run(60_000);
    expect(server.log.length).toBe(n);
  });
  it('429 : attend le temps demandé, même si le réseau « revient »', async () => {
    await pc.go();
    pc.win('m01');
    server.faults = [{ error: 'slowDown', retry: 90 }];
    await clock.run(3000);
    const n = server.log.length;
    pc.sync.wake(0); void pc.sync.flush(true);
    await clock.run(80_000);
    expect(server.log.length).toBe(n);
    await clock.run(20_000);
    expect(cloud()).toEqual(['m01']);
  });
  it('erreur du serveur : réessaie', async () => {
    server.faults = [{ error: 'server' }, { error: 'full' }, { error: 'disabled' }];
    pc.win('m01', 1000, [], false);
    await pc.go();
    expect(pc.sync.state.value).toBe('offline');
    await clock.run(60_000);
    expect([pc.sync.state.value, pc.sync.why.value, cloud()]).toEqual(['synced', null, ['m01']]);
  });
  it('arrêtée, elle n\'écrit plus rien, même pour une réponse en route', async () => {
    phone.win('m03', 1000, [], false);
    await phone.go();
    const going = pc.sync.start();
    pc.sync.stop();
    await going;
    expect(pc.missions).toEqual([]);
  });
  it('un contenu refusé n\'est pas renvoyé en boucle', async () => {
    await pc.go();
    pc.store('skirmish', { ...game('solo-gros', 30), data: 'x'.repeat(ACCOUNT_LIMITS.saveBytes) });
    pc.win('m01');
    await clock.run(120_000);
    expect(server.puts('skirmish')).toBe(0);
    expect([...pc.sync.stays.value]).toEqual([['skirmish', 'big']]);
    expect([pc.sync.state.value, cloud()]).toEqual(['synced', ['m01']]);
    pc.store('skirmish', game('solo-petit', 1));
    await clock.run(40_000);
    expect([server.save('skirmish')?.data, pc.sync.stays.value.size]).toEqual(['solo-petit@1', 0]);
  });
});

describe('serveur sans place', () => {
  const FULL = { error: 'full' } as const;
  it('la partie reste sur l\'appareil, le reste est dit synchronisé, et elle repart quand elle change', async () => {
    await pc.go();
    pc.win('m01');
    await clock.run(5000);
    server.faults = [FULL];
    pc.store('skirmish', game('solo-a', 5));
    await clock.run(120_000);
    expect(server.puts('skirmish')).toBe(1);
    expect([pc.sync.state.value, [...pc.sync.stays.value], pc.dirty]).toEqual(['synced', [['skirmish', 'full']], true]);
    pc.store('skirmish', game('solo-a', 6));
    await clock.run(40_000);
    expect([server.save('skirmish')?.data, pc.sync.stays.value.size, pc.dirty]).toEqual(['solo-a@6', 0, false]);
  });
  it('« Synchroniser » retente tout de suite', async () => {
    await pc.go();
    server.faults = [FULL];
    pc.store('skirmish', game('solo-a', 5));
    await clock.run(3000);
    await pc.sync.flush(true);
    expect([server.save('skirmish')?.data, pc.sync.stays.value.size]).toEqual(['solo-a@5', 0]);
  });
  it('la progression refusée, elle, est annoncée et réessayée', async () => {
    await pc.go();
    server.faults = [FULL];
    pc.win('m01');
    await clock.run(2000);
    expect([pc.sync.state.value, pc.sync.why.value]).toEqual(['offline', 'full']);
    await clock.run(60_000);
    expect([pc.sync.state.value, cloud()]).toEqual(['synced', ['m01']]);
  });
});

describe('partie en cours', () => {
  it('au plus un envoi toutes les 30 s, plus un à la sortie', async () => {
    await pc.go();
    pc.playing = 'skirmish';
    for (let i = 1; i <= 24; i++) { pc.store('skirmish', game('solo-a', i)); await clock.run(5000); }
    expect(server.puts('skirmish')).toBeLessThanOrEqual(5);
    expect(server.puts('skirmish')).toBeGreaterThanOrEqual(4);
    pc.store('skirmish', game('solo-a', 25));
    pc.playing = null;
    await pc.sync.flush(true);
    await settle();
    expect(server.save('skirmish')?.data).toBe('solo-a@25');
  });
  it('se reprend sur un autre appareil', async () => {
    await pc.go();
    pc.store('campaign', game('m03-x', 12, { mission: 'm03' }));
    await clock.run(2000);
    await phone.go();
    expect(phone.saves.campaign?.info).toMatchObject({ mission: 'm03', minutes: 12 });
    phone.store('campaign', game('m03-x', 15, { mission: 'm03' }));
    await phone.sync.flush();
    // Le PC n'y a pas touché : il suit, sans rien demander.
    await pc.sync.flush(true);
    expect([pc.saves.campaign?.data, pc.sync.clash.value]).toEqual(['m03-x@15', null]);
  });
  it('la page se ferme : tout part dans l\'instant', async () => {
    await pc.go();
    pc.win('m01'); pc.store('skirmish', game('solo-a', 1));
    pc.sync.leave();
    // La progression est déjà en route, avant toute attente.
    expect(server.log.at(-1)).toBe('leave progress');
    await settle();
    expect(server.save('skirmish')?.data).toBe('solo-a@1');
    expect(pc.dirty).toBe(false);
  });
  it('envoi abouti dont la réponse s\'est perdue : aucune question', async () => {
    await pc.go();
    pc.store('skirmish', game('solo-a', 1));
    server.boxes.skirmish = { rev: 1, data: `zip:${JSON.stringify(pc.saves.skirmish)}` };
    await pc.reload();
    expect([pc.sync.clash.value, pc.dirty, pc.sync.state.value]).toEqual([null, false, 'synced']);
  });

  describe('avancée des deux côtés', () => {
    beforeEach(async () => {
      await pc.go();
      pc.store('skirmish', game('solo-a', 5));
      await clock.run(2000);
      await phone.go();
      phone.store('skirmish', game('solo-a', 9));
      await phone.sync.flush();
      pc.store('skirmish', game('solo-b', 7));
      await pc.sync.flush();
      await settle();
    });
    it('demande laquelle garder, et n\'écrase rien en attendant', async () => {
      expect(pc.sync.clash.value).toMatchObject({ kind: 'skirmish', mine: { data: 'solo-b@7' }, theirs: { data: 'solo-a@9' } });
      expect(pc.sync.state.value).toBe('choice');
      await clock.run(300_000);
      expect([server.save('skirmish')?.data, pc.saves.skirmish?.data]).toEqual(['solo-a@9', 'solo-b@7']);
    });
    it('celle de l\'appareil', async () => {
      pc.sync.answer('mine');
      await settle();
      await phone.sync.flush(true);
      expect([server.save('skirmish')?.data, phone.saves.skirmish?.data, phone.sync.clash.value, pc.sync.state.value]).toEqual(['solo-b@7', 'solo-b@7', null, 'synced']);
    });
    it('celle du compte', async () => {
      pc.sync.answer('theirs');
      await settle();
      expect([pc.saves.skirmish?.data, server.save('skirmish')?.data, pc.dirty, pc.sync.state.value]).toEqual(['solo-a@9', 'solo-a@9', false, 'synced']);
    });
    it('sans réponse, la question revient au prochain lancement', async () => {
      await pc.reload();
      expect(pc.sync.clash.value?.theirs.data).toBe('solo-a@9');
    });
    it('tranchée ailleurs, elle disparaît', async () => {
      phone.clear('skirmish');
      await phone.sync.flush();
      await pc.sync.flush(true);
      expect(pc.sync.clash.value).toBeNull();
      await settle();
      expect(server.save('skirmish')?.data).toBe('solo-b@7');
    });
  });

  it('n\'échange jamais la partie ouverte sous les pieds du joueur', async () => {
    await pc.go();
    pc.playing = 'skirmish';
    pc.store('skirmish', game('solo-a', 1));
    await clock.run(2000);
    await phone.go();
    phone.clear('skirmish');
    phone.store('skirmish', game('solo-z', 3));
    await phone.sync.flush();
    pc.store('skirmish', game('solo-c', 2));
    await clock.run(100_000);
    expect([pc.saves.skirmish?.data, pc.sync.clash.value, server.save('skirmish')?.data]).toEqual(['solo-c@2', null, 'solo-z@3']);
    pc.playing = null;
    await pc.sync.flush(true);
    expect(pc.sync.clash.value).toMatchObject({ mine: { data: 'solo-c@2' }, theirs: { data: 'solo-z@3' } });
  });
});

describe('partie finie', () => {
  it('vide le rangement partout', async () => {
    await pc.go();
    pc.store('skirmish', game('solo-a', 5));
    await clock.run(2000);
    await phone.go();
    pc.clear('skirmish');
    await clock.run(3000);
    expect(server.boxes.skirmish.data).toBeNull();
    await phone.sync.flush(true);
    expect([phone.saves.skirmish, phone.dirty]).toEqual([null, false]);
  });
  it('un appareil resté en pause ne ressuscite pas une vieille partie', async () => {
    await pc.go();
    pc.playing = 'skirmish';
    pc.store('skirmish', game('solo-a', 5));
    await clock.run(2000);
    await phone.go();
    phone.store('skirmish', game('solo-a', 8));
    await phone.sync.flush();
    phone.clear('skirmish');
    await phone.sync.flush();
    // Le PC a enregistré une dernière fois, un peu avant la fin.
    for (let i = 6; i < 8; i++) { pc.store('skirmish', game('solo-a', i)); await clock.run(30_000); }
    expect(server.boxes.skirmish.data).toBeNull();
    pc.playing = null;
    await pc.sync.flush(true);
    await clock.run(60_000);
    expect([server.boxes.skirmish.data, pc.saves.skirmish, pc.sync.clash.value, pc.sync.state.value]).toEqual([null, null, null, 'synced']);
  });
  it('ni après des jours hors ligne, même si une autre partie a pris la place', async () => {
    await pc.go();
    pc.store('skirmish', game('solo-a', 5));
    await clock.run(2000);
    await phone.go();
    server.offline = true;
    pc.store('skirmish', game('solo-a', 6));
    await clock.run(5000);
    server.offline = false;
    phone.store('skirmish', game('solo-a', 7));
    phone.clear('skirmish');
    phone.store('skirmish', game('solo-n', 1));
    await phone.sync.flush();
    await clock.run(3 * 86_400_000);
    await pc.reload();
    expect([pc.saves.skirmish?.data, pc.sync.clash.value]).toEqual(['solo-n@1', null]);
  });
  it('jouée après la fin, ou plus loin : la suite reste, ici et dans le compte', async () => {
    await pc.go();
    pc.playing = 'skirmish';
    pc.store('skirmish', game('solo-a', 5));
    await clock.run(2000);
    await phone.go();
    phone.clear('skirmish');
    await phone.sync.flush();
    for (let i = 6; i < 12; i++) { pc.store('skirmish', game('solo-a', i)); await clock.run(30_000); }
    pc.playing = null;
    await pc.sync.flush(true);
    await clock.run(60_000);
    expect([server.save('skirmish')?.data, pc.saves.skirmish?.data, pc.sync.clash.value, pc.sync.state.value]).toEqual(['solo-a@11', 'solo-a@11', null, 'synced']);
  });
  it('seulement remplacée : ses copies plus récentes ne sont pas écartées', async () => {
    await pc.go();
    pc.store('skirmish', game('solo-a', 5));
    await clock.run(2000);
    await phone.go();
    phone.store('skirmish', game('solo-a', 9));
    await phone.sync.flush();
    server.offline = true;
    pc.clear('skirmish', { at: 5, min: 5 });
    pc.store('skirmish', game('solo-n', 1));
    await clock.run(5000);
    server.offline = false;
    await pc.sync.flush(true);
    expect(pc.sync.clash.value).toMatchObject({ mine: { data: 'solo-n@1' }, theirs: { data: 'solo-a@9' } });
  });
  it('finie ici, un peu moins avancée ailleurs : elle disparaît là-bas aussi', async () => {
    await pc.go(); await phone.go();
    pc.store('campaign', game('m02-x', 3, { mission: 'm02' }));
    await clock.run(2000);
    await phone.sync.flush(true);
    phone.playing = 'campaign';
    pc.store('campaign', game('m02-x', 6, { mission: 'm02' }));
    await pc.sync.flush();
    phone.store('campaign', game('m02-x', 7, { mission: 'm02' }));
    phone.win('m02');
    phone.clear('campaign');
    phone.playing = null;
    await phone.sync.flush(true);
    await clock.run(5000);
    expect(server.boxes.campaign.data).toBeNull();
    await pc.sync.flush(true);
    expect([pc.saves.campaign, pc.missions]).toEqual([null, ['m02']]);
  });
  it('une autre partie, elle, est accueillie', async () => {
    await pc.go();
    pc.store('skirmish', game('solo-a', 5));
    await clock.run(2000);
    await phone.go();
    pc.clear('skirmish');
    phone.clear('skirmish');
    phone.store('skirmish', game('solo-b', 1));
    await phone.sync.flush();
    await clock.run(5000);
    expect([pc.saves.skirmish?.data, server.save('skirmish')?.data]).toEqual(['solo-b@1', 'solo-b@1']);
  });
});

describe('appareils limités', () => {
  it('sans compression : la progression voyage, les parties restent où elles sont', async () => {
    const old = new Device(server, clock, false);
    await pc.go();
    pc.store('skirmish', game('solo-a', 5));
    await clock.run(2000);
    old.store('campaign', game('m01-x', 5, { mission: 'm01' }));
    old.win('m01', 1000, [], false);
    await old.go();
    await clock.run(200_000);
    expect([old.saves.skirmish, old.sync.state.value, cloud()]).toEqual([null, 'synced', ['m01']]);
    expect(server.save('campaign')).toBeNull();
    expect(server.save('skirmish')?.data).toBe('solo-a@5');
    expect(server.log.length).toBeLessThan(12);
  });
  it('contenu abîmé sur le serveur : ignoré, puis remplacé par la première vraie partie', async () => {
    server.boxes.skirmish = { rev: 4, data: 'zip:{"data":3}' };
    server.boxes.campaign = { rev: 2, data: 'pas du gzip' };
    await pc.go();
    expect([pc.saves.skirmish, pc.sync.state.value]).toEqual([null, 'synced']);
    pc.store('skirmish', game('solo-a', 1));
    await clock.run(3000);
    expect(server.save('skirmish')?.data).toBe('solo-a@1');
  });
});
