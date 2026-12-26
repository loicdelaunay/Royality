import { masteryList } from './masteries.ts';
import type { AbilityDef, UnitDef, UnitTypeId, RaceId } from '../types.ts';

const S = 10; // ticks par seconde

// ───────────────────────────── Capacités ─────────────────────────────
const abilityList: AbilityDef[] = [
  // Humains
  { id: 'shield_wall', minLevel: 1, cooldown: 18 * S, range: 3, trigger: 'selfHurt', effect: { k: 'status', status: 'shield', mag: 0.5, ticks: 5 * S, radius: 0, on: 'self' } },
  { id: 'charge', minLevel: 1, cooldown: 14 * S, range: 6, trigger: 'engage', effect: { k: 'charge', amount: 27, stun: 12 } },
  { id: 'double_shot', minLevel: 1, cooldown: 7 * S, range: 6.5, trigger: 'enemyInRange', effect: { k: 'damage', amount: 24, radius: 0, type: 'pierce' } },
  { id: 'snare', minLevel: 1, cooldown: 16 * S, range: 5, trigger: 'enemyInRange', effect: { k: 'status', status: 'root', mag: 1, ticks: 3 * S, radius: 0, on: 'enemy' } },
  { id: 'heal_ally', minLevel: 1, cooldown: 5 * S, range: 5, trigger: 'allyHurt', effect: { k: 'heal', amount: 32, radius: 0 } },
  { id: 'holy_light', minLevel: 1, cooldown: 20 * S, range: 4, trigger: 'allyHurt', effect: { k: 'heal', amount: 24, radius: 3 } },
  { id: 'fireball', minLevel: 1, cooldown: 9 * S, range: 6, trigger: 'enemyCluster', effect: { k: 'damage', amount: 32, radius: 1.8, type: 'magic' } },
  { id: 'frost_nova', minLevel: 1, cooldown: 18 * S, range: 3, trigger: 'selfHurt', effect: { k: 'status', status: 'slow', mag: 0.5, ticks: 4 * S, radius: 3, on: 'enemy' } },
  // Elfes
  { id: 'whirl', minLevel: 1, cooldown: 9 * S, range: 1.6, trigger: 'enemyCluster', effect: { k: 'damage', amount: 17, radius: 1.8, type: 'blade' } },
  { id: 'wind_step', minLevel: 1, cooldown: 14 * S, range: 7, trigger: 'engage', effect: { k: 'status', status: 'haste', mag: 0.6, ticks: 5 * S, radius: 0, on: 'self' } },
  { id: 'volley', minLevel: 1, cooldown: 12 * S, range: 7.5, trigger: 'enemyCluster', effect: { k: 'damage', amount: 18, radius: 2, type: 'pierce' } },
  { id: 'autumn_rain', minLevel: 1, cooldown: 18 * S, range: 7.5, trigger: 'enemyCluster', effect: { k: 'damage', amount: 26, radius: 2.8, type: 'pierce' }, also: [{ k: 'status', status: 'slow', mag: 0.35, ticks: 3 * S, radius: 2.8, on: 'enemy' }] },
  { id: 'regrowth', minLevel: 1, cooldown: 8 * S, range: 5, trigger: 'allyHurt', effect: { k: 'status', status: 'regen', mag: 8, ticks: 6 * S, radius: 0, on: 'ally' } },
  { id: 'entangle', minLevel: 1, cooldown: 15 * S, range: 5.5, trigger: 'enemyInRange', effect: { k: 'status', status: 'root', mag: 1, ticks: 3 * S, radius: 1.5, on: 'enemy' } },
  { id: 'war_song', minLevel: 1, cooldown: 14 * S, range: 5, trigger: 'enemyInRange', effect: { k: 'status', status: 'bless', mag: 0.3, ticks: 7 * S, radius: 4, on: 'ally' } },
  { id: 'lullaby', minLevel: 1, cooldown: 22 * S, range: 4.5, trigger: 'enemyCluster', effect: { k: 'status', status: 'stun', mag: 1, ticks: 2 * S, radius: 2.5, on: 'enemy' } },
  // Nains
  { id: 'sunder', minLevel: 1, cooldown: 10 * S, range: 1.6, trigger: 'enemyBuilding', effect: { k: 'damage', amount: 60, radius: 0, type: 'siege' } },
  { id: 'stomp', minLevel: 1, cooldown: 13 * S, range: 1.8, trigger: 'enemyCluster', effect: { k: 'status', status: 'stun', mag: 1, ticks: 15, radius: 2, on: 'enemy' } },
  { id: 'heavy_bolt', minLevel: 1, cooldown: 9 * S, range: 7, trigger: 'enemyInRange', effect: { k: 'damage', amount: 37, radius: 0, type: 'pierce' } },
  { id: 'triple_rivet', minLevel: 1, cooldown: 14 * S, range: 7, trigger: 'enemyCluster', effect: { k: 'damage', amount: 28, radius: 1.8, type: 'pierce' }, also: [{ k: 'status', status: 'root', mag: 1, ticks: 1.5 * S, radius: 1.8, on: 'enemy' }] },
  { id: 'rune_shield', minLevel: 1, cooldown: 9 * S, range: 5, trigger: 'allyHurt', effect: { k: 'status', status: 'shield', mag: 0.4, ticks: 6 * S, radius: 0, on: 'ally' } },
  { id: 'mend', minLevel: 1, cooldown: 7 * S, range: 4, trigger: 'allyHurt', effect: { k: 'heal', amount: 24, radius: 0 } },
  { id: 'bomb', minLevel: 1, cooldown: 10 * S, range: 6, trigger: 'enemyCluster', effect: { k: 'damage', amount: 30, radius: 2, type: 'siege' } },
  { id: 'powder_keg', minLevel: 1, cooldown: 16 * S, range: 6, trigger: 'enemyBuilding', effect: { k: 'damage', amount: 110, radius: 1.8, type: 'siege' } },
  // Morts-vivants
  { id: 'soul_drain', minLevel: 1, cooldown: 10 * S, range: 1.6, trigger: 'enemyInRange', effect: { k: 'drain', amount: 20 } },
  { id: 'dread', minLevel: 1, cooldown: 20 * S, range: 3.5, trigger: 'enemyCluster', effect: { k: 'status', status: 'fear', mag: 1, ticks: 25, radius: 3, on: 'enemy' } },
  { id: 'frenzy', minLevel: 1, cooldown: 14 * S, range: 3, trigger: 'enemyInRange', effect: { k: 'status', status: 'rage', mag: 0.4, ticks: 5 * S, radius: 0, on: 'self' } },
  { id: 'second_helping', minLevel: 1, cooldown: 13 * S, range: 1.6, trigger: 'enemyInRange', effect: { k: 'drain', amount: 18 } },
  { id: 'raise_dead', minLevel: 1, cooldown: 11 * S, range: 6, trigger: 'corpseNear', effect: { k: 'summon', unit: 'sum_skeleton', count: 1, ticks: 40 * S } },
  { id: 'bone_spear', minLevel: 1, cooldown: 9 * S, range: 6, trigger: 'enemyInRange', effect: { k: 'damage', amount: 28, radius: 0, type: 'magic' } },
  { id: 'wail', minLevel: 1, cooldown: 11 * S, range: 4, trigger: 'enemyCluster', effect: { k: 'damage', amount: 23, radius: 2.8, type: 'magic' } },
  { id: 'hex', minLevel: 1, cooldown: 14 * S, range: 5.5, trigger: 'enemyInRange', effect: { k: 'status', status: 'curse', mag: 0.3, ticks: 7 * S, radius: 1.5, on: 'enemy' } },
  // Apprises par un édit
  { id: 'miracle', minLevel: 1, cooldown: 26 * S, range: 5, trigger: 'allyHurt', effect: { k: 'heal', amount: 60, radius: 4 } },
  { id: 'leaf_storm', minLevel: 1, cooldown: 16 * S, range: 2, trigger: 'enemyCluster', effect: { k: 'damage', amount: 34, radius: 2.6, type: 'blade' } },
  { id: 'stone_heart', minLevel: 1, cooldown: 24 * S, range: 5, trigger: 'allyHurt', effect: { k: 'status', status: 'shield', mag: 0.45, ticks: 7 * S, radius: 4, on: 'ally' } },
  { id: 'raise_many', minLevel: 1, cooldown: 26 * S, range: 7, trigger: 'corpseNear', effect: { k: 'summon', unit: 'sum_skeleton', count: 3, ticks: 40 * S } },
  // Données par un objet légendaire
  { id: 'storm_call', minLevel: 1, cooldown: 13 * S, range: 6, trigger: 'enemyCluster', effect: { k: 'damage', amount: 60, radius: 2.6, type: 'magic' } },
  { id: 'titan_blow', minLevel: 1, cooldown: 11 * S, range: 1.8, trigger: 'enemyBuilding', effect: { k: 'damage', amount: 170, radius: 1.5, type: 'siege' } },
  { id: 'league_leap', minLevel: 1, cooldown: 9 * S, range: 9, trigger: 'engage', effect: { k: 'charge', amount: 45, stun: 15 } },
  { id: 'mirror_wall', minLevel: 1, cooldown: 20 * S, range: 5, trigger: 'allyHurt', effect: { k: 'status', status: 'shield', mag: 0.5, ticks: 7 * S, radius: 4.5, on: 'ally' } },
  { id: 'spiral_call', minLevel: 1, cooldown: 32 * S, range: 6, trigger: 'enemyInRange', effect: { k: 'summon', unit: 'sum_skeleton', count: 3, ticks: 40 * S } },
  { id: 'time_stop', minLevel: 1, cooldown: 26 * S, range: 4, trigger: 'enemyCluster', effect: { k: 'status', status: 'stun', mag: 1, ticks: 25, radius: 4, on: 'enemy' } },
  { id: 'hatch', minLevel: 1, cooldown: 60 * S, range: 6, trigger: 'enemyInRange', effect: { k: 'summon', unit: 'sum_whelp', count: 1, ticks: 45 * S } },
  { id: 'kings_call', minLevel: 1, cooldown: 15 * S, range: 6, trigger: 'enemyInRange', effect: { k: 'status', status: 'bless', mag: 0.35, ticks: 9 * S, radius: 6, on: 'ally' } },
  { id: 'fang_drain', minLevel: 1, cooldown: 10 * S, range: 1.8, trigger: 'enemyInRange', effect: { k: 'drain', amount: 42 } },
  { id: 'avalanche', minLevel: 1, cooldown: 24 * S, range: 5, trigger: 'enemyCluster', effect: { k: 'status', status: 'fear', mag: 1, ticks: 35, radius: 5, on: 'enemy' } },
  // Colosses
  { id: 'crown_verdict', minLevel: 1, cooldown: 14 * S, range: 3, trigger: 'enemyCluster', effect: { k: 'damage', amount: 95, radius: 3.2, type: 'blunt' }, also: [{ k: 'status', status: 'stun', mag: 1, ticks: 12, radius: 3.2, on: 'enemy' }] },
  { id: 'antler_grove', minLevel: 1, cooldown: 15 * S, range: 4, trigger: 'enemyCluster', effect: { k: 'status', status: 'root', mag: 1, ticks: 25, radius: 4, on: 'enemy' }, also: [{ k: 'damage', amount: 60, radius: 4, type: 'magic' }, { k: 'status', status: 'regen', mag: 14, ticks: 6 * S, radius: 5, on: 'ally' }] },
  { id: 'full_steam', minLevel: 1, cooldown: 12 * S, range: 2.6, trigger: 'enemyBuilding', effect: { k: 'damage', amount: 300, radius: 2.4, type: 'siege' }, also: [{ k: 'status', status: 'haste', mag: 0.3, ticks: 5 * S, radius: 0, on: 'self' }] },
  { id: 'family_reunion', minLevel: 1, cooldown: 26 * S, range: 6, trigger: 'enemyInRange', effect: { k: 'summon', unit: 'sum_skeleton', count: 4, ticks: 35 * S }, also: [{ k: 'status', status: 'fear', mag: 1, ticks: 20, radius: 3, on: 'enemy' }] },
  // Livre II : le Blanc
  { id: 'white_out', minLevel: 1, cooldown: 11 * S, range: 5, trigger: 'enemyInRange', effect: { k: 'status', status: 'slow', mag: 0.45, ticks: 5 * S, radius: 1.8, on: 'enemy' }, also: [{ k: 'damage', amount: 16, radius: 1.8, type: 'magic' }] },
  { id: 'rub_out', minLevel: 1, cooldown: 14 * S, range: 1.8, trigger: 'enemyBuilding', effect: { k: 'damage', amount: 90, radius: 0, type: 'siege' } },
  { id: 'clean_sweep', minLevel: 1, cooldown: 13 * S, range: 3.4, trigger: 'enemyCluster', effect: { k: 'damage', amount: 64, radius: 3.8, type: 'blunt' }, also: [{ k: 'status', status: 'slow', mag: 0.5, ticks: 4 * S, radius: 3.8, on: 'enemy' }] },
  // Monstres d'encre et bêtes légendaires
  { id: 'ink_spit', minLevel: 1, cooldown: 11 * S, range: 5, trigger: 'enemyInRange', effect: { k: 'status', status: 'curse', mag: 0.25, ticks: 6 * S, radius: 1.5, on: 'enemy' } },
  { id: 'ink_wave', minLevel: 1, cooldown: 14 * S, range: 3, trigger: 'enemyCluster', effect: { k: 'damage', amount: 46, radius: 3.4, type: 'magic' } },
  { id: 'beast_roar', minLevel: 1, cooldown: 18 * S, range: 4, trigger: 'enemyCluster', effect: { k: 'status', status: 'fear', mag: 1, ticks: 20, radius: 3.5, on: 'enemy' } },
  // Monstres
  { id: 'web', minLevel: 1, cooldown: 15 * S, range: 4.5, trigger: 'enemyInRange', effect: { k: 'status', status: 'root', mag: 1, ticks: 2 * S, radius: 0, on: 'enemy' } },
  { id: 'ground_slam', minLevel: 1, cooldown: 12 * S, range: 2, trigger: 'enemyCluster', effect: { k: 'damage', amount: 28, radius: 2.2, type: 'blunt' } },
  { id: 'fire_breath', minLevel: 1, cooldown: 10 * S, range: 4.5, trigger: 'enemyInRange', effect: { k: 'damage', amount: 34, radius: 2, type: 'magic' } },
];
export const ABILITIES: Record<string, AbilityDef> = Object.fromEntries([...abilityList, ...masteryList].map((a) => [a.id, a]));

// ───────────────────────────── Unités ─────────────────────────────
type HeroSeed = Omit<UnitDef, 'role' | 'xp' | 'bounty' | 'radius' | 'growth'> & { growth?: number };
const hero = (d: HeroSeed): UnitDef => ({ role: 'hero', radius: 0.32, growth: 0.13, xp: 40, bounty: 45, ...d });

const heroes: UnitDef[] = [
  // ── Humains : polyvalents
  hero({ id: 'human_knight', race: 'human', hp: 147, speed: 1.9, armor: 6, resist: 1, sight: 6, cost: 300, recruitTicks: 16 * S,
    attack: { min: 11, max: 17, type: 'blade', range: 1.2, cooldown: 11, vsBuilding: 0.95 }, abilities: ['shield_wall', 'charge'],
    traits: { greed: 35, courage: 85, curiosity: 25, loyalty: 80 } }),
  hero({ id: 'human_ranger', race: 'human', hp: 94, speed: 2.4, armor: 2, resist: 1, sight: 8, cost: 260, recruitTicks: 14 * S,
    attack: { min: 8, max: 13, type: 'pierce', range: 6, cooldown: 12, projectile: 'arrow', vsBuilding: 0.45 }, abilities: ['double_shot', 'snare'],
    traits: { greed: 65, courage: 50, curiosity: 90, loyalty: 45 } }),
  hero({ id: 'human_cleric', race: 'human', hp: 100, speed: 1.9, armor: 3, resist: 5, sight: 6, cost: 310, recruitTicks: 18 * S,
    attack: { min: 7, max: 11, type: 'blunt', range: 1.2, cooldown: 12, vsBuilding: 0.55 }, abilities: ['heal_ally', 'holy_light'],
    traits: { greed: 15, courage: 55, curiosity: 35, loyalty: 90 } }),
  hero({ id: 'human_mage', race: 'human', hp: 72, speed: 1.9, armor: 0, resist: 8, sight: 7, cost: 390, recruitTicks: 22 * S,
    attack: { min: 15, max: 22, type: 'magic', range: 5.5, cooldown: 16, projectile: 'magic', vsBuilding: 0.8 }, abilities: ['fireball', 'frost_nova'],
    traits: { greed: 45, courage: 40, curiosity: 70, loyalty: 55 } }),
  // ── Elfes : rapides, fragiles, à distance
  hero({ id: 'elf_blade', race: 'elf', hp: 115, speed: 2.5, armor: 3, resist: 3, sight: 7, cost: 280, recruitTicks: 15 * S,
    attack: { min: 9, max: 13, type: 'blade', range: 1.2, cooldown: 9, vsBuilding: 0.7 }, abilities: ['whirl', 'wind_step'],
    traits: { greed: 25, courage: 75, curiosity: 55, loyalty: 65 } }),
  hero({ id: 'elf_archer', race: 'elf', hp: 86, speed: 2.5, armor: 1, resist: 2, sight: 9, cost: 290, recruitTicks: 15 * S,
    attack: { min: 10, max: 15, type: 'pierce', range: 7, cooldown: 12, projectile: 'leaf', vsBuilding: 0.45 }, abilities: ['volley', 'autumn_rain'],
    traits: { greed: 40, courage: 55, curiosity: 75, loyalty: 60 } }),
  hero({ id: 'elf_druid', race: 'elf', hp: 98, speed: 2.1, armor: 2, resist: 5, sight: 7, cost: 310, recruitTicks: 18 * S,
    attack: { min: 8, max: 12, type: 'magic', range: 4.5, cooldown: 14, projectile: 'leaf', vsBuilding: 0.55 }, abilities: ['regrowth', 'entangle'],
    traits: { greed: 10, courage: 50, curiosity: 60, loyalty: 75 } }),
  hero({ id: 'elf_bard', race: 'elf', hp: 84, speed: 2.3, armor: 1, resist: 4, sight: 7, cost: 330, recruitTicks: 20 * S,
    attack: { min: 7, max: 12, type: 'magic', range: 5, cooldown: 13, projectile: 'magic', vsBuilding: 0.45 }, abilities: ['war_song', 'lullaby'],
    traits: { greed: 70, courage: 35, curiosity: 80, loyalty: 40 } }),
  // ── Nains : lents, très résistants, forts contre les bâtiments
  hero({ id: 'dwarf_breaker', race: 'dwarf', hp: 199, speed: 1.85, armor: 8, resist: 2, sight: 6, cost: 290, recruitTicks: 18 * S,
    attack: { min: 14, max: 20, type: 'blunt', range: 1.2, cooldown: 13, vsBuilding: 1.35 }, abilities: ['stomp', 'sunder'],
    traits: { greed: 60, courage: 90, curiosity: 20, loyalty: 70 } }),
  hero({ id: 'dwarf_crossbow', race: 'dwarf', hp: 133, speed: 1.9, armor: 4, resist: 1, sight: 7, cost: 270, recruitTicks: 16 * S,
    attack: { min: 15, max: 21, type: 'pierce', range: 6, cooldown: 15, projectile: 'bolt', vsBuilding: 0.6 }, abilities: ['heavy_bolt', 'triple_rivet'],
    traits: { greed: 75, courage: 60, curiosity: 40, loyalty: 60 } }),
  hero({ id: 'dwarf_priest', race: 'dwarf', hp: 140, speed: 1.85, armor: 6, resist: 5, sight: 6, cost: 310, recruitTicks: 18 * S,
    attack: { min: 8, max: 13, type: 'blunt', range: 1.2, cooldown: 13, vsBuilding: 0.8 }, abilities: ['rune_shield', 'mend'],
    traits: { greed: 40, courage: 65, curiosity: 25, loyalty: 90 } }),
  hero({ id: 'dwarf_bombardier', race: 'dwarf', hp: 112, speed: 1.85, armor: 3, resist: 1, sight: 7, cost: 410, recruitTicks: 22 * S,
    attack: { min: 14, max: 24, type: 'siege', range: 6, cooldown: 22, projectile: 'cannonball', splash: 1, vsBuilding: 1.75 }, abilities: ['bomb', 'powder_keg'],
    traits: { greed: 65, courage: 55, curiosity: 55, loyalty: 50 } }),
  // ── Morts-vivants : ne se reposent guère, volent la vie, font nombre
  hero({ id: 'undead_deathknight', race: 'undead', hp: 163, speed: 1.9, armor: 6, resist: 4, sight: 6, cost: 340, recruitTicks: 17 * S,
    attack: { min: 11, max: 17, type: 'blade', range: 1.2, cooldown: 12, vsBuilding: 0.95 }, abilities: ['soul_drain', 'dread'],
    traits: { greed: 30, courage: 95, curiosity: 20, loyalty: 75 } }),
  hero({ id: 'undead_ghoul', race: 'undead', hp: 105, speed: 2.55, armor: 2, resist: 1, sight: 6, cost: 210, recruitTicks: 11 * S,
    attack: { min: 7, max: 12, type: 'blade', range: 1.2, cooldown: 8, vsBuilding: 0.7 }, abilities: ['frenzy', 'second_helping'],
    traits: { greed: 80, courage: 70, curiosity: 65, loyalty: 25 } }),
  hero({ id: 'undead_necromancer', race: 'undead', hp: 78, speed: 1.8, armor: 1, resist: 7, sight: 7, cost: 390, recruitTicks: 21 * S,
    attack: { min: 10, max: 16, type: 'magic', range: 5.5, cooldown: 15, projectile: 'bone', vsBuilding: 0.55 }, abilities: ['raise_dead', 'bone_spear'],
    traits: { greed: 50, courage: 40, curiosity: 60, loyalty: 55 } }),
  hero({ id: 'undead_banshee', race: 'undead', hp: 80, speed: 2.4, armor: 0, resist: 9, sight: 8, cost: 340, recruitTicks: 18 * S,
    attack: { min: 9, max: 14, type: 'magic', range: 4.5, cooldown: 13, projectile: 'magic', vsBuilding: 0.55 }, abilities: ['wail', 'hex'],
    traits: { greed: 20, courage: 60, curiosity: 85, loyalty: 45 } }),
];

/**
 * Colosses : un par royaume, réveillé au monument. Héros à part entière (caractère, primes, niveaux), mais trop grands pour les
 * boutiques, les objets et le cimetière : perdu, il faut en racheter un.
 */
const titan = (d: Omit<HeroSeed, 'cost' | 'recruitTicks' | 'sight' | 'traits'>): UnitDef =>
  hero({ cost: 1600, recruitTicks: 45 * S, sight: 9, growth: 0.05, traits: { greed: 45, courage: 100, curiosity: 5, loyalty: 85 }, ...d, titan: true, radius: 1.1, xp: 420, bounty: 450 } as HeroSeed);
export const TITANS: Record<RaceId, UnitTypeId> = { human: 'human_titan', elf: 'elf_titan', dwarf: 'dwarf_titan', undead: 'undead_titan' };
heroes.push(
  titan({ id: 'human_titan', race: 'human', hp: 2500, speed: 1.35, armor: 11, resist: 5, attack: { min: 44, max: 62, type: 'blade', range: 2.1, cooldown: 17, splash: 1.1, vsBuilding: 1.4 }, abilities: ['crown_verdict'] }),
  titan({ id: 'elf_titan', race: 'elf', hp: 2200, speed: 1.75, armor: 6, resist: 9, attack: { min: 40, max: 56, type: 'blunt', range: 2.1, cooldown: 15, splash: 1.1, vsBuilding: 1.25 }, abilities: ['antler_grove'] }),
  titan({ id: 'dwarf_titan', race: 'dwarf', hp: 2900, speed: 1.15, armor: 13, resist: 3, attack: { min: 46, max: 68, type: 'siege', range: 2.1, cooldown: 20, splash: 1.1, vsBuilding: 1.5 }, abilities: ['full_steam'] }),
  titan({ id: 'undead_titan', race: 'undead', hp: 2350, speed: 1.35, armor: 7, resist: 7, attack: { min: 42, max: 60, type: 'blunt', range: 2.1, cooldown: 16, splash: 1.1, vsBuilding: 1.35 }, abilities: ['family_reunion'] }),
);

/** Civils et gardes, une variante par race (mêmes règles, visuels et légers écarts). */
const civil = (race: RaceId, hpMul: number, speedMul: number): UnitDef[] => {
  const base = { race, armor: 1, resist: 1, radius: 0.28, abilities: [] as string[] };
  return [
    { ...base, id: `${race}_collector`, role: 'collector', hp: Math.round(55 * hpMul), attack: null, speed: 1.9 * speedMul, sight: 4, xp: 12, bounty: 0 },
    { ...base, id: `${race}_builder`, role: 'builder', hp: Math.round(50 * hpMul), attack: null, speed: 1.9 * speedMul, sight: 4, xp: 8, bounty: 5 },
    { ...base, id: `${race}_caravan`, role: 'caravan', hp: Math.round(90 * hpMul), attack: null, speed: 1.6 * speedMul, sight: 4, radius: 0.4, xp: 16, bounty: 0 },
    { ...base, id: `${race}_guard`, role: 'guard', hp: Math.round(105 * hpMul), armor: 4, speed: 1.8 * speedMul, sight: 6, xp: 18, bounty: 10,
      attack: { min: 7, max: 11, type: 'blade', range: 1.2, cooldown: 12 } },
  ];
};

const monster = (d: Partial<UnitDef> & Pick<UnitDef, 'id' | 'hp' | 'attack' | 'speed' | 'xp' | 'bounty'>): UnitDef =>
  ({ race: null, role: 'monster', armor: 1, resist: 1, sight: 6, radius: 0.32, abilities: [], ...d });

const others: UnitDef[] = [
  ...civil('human', 1, 1), ...civil('elf', 0.85, 1.15), ...civil('dwarf', 1.35, 0.95), ...civil('undead', 1, 1),
  // Tier 1
  monster({ id: 'mon_rat', hp: 26, attack: { min: 3, max: 5, type: 'blade', range: 1.1, cooldown: 9 }, speed: 2.3, xp: 9, bounty: 10, radius: 0.25 }),
  monster({ id: 'mon_wolf', hp: 48, attack: { min: 5, max: 9, type: 'blade', range: 1.1, cooldown: 10 }, speed: 2.7, xp: 15, bounty: 17 }),
  monster({ id: 'mon_goblin', hp: 55, attack: { min: 6, max: 9, type: 'blade', range: 1.2, cooldown: 11 }, speed: 2.0, xp: 17, bounty: 23 }),
  monster({ id: 'mon_slime', hp: 70, attack: { min: 4, max: 7, type: 'blunt', range: 1.1, cooldown: 12 }, speed: 1.2, xp: 15, bounty: 18, armor: 0 }),
  // Tier 2
  monster({ id: 'mon_spider', hp: 90, attack: { min: 8, max: 13, type: 'pierce', range: 1.3, cooldown: 11 }, speed: 2.3, xp: 30, bounty: 36, abilities: ['web'], radius: 0.45 }),
  monster({ id: 'mon_bandit', hp: 85, attack: { min: 8, max: 12, type: 'pierce', range: 5.5, cooldown: 14, projectile: 'arrow' }, speed: 2.0, xp: 30, bounty: 43 }),
  monster({ id: 'mon_orc', hp: 135, attack: { min: 11, max: 17, type: 'blade', range: 1.3, cooldown: 13 }, speed: 1.8, xp: 38, bounty: 46, armor: 4, radius: 0.4 }),
  monster({ id: 'mon_mummy', hp: 150, attack: { min: 9, max: 14, type: 'blunt', range: 1.2, cooldown: 14 }, speed: 1.3, xp: 36, bounty: 46, armor: 2, resist: 4 }),
  // Tier 3
  monster({ id: 'mon_troll', hp: 340, attack: { min: 20, max: 32, type: 'blunt', range: 1.6, cooldown: 18, vsBuilding: 1 }, speed: 1.5, xp: 95, bounty: 120, armor: 4, radius: 0.6, abilities: ['ground_slam'] }),
  monster({ id: 'mon_golem', hp: 420, attack: { min: 18, max: 28, type: 'blunt', range: 1.6, cooldown: 20, vsBuilding: 1.2 }, speed: 1.2, xp: 105, bounty: 130, armor: 10, resist: 0, radius: 0.65, abilities: ['ground_slam'] }),
  monster({ id: 'mon_dragon', hp: 620, attack: { min: 26, max: 40, type: 'magic', range: 4, cooldown: 18, projectile: 'fireball', splash: 1, vsBuilding: 0.9 }, speed: 2.0, xp: 240, bounty: 320, armor: 6, resist: 8, radius: 0.9, sight: 9, abilities: ['fire_breath'] }),
  // Encre : les ennemis de la campagne
  monster({ id: 'ink_blot', hp: 62, attack: { min: 6, max: 10, type: 'blunt', range: 1.1, cooldown: 11 }, speed: 1.9, xp: 18, bounty: 14, armor: 0, resist: 3 }),
  monster({ id: 'ink_quill', hp: 78, attack: { min: 9, max: 14, type: 'pierce', range: 5.5, cooldown: 14, projectile: 'bolt' }, speed: 2.1, xp: 32, bounty: 26, resist: 3 }),
  monster({ id: 'ink_scribe', hp: 190, attack: { min: 14, max: 22, type: 'magic', range: 5, cooldown: 16, projectile: 'magic' }, speed: 1.7, xp: 70, bounty: 60, armor: 2, resist: 6, radius: 0.4, sight: 8, abilities: ['ink_spit'] }),
  monster({ id: 'ink_boss', hp: 6500, attack: { min: 40, max: 62, type: 'blunt', range: 2.4, cooldown: 20, splash: 1.8, vsBuilding: 1.2 }, speed: 0.9, xp: 900, bounty: 800, armor: 6, resist: 8, radius: 1.2, sight: 10, abilities: ['ink_wave', 'ink_spit'] }),
  // Le Blanc : les ennemis du livre II. Ils effacent, surtout les murs.
  monster({ id: 'blank_crumb', hp: 78, attack: { min: 8, max: 13, type: 'blunt', range: 1.1, cooldown: 10 }, speed: 2.3, xp: 22, bounty: 16, armor: 1, resist: 1 }),
  monster({ id: 'blank_brush', hp: 110, attack: { min: 12, max: 18, type: 'magic', range: 5.5, cooldown: 14, projectile: 'magic' }, speed: 2.0, xp: 42, bounty: 34, armor: 1, resist: 5, abilities: ['white_out'] }),
  monster({ id: 'blank_eraser', hp: 380, attack: { min: 20, max: 30, type: 'blunt', range: 1.4, cooldown: 17, vsBuilding: 1.8 }, speed: 1.4, xp: 95, bounty: 85, armor: 8, resist: 1, radius: 0.55, abilities: ['rub_out'] }),
  monster({ id: 'blank_boss', hp: 9000, attack: { min: 50, max: 76, type: 'blunt', range: 2.6, cooldown: 20, splash: 1.9, vsBuilding: 1.5 }, speed: 0.95, xp: 1200, bounty: 1000, armor: 9, resist: 7, radius: 1.25, sight: 10, abilities: ['clean_sweep', 'white_out'] }),
  // Bêtes légendaires : objectifs disputés et missions
  monster({ id: 'leg_boar', hp: 1500, attack: { min: 24, max: 36, type: 'blunt', range: 1.7, cooldown: 15, vsBuilding: 1 }, speed: 2.2, xp: 220, bounty: 180, armor: 7, radius: 0.8, sight: 8, abilities: ['ground_slam'] }),
  monster({ id: 'leg_owl', hp: 1200, attack: { min: 20, max: 32, type: 'magic', range: 5.5, cooldown: 14, projectile: 'magic', splash: 0.8 }, speed: 2.4, xp: 220, bounty: 180, armor: 3, resist: 10, radius: 0.7, sight: 10, abilities: ['beast_roar'] }),
  monster({ id: 'leg_knight', hp: 1700, attack: { min: 26, max: 40, type: 'blade', range: 1.6, cooldown: 16, vsBuilding: 0.9 }, speed: 1.6, xp: 240, bounty: 200, armor: 10, resist: 4, radius: 0.6, sight: 8, abilities: ['beast_roar', 'ground_slam'] }),
  // Personnages à escorter
  { id: 'npc_rature', race: null, role: 'npc', hp: 420, attack: null, speed: 1.5, armor: 3, resist: 5, sight: 6, radius: 0.3, abilities: [], xp: 0, bounty: 0 },
  { id: 'npc_notary', race: null, role: 'npc', hp: 260, attack: null, speed: 1.35, armor: 2, resist: 2, sight: 5, radius: 0.3, abilities: [], xp: 0, bounty: 0 },
  // Invocations
  { id: 'sum_whelp', race: null, role: 'summon', hp: 260, attack: { min: 14, max: 22, type: 'magic', range: 3.5, cooldown: 14, projectile: 'fireball', splash: 0.7, vsBuilding: 0.7 }, speed: 2.3, armor: 3, resist: 6, sight: 7, radius: 0.5, abilities: [], xp: 30, bounty: 10 },
  { id: 'sum_skeleton', race: 'undead', role: 'summon', hp: 48, attack: { min: 5, max: 9, type: 'blade', range: 1.2, cooldown: 11 }, speed: 1.9, armor: 1, resist: 1, sight: 6, radius: 0.28, abilities: [], xp: 8, bounty: 3 },
  { id: 'sum_treant', race: 'elf', role: 'summon', hp: 300, attack: { min: 16, max: 24, type: 'blunt', range: 1.5, cooldown: 16, vsBuilding: 1.1 }, speed: 1.4, armor: 5, resist: 1, sight: 6, radius: 0.6, abilities: ['ground_slam'], xp: 40, bounty: 10 },
  { id: 'sum_golem', race: 'dwarf', role: 'summon', hp: 380, attack: { min: 18, max: 26, type: 'siege', range: 1.5, cooldown: 18, vsBuilding: 1.4 }, speed: 1.2, armor: 9, resist: 2, sight: 6, radius: 0.6, abilities: ['ground_slam'], xp: 45, bounty: 10 },
];

export const UNITS: Record<UnitTypeId, UnitDef> = Object.fromEntries([...heroes, ...others].map((u) => [u.id, u]));
export const HEROES_BY_RACE: Record<RaceId, UnitTypeId[]> = {
  human: ['human_knight', 'human_ranger', 'human_cleric', 'human_mage'],
  elf: ['elf_blade', 'elf_archer', 'elf_druid', 'elf_bard'],
  dwarf: ['dwarf_breaker', 'dwarf_crossbow', 'dwarf_priest', 'dwarf_bombardier'],
  undead: ['undead_deathknight', 'undead_ghoul', 'undead_necromancer', 'undead_banshee'],
};

/** XP totale requise pour atteindre le niveau i+1 (index 0 = niveau 1). */
export const XP_TABLE: readonly number[] = [0, 80, 200, 370, 600, 900, 1280, 1750, 2320, 3000];
export const MAX_HERO_LEVEL = 10;
