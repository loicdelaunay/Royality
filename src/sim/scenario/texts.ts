/**
 * Textes propres à la logique de campagne, repris par src/i18n : noms des royaumes (`kingdom.<mission>.<emplacement>`, la clé que
 * porte `scenarioMatch`) et la Plume de m09, objet de mission absent du catalogue.
 */
type Names = Record<'fr' | 'en', Record<string, string>>;
const NAMES: readonly (readonly [key: string, fr: string, en: string])[] = [
  ['m03.1', 'La Nécropole Vexée', 'The Offended Necropolis'],
  ['m05.1', 'Les Nains Pressés', 'The Hasty Dwarves'],
  ['m06.1', 'Comité Officiel', 'Official Committee'],
  ['m06.2', 'Pioche & Prestige', 'Pickaxe & Prestige'],
  ['m08.1', 'La Forteresse des Scribes', 'The Scribes’ Fortress'],
  ['m09.1', 'La Cour Endormie', 'The Sleeping Court'],
  ['m10.1', 'Les Elfes Encrés', 'The Inked Elves'],
  ['m11.1', 'Le Royaume Associé', 'The Partner Realm'],
  ['m11.2', 'Le Royaume d’Encre', 'The Ink Realm'],
  ['m12.1', 'Les Humains', 'The Humans'],
  ['m12.2', 'Les Elfes', 'The Elves'],
  ['m12.3', 'Les Nains', 'The Dwarves'],
];
const QUILL: Names = {
  fr: { 'item.quill.name': 'Plume qui n’a jamais raturé', 'item.quill.desc': 'À rapporter au palais. Son porteur court plus vite et encaisse mieux, mais ne pense plus qu’à rentrer.', 'item.quill.lore': 'Exposée depuis six cents ans. Personne n’a jamais osé écrire avec.' },
  en: { 'item.quill.name': 'Quill That Never Erred', 'item.quill.desc': 'Bring it back to the palace. Its bearer runs faster and shrugs off blows, but thinks only of getting home.', 'item.quill.lore': 'On display for six hundred years. Nobody ever dared write with it.' },
};
const pick = (i: 1 | 2): Record<string, string> => Object.fromEntries(NAMES.map((n) => [`kingdom.${n[0]}`, n[i]]));
export const realmTexts: Names = { fr: { ...pick(1), ...QUILL.fr }, en: { ...pick(2), ...QUILL.en } };
