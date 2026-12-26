/** Titres, situations et objectifs du livre II. */
import type { Text } from './campaign.ts';

export const BOOK2_TEXTS: Record<string, Text> = {
  m13: {
    name: ['Traces de vie', 'Traces of Life'],
    brief: ['Le bourg est bâti, il ne manque de rien, et c\'est bien le problème : quelqu\'un trouve qu\'il y en a trop. Deux Plumiers déversent des Gommes sur vos murs. Refermez-les avant que la ville ne tienne sur une feuille blanche.',
      'The town is built and lacks nothing, which is precisely the problem: someone finds there is too much of it. Two Pencil Cases are pouring Erasers onto your walls. Shut them before the town fits on a blank sheet.'],
    goals: {
      cases: ['Raser les deux Plumiers', 'Raze both Pencil Cases'],
      town: ['Garder au moins huit bâtiments debout', 'Keep at least eight buildings standing'],
      intact: ['Ne perdre aucune guilde ni aucun marché', 'Lose no guild and no market'],
      quick: ['Finir dans les temps', 'Finish in time'],
    } },
  m14: {
    name: ['Le Fondateur a froid aux pieds', 'The Founder\'s Cold Feet'],
    brief: ['Derrière ses murs blanchis, l\'ennemi ne craint pas grand monde. Il craindra quelqu\'un de grand. Proclamez un sommet, bâtissez le monument, réveillez le colosse du royaume, puis montrez-lui le chemin.',
      'Behind its whitewashed walls, the enemy fears hardly anyone. It will fear someone large. Proclaim a summit, build the monument, wake the realm\'s colossus, then show him the way.'],
    goals: {
      titan: ['Réveiller le colosse du royaume', 'Wake the realm\'s colossus'],
      palace: ['Raser le palais blanchi', 'Raze the whitewashed palace'],
      proud: ['Garder le premier colosse debout jusqu\'au bout', 'Keep the first colossus standing to the end'],
      quick: ['Finir dans les temps', 'Finish in time'],
    } },
  m15: {
    name: ['La forêt sans contour', 'The Forest Without Outlines'],
    brief: ['Quatre lieux de la forêt ont disparu, avec leurs oiseaux. Rature marche de l\'un à l\'autre et les redessine de mémoire, une bonne minute à chaque fois. Elle déteste qu\'on lui pousse le coude, et l\'ennemi ne fait que cela.',
      'Four places in the forest have vanished, birds included. Rature walks from one to the next and redraws them from memory, a good minute at a time. She hates having her elbow jogged, and the enemy does little else.'],
    goals: {
      redraw: ['Laisser Rature retracer les quatre lieux', 'Let Rature redraw all four places'],
      rature: ['Garder Rature en vie', 'Keep Rature alive'],
      steady: ['Ne jamais la laisser tomber sous la moitié de ses PV', 'Never let her drop below half her HP'],
      erasers: ['Abattre des Gommes', 'Slay Erasers'],
    } },
  m16: {
    name: ['Le bal des colosses', 'The Ball of the Colossi'],
    brief: ['Deux royaumes blanchis vous invitent à danser. Chacun réveillera son colosse, et l\'heure est écrite sur le carton. Préparez vos primes, votre propre géant si vous le pouvez, et des chaussures confortables.',
      'Two whitewashed realms invite you to dance. Each will wake its colossus, and the hour is printed on the card. Prepare your bounties, your own giant if you can, and comfortable shoes.'],
    goals: {
      titans: ['Abattre les deux colosses blanchis', 'Bring down both whitewashed colossi'],
      own: ['Réveiller votre propre colosse', 'Wake your own colossus'],
      raze: ['Raser un des deux palais', 'Raze one of the two palaces'],
    } },
  m17: {
    name: ['Trois lettres en moins', 'Three Letters Short'],
    brief: ['L\'inspecteur a rangé trois lettres de l\'alphabet, et plus une enseigne ne veut dire quoi que ce soit. Elles sont gardées dans trois camps du désert. Un héros peut en porter une à la fois : à vous de payer le voyage.',
      'The inspector has tidied away three letters of the alphabet, and not a single sign makes sense any more. They are kept in three desert camps. A hero can carry one at a time: the trip is on you.'],
    goals: {
      letters: ['Rapporter les trois lettres au palais', 'Bring the three letters back to the palace'],
      time: ['Finir avant la fin du compte à rebours', 'Finish before the countdown ends'],
      undropped: ['Ne laisser tomber aucune lettre en chemin', 'Drop no letter along the way'],
      camps: ['Raser les trois camps', 'Raze the three camps'],
    } },
  m18: {
    name: ['La forge ne s\'éteint pas', 'The Forge Stays Lit'],
    brief: ['Trois cols, une forge, et des Gommes qui arrivent de partout à la fois. La Grande Forge des ancêtres doit tenir jusqu\'au bout du compte à rebours. Son colosse dort juste derrière la porte : il ne lui manque que de l\'or.',
      'Three passes, one forge, and Erasers coming from everywhere at once. The ancestors\' Great Forge must hold until the countdown ends. Its colossus sleeps right behind the door: all he needs is gold.'],
    goals: {
      survive: ['Tenir jusqu\'à la fin du compte à rebours', 'Hold until the countdown ends'],
      forge: ['Garder la Grande Forge debout', 'Keep the Great Forge standing'],
      titan: ['Réveiller le colosse avant la dixième minute', 'Wake the colossus before the tenth minute'],
      walls: ['Finir avec six tours ou canons debout', 'Finish with six towers or cannons standing'],
    } },
  m19: {
    name: ['La grève des morts', 'The Dead on Strike'],
    brief: ['Le cimetière est fermé pour cause de grève, et de gommage. Un héros perdu ne revient pas, et le syndicat n\'en tolère que dix. Deux palais blanchis restent à raser, avec beaucoup de prudence, ce qui ne nous ressemble pas.',
      'The graveyard is closed due to strike action, and erasing. A lost hero does not come back, and the union tolerates only ten. Two whitewashed palaces remain to be razed, very carefully, which is quite unlike us.'],
    goals: {
      palaces: ['Raser les deux palais blanchis', 'Raze both whitewashed palaces'],
      losses: ['Ne pas perdre plus de dix héros', 'Lose no more than ten heroes'],
      few: ['Perdre cinq héros au plus', 'Lose five heroes at most'],
      titan: ['Réveiller votre colosse', 'Wake your colossus'],
    } },
  m20: {
    name: ['La Page blanche', 'The Blank Page'],
    brief: ['La Grande Gomme s\'est mise en marche, et derrière elle il ne reste rien, pas même l\'horizon. Quatre royaumes l\'attendent, chacun avec son colosse. Elle est intouchable tant que ses Plumiers sont ouverts : fermez, frappez, recommencez.',
      'The Great Eraser is on the move, and behind her nothing is left, not even the horizon. Four realms await her, each with its colossus. She cannot be touched while her Pencil Cases are open: shut, strike, repeat.'],
    goals: {
      boss: ['User la Grande Gomme jusqu\'au bout', 'Wear the Great Eraser down to nothing'],
      realms: ['Garder deux royaumes debout, dont le vôtre', 'Keep two realms standing, yours included'],
      all_realms: ['Finir avec les quatre palais debout', 'Finish with all four palaces standing'],
      titan: ['Finir avec votre colosse debout', 'Finish with your colossus standing'],
    } },
};
