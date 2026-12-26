/**
 * Textes propres à la logique de campagne, repris par src/i18n : noms des royaumes (`kingdom.<mission>.<emplacement>`, la clé que
 * porte `scenarioMatch`) et les objets de mission absents du catalogue (la Plume de m09, les lettres de m17).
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
  ['m14.1', 'Le Royaume Immaculé', 'The Spotless Kingdom'],
  ['m16.1', 'La Crypte Javellisée', 'The Bleached Crypt'],
  ['m16.2', 'La Mine Époussetée', 'The Dusted Mine'],
  ['m19.1', 'Les Elfes Délavés', 'The Washed-Out Elves'],
  ['m19.2', 'Les Humains Amidonnés', 'The Starched Humans'],
  ['m20.1', 'Les Humains', 'The Humans'],
  ['m20.2', 'Les Elfes', 'The Elves'],
  ['m20.3', 'Les Nains', 'The Dwarves'],
];
/** Objets de mission : [identifiant, nom, description, note] par langue. */
const CARGO: readonly (readonly [id: string, fr: readonly [string, string, string], en: readonly [string, string, string]])[] = [
  ['quill',
    ['Plume qui n’a jamais raturé', 'À rapporter au palais. Son porteur court plus vite et encaisse mieux, mais ne pense plus qu’à rentrer.', 'Exposée depuis six cents ans. Personne n’a jamais osé écrire avec.'],
    ['Quill That Never Erred', 'Bring it back to the palace. Its bearer runs faster and shrugs off blows, but thinks only of getting home.', 'On display for six hundred years. Nobody ever dared write with it.']],
  ['letter_a',
    ['Lettre A', 'À rapporter au palais. Son porteur court plus vite et encaisse mieux ; s’il tombe, elle reste à terre.', 'Première de sa classe depuis toujours, et elle le fait savoir.'],
    ['Letter A', 'Bring it back to the palace. Its bearer runs faster and shrugs off blows; if he falls, it stays on the ground.', 'Top of the class since forever, and never lets you forget it.']],
  ['letter_b',
    ['Lettre B', 'À rapporter au palais. Son porteur court plus vite et encaisse mieux ; s’il tombe, elle reste à terre.', 'Sans elle, plus de bière au menu : les Nains ont décrété l’état d’urgence.'],
    ['Letter B', 'Bring it back to the palace. Its bearer runs faster and shrugs off blows; if he falls, it stays on the ground.', 'Without it there is no beer on the menu: the Dwarves declared an emergency.']],
  ['letter_c',
    ['Lettre C', 'À rapporter au palais. Son porteur court plus vite et encaisse mieux ; s’il tombe, elle reste à terre.', 'Ouverte d’un côté. On y perd régulièrement des virgules.'],
    ['Letter C', 'Bring it back to the palace. Its bearer runs faster and shrugs off blows; if he falls, it stays on the ground.', 'Open on one side. Commas keep going missing in there.']],
];
const cargo = (i: 1 | 2): Record<string, string> => Object.fromEntries(CARGO.flatMap((c) => (['name', 'desc', 'lore'] as const).map((k, n) => [`item.${c[0]}.${k}`, c[i][n]!])));
const pick = (i: 1 | 2): Record<string, string> => Object.fromEntries(NAMES.map((n) => [`kingdom.${n[0]}`, n[i]]));
export const realmTexts: Names = { fr: { ...pick(1), ...cargo(1) }, en: { ...pick(2), ...cargo(2) } };
