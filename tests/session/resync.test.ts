/** Une resynchronisation dément ce que l'appareil avait cru voir : élimination ou fin de partie. */
import { signal } from '@preact/signals';
import { describe, expect, it } from 'vitest';
import type { ISim } from '../../src/sim/api.ts';
import { startNet } from '../../src/game/session.ts';
import type { GameSession } from '../../src/game/contracts.ts';
import type { NetTurnSource } from '../../src/net/api.ts';
import { createSim } from '../../src/sim/sim.ts';
import type { Command, MatchConfig, PlayerCommand } from '../../src/sim/types.ts';

const config: MatchConfig = {
  seed: 3, map: { kind: 'fixed', id: 'two_fords' }, options: { startGold: 1500, monsters: 'normal', fog: true },
  players: [0, 1].map((slot) => ({ slot, name: `J${slot}`, race: 'human', color: slot, team: slot, start: slot, bot: null })),
};
interface Rig { game: GameSession; sent: Command[]; resync: (snapshot: string) => void }
/** Partie réseau dont la source glisse `cmds` au troisième tour, sur cet appareil seulement. */
function rig(cmds: PlayerCommand[]): Rig {
  const sent: Command[] = [];
  let n = 0, resync: (snapshot: string) => void = () => undefined;
  const source: NetTurnSource = {
    selfPaced: false, isHost: signal(false), net: signal('relay'), speed: signal(1), paused: signal(false),
    submit: (c) => { sent.push(c); }, next: () => ({ n: n++, cmds: n === 3 ? cmds : [] }), backlog: () => 0,
    onResync: (cb) => { resync = (s) => cb(s, 0); }, setSpeed: () => undefined, setPaused: () => undefined, dispose: () => undefined,
  };
  const game = startNet({ matchId: 'm', config, localSlot: 0, source, snapshot: null });
  return { game, sent, resync: (s) => resync(s) };
}
const play = (g: GameSession, ticks: number): void => { for (let i = 0; i < ticks; i++) g.advance(100); };
const at = (ticks: number, cmds: PlayerCommand[] = []): ISim => { const s = createSim(config); s.step(cmds); for (let i = 1; i < ticks; i++) s.step([]); return s; };

describe('resynchronisation', () => {
  it('rend la main à un joueur qui s’était cru vaincu', () => {
    const { game, sent, resync } = rig([{ slot: 0, cmd: { t: 'surrender' } }]);
    play(game, 20);
    expect(game.spectating.value).toBe(true);
    expect(game.result.value).toEqual({ winner: 1, won: false });
    resync(at(60).snapshot());
    expect(game.spectating.value).toBe(false);
    expect(game.result.value).toBeNull();
    game.send({ t: 'build', type: 'human_inn', x: 1, y: 1 });
    expect(sent).toHaveLength(1);
    play(game, 20);
    expect(game.spectating.value).toBe(false);
    expect(game.result.value).toBeNull();
  });
  it('annonce la vraie fin si l’hôte l’a vue avant nous', () => {
    const { game, resync } = rig([]);
    play(game, 20);
    expect(game.result.value).toBeNull();
    resync(at(60, [{ slot: 1, cmd: { t: 'surrender' } }]).snapshot());
    expect(game.result.value).toEqual({ winner: 0, won: true });
    expect(game.spectating.value).toBe(false);
  });
});
