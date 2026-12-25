/** Campagne, vue du reste de la simulation. Les missions sont dans missions/, leurs cartes dans maps/, le moteur dans engine.ts. */
import type { World } from '../systems/world.ts';
import type { MapData, MatchConfig, ScenarioConfig, ScenarioId, ScenarioState } from '../types.ts';
import { matchOf, setup, tick } from './engine.ts';
import { missionMap } from './maps/index.ts';

/**
 * Configuration complète d'une mission (joueurs, carte, options). Le joueur humain est toujours l'emplacement 0, équipe 0.
 * Les royaumes IA portent pour nom une clé de texte (`kingdom.m03.1`, voir texts.ts) : à traduire avant de lancer.
 */
export const scenarioMatch = (s: ScenarioConfig, playerName: string, seed: number): MatchConfig => matchOf(s, playerName, seed);
/** Carte d'une mission, pure et déterministe. À ne pas modifier : `buildMap` en rend une copie. */
export const scenarioMap = (id: ScenarioId): MapData => missionMap(id);
/** Appelé à la création du monde, après les palais : pose le décor, les acteurs et l'état des objectifs. */
export const setupScenario = (w: World, c: ScenarioConfig): ScenarioState => setup(w, c);
/** Appelé à chaque tick avant le contrôle de victoire. Règle seul `state.winner` en campagne. */
export const tickScenario = (w: World): void => tick(w);
