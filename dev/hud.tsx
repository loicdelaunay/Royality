/**
 * Démo de l'écran de partie. Paramètres d'adresse :
 *   ?sim=mock (défaut) ou real ; view=mock (défaut) ou real ; race=, lang=, scale= (taille de l'interface)
 *   sim=mock : scene=start|mid|late|legends (quest=altar|beast|chest)|mission (m=m01..m12, talk=intro, end=won|lost), kings=2..6 ; sim=real : bots=, gold=, seed=, fog=0, monsters=low, ou mission=m01..m12 (vraie campagne, relic=objet, level=story|normal|heroic)
 *   hold=ms (écran de chargement), fail=1 (rendu en panne)
 */
import { render } from 'preact';
import '../src/ui/theme/index.css';
import { followMission, startMission } from '../src/game/campaign.ts';
import type { GameSession } from '../src/game/contracts.ts';
import type { MatchConfig, RaceId } from '../src/sim/types.ts';
import { RACES } from '../src/sim/types.ts';
import { GameScreen } from '../src/ui/hud/GameScreen.tsx';
import type { LoadView } from '../src/ui/hud/loop.ts';
import { settings } from '../src/ui/store.ts';
import { mockSession, mockView } from '../tests/ui-hud/mock-session.ts';
import { MockSim, mockConfig } from '../tests/ui-hud/mock-sim.ts';
import { dress, dressLegends, dressMission } from '../tests/ui-hud/scenes.ts';
import { demoCampaign } from './hud-campaign.ts';

const q = new URLSearchParams(location.search);
const race = (RACES.find((r) => r === q.get('race')) ?? 'human') as RaceId;
settings.uiScale.value = Number(q.get('scale') ?? 1);
settings.lang.value = q.get('lang') === 'en' ? 'en' : 'fr';

async function make(): Promise<GameSession> {
  const mission = q.get('mission');
  if (mission) return (await startMission(mission, (['story', 'heroic'] as const).find((d) => d === q.get('level')) ?? 'normal', q.get('relic'), 'Moi', Number(q.get('seed') ?? 12))).session;
  if (q.get('sim') === 'real') {
    const others = RACES.filter((r) => r !== race);
    const n = Number(q.get('bots') ?? 1);
    const config: MatchConfig = {
      seed: Number(q.get('seed') ?? 12), map: { kind: 'random', seed: Number(q.get('seed') ?? 12), biome: 'meadow', size: 'small', players: n + 1 },
      options: { startGold: Number(q.get('gold') ?? 1500), monsters: q.get('monsters') === 'low' ? 'low' : 'normal', fog: q.get('fog') !== '0' },
      players: Array.from({ length: n + 1 }, (_, slot) => ({ slot, name: slot ? `Rival ${slot}` : 'Moi', race: slot ? others[(slot - 1) % 3]! : race, color: slot, team: slot, start: slot, bot: slot ? { level: 2 as const, temperament: 'balanced' as const } : null })),
    };
    // Le moteur n'est chargé que si on le demande : la démo factice marche sans lui.
    return (await import('../src/game/session.ts')).startSolo(config, 0);
  }
  const foes = RACES.filter((r) => r !== race);
  const count = Number(q.get('kings') ?? 3);
  const sim = new MockSim(mockConfig(Array.from({ length: count }, (_, i) => (i ? foes[(i - 1) % 3]! : race)), Array.from({ length: count }, (_, i) => i % 2)));
  const s = mockSession(sim);
  const scene = q.get('scene') ?? 'start', kind = q.get('quest');
  if (scene === 'legends') dressLegends(sim, kind === 'beast' || kind === 'chest' ? kind : 'altar');
  else if (scene === 'mission') dressMission(sim, q.get('m') ?? 'm03');
  else dress(sim, scene);
  return s;
}
/** La vue est exposée sur window : les essais automatiques convertissent les tuiles en pixels avec elle. */
const load: LoadView = async (box, session, opts) => {
  if (q.has('hold')) await new Promise((r) => { setTimeout(r, Number(q.get('hold'))); });
  if (q.has('fail')) throw new Error('panne simulée');
  const view = q.get('view') === 'real' ? await (await import('../src/render/view.ts')).createGameView(box, session, opts) : mockView(box, session);
  Object.assign(window, { view });
  return view;
};
const root = document.getElementById('app')!;
let n = 0;
async function open(): Promise<void> {
  const session = await make();
  Object.assign(window, { session });
  const quit = (to: string) => (): void => { document.title = to; };
  const campaign = q.has('mission') ? followMission(session, { onNext: quit('next'), onRetry: quit('retry'), onMap: quit('map') })?.context ?? null : session.sim.state.scenario ? demoCampaign(session, q) : null;
  render(<GameScreen key={++n} session={session} onExit={() => { document.title = 'exit'; }} onRestart={() => { session.dispose(); void open(); }} loadView={load} campaign={campaign} />, root);
}
void open();
