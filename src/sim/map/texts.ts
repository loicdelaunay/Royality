/** Noms et descriptions des cartes, repris par src/i18n. Clés : `map.<id>.name` et `map.<id>.desc`. */
type MapTexts = Record<'fr' | 'en', Record<string, string>>;

export const mapTexts: MapTexts = {
  fr: {
    'map.two_fords.name': 'Les Deux Gués',
    'map.two_fords.desc': 'Une rivière, deux gués et un pont au milieu. Le pont est plus court. Les trolls le savent aussi.',
    'map.three_passes.name': 'Les Trois Cols',
    'map.three_passes.desc': 'Trois vallées, trois cols, trois voisins persuadés que toute cette neige leur appartient.',
    'map.oasis.name': 'L’Oasis des Quatre Soifs',
    'map.oasis.desc': 'Un lac, des palmiers, une route de caravanes\u00a0: tout le monde veut boire au même endroit, en même temps.',
    'map.causeways.name': 'Le Marais des Bottes Perdues',
    'map.causeways.desc': 'On n’y marche au sec que sur les chaussées. Le marais collectionne les bottes, parfois avec leur propriétaire.',
    'map.dragon_crown.name': 'La Couronne du Dragon',
    'map.dragon_crown.desc': 'Six royaumes autour d’un cratère en forme de couronne. Son propriétaire dort. Merci de guerroyer en silence.',
    'map.frost_fjords.name': 'Les Six Fjords',
    'map.frost_fjords.desc': 'Six presqu’îles, six ponts de glace et une mine sur chaque îlot. L’eau est froide\u00a0: négociez plutôt à terre.',
    'map.random.name': 'Terres inconnues',
    'map.random.desc': 'Une carte tirée au sort et équitable pour tous. Même la malchance y est bien répartie.',
  },
  en: {
    'map.two_fords.name': 'Twin Fords',
    'map.two_fords.desc': 'One river, two fords and a bridge in the middle. The bridge is shorter. The trolls know that too.',
    'map.three_passes.name': 'The Three Passes',
    'map.three_passes.desc': 'Three valleys, three passes, three neighbours convinced that all this snow belongs to them.',
    'map.oasis.name': 'Oasis of the Four Thirsts',
    'map.oasis.desc': 'A lake, some palm trees, a caravan road: everyone wants to drink from the same spot at the same time.',
    'map.causeways.name': 'Lost Boot Marsh',
    'map.causeways.desc': 'Only the causeways are dry. The marsh collects boots, sometimes with their owners still inside.',
    'map.dragon_crown.name': 'The Dragon’s Crown',
    'map.dragon_crown.desc': 'Six kingdoms around a crown-shaped crater. Its owner is asleep. Please wage war quietly.',
    'map.frost_fjords.name': 'The Six Fjords',
    'map.frost_fjords.desc': 'Six peninsulas, six ice bridges and a mine on every islet. The water is cold: best negotiate ashore.',
    'map.random.name': 'Uncharted Lands',
    'map.random.desc': 'A map drawn by lot, fair to everyone. Even the bad luck is evenly shared.',
  },
};
