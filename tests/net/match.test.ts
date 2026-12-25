import { afterEach, describe, expect, it, vi } from 'vitest';
import { pack } from '../../src/net/snapshot.ts';
import { FakeSim, sameHistory, sleep, until, World, type Player } from './harness.ts';

let w: World;
afterEach(async () => { await w.close(); });

const build = (p: Player, x: number): void => p.net.match.peek()!.source.submit({ t: 'build', type: 'human_market', x, y: x + 1 });

describe('partie en réseau par le relais', () => {
  for (const n of [2, 4, 6]) {
    it(`${n} joueurs : mêmes empreintes malgré la gigue`, async () => {
      w = await World.create();
      const ps = await w.match(n, n === 4 ? 'public' : 'private');
      ps.forEach((p, i) => { p.line.jitter = [5, 15 + i * 25]; });
      for (let k = 0; k < 20; k++) { for (const p of ps) build(p, k); await sleep(30); }
      const goal = ps[0]!.turn + 20;
      await until('tous au même point', () => ps.every((p) => p.turn >= goal));
      expect(sameHistory(ps)).toBeGreaterThan(goal * (n - 1) * 0.8);
      // Aucun ordre perdu, aucun doublé, chacun signé du bon emplacement.
      for (const p of ps) for (const q of ps) expect(p.sim!.state.log.filter((l) => l.split(':')[1] === String(q.slot))).toHaveLength(20);
      expect(ps.every((p) => p.matchNet.resyncs === 0)).toBe(true);
    });
  }

  it('coupures brèves : ni ordre perdu, ni doublon, ni instantané', async () => {
    w = await World.create();
    const ps = await w.match(3);
    for (let k = 0; k < 30; k++) {
      for (const p of ps) build(p, k);
      if (k % 6 === 2) ps[1]!.line.cut();
      if (k % 10 === 7) ps[2]!.line.cut();
      await sleep(40);
    }
    await until('ordres tous joués', () => ps.every((p) => p.sim!.state.log.length === 90));
    sameHistory(ps);
    for (const p of ps) expect(new Set(p.sim!.state.log.map((l) => l.split(':').slice(1).join())).size).toBe(90);
    expect(ps.every((p) => p.matchNet.resyncs === 0)).toBe(true);
  });

  it('absence : pause automatique, relais par l’IA, puis retour du joueur', async () => {
    w = await World.create();
    const [a, b] = await w.match(2) as [Player, Player];
    b.line.freeze();
    await until('pause automatique', () => a.net.match.peek()!.source.paused.peek());
    expect(a.net.match.peek()!.source.waitingFor!.peek()).toEqual(['Joueur1']);
    expect(a.net.match.peek()!.source.net.peek()).toBe('waiting');
    await until('IA aux commandes', () => a.bot(1) !== null);
    expect(a.net.match.peek()!.source.paused.peek()).toBe(false);
    expect(a.bot(1)).toEqual({ level: 2, temperament: 'balanced' });
    const t = a.turn;
    await until('la partie continue', () => a.turn > t + 10);
    b.line.cut(); b.line.up();
    await until('joueur revenu', () => a.bot(1) === null && b.bot(1) === null && b.turn >= a.turn - 5);
    build(b, 7);
    await until('ses ordres passent', () => a.sim!.state.log.some((l) => l.includes(':1:{"t":"build"')));
    sameHistory([a, b]);
  });

  it('page rechargée en pleine partie : reprise par instantané', async () => {
    w = await World.create();
    const [a, b, c] = await w.match(3) as [Player, Player, Player];
    build(b, 3);
    await sleep(200);
    b.reload();
    expect(await b.net.connect('Joueur1')).toBe(true);
    await until('partie retrouvée', () => b.start !== null && b.turn > 5);
    expect(b.start!.snapshot).not.toBeNull();
    expect(b.slot).toBe(1);
    build(b, 9);
    await until('ordre pris en compte', () => a.sim!.state.log.some((l) => l.includes('"x":9')));
    await until('b à jour', () => b.turn >= c.turn - 3);
    sameHistory([a, b, c]);
  });

  it('désynchronisation : l’hôte renvoie un état sain', async () => {
    w = await World.create();
    const [a, b] = await w.match(2) as [Player, Player];
    b.sim!.state.h ^= 1;
    await until('instantané reçu', () => b.snapshots === 1);
    b.hashes.clear();
    const t = a.turn;
    await until('suite commune', () => b.turn > t + 10);
    expect(sameHistory([a, b])).toBeGreaterThan(5);
    await sleep(500);
    expect(b.snapshots).toBe(1);
  });

  it('hôte qui pousse des états piégés : la partie continue, puis un autre joueur fournit un état sain', async () => {
    w = await World.create();
    const [a, b, c] = await w.match(3) as [Player, Player, Player];
    const quiet = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    b.start!.source.onResync((json) => { if (json.includes('piège')) throw new Error('inutilisable'); b.sim = FakeSim.restore(json); b.snapshots++; });
    const push = async (turn: number, json: string): Promise<void> => {
      const { bytes, chunks } = await pack(json), n = b.matchNet;
      n.receive(a.matchNet.me, { t: 'snapBegin', turn, bytes, chunks: chunks.length, config: n.config, peers: [...n.peers], matchId: n.matchId });
      chunks.forEach((data, i) => n.receive(a.matchNet.me, { t: 'snapChunk', i, data }));
    };
    const serve = vi.spyOn(c.matchNet, 'receive');
    await push(b.turn + 500, a.sim!.snapshot());
    await push(b.turn, JSON.stringify({ ...b.sim!.state, x: 'piège' }));
    await until('c sollicité', () => serve.mock.calls.some(([, m]) => m.t === 'rejoin'));
    await until('état sain reçu', () => b.snapshots === 1);
    const t = a.turn;
    await until('suite commune', () => b.turn > t + 10);
    sameHistory([a, b, c]);
    expect(b.matchNet.resyncs).toBe(1);
    quiet.mockRestore();
  });

  it('onglet caché : l’IA joue, puis rend la main', async () => {
    w = await World.create();
    const [a, b] = await w.match(2) as [Player, Player];
    b.hidden = true;
    await until('IA', () => a.bot(1) !== null);
    b.hidden = false;
    await until('main rendue', () => a.bot(1) === null);
    sameHistory([a, b]);
  });

  it('hôte à l’onglet caché : il continue de cadencer pour les autres', async () => {
    w = await World.create();
    const [a, b, c] = await w.match(3) as [Player, Player, Player];
    a.hidden = true;
    await until('IA pour l’hôte', () => b.bot(0) !== null);
    const t = b.turn;
    await until('les autres avancent', () => b.turn > t + 20 && c.turn > t + 20);
    expect(a.net.match.peek()!.source.isHost.peek()).toBe(true);
    a.hidden = false;
    await until('l’hôte rattrape et reprend', () => b.bot(0) === null && a.turn >= b.turn - 5);
    sameHistory([a, b, c]);
  });

  it('pause et vitesse : l’hôte décide, un joueur demande', async () => {
    w = await World.create();
    const [a, b] = await w.match(2) as [Player, Player];
    const sa = a.net.match.peek()!.source, sb = b.net.match.peek()!.source;
    sb.setSpeed(3);
    await sleep(150);
    expect([sa.speed.peek(), sb.speed.peek()]).toEqual([1, 1]);
    sa.setSpeed(2);
    await until('vitesse 2', () => sb.speed.peek() === 2);
    sb.setPaused(true);
    await until('pause', () => sa.paused.peek() && sb.paused.peek());
    expect(sa.pausedBy!.peek()).toBe('Joueur1');
    await until('file vidée', () => a.turn === b.turn);
    const t = a.turn;
    await sleep(300);
    expect(a.turn).toBe(t);
    sa.setPaused(false);
    await until('reprise', () => b.turn > t + 3);
    sameHistory([a, b]);
  });
});

describe('changement d’hôte', () => {
  it('hôte coupé : un autre reprend, puis l’ancien revient en joueur', async () => {
    w = await World.create();
    const ps = await w.match(4);
    const [a, b, c, d] = ps as [Player, Player, Player, Player];
    for (const p of ps) build(p, 1);
    a.line.cut(true);
    // Ordre émis pendant la vacance : il ne doit pas se perdre.
    await sleep(100);
    build(c, 42);
    await until('nouvel hôte', () => b.net.match.peek()!.source.isHost.peek());
    await until('ordre de la vacance joué', () => [b, c, d].every((p) => p.sim!.state.log.some((l) => l.includes('"x":42'))));
    await until('IA pour l’ancien hôte', () => b.bot(0) !== null);
    sameHistory([b, c, d]);
    expect(b.sim!.state.log.filter((l) => l.includes('"x":42'))).toHaveLength(1);
    a.line.up();
    await until('ancien hôte revenu', () => !a.net.match.peek()!.source.isHost.peek() && b.bot(0) === null && a.turn >= b.turn - 5);
    const t = a.turn;
    a.hashes.clear();
    await until('suite commune', () => a.turn > t + 10);
    expect(sameHistory(ps)).toBeGreaterThan(20);
  });

  it('hôte qui quitte : relève immédiate, IA pour lui', async () => {
    w = await World.create();
    const [a, b, c] = await w.match(3) as [Player, Player, Player];
    a.net.endMatch();
    expect(a.net.room.peek()).toBeNull();
    await until('relève', () => b.net.match.peek()!.source.isHost.peek() && b.bot(0) !== null);
    const t = b.turn;
    await until('suite', () => c.turn > t + 10);
    sameHistory([b, c]);
  });

  it('deux hôtes perdus de suite', async () => {
    w = await World.create();
    const [a, b, c, d] = await w.match(4) as [Player, Player, Player, Player];
    a.line.cut(true);
    await until('b hôte', () => b.net.match.peek()!.source.isHost.peek());
    await sleep(300);
    b.line.cut(true);
    await until('c hôte', () => c.net.match.peek()!.source.isHost.peek());
    await until('IA pour les deux', () => d.bot(0) !== null && d.bot(1) !== null);
    a.line.up(); b.line.up();
    await until('tous revenus', () => c.bot(0) === null && c.bot(1) === null && [a, b].every((p) => p.turn >= c.turn - 5));
    for (const p of [a, b]) p.hashes.clear();
    const t = d.turn;
    await until('suite', () => [a, b, c, d].every((p) => p.turn > t + 10));
    sameHistory([a, b, c, d]);
  });

  it('page de l’hôte rechargée en pleine partie', async () => {
    w = await World.create();
    const [a, b, c] = await w.match(3) as [Player, Player, Player];
    a.reload();
    await a.net.connect('Joueur0');
    await until('l’hôte retrouve la partie', () => a.start !== null && a.turn >= b.turn - 5 && a.turn > 5, 10_000);
    const t = b.turn;
    await until('suite', () => [a, b, c].every((p) => p.turn > t + 10));
    sameHistory([a, b, c]);
  });

  it('serveur redémarré sans lien direct : chacun finit contre l’IA', async () => {
    w = await World.create();
    const [a, b] = await w.match(2) as [Player, Player];
    const port = w.app.port;
    await w.app.close();
    const { testServer } = await import('./harness.ts');
    w.app = await testServer({}, { port });
    await until('chacun continue seul', () => a.bot(1) !== null && b.bot(0) !== null, 8000);
    expect(b.net.match.peek()!.source.isHost.peek()).toBe(true);
  });
});

describe('isolement', () => {
  it('coupé longtemps de tout : la partie continue contre l’IA, puis rejoint la vraie au retour du réseau', async () => {
    w = await World.create();
    const [a, b, c] = await w.match(3) as [Player, Player, Player];
    b.line.cut(true);
    await until('annoncé', () => b.net.match.peek()!.source.net.peek() === 'reconnecting');
    const t = b.turn;
    await sleep(2500);
    expect(b.turn).toBeLessThan(t + 5);
    await until('seul contre l’IA', () => b.turn > t + 10 && b.bot(0) !== null && b.bot(2) !== null, 6000);
    expect(a.bot(1)).not.toBeNull();
    b.line.up();
    await until('vraie partie retrouvée', () => b.bot(0) === null && a.bot(1) === null && b.turn >= a.turn - 5);
    for (const p of [a, b, c]) p.hashes.clear();
    const u = a.turn;
    await until('suite commune', () => [a, b, c].every((p) => p.turn > u + 10));
    expect(sameHistory([a, b, c])).toBeGreaterThan(12);
    expect(b.net.match.peek()!.source.isHost.peek()).toBe(false);
  }, 30_000);
});

describe('fin de partie', () => {
  it('retour au salon, puis revanche', async () => {
    w = await World.create();
    const [a, b] = await w.match(2) as [Player, Player];
    b.net.match.peek()!.source.submit({ t: 'surrender' });
    await until('fin', () => a.sim?.state.winner === 0 && b.sim?.state.winner === 0);
    b.net.endMatch(); a.net.endMatch();
    expect(a.net.match.peek()).toBeNull();
    expect(a.net.room.peek()).not.toBeNull();
    await until('plus prêt', () => b.net.lobby.peek()!.slots[1]!.ready === false);
    expect(a.net.start()).toEqual({ ok: false, reason: 'notReady' });
    b.net.want({ ready: true });
    await until('prêt', () => a.net.lobby.peek()!.slots[1]!.ready);
    a.hashes.clear(); b.hashes.clear();
    expect(a.net.start().ok).toBe(true);
    await until('revanche', () => a.turn > 5 && b.turn > 5);
    expect(sameHistory([a, b])).toBeGreaterThan(3);
  });
});
