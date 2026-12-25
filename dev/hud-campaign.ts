/** Campagne de démonstration pour dev/hud.tsx : dialogue lancé d'office, fin de mission truquée. Rien n'est enregistré. */
import { signal } from '@preact/signals';
import { nextMission, type CampaignContext, type MissionOutcome } from '../src/game/campaign.ts';
import type { GameSession } from '../src/game/contracts.ts';
import { MISSION } from '../src/sim/scenario/meta.ts';
import type { MockSim } from '../tests/ui-hud/mock-sim.ts';

export function demoCampaign(session: GameSession, q: URLSearchParams): CampaignContext {
  const id = session.sim.state.scenario!.id, mission = MISSION[id]!, end = q.get('end'), won = end === 'won';
  const outcome = signal<MissionOutcome | null>(null);
  const say = q.get('talk');
  if (say && 'emit' in session.sim) for (const d of say.split(',')) (session.sim as MockSim).emit({ t: 'dialog', key: `${id}.${d}` });
  if (end) {
    const bonus = mission.objectives.filter((o) => !o.main).map((o) => o.id).slice(0, 1);
    for (const o of session.sim.state.scenario!.objectives) o.status = won ? (o.main || bonus.includes(o.id) ? 'done' : 'failed') : o.main ? 'failed' : 'active';
    outcome.value = { won, ticks: 5230, bonus, stars: won ? 2 : 0, before: 0, after: won ? 2 : 0, record: won, reward: won ? mission.reward : null, unlocked: null };
    session.sim.state.winner = won ? 0 : 1;
  }
  const quit = (to: string) => (): void => { document.title = to; };
  return { mission, difficulty: 'normal', relic: null, outcome, next: nextMission(id), onNext: quit('next'), onRetry: quit('retry'), onMap: quit('map') };
}
