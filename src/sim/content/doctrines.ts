/**
 * Arbre de recherche : 12 édits par race, 3 branches (richesse, guerre, savoir).
 * Rang 1 : ouvre la branche. Rang 2 : 'a' OU 'b' (il faut le rang 1). Rang 3 : le sommet (il faut un rang 2 de la branche),
 * et UN SEUL sommet par partie, toutes branches confondues. Un seul édit en préparation à la fois.
 */
import type { DoctrineBranch, DoctrineDef, DoctrineId, Mod, RaceId } from '../types.ts';

const S = 10;
const ROW = { 1: { cost: 300, ticks: 30 * S, palace: 1 }, 2: { cost: 650, ticks: 45 * S, palace: 2 }, 3: { cost: 1300, ticks: 70 * S, palace: 3 } } as const;
type Cell = readonly Mod[];
/** [rang 1, rang 2 a, rang 2 b, rang 3] */
type Column = readonly [Cell, Cell, Cell, Cell];

const TREE: Record<RaceId, Record<DoctrineBranch, Column>> = {
  human: {
    wealth: [
      [{ k: 'tax', v: 0.15 }],
      [{ k: 'income', v: 0.3, who: ['market', 'inn'] }, { k: 'houses', v: 2 }],
      [{ k: 'caravan', v: 0.5 }, { k: 'income', v: 0.3, who: ['post'] }],
      [{ k: 'income', v: 0.2 }, { k: 'tax', v: 0.1 }, { k: 'shopPrice', v: -0.25 }],
    ],
    war: [
      [{ k: 'dmg', v: 0.08 }, { k: 'xp', v: 0.15 }],
      [{ k: 'hp', v: 0.2, who: ['human_knight'] }, { k: 'armor', v: 2, who: ['human_knight'] }],
      [{ k: 'range', v: 1, who: ['human_ranger'] }, { k: 'dmg', v: 0.15, who: ['human_ranger'] }],
      [{ k: 'flagPull', v: 0.5 }, { k: 'speed', v: 0.12 }, { k: 'dmg', v: 0.1 }],
    ],
    lore: [
      [{ k: 'spellCost', v: -0.12 }],
      [{ k: 'regen', v: 1.2 }, { k: 'resCost', v: -0.35 }],
      [{ k: 'spellPower', v: 0.3 }, { k: 'spellRadius', v: 0.4 }],
      [{ k: 'spellCooldown', v: -0.25 }, { k: 'ability', v: 1, who: ['human_cleric'], ability: 'miracle' }],
    ],
  },
  elf: {
    wealth: [
      [{ k: 'forest', v: 0.3 }],
      [{ k: 'forest', v: 0.3 }, { k: 'buildTime', v: -0.25 }],
      [{ k: 'income', v: 0.35, who: ['market', 'post'] }],
      [{ k: 'grow', v: 1 }, { k: 'buildingHp', v: 0.25 }, { k: 'income', v: 0.15 }],
    ],
    war: [
      [{ k: 'speed', v: 0.1 }],
      [{ k: 'haste', v: 0.2, who: ['elf_blade'] }, { k: 'hp', v: 0.12, who: ['elf_blade'] }],
      [{ k: 'range', v: 1, who: ['elf_archer'] }, { k: 'dmg', v: 0.15, who: ['elf_archer'] }],
      [{ k: 'haste', v: 0.12 }, { k: 'ability', v: 1, who: ['elf_blade'], ability: 'leaf_storm' }],
    ],
    lore: [
      [{ k: 'regen', v: 0.8 }],
      [{ k: 'hp', v: 0.25, who: ['elf_druid'] }, { k: 'recruitCost', v: -0.25, who: ['elf_druid'] }, { k: 'spellPower', v: 0.15 }],
      [{ k: 'haste', v: 0.25, who: ['elf_bard'] }, { k: 'recruitCost', v: -0.25, who: ['elf_bard'] }, { k: 'flagPull', v: 0.25 }],
      [{ k: 'summonTime', v: 0.6 }, { k: 'spellCost', v: -0.2 }, { k: 'spellCooldown', v: -0.1 }],
    ],
  },
  dwarf: {
    wealth: [
      [{ k: 'income', v: 0.3, who: ['post'] }],
      [{ k: 'buildCost', v: -0.15 }, { k: 'buildTime', v: -0.2 }],
      [{ k: 'income', v: 1, who: ['inn'] }, { k: 'hp', v: 0.08 }],
      [{ k: 'income', v: 0.25 }, { k: 'shopPrice', v: -0.2 }],
    ],
    war: [
      [{ k: 'armor', v: 1.5 }],
      [{ k: 'vsBuilding', v: 0.4, who: ['dwarf_breaker'] }, { k: 'dmg', v: 0.1, who: ['dwarf_breaker'] }],
      [{ k: 'dmg', v: 0.2, who: ['dwarf_bombardier', 'dwarf_crossbow'] }, { k: 'recruitCost', v: -0.2, who: ['dwarf_bombardier'] }],
      [{ k: 'towerDmg', v: 0.35 }, { k: 'towerRange', v: 1.5 }, { k: 'vsBuilding', v: 0.15 }],
    ],
    lore: [
      [{ k: 'buildingHp', v: 0.2 }, { k: 'repair', v: 0.3 }],
      [{ k: 'resist', v: 4 }, { k: 'hp', v: 0.1 }],
      [{ k: 'summonTime', v: 0.5 }, { k: 'spellPower', v: 0.2 }],
      [{ k: 'regen', v: 1 }, { k: 'ability', v: 1, who: ['dwarf_priest'], ability: 'stone_heart' }],
    ],
  },
  undead: {
    wealth: [
      [{ k: 'soul', v: 0.35 }],
      [{ k: 'income', v: 0.35, who: ['house', 'inn'] }, { k: 'houses', v: 2 }],
      [{ k: 'income', v: 0.25, who: ['post'] }, { k: 'soul', v: 0.25 }],
      [{ k: 'soul', v: 0.5 }, { k: 'resCost', v: -0.4 }, { k: 'resTime', v: -0.4 }],
    ],
    war: [
      [{ k: 'hp', v: 0.08 }],
      [{ k: 'haste', v: 0.18, who: ['undead_ghoul'] }, { k: 'lifesteal', v: 0.08, who: ['undead_ghoul'] }],
      [{ k: 'hp', v: 0.18, who: ['undead_deathknight'] }, { k: 'dmg', v: 0.15, who: ['undead_deathknight'] }],
      [{ k: 'lifesteal', v: 0.08 }, { k: 'speed', v: 0.1 }, { k: 'raise', v: 0.1 }],
    ],
    lore: [
      [{ k: 'raise', v: 0.08 }],
      [{ k: 'dmg', v: 0.25, who: ['undead_banshee'] }, { k: 'range', v: 1, who: ['undead_banshee'] }],
      [{ k: 'summonTime', v: 0.3 }, { k: 'ability', v: 1, who: ['undead_necromancer'], ability: 'raise_many' }],
      [{ k: 'spellPower', v: 0.35 }, { k: 'spellCooldown', v: -0.2 }],
    ],
  },
};

const RACE_LIST: readonly RaceId[] = ['human', 'elf', 'dwarf', 'undead'];
export const BRANCHES: readonly DoctrineBranch[] = ['wealth', 'war', 'lore'];
const list: DoctrineDef[] = RACE_LIST.flatMap((race) => BRANCHES.flatMap((branch) => TREE[race][branch].map((mods, i): DoctrineDef => {
  const row = (i === 0 ? 1 : i === 3 ? 3 : 2) as 1 | 2 | 3, alt = i === 1 ? 'a' : i === 2 ? 'b' : null;
  return { id: `${race}_${branch}${row}${alt ?? ''}`, race, branch, row, alt, ...ROW[row], mods };
})));
/** Identifiants : `${race}_${branche}${rang}${a|b}`, ex. 'human_war2a', 'elf_lore3'. */
export const DOCTRINES: Record<DoctrineId, DoctrineDef> = Object.fromEntries(list.map((d) => [d.id, d]));
export const DOCTRINES_BY_RACE: Record<RaceId, readonly DoctrineDef[]> = Object.fromEntries(RACE_LIST.map((r) => [r, list.filter((d) => d.race === r)])) as unknown as Record<RaceId, readonly DoctrineDef[]>;
