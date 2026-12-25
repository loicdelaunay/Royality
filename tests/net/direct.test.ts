import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FAST, sameHistory, sleep, testServer, until, World, type Player } from './harness.ts';
import { breakChannels, installFakeRtc, network } from './fakertc.ts';

let w: World, undo: () => void;
beforeEach(() => { undo = installFakeRtc(); });
afterEach(async () => { await w.close(); undo(); });

const links = (p: Player): string[] => Object.values(p.net.room.peek()?.links ?? {}).map((l) => l.link);
const build = (p: Player, x: number): void => p.net.match.peek()!.source.submit({ t: 'build', type: 'human_market', x, y: 1 });
async function start(n: number, visibility: 'private' | 'public' = 'private'): Promise<Player[]> {
  // webrtc est coupé par défaut dans le harnais ; on le rétablit ici.
  const player = w.player.bind(w);
  w.player = (name, t = FAST) => player(name, t, { webrtc: true });
  return w.match(n, visibility);
}

describe('liens directs (WebRTC simulé)', () => {
  it('relais d’abord, direct ensuite, et les tours ne passent plus par le serveur', async () => {
    w = await World.create();
    const ps = await start(3);
    await until('tout en direct', () => ps.every((p) => links(p).every((l) => l === 'direct')));
    expect(ps[1]!.net.match.peek()!.source.net.peek()).toBe('direct');
    let relayed = 0;
    const hub = w.app.hub as unknown as { relay: (...a: unknown[]) => void };
    const orig = hub.relay.bind(hub);
    hub.relay = (...a) => { relayed++; orig(...a); };
    const t = ps[2]!.turn;
    await until('vingt tours', () => ps.every((p) => p.turn > t + 20));
    expect(relayed).toBe(0);
    sameHistory(ps);
  });

  it('salon public : aucun lien direct, jamais', async () => {
    w = await World.create();
    const ps = await start(2, 'public');
    await sleep(500);
    expect(links(ps[0]!)).toEqual(['relay']);
    expect(ps[1]!.net.match.peek()!.source.net.peek()).toBe('relay');
  });

  for (const silent of [false, true]) {
    it(`canal ${silent ? 'muet' : 'coupé'} : retour au relais sans rien perdre, puis de nouveau direct`, async () => {
      w = await World.create();
      const ps = await start(3);
      await until('direct', () => ps.every((p) => links(p).every((l) => l === 'direct')));
      for (let k = 0; k < 45; k++) {
        for (const p of ps) build(p, k);
        // La seconde panne tombe après la reconnexion directe (cas franc), ou s'ajoute à la première (cas muet).
        if (k === 8 || k === 35) breakChannels(silent);
        await sleep(40);
      }
      // Un canal muet n'est déclaré mort qu'après 7 s sans rien entendre.
      await until('ordres tous joués', () => ps.every((p) => p.sim!.state.log.filter((l) => l.includes('build')).length === 135), 12_000);
      sameHistory(ps);
      await until('direct à nouveau', () => ps.every((p) => links(p).every((l) => l === 'direct')), 12_000);
      expect(ps.every((p) => p.matchNet.resyncs === 0)).toBe(true);
    }, 40_000);
  }

  it('NAT infranchissable : la partie reste au relais', async () => {
    network.blocked = true;
    w = await World.create();
    const ps = await start(2);
    await until('jouable', () => ps.every((p) => p.turn > 10));
    expect(links(ps[0]!)[0]).not.toBe('direct');
    sameHistory(ps);
  });

  it('serveur éteint : la partie continue en direct ; hôte perdu, le plus petit emplacement reprend', async () => {
    w = await World.create();
    const [a, b, c] = await start(3) as [Player, Player, Player];
    await until('direct', () => [a, b, c].every((p) => links(p).every((l) => l === 'direct')));
    const port = w.app.port;
    await w.app.close();
    const t = b.turn;
    await until('toujours en jeu', () => [a, b, c].every((p) => p.turn > t + 20));
    a.kill();
    await until('b reprend', () => b.net.match.peek()!.source.isHost.peek(), 9000);
    build(c, 5);
    await until('la suite', () => c.sim!.state.log.some((l) => l.includes('"x":5')) && b.bot(0) !== null);
    expect(c.net.match.peek()!.source.isHost.peek()).toBe(false);
    sameHistory([b, c]);
    // Le serveur revient sans aucune mémoire du salon : la partie ne doit pas s'en apercevoir.
    w.app = await testServer({}, { port });
    await until('reconnectés', () => b.net.status.peek() === 'online' && c.net.status.peek() === 'online');
    const t2 = b.turn;
    await until('encore la suite', () => [b, c].every((p) => p.turn > t2 + 20));
    expect(b.net.room.peek()).not.toBeNull();
    sameHistory([b, c]);
  }, 30_000);

  it('serveur coupé pour l’hôte seul, liens directs intacts : l’hôte désigné par le serveur prend la main proprement', async () => {
    w = await World.create();
    const ps = await start(3) as [Player, Player, Player];
    const [a, b, c] = ps;
    await until('direct', () => ps.every((p) => links(p).every((l) => l === 'direct')));
    a.line.cut(true);
    await until('b hôte', () => b.net.match.peek()!.source.isHost.peek());
    await until('a s’efface', () => !a.net.match.peek()!.source.isHost.peek());
    a.line.up();
    a.hashes.clear();
    const t = b.turn;
    await until('suite commune', () => ps.every((p) => p.turn > t + 15));
    sameHistory(ps);
    expect([b, c].every((p) => p.matchNet.resyncs === 0)).toBe(true);
  });
});
