/**
 * Maîtrises : au niveau `MASTERY_LEVEL`, un héros en apprend une, choisie entre deux. La première attaque, la seconde protège,
 * soigne ou ruse. Le joueur tranche ; s'il tarde, le héros choisit selon son caractère.
 */
import type { AbilityDef, AbilityId, UnitTypeId } from '../types.ts';

export const MASTERY_LEVEL = 5;
const S = 10;
type Effect = AbilityDef['effect'];
type Status = Extract<Effect, { k: 'status' }>;
const st = (status: Status['status'], mag: number, seconds: number, on: Status['on'], radius = 0): Effect => ({ k: 'status', status, mag, ticks: Math.round(seconds * S), radius, on });
const hit = (amount: number, type: Extract<Effect, { k: 'damage' }>['type'], radius = 0): Effect => ({ k: 'damage', amount, radius, type });
const def = (id: AbilityId, trigger: AbilityDef['trigger'], range: number, cooldown: number, effect: Effect, ...also: Effect[]): AbilityDef =>
  ({ id, minLevel: MASTERY_LEVEL, cooldown: cooldown * S, range, trigger, effect, ...(also.length ? { also } : {}) });

const PAIRS: Readonly<Record<UnitTypeId, readonly [AbilityDef, AbilityDef]>> = {
  // ── Humains
  human_knight: [def('oath_strike', 'enemyInRange', 1.8, 12, hit(52, 'blade'), st('stun', 1, 0.8, 'enemy')), def('living_wall', 'allyHurt', 5, 22, st('shield', 0.35, 6, 'ally', 3.5))],
  human_ranger: [def('lynx_eye', 'enemyInRange', 7, 12, hit(50, 'pierce')), def('light_fingers', 'enemyInRange', 6.5, 20, { k: 'steal', gold: 45 }, st('cloak', 1, 3, 'self'))],
  human_cleric: [def('sunburn', 'enemyCluster', 5, 17, hit(34, 'magic', 2.4), st('curse', 0.2, 5, 'enemy', 2.4)), def('spare_halo', 'allyHurt', 5, 15, { k: 'heal', amount: 45, radius: 0 }, st('shield', 0.45, 5, 'ally'))],
  human_mage: [def('sky_pebble', 'enemyCluster', 6, 19, hit(52, 'magic', 2.6)), def('vanishing_act', 'selfHurt', 4, 22, { k: 'blink', range: 8 }, st('shield', 0.5, 4, 'self'))],
  // ── Elfes
  elf_blade: [def('curtain_call', 'enemyCluster', 2, 14, hit(28, 'blade', 2.2), st('rage', 0.3, 5, 'self')), def('stage_exit', 'selfHurt', 3, 20, st('cloak', 1, 4, 'self'), st('haste', 0.5, 4, 'self'), st('regen', 10, 5, 'self'))],
  elf_archer: [def('dipped_arrow', 'enemyInRange', 7.5, 13, hit(32, 'pierce'), st('dot', 9, 5, 'enemy')), def('vine_arrow', 'enemyInRange', 7, 16, st('root', 1, 2.5, 'enemy', 2), hit(18, 'pierce'))],
  elf_druid: [def('inner_bear', 'enemyInRange', 4.5, 24, st('rage', 0.6, 8, 'self'), st('shield', 0.35, 8, 'self'), st('haste', 0.2, 8, 'self')), def('grove_breath', 'allyHurt', 5, 20, st('regen', 9, 6, 'ally', 4))],
  elf_bard: [def('encore', 'enemyInRange', 6, 22, st('haste', 0.35, 7, 'ally', 5), st('rage', 0.15, 7, 'ally', 5)), def('biting_satire', 'enemyCluster', 5, 18, st('curse', 0.35, 6, 'enemy', 3), hit(20, 'magic', 3))],
  // ── Nains
  dwarf_breaker: [def('battle_beard', 'selfHurt', 3, 22, st('rage', 0.55, 7, 'self'), st('haste', 0.3, 7, 'self'), st('regen', 9, 7, 'self')), def('downstairs_neighbours', 'enemyCluster', 2, 16, hit(30, 'blunt', 2.4), st('slow', 0.4, 4, 'enemy', 2.4))],
  dwarf_crossbow: [def('site_bolt', 'enemyBuilding', 7, 13, hit(105, 'siege')), def('gift_net', 'enemyInRange', 6.5, 16, st('root', 1, 3, 'enemy', 1.8), st('curse', 0.2, 5, 'enemy', 1.8))],
  dwarf_priest: [def('striking_blessing', 'enemyInRange', 1.8, 13, hit(40, 'blunt'), st('stun', 1, 1.2, 'enemy')), def('ancestor_choir', 'allyHurt', 5, 22, { k: 'heal', amount: 30, radius: 4 }, st('bless', 0.2, 6, 'ally', 4))],
  dwarf_bombardier: [def('grand_finale', 'enemyCluster', 6, 20, hit(46, 'siege', 3)), def('smoking_pot', 'selfHurt', 3, 20, st('fear', 1, 2, 'enemy', 3), st('haste', 0.4, 4, 'self'))],
  // ── Morts-vivants
  undead_deathknight: [def('fresh_scythe', 'enemyCluster', 2, 14, hit(30, 'blade', 2.2), st('regen', 8, 5, 'self')), def('notice_of_death', 'selfHurt', 3, 26, st('shield', 0.6, 6, 'self'), st('rage', 0.2, 6, 'self'))],
  undead_ghoul: [def('bad_breath', 'enemyInRange', 1.8, 11, hit(20, 'blade'), st('dot', 8, 6, 'enemy')), def('grave_robber', 'enemyInRange', 1.8, 18, { k: 'steal', gold: 35 }, st('regen', 8, 5, 'self'))],
  undead_necromancer: [def('overtime', 'enemyInRange', 6, 27, { k: 'summon', unit: 'sum_skeleton', count: 2, ticks: 30 * S }), def('shared_shroud', 'allyHurt', 6, 22, st('shield', 0.3, 7, 'ally', 4))],
  undead_banshee: [def('higher_c', 'enemyCluster', 4, 16, hit(32, 'magic', 3), st('slow', 0.35, 3, 'enemy', 3)), def('visiting_hours', 'enemyInRange', 5, 16, st('fear', 1, 3, 'enemy'), st('curse', 0.3, 6, 'enemy'))],
};
export const masteryList: readonly AbilityDef[] = Object.values(PAIRS).flat();
/** Les deux maîtrises proposées à une classe. */
export const MASTERIES: Readonly<Record<UnitTypeId, readonly [AbilityId, AbilityId]>> = Object.fromEntries(Object.entries(PAIRS).map(([k, [a, b]]) => [k, [a.id, b.id] as const]));
