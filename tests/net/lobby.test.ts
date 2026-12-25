import { afterEach, describe, expect, it } from 'vitest';
import type { Mesh } from '../../src/net/mesh.ts';
import type { PeerMsg } from '../../src/net/protocol.ts';
import { pendingResume } from '../../src/net/client.ts';
import { sameHistory, sleep, until, World, type Player } from './harness.ts';

let w: World;
afterEach(async () => { await w.close(); });
const slots = (p: Player): string[] => p.net.lobby.peek()!.slots.map((s) => (s.kind === 'human' ? s.name : s.kind));
const inside = (p: Player): { mesh: Mesh; socket: { send(m: unknown): void } } => p.net as unknown as { mesh: Mesh; socket: { send(m: unknown): void } };
/** Envoie un message quelconque à un pair, comme le ferait un client modifié. */
const forge = (p: Player, to: Player, msg: unknown): void => inside(p).mesh.send(to.net.room.peek()!.me, msg as PeerMsg);

describe('salon', () => {
  it('chacun règle son emplacement, l’hôte règle le reste, tout le monde voit la même chose', async () => {
    w = await World.create();
    const [a, b, c] = await w.lobby(3) as [Player, Player, Player];
    await until('mêmes emplacements', () => slots(b).slice(0, 4).join() === 'Joueur0,Joueur1,Joueur2,open');
    b.net.want({ race: 'elf', team: 3, start: 2 });
    a.net.setSlotKind(3, 'bot', { level: 4, temperament: 'aggressive' });
    a.net.setOptions({ startGold: 3000 });
    await until('réglages visibles', () => {
      const l = c.net.lobby.peek()!;
      return l.slots[1]!.race === 'elf' && l.slots[1]!.start === 2 && l.slots[3]!.bot?.level === 4 && l.options.startGold === 3000;
    });
    // Départ et couleur déjà pris : refusés.
    c.net.want({ start: 2, color: b.net.lobby.peek()!.slots[1]!.color, race: 'dwarf' });
    await until('race seule', () => a.net.lobby.peek()!.slots[2]!.race === 'dwarf');
    expect(a.net.lobby.peek()!.slots[2]!.start).toBe(-1);
    // Un joueur ne touche ni à la carte, ni aux IA.
    c.net.setMap({ kind: 'fixed', id: 'two_fords' }); c.net.setSlotKind(3, 'closed'); c.net.kick(b.net.room.peek()!.me);
    await sleep(100);
    expect(a.net.lobby.peek()!.map).toEqual({ kind: 'fixed', id: 'oasis' });
    expect(slots(a)[1]).toBe('Joueur1');
    a.net.setSlotKind(3, 'open');
    await until('ouvert', () => b.net.lobby.peek()!.slots[3]!.kind === 'open');
    b.net.takeSlot(3);
    await until('déplacé', () => slots(c)[3] === 'Joueur1' && slots(c)[1] === 'open');
    expect(a.net.lobby.peek()).toEqual(c.net.lobby.peek());
  });

  it('fiche publique tenue à jour ; expulsion ; fermeture d’une place occupée', async () => {
    w = await World.create();
    const [a, b, c] = await w.lobby(3, 'public') as [Player, Player, Player];
    const spy = await w.player('Espion');
    await spy.net.connect('Espion');
    spy.net.watchRooms(true);
    await until('liste', () => spy.net.rooms.peek()[0]?.humans === 3);
    a.net.setSlotKind(3, 'bot');
    await until('IA et places', () => spy.net.rooms.peek()[0]?.bots === 1 && spy.net.rooms.peek()[0]?.maxHumans === 3);
    expect(await spy.net.join(a.net.room.peek()!.code)).toBe(false);
    expect(spy.net.error.peek()).toBe('roomFull');
    a.net.kick(b.net.room.peek()!.me);
    await until('expulsé', () => b.net.room.peek() === null);
    expect(b.net.error.peek()).toBe('kicked');
    a.net.setSlotKind(2, 'closed');
    await until('place fermée, joueur sorti', () => c.net.room.peek() === null && slots(a)[2] === 'closed');
    await until('fiche', () => spy.net.rooms.peek()[0]?.humans === 1 && spy.net.rooms.peek()[0]?.maxHumans === 2);
  });

  it('second salon du même hôte : la fiche est de nouveau complète', async () => {
    w = await World.create();
    const [a] = await w.lobby(1, 'public') as [Player];
    a.net.leave();
    await a.net.create('public');
    const spy = await w.player('Espion');
    await spy.net.connect('Espion');
    spy.net.watchRooms(true);
    await until('fiche', () => spy.net.rooms.peek()[0]?.map === 'oasis' && spy.net.rooms.peek()[0]?.maxHumans === 4);
  });

  it('joueur qui s’acharne sur ses réglages : l’hôte n’est pas noyé', async () => {
    w = await World.create();
    const [a, b] = await w.lobby(2, 'public') as [Player, Player];
    let sent = 0;
    const { socket } = inside(a), send = socket.send.bind(socket);
    socket.send = (m) => { sent++; return send(m); };
    for (let i = 0; i < 200; i++) b.net.want({ team: i % 6 });
    b.net.want({ team: 5 });
    await until('dernier réglage retenu', () => a.net.lobby.peek()!.slots[1]!.team === 5 && b.net.lobby.peek()!.slots[1]!.team === 5);
    expect(sent).toBeLessThan(40);
  });

  it('hôte parti : le suivant garde les réglages', async () => {
    w = await World.create();
    const [a, b, c] = await w.lobby(3) as [Player, Player, Player];
    a.net.setOptions({ startGold: 1000, fog: false });
    await until('reçu', () => c.net.lobby.peek()!.options.startGold === 1000);
    a.net.leave();
    await until('b hôte', () => b.net.room.peek()!.isHost && slots(c)[0] === 'open');
    expect(b.net.lobby.peek()!.options).toMatchObject({ startGold: 1000, fog: false });
    b.net.want({ race: 'undead' });
    await until('c suit b', () => c.net.lobby.peek()!.slots[1]!.race === 'undead');
    await until('prêt', () => b.net.lobby.peek()!.slots[2]!.ready);
    expect(b.net.start().ok).toBe(true);
    await until('partie', () => b.turn > 3 && c.turn > 3);
    sameHistory([b, c]);
  });

  it('page de l’hôte rechargée au salon : tout revient', async () => {
    w = await World.create();
    const [a, b] = await w.lobby(2) as [Player, Player];
    a.net.setOptions({ monsters: 'high' });
    a.net.setSlotKind(2, 'bot', { level: 3, temperament: 'economic' });
    await sleep(100);
    // Billet écrit au plus toutes les 3 s : on force comme le ferait le temps.
    (a.net as unknown as { save(f: boolean): void }).save(true);
    a.reload();
    expect(pendingResume(a.stores)).toMatchObject({ inMatch: false, name: 'Joueur0' });
    await a.net.connect('Joueur0');
    await until('salon retrouvé', () => a.net.room.peek()?.isHost === true && a.net.lobby.peek() !== null);
    expect(a.net.lobby.peek()!.options.monsters).toBe('high');
    expect(a.net.lobby.peek()!.slots[2]!.bot?.level).toBe(3);
    expect(slots(a)[1]).toBe('Joueur1');
    a.net.setOptions({ monsters: 'low' });
    await until('b suit toujours', () => b.net.lobby.peek()!.options.monsters === 'low');
  });

  it('chat : libre en privé, phrases seules en public, équipe respectée, bavard limité', async () => {
    w = await World.create();
    const [a, b, c] = await w.lobby(3) as [Player, Player, Player];
    b.net.want({ team: 0 });
    await until('même équipe', () => a.net.lobby.peek()!.slots[1]!.team === 0);
    b.net.say('  Bonjour\u202e\n à tous ', false);
    await until('reçu', () => [a, b, c].every((p) => p.net.chat.peek().length === 1));
    const said = b.net.lobby.peek()!.slots[1]!;
    expect(c.net.chat.peek()[0]).toEqual({ from: 'Joueur1', slot: 1, team: false, text: 'Bonjour à tous', color: said.color, id: 1, mine: false });
    expect(b.net.chat.peek()[0]).toMatchObject({ id: 1, mine: true });
    b.net.say('secret', true);
    await until('équipe', () => a.net.chat.peek().length === 2 && b.net.chat.peek().length === 2);
    await sleep(100);
    expect(c.net.chat.peek()).toHaveLength(1);
    for (let i = 0; i < 30; i++) c.net.say(`spam ${i}`, false);
    await sleep(200);
    expect(a.net.chat.peek().length).toBeLessThan(12);
  });
});

describe('tricheurs', () => {
  it('au salon public : ni texte libre, ni faux hôte, ni usurpation', async () => {
    w = await World.create();
    const [a, b, c] = await w.lobby(3, 'public') as [Player, Player, Player];
    const before = JSON.stringify(a.net.lobby.peek());
    b.net.say('texte libre', false);
    forge(b, a, { t: 'chat', msg: { from: 'Joueur0', slot: 0, text: 'via client modifié', team: false } });
    forge(b, c, { t: 'chat', msg: { from: 'Joueur0', slot: 0, phrase: 3, team: false } });
    forge(b, c, { t: 'lobby', state: { ...a.net.lobby.peek()!, options: { startGold: 9, monsters: 'low', fog: false } } });
    forge(b, c, { t: 'start', matchId: 'faux', config: {}, peers: [] });
    forge(b, a, { t: 'want', patch: { name: 'Admin', color: 99, team: -4, race: 'dragon' } });
    forge(b, a, { t: 'takeSlot', index: 0 });
    forge(b, a, '\u0000'); forge(b, a, { t: '__proto__' }); forge(b, a, [[[]]]);
    inside(b).socket.send({ t: 'relay', to: '*', data: '{{{' });
    inside(b).socket.send({ t: 'relay', to: '*', data: '["x",-1,1e99,null,{},[]]' });
    inside(b).socket.send({ t: 'kick', peer: c.net.room.peek()!.me });
    await sleep(250);
    expect(JSON.stringify(a.net.lobby.peek())).toBe(before);
    expect(JSON.stringify(c.net.lobby.peek())).toBe(before);
    expect([a, c].every((p) => p.net.chat.peek().length === 0 && p.net.match.peek() === null)).toBe(true);
    // Le lien reste utilisable : un message illisible ne bloque pas les suivants.
    b.net.phrase(4, false);
    await until('phrase', () => c.net.chat.peek().length === 1);
    expect(c.net.chat.peek()[0]).toMatchObject({ from: 'Joueur1', slot: 1, team: false, phrase: 4, mine: false });
  });

  it('en partie : impossible de jouer pour un autre, d’ordonner setBot ou de prendre la main', async () => {
    w = await World.create();
    const [a, b, c] = await w.match(3) as [Player, Player, Player];
    const m = a.start!.matchId, id = Date.now() + 5000;
    forge(b, a, { t: 'cmd', id, m, slot: 2, cmd: { t: 'surrender', slot: 2 } });
    forge(b, a, { t: 'cmd', id: id + 1, m, cmd: { t: 'setBot', bot: { level: 0, temperament: 'balanced' } } });
    forge(b, a, { t: 'cmd', id: id + 2, m, cmd: { t: 'build', type: 'human_market', x: 1e12, y: 0 } });
    forge(b, a, { t: 'cmd', id, m, cmd: { t: 'recruit', id: 1 } }); // numéro déjà vu
    forge(b, a, { t: 'cmd', id: id + 3, m: 'autre', cmd: { t: 'recruit', id: 2 } });
    forge(b, c, { t: 'turns', m, turns: [{ n: c.turn + 2, cmds: [{ slot: 2, cmd: { t: 'surrender' } }] }] });
    forge(b, c, { t: 'speed', speed: 3, paused: true, by: 'moi' });
    forge(b, c, { t: 'claim', m, epoch: 99, last: 5 });
    forge(b, a, { t: 'claim', m, epoch: 99, last: 5 });
    forge(b, c, { t: 'snapBegin', turn: 1, bytes: 10, chunks: 1, config: a.start!.config, peers: [...a.matchNet.peers], matchId: m });
    forge(b, c, { t: 'snapChunk', i: 0, data: 'AAAA' });
    await sleep(600);
    // Seule sa propre reddition passe, et sous son propre emplacement.
    expect(a.sim!.state.log.map((l) => l.split(':').slice(1).join(':'))).toEqual(['1:{"t":"surrender"}']);
    expect(c.net.match.peek()!.source.speed.peek()).toBe(1);
    expect(c.matchNet.resyncs).toBe(0);
    expect(a.net.match.peek()!.source.isHost.peek()).toBe(true);
    const t = c.turn;
    await until('la partie continue', () => c.turn > t + 10);
    sameHistory([a, b, c]);
  });

  it('avalanche d’ordres : bornée par l’hôte', async () => {
    w = await World.create();
    const [a, b] = await w.match(2) as [Player, Player];
    for (let i = 0; i < 1000; i++) b.net.match.peek()!.source.submit({ t: 'recruit', id: i });
    await sleep(800);
    expect(a.sim!.state.log.length).toBeGreaterThan(50);
    expect(a.sim!.state.log.length).toBeLessThan(120);
    sameHistory([a, b]);
  });
});
