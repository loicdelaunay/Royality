/**
 * Leçons : ce qu'une guilde enseigne à toute sa classe, contre de l'or. Une par niveau de guilde, de la plus simple à la plus forte :
 * première compétence, deuxième compétence, puis les maîtrises (chaque héros aguerri en choisit une). Une recherche comme une autre,
 * mais propre à une classe ; une leçon apprise le reste, même si la guilde tombe.
 */
import type { AbilityId, ResearchDef, ResearchId, UnitTypeId } from '../types.ts';
import { HEROES_BY_RACE, UNITS } from './units.ts';

const S = 10;
const TERMS: readonly { cost: number; ticks: number }[] = [{ cost: 100, ticks: 10 * S }, { cost: 220, ticks: 20 * S }, { cost: 350, ticks: 30 * S }];
/** Niveau de guilde qui ouvre les maîtrises. */
export const MASTERY_GUILD = 3;

const lessonsOf = (unit: UnitTypeId, guild: number): ResearchDef[] => {
  const role = `guild${guild + 1}` as ResearchDef['role'];
  return [
    ...UNITS[unit]!.abilities.map((ability, i): ResearchDef => ({ id: `skill_${ability}`, role, level: i + 1, ...TERMS[i]!, unit, ability })),
    { id: `master_${unit}`, role, level: MASTERY_GUILD, ...TERMS[MASTERY_GUILD - 1]!, unit },
  ];
};
export const LESSONS: Readonly<Record<UnitTypeId, readonly ResearchDef[]>> = Object.fromEntries(Object.values(HEROES_BY_RACE).flatMap((list) => list.map((u, i) => [u, lessonsOf(u, i)])));
export const LESSON_LIST: readonly ResearchDef[] = Object.values(LESSONS).flat();
/** Leçon qui apprend cette compétence de classe ; absente pour un colosse, un monstre, une maîtrise ou un objet : ceux-là n'ont pas besoin d'école. */
export const LESSON_OF: ReadonlyMap<AbilityId, ResearchDef> = new Map(LESSON_LIST.filter((l) => l.ability).map((l) => [l.ability!, l]));
export const masterLesson = (unit: UnitTypeId): ResearchId => `master_${unit}`;
