/** Moteur de campagne. PROVISOIRE : cartes, déclencheurs et objectifs arrivent du module « campagne ». */
import type { MapData, MatchConfig, ScenarioConfig, ScenarioId, ScenarioState } from '../types.ts';
import type { World } from '../systems/world.ts';

/** Configuration complète d'une mission (joueurs, carte, options). Le joueur humain est toujours l'emplacement 0. */
export function scenarioMatch(_s: ScenarioConfig, _playerName: string, _seed: number): MatchConfig { throw new Error('campagne non implémentée'); }
/** Carte d'une mission, pure et déterministe. */
export function scenarioMap(_id: ScenarioId): MapData { throw new Error('campagne non implémentée'); }
/** Appelé à la création du monde, après les palais : pose le décor, les acteurs et l'état des objectifs. */
export function setupScenario(_w: World, _c: ScenarioConfig): ScenarioState { throw new Error('campagne non implémentée'); }
/** Appelé à chaque tick avant le contrôle de victoire. Règle seul `state.winner` en campagne. */
export function tickScenario(_w: World): void { /* rien */ }
