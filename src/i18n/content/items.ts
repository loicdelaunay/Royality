/** Objets légendaires : pouvoir exact (chiffres des données), bonus du porteur, et une phrase de catalogue d'enchères. */
import { ITEMS } from '../../sim/content/items.ts';
import { RULES } from '../../sim/content/rules.ts';
import { TICKS_PER_SECOND, type ItemId } from '../../sim/types.ts';
import { bundle, type Entries, type Pair, type Vars } from './kit.ts';
import { modText, type AbilityText } from './mods.ts';
import { abilityVars } from './powers.ts';

interface Sheet { name: Pair; power: Pair; lore: Pair }
const SHEETS: Record<ItemId, Sheet> = {
  crown_storm: {
    name: ['Couronne d\'orage', 'Storm Crown'],
    power: ['Abat la foudre sur un groupe d\'ennemis : {amount} dégâts magiques dans un rayon de {r} cases, toutes les {cd} s.', 'Calls lightning down on a group of enemies: {amount} magic damage within {r} tiles, every {cd} s.'],
    lore: ['Déconseillée sous les arbres, sur les tours, et en général.', 'Not recommended under trees, on towers, or in general.'] },
  phoenix_feather: {
    name: ['Plume du phénix', 'Phoenix Feather'],
    power: ['Si le porteur tombe, il se relève sur place avec {rebirth} % de ses PV, au plus une fois toutes les {wait} min.', 'If the bearer falls, he rises on the spot with {rebirth}% of his HP, once every {wait} min at most.'],
    lore: ['Le phénix en réclame le retour depuis trois résurrections.', 'The phoenix has been asking for it back for three resurrections now.'] },
  titan_hammer: {
    name: ['Marteau du titan', 'Titan\'s Hammer'],
    power: ['Assène {amount} dégâts de siège à un bâtiment, toutes les {cd} s.', 'Deals {amount} siege damage to a building, every {cd} s.'],
    lore: ['Le titan s\'en servait pour les petits clous.', 'The titan used it for small nails.'] },
  league_boots: {
    name: ['Bottes de sept lieues', 'Seven-League Boots'],
    power: ['Bondit sur un ennemi jusqu\'à {range} cases, toutes les {cd} s : {amount} dégâts et {s} s d\'étourdissement.', 'Leaps at an enemy up to {range} tiles away, every {cd} s: {amount} damage and a {s} s stun.'],
    lore: ['Six lieues et demie, en réalité. Mais cela sonnait moins bien.', 'Six and a half, actually. But that did not sound as good.'] },
  mirror_shield: {
    name: ['Bouclier-miroir', 'Mirror Shield'],
    power: ['Quand un allié souffre, toute la troupe à {r} cases à la ronde subit {pct} % de dégâts en moins pendant {s} s, toutes les {cd} s.', 'When an ally is hurt, the whole band within {r} tiles takes {pct}% less damage for {s} s, every {cd} s.'],
    lore: ['L\'ennemi s\'y voit tel qu\'il est. En général, il demande à réfléchir.', 'The enemy sees himself as he truly is. He usually needs a moment to reflect.'] },
  spiral_tome: {
    name: ['Grimoire à spirale', 'Spiral-Bound Grimoire'],
    power: ['Fait sortir {count} squelettes de ses pages pendant {s} s, toutes les {cd} s.', 'Pulls {count} skeletons out of its pages for {s} s, every {cd} s.'],
    lore: ['Pages détachables, malédictions non.', 'The pages are detachable. The curses are not.'] },
  still_hourglass: {
    name: ['Sablier renversé', 'Upturned Hourglass'],
    power: ['Fige les ennemis à {r} cases à la ronde pendant {s} s, toutes les {cd} s.', 'Freezes enemies within {r} tiles for {s} s, every {cd} s.'],
    lore: ['Idéal pour finir un sandwich au milieu d\'une bataille.', 'Ideal for finishing a sandwich in the middle of a battle.'] },
  dragon_egg: {
    name: ['Œuf de dragon', 'Dragon Egg'],
    power: ['Appelle un dragonneau de {whelp} PV, qui crache le feu pendant {s} s, toutes les {cd} s.', 'Calls a dragon whelp with {whelp} HP, who breathes fire for {s} s, every {cd} s.'],
    lore: ['Ne pas servir à la coque. La mère vérifie.', 'Do not serve soft-boiled. The mother checks.'] },
  lost_banner: {
    name: ['Étendard des rois perdus', 'Banner of the Lost Kings'],
    power: ['Au combat, les alliés à {r} cases à la ronde infligent +{pct} % de dégâts pendant {s} s, toutes les {cd} s.', 'In battle, allies within {r} tiles deal +{pct}% damage for {s} s, every {cd} s.'],
    lore: ['Les rois ne sont pas morts. Ils refusent juste de demander leur chemin.', 'The kings are not dead. They just refuse to ask for directions.'] },
  golden_goose: {
    name: ['Oie aux œufs d\'or', 'Golden Goose'],
    power: ['Pond pour vous tant que son porteur est en vie. Ne la réveillez pas pour voir.', 'Lays eggs for you as long as its bearer lives. Do not wake it up to check.'],
    lore: ['Mord les percepteurs. Uniquement les percepteurs.', 'Bites tax collectors. Only tax collectors.'] },
  vampire_fang: {
    name: ['Dent de vampire', 'Vampire\'s Fang'],
    power: ['Vole {amount} PV à un ennemi au corps à corps, toutes les {cd} s.', 'Steals {amount} HP from an enemy in close combat, every {cd} s.'],
    lore: ['Perdue dans une pomme. Le vampire en rougit encore.', 'Lost in an apple. The vampire still blushes about it.'] },
  avalanche_horn: {
    name: ['Cor d\'avalanche', 'Avalanche Horn'],
    power: ['Un seul coup de cor, et les ennemis à {r} cases à la ronde s\'enfuient pendant {s} s, toutes les {cd} s.', 'One blow, and enemies within {r} tiles run away for {s} s, every {cd} s.'],
    lore: ['Interdit en montagne, en vallée, et chez ma sœur.', 'Banned in mountains, in valleys, and at my sister\'s house.'] },
};

const HOLDER: Pair = ['le porteur', 'the bearer'];
export function items(textOf: AbilityText, whelpHp: number): ReturnType<typeof bundle> {
  const e: Entries = {};
  for (const i of Object.values(ITEMS)) {
    const c = SHEETS[i.id];
    if (!c) continue;
    const bonus = modText(i.mods, textOf, HOLDER);
    e[`${i.id}.name`] = c.name;
    e[`${i.id}.desc`] = [`${c.power[0]} ${bonus[0]}`, `${c.power[1]} ${bonus[1]}`];
    e[`${i.id}.lore`] = c.lore;
  }
  const vars = (key: string): Vars => ({
    ...abilityVars(ITEMS[key.slice(0, key.lastIndexOf('.'))]?.ability ?? ''),
    rebirth: RULES.rebirthHp * 100, wait: RULES.rebirthTicks / TICKS_PER_SECOND / 60, whelp: whelpHp,
  });
  return bundle(e, 'item.', vars);
}
