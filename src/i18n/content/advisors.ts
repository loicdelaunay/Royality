/**
 * Conseillers royaux. Chaque réplique est aussi DITE (tools/assets/voices.ts) : phrases courtes, l'information d'abord,
 * la plaisanterie ensuite, et aucune variable.
 */
import type { AlertKind, RaceId } from '../../sim/types.ts';
import type { Pair } from './kit.ts';

export type AdvisorKey = AlertKind | 'welcome' | 'victory' | 'defeat';
export type AdvisorScript = Record<AdvisorKey, readonly Pair[]>;

/** Chambellan : emphatique, inquiet pour l'argenterie. */
const human: AdvisorScript = {
  welcome: [
    ['Bienvenue, Majesté ! Le trône est tiède, le trésor un peu moins.', 'Welcome, Majesty! The throne is warm. The treasury, rather less.'],
    ['Votre royaume vous attend, Majesté ! Il est petit, mais il est propre.', 'Your kingdom awaits, Majesty! It is small, but it is clean.'],
    ['Ah, Majesté ! Nous n\'avons touché à rien. Ou presque.', 'Ah, Majesty! We have touched nothing. Almost nothing.'],
  ],
  victory: [
    ['Victoire, Majesté ! Je n\'ai jamais douté. Enfin, jamais tout haut !', 'Victory, Majesty! I never doubted you. Never out loud, at least!'],
    ['Nous avons gagné ! Qu\'on sorte le bon cidre et les mauvais violons !', 'We have won! Bring out the good cider and the bad violins!'],
    ['Triomphe ! Vos ennemis sont à genoux. Certains cherchent leurs dents.', 'Triumph! Your enemies are on their knees. Some are looking for teeth.'],
  ],
  defeat: [
    ['Le palais est tombé, Majesté. J\'ai sauvé le parapluie.', 'The palace has fallen, Majesty. I saved the umbrella.'],
    ['Tout est perdu ! Sauf la facture des travaux.', 'All is lost! Except the builders\' invoice.'],
    ['C\'est la fin, Majesté. Dois-je annuler le banquet ?', 'It is the end, Majesty. Shall I cancel the banquet?'],
  ],
  palaceAttacked: [
    ['On attaque le palais, Majesté ! Et je suis dedans !', 'The palace is under attack, Majesty! And I am inside it!'],
    ['Le palais est assailli ! J\'ai caché la couronne dans la soupière !', 'The palace is besieged! I hid the crown in the soup tureen!'],
    ['Ils frappent à la porte du palais ! Avec un bélier !', 'They are knocking at the palace door! With a battering ram!'],
  ],
  buildingAttacked: [
    ['Un de nos bâtiments est attaqué ! L\'assurance ne couvre pas cela !', 'One of our buildings is under attack! The insurance does not cover this!'],
    ['On démolit chez nous, Majesté ! Et sans permis !', 'They are demolishing our property, Majesty! Without a permit!'],
    ['Des malotrus s\'en prennent à nos murs !', 'Ruffians are assaulting our walls!'],
  ],
  heroDied: [
    ['Un héros est tombé, Majesté. J\'ai déjà l\'épitaphe.', 'A hero has fallen, Majesty. I already have the epitaph.'],
    ['Nous avons perdu un brave ! Il devait encore deux loyers.', 'We have lost a brave soul! He still owed two months\' rent.'],
    ['Un héros de moins. Le cimetière vous adressera sa facture.', 'One hero fewer. The graveyard will send you its bill.'],
  ],
  collectorKilled: [
    ['Notre percepteur est mort ! Et l\'or avec lui, quel drame !', 'Our tax collector is dead! And the gold with him, how tragic!'],
    ['On a occis le percepteur ! Le peuple feint la tristesse.', 'The tax collector has been slain! The people are pretending to weep.'],
    ['Un percepteur en moins, Majesté. Les coffres pleurent.', 'One collector fewer, Majesty. The coffers are weeping.'],
  ],
  flagDone: [
    ['Prime versée, Majesté ! Les héros sont ravis, le trésor beaucoup moins.', 'Bounty paid, Majesty! The heroes are thrilled. The treasury, less so.'],
    ['Mission accomplie ! On me dit que c\'était « facile ».', 'Mission accomplished! I am told it was “easy”.'],
    ['La prime a fait son œuvre. L\'honneur aussi, un petit peu.', 'The bounty has done its work. So did honour, a little.'],
  ],
  buildDone: [
    ['Le chantier est terminé ! Et presque droit.', 'Construction is complete! And almost straight.'],
    ['Nouveau bâtiment inauguré ! J\'ai coupé le ruban. Et ma manche.', 'New building inaugurated! I cut the ribbon. And my sleeve.'],
    ['C\'est bâti, Majesté ! Les maçons réclament une collation.', 'It is built, Majesty! The masons demand refreshments.'],
  ],
  upgradeDone: [
    ['Amélioration terminée ! Il y a même une deuxième fenêtre.', 'Upgrade complete! There is even a second window.'],
    ['Bâtiment agrandi, Majesté ! Les voisins sont jaloux.', 'Building enlarged, Majesty! The neighbours are jealous.'],
    ['Travaux finis ! On distingue enfin l\'entrée de la sortie.', 'Works finished! One can finally tell the entrance from the exit.'],
  ],
  recruitDone: [
    ['Un nouveau héros, Majesté ! Il demande où est le buffet.', 'A new hero, Majesty! He asks where the buffet is.'],
    ['Une recrue est arrivée ! Elle a l\'air presque réveillée.', 'A recruit has arrived! Almost awake, by the look of it.'],
    ['Un brave de plus à la guilde ! Et une bouche de plus à nourrir.', 'One more brave soul at the guild! And one more mouth to feed.'],
  ],
  researchDone: [
    ['Recherche terminée ! Nos savants ont même gardé leurs sourcils.', 'Research complete! Our scholars even kept their eyebrows.'],
    ['Eurêka, Majesté ! Nos échoppes ont du neuf à vendre.', 'Eureka, Majesty! Our shops have something new to sell.'],
    ['Nos sages ont trouvé ! Ils cherchaient pourtant leurs lunettes.', 'Our sages have found it! They were looking for their glasses.'],
  ],
  resurrectDone: [
    ['Votre héros est ressuscité ! Il a très mauvaise haleine.', 'Your hero has risen! His breath is dreadful.'],
    ['Le défunt n\'est plus défunt, Majesté !', 'The deceased is no longer deceased, Majesty!'],
    ['Un héros revient d\'entre les morts ! Il réclame ses arriérés.', 'A hero is back from the dead! He wants his back pay.'],
  ],
  monsterRaid: [
    ['Des monstres marchent sur nous ! Et sans rendez-vous !', 'Monsters are marching on us! Without an appointment!'],
    ['Raid de monstres, Majesté ! Je compte beaucoup de dents !', 'Monster raid, Majesty! I count a great many teeth!'],
    ['Une horde approche ! Dois-je sortir le beau service ?', 'A horde approaches! Shall I bring out the good china?'],
  ],
  enemySighted: [
    ['L\'ennemi est en vue ! Quel mauvais goût, ces bannières.', 'Enemy in sight! Such poor taste in banners.'],
    ['Troupes ennemies repérées, Majesté ! Elles nous ont vus aussi.', 'Enemy troops spotted, Majesty! They have spotted us too.'],
    ['J\'aperçois l\'ennemi ! Il fait des gestes peu protocolaires.', 'I can see the enemy! Their gestures lack protocol.'],
  ],
  allyAttacked: [
    ['Notre allié est attaqué ! Envoyons de l\'aide, ou des fleurs.', 'Our ally is under attack! Send help, or flowers.'],
    ['On s\'en prend à nos alliés, Majesté !', 'They are attacking our allies, Majesty!'],
    ['Notre allié appelle à l\'aide ! Assez fort, d\'ailleurs.', 'Our ally is calling for help! Rather loudly, in fact.'],
  ],
  gift: [
    ['Un allié nous offre de l\'or ! Vite, avant qu\'il ne réfléchisse !', 'An ally sends us gold! Quick, before he thinks it over!'],
    ['Un présent, Majesté ! Et en or, pas en confiture !', 'A gift, Majesty! Gold this time, not jam!'],
    ['De l\'or, offert ! J\'en ai la larme au monocle.', 'Gold, freely given! There is a tear in my monocle.'],
  ],
  notEnoughGold: [
    ['Le trésor est vide, Majesté. J\'ai même secoué le coffre.', 'The treasury is empty, Majesty. I even shook the chest.'],
    ['Pas assez d\'or ! Il nous reste un bouton et une noisette.', 'Not enough gold! We have one button and a hazelnut left.'],
    ['Nos finances refusent, Majesté. Poliment.', 'Our finances decline, Majesty. Politely.'],
  ],
  edictDone: [
    ['L\'édit est proclamé, Majesté ! J\'ai lu les petites lignes. Tout haut. Deux heures.', 'The edict is proclaimed, Majesty! I read out the fine print. All two hours of it.'],
    ['Loi nouvelle, Majesté ! Le peuple applaudit. Je crois qu\'il croyait à une fête.', 'A new law, Majesty! The people are clapping. I think they expected a party.'],
    ['C\'est signé, scellé, et presque sans tache de confiture !', 'It is signed, sealed, and almost free of jam stains!'],
  ],
  itemGained: [
    ['Un objet légendaire au trésor ! Confiez-le à un héros, avant que je l\'essaie.', 'A legendary object in our treasury! Give it to a hero, before I try it on.'],
    ['Une relique, Majesté ! Choisissez son porteur. Propre de préférence.', 'A relic, Majesty! Choose who shall bear it. Someone clean, preferably.'],
    ['Quelle merveille ! Il lui faut un héros, ou à défaut une vitrine.', 'What a marvel! It needs a hero or, failing that, a display case.'],
  ],
  itemDropped: [
    ['Notre relique est à terre, Majesté ! Et personne n\'a passé le balai !', 'Our relic is on the ground, Majesty! And nobody has swept there!'],
    ['Le porteur est tombé, l\'objet aussi ! Vite, avant l\'ennemi !', 'The bearer has fallen, and so has the relic! Quick, before the enemy gets it!'],
    ['Un trésor traîne par terre ! Ma nourrice en serait malade !', 'A treasure is lying on the floor! My old nanny would be ill!'],
  ],
  questStarted: [
    ['Une relique est à gagner, Majesté ! Une petite prime motiverait nos braves.', 'A relic is up for grabs, Majesty! A small bounty would inspire our heroes.'],
    ['On signale une légende sur la carte ! Nos voisins ont sûrement lu la même affiche.', 'A legend has appeared on the map! Our neighbours surely read the same poster.'],
    ['Un défi, Majesté ! Le premier arrivé gagne. Le second écrit une lettre polie.', 'A challenge, Majesty! First come wins. Second writes a polite letter.'],
  ],
  titanRisen: [
    ['Un colosse s\'éveille, Majesté ! Le sol tremble, et ma perruque aussi.', 'A colossus awakens, Majesty! The ground trembles, and so does my wig.'],
    ['Une statue marche ! Je lui ai demandé ses papiers. Elle a marché dessus.', 'A statue is walking! I asked for its papers. It stepped on them.'],
    ['Majesté, quelque chose de très grand vient de se lever. Je propose de lui céder le passage.', 'Majesty, something very large has just stood up. I suggest we give way.'],
  ],
  questLost: [
    ['La relique nous échappe, Majesté. J\'avais déjà fait graver l\'étiquette.', 'The relic has slipped away, Majesty. I had already engraved the label.'],
    ['Trop tard ! Je propose de dire que nous n\'en voulions pas.', 'Too late! I suggest we say that we never wanted it.'],
    ['Perdu, Majesté. Restons dignes. Je boude en privé.', 'Lost, Majesty. Let us stay dignified. I shall sulk in private.'],
  ],
};

/** Grande intendante sylvestre : lasse, lyrique, légèrement au-dessus de tout cela. */
const elf: AdvisorScript = {
  welcome: [
    ['Votre Splendeur s\'éveille enfin. La forêt retenait son souffle, et moi mes remarques.', 'Your Splendour awakens at last. The forest held its breath, and I my remarks.'],
    ['Bienvenue, Votre Splendeur. Les arbres vous saluent. Ne leur serrez pas la branche.', 'Welcome, Your Splendour. The trees greet you. Please do not shake their branches.'],
    ['Voici votre royaume, Votre Splendeur. Il manque un peu de lierre.', 'Behold your realm, Your Splendour. It could use some ivy.'],
  ],
  victory: [
    ['Victoire. Avec grâce, naturellement. Nous n\'allions pas gagner autrement.', 'Victory. With grace, naturally. We were hardly going to win otherwise.'],
    ['Ils sont vaincus, Votre Splendeur. La mousse poussera très bien sur leurs ruines.', 'They are defeated, Your Splendour. Moss will do beautifully on their ruins.'],
    ['Nous triomphons ! J\'ai failli sourire.', 'We triumph! I very nearly smiled.'],
  ],
  defeat: [
    ['Le palais est tombé. Les feuilles aussi. Quelle saison détestable.', 'The palace has fallen. So have the leaves. What a dreadful season.'],
    ['C\'est fini, Votre Splendeur. Nous repousserons dans mille ans.', 'It is over, Your Splendour. We shall grow back in a thousand years.'],
    ['Vaincus... et par des gens sans la moindre élégance.', 'Defeated... and by people without a shred of elegance.'],
  ],
  palaceAttacked: [
    ['Le palais est attaqué ! Ils abîment l\'écorce, Votre Splendeur !', 'The palace is under attack! They are bruising the bark, Your Splendour!'],
    ['On assaille le palais ! C\'est grossier, et c\'est urgent !', 'The palace is being stormed! It is rude, and it is urgent!'],
    ['Le palais tremble ! Mon thé aussi !', 'The palace is shaking! And so is my tea!'],
  ],
  buildingAttacked: [
    ['Un de nos bâtiments est attaqué. Il venait à peine de fleurir.', 'One of our buildings is under attack. It had only just bloomed.'],
    ['Des brutes s\'en prennent à nos murs vivants !', 'Brutes are hacking at our living walls!'],
    ['On taille nos bâtiments ! Et ce n\'est pas la saison !', 'They are pruning our buildings! Out of season!'],
  ],
  heroDied: [
    ['Un des nôtres est retourné à la terre. Prématurément.', 'One of ours has returned to the earth. Prematurely.'],
    ['Un héros est mort, Votre Splendeur. Très joliment, m\'a-t-on dit.', 'A hero has died, Your Splendour. Very prettily, I am told.'],
    ['Une feuille tombe, un héros aussi. Surtout un héros.', 'A leaf falls, and so does a hero. Mostly a hero.'],
  ],
  collectorKilled: [
    ['Notre cueilleur de dîme est mort. L\'or, hélas, ne repousse pas.', 'Our tithe gatherer is dead. Gold, alas, does not grow back.'],
    ['On a fauché notre collecteur, Votre Splendeur !', 'Our collector has been cut down, Your Splendour!'],
    ['Le collecteur ne reviendra pas. Ni son panier.', 'The collector will not return. Nor will his basket.'],
  ],
  flagDone: [
    ['Prime versée. L\'or motive donc aussi les poètes.', 'Bounty paid. So gold inspires poets too.'],
    ['C\'est accompli, Votre Splendeur. Ils attendent des compliments.', 'It is done, Your Splendour. They are expecting compliments.'],
    ['La mission est remplie, et la bourse vidée.', 'The mission is fulfilled, and the purse emptied.'],
  ],
  buildDone: [
    ['Le bâtiment a fini de pousser. Arrosez-le de louanges.', 'The building has finished growing. Water it with praise.'],
    ['Une nouvelle construction, Votre Splendeur. Presque aussi belle qu\'un arbre.', 'A new building, Your Splendour. Almost as lovely as a tree.'],
    ['C\'est terminé. Aucun clou n\'a été blessé.', 'It is finished. No nails were harmed.'],
  ],
  upgradeDone: [
    ['Le bâtiment a grandi. Comme nous tous, sauf certains.', 'The building has grown. As have we all, with exceptions.'],
    ['Amélioration achevée. J\'ai fait ajouter une clochette.', 'Upgrade complete. I had a little bell added.'],
    ['Une branche de plus, un étage de plus. Charmant.', 'One more branch, one more floor. Charming.'],
  ],
  recruitDone: [
    ['Un héros nous rejoint. Il s\'est déjà recoiffé deux fois.', 'A hero joins us. He has already redone his hair twice.'],
    ['Nouvelle recrue, Votre Splendeur. Jeune : à peine deux siècles.', 'A new recruit, Your Splendour. Young: barely two centuries old.'],
    ['Quelqu\'un s\'est engagé. Le vent, sans doute.', 'Someone has enlisted. Blame the wind.'],
  ],
  researchDone: [
    ['La recherche est terminée. Les étoiles avaient donné la réponse, en minuscules.', 'Research is complete. The stars had the answer all along, in small print.'],
    ['Nos sages ont trouvé, Votre Splendeur. Il n\'a fallu qu\'un soupir.', 'Our sages have found it, Your Splendour. It took but a sigh.'],
    ['Du nouveau dans nos échoppes. C\'est presque utile.', 'Something new in our shops. It is almost useful.'],
  ],
  resurrectDone: [
    ['Votre héros a refleuri. Évitez de lui parler de pissenlits.', 'Your hero has bloomed again. Do not mention daisies.'],
    ['Il est revenu, Votre Splendeur. Avec un peu de mousse.', 'He has returned, Your Splendour. Slightly mossy.'],
    ['Le printemps nous rend un héros. Contre espèces.', 'Spring returns a hero to us. Cash only.'],
  ],
  monsterRaid: [
    ['Des monstres approchent ! Ils vont piétiner les jacinthes !', 'Monsters approach! They will trample the hyacinths!'],
    ['Une horde, Votre Splendeur ! On la sent d\'ici !', 'A horde, Your Splendour! One can smell it from here!'],
    ['Les bêtes arrivent sur nous. Sans la moindre chorégraphie.', 'The beasts are upon us. With no choreography whatsoever.'],
  ],
  enemySighted: [
    ['L\'ennemi est en vue. Ses couleurs jurent avec le paysage.', 'The enemy is in sight. Their colours clash with the landscape.'],
    ['Des troupes ennemies, Votre Splendeur. Elles marchent sur les fleurs.', 'Enemy troops, Your Splendour. They are treading on the flowers.'],
    ['Les branches murmurent : l\'ennemi est là.', 'The branches whisper: the enemy is here.'],
  ],
  allyAttacked: [
    ['Notre allié est attaqué. Il serait élégant d\'intervenir.', 'Our ally is under attack. It would be elegant to step in.'],
    ['On frappe chez nos alliés, Votre Splendeur !', 'They are striking our allies, Your Splendour!'],
    ['Notre allié souffre. Bruyamment.', 'Our ally is suffering. Noisily.'],
  ],
  gift: [
    ['Un allié nous envoie de l\'or. C\'est touchant, et un peu lourd.', 'An ally sends us gold. Touching, and rather heavy.'],
    ['Un présent, Votre Splendeur. Je feindrai la surprise.', 'A gift, Your Splendour. I shall feign surprise.'],
    ['De l\'or nous est offert. Remercions par un poème, c\'est gratuit.', 'We are given gold. Let us reply with a poem, it is free.'],
  ],
  notEnoughGold: [
    ['Pas assez d\'or, Votre Splendeur. Les feuilles mortes ne comptent pas.', 'Not enough gold, Your Splendour. Dead leaves do not count.'],
    ['Nos coffres sont vides. C\'est très épuré.', 'Our coffers are empty. Very minimalist.'],
    ['Il nous manque de l\'or. J\'en soupire.', 'We lack gold. I am sighing about it.'],
  ],
  edictDone: [
    ['L\'édit est proclamé. Les oiseaux l\'ont déjà mis en musique.', 'The edict is proclaimed. The birds have already set it to music.'],
    ['Voilà qui est décidé, Votre Splendeur. La forêt approuve, en bruissant un peu.', 'It is decided, Your Splendour. The forest approves, with a little rustling.'],
    ['Une loi de plus. Calligraphiée, bien sûr. Le reste n\'est que détail.', 'One more law. In calligraphy, of course. The rest is mere detail.'],
  ],
  itemGained: [
    ['Un objet légendaire, Votre Splendeur. Confiez-le à quelqu\'un qui se tient droit.', 'A legendary object, Your Splendour. Give it to someone with good posture.'],
    ['Une relique est au trésor. Un héros la porterait mieux que cette étagère.', 'A relic is in the treasury. A hero would wear it better than that shelf.'],
    ['Quelle belle pièce. Choisissez son porteur, et choisissez ses vêtements avec.', 'What a fine piece. Choose its bearer, and choose an outfit to match.'],
  ],
  itemDropped: [
    ['Notre relique gît dans l\'herbe. L\'herbe est flattée, moi non.', 'Our relic lies in the grass. The grass is flattered. I am not.'],
    ['Le porteur est tombé, l\'objet aussi. Ramassons au moins l\'objet.', 'The bearer has fallen, and the relic with him. Let us at least pick up the relic.'],
    ['Une merveille à terre, Votre Splendeur ! À la portée du premier rustre venu !', 'A marvel on the ground, Your Splendour! Within reach of any passing oaf!'],
  ],
  questStarted: [
    ['Une légende s\'éveille au loin, Votre Splendeur. Envoyons quelqu\'un d\'élégant.', 'A legend stirs in the distance, Your Splendour. Let us send someone elegant.'],
    ['Une relique attend un vainqueur. Je n\'aime pas courir, mais les autres courent déjà.', 'A relic awaits a winner. I dislike running, but the others are running already.'],
    ['Le vent murmure le mot « trésor ». Une prime l\'aiderait à parler plus fort.', 'The wind is whispering “treasure”. A bounty would help it speak up.'],
  ],
  titanRisen: [
    ['Un colosse s\'éveille. Les oiseaux se sont tus, et moi aussi, un instant.', 'A colossus awakens. The birds fell silent, and so did I, for a moment.'],
    ['Voilà un géant, Votre Splendeur. Sans aucune grâce, mais quelle présence.', 'There goes a giant, Your Splendour. No grace whatsoever, but what presence.'],
    ['La terre tremble, et mon thé aussi. Quelqu\'un a réveillé un colosse.', 'The earth shakes, and so does my tea. Someone has woken a colossus.'],
  ],
  questLost: [
    ['Trop tard, Votre Splendeur. Elle jurait avec nos rideaux, de toute façon.', 'Too late, Your Splendour. It clashed with our curtains anyway.'],
    ['La relique est perdue. Je vais soupirer près d\'une fontaine.', 'The relic is lost. I shall go and sigh beside a fountain.'],
    ['Elle nous échappe. Comme la jeunesse, mais en plus agaçant.', 'It slips away from us. Like youth, only more annoying.'],
  ],
};

/** Intendant nain : bourru, comptable dans l'âme, tutoie presque le trône. */
const dwarf: AdvisorScript = {
  welcome: [
    ['Ah, vous voilà, chef ! Les murs tiennent, la bière est fraîche. On commence ?', 'Ah, there you are, chief! Walls are up, beer is cold. Shall we start?'],
    ['Bienvenue dans la Halle, chef ! Baissez la tête. Non, plus bas.', 'Welcome to the Hall, chief! Mind your head. No, lower.'],
    ['Le royaume est prêt, chef. J\'ai compté l\'or. Trois fois.', 'The realm is ready, chief. I counted the gold. Three times.'],
  ],
  victory: [
    ['Victoire, chef ! Ouvrez les tonneaux ! Tous les tonneaux !', 'Victory, chief! Open the barrels! All the barrels!'],
    ['On a gagné ! Solide, propre, et sous le budget !', 'We won! Solid, tidy, and under budget!'],
    ['Leur palais est par terre ! C\'était du travail d\'amateur !', 'Their palace is rubble! Amateur work, that was!'],
  ],
  defeat: [
    ['La Halle est tombée, chef. Pourtant, j\'avais mis du bon mortier.', 'The Hall has fallen, chief. And I used the good mortar.'],
    ['C\'est foutu. Sauvez la bière. La bière d\'abord !', 'We\'re done for. Save the beer. Beer first!'],
    ['On a perdu, chef. Je garde quand même la facture.', 'We lost, chief. I\'m still keeping the invoice.'],
  ],
  palaceAttacked: [
    ['On attaque la Halle, chef ! Sortez-moi ces clous de là !', 'They\'re attacking the Hall, chief! Get those louts out of here!'],
    ['Ils tapent sur le palais ! Mon palais ! Au marteau !', 'They\'re bashing the palace! My palace! With hammers!'],
    ['Le palais est attaqué ! Tout le monde aux portes, et vite !', 'The palace is under attack! Everyone to the gates, quick!'],
  ],
  buildingAttacked: [
    ['On casse un de nos bâtiments, chef ! Il était neuf !', 'They\'re wrecking one of our buildings, chief! It was brand new!'],
    ['Quelqu\'un tape sur nos murs ! Et il tape mal !', 'Someone\'s hitting our walls! And hitting them badly!'],
    ['Bâtiment attaqué ! Qui va payer les réparations, hein ?', 'Building under attack! Who\'s paying for repairs, eh?'],
  ],
  heroDied: [
    ['On a perdu un gars, chef. On lèvera un verre. Ou douze.', 'We lost a good one, chief. We\'ll raise a glass. Or twelve.'],
    ['Un héros est tombé. De pas très haut, mais quand même.', 'A hero has fallen. Not from very high, but still.'],
    ['Un des nôtres a rejoint les ancêtres. Il doit encore une tournée.', 'One of ours joined the ancestors. He still owes a round.'],
  ],
  collectorKilled: [
    ['Ils ont eu le comptable, chef ! Avec l\'or ! AVEC L\'OR !', 'They got the accountant, chief! With the gold! WITH THE GOLD!'],
    ['Notre collecteur est mort ! Je tiens le compte des coupables.', 'Our collector is dead! I am keeping a tally of the culprits.'],
    ['On a tué le collecteur ! C\'est un crime. Fiscal.', 'They killed the collector! That\'s a crime. A tax crime.'],
  ],
  flagDone: [
    ['Prime payée, chef. Ça fait mal, mais c\'est réglé.', 'Bounty paid, chief. It hurts, but it\'s settled.'],
    ['Boulot terminé ! J\'ai demandé un reçu.', 'Job done! I asked for a receipt.'],
    ['La prime est partie. L\'ennui aussi.', 'The bounty\'s gone. So is the problem.'],
  ],
  buildDone: [
    ['Bâtiment terminé, chef ! J\'ai sauté dessus, ça tient.', 'Building finished, chief! I jumped on it, it holds.'],
    ['C\'est monté ! D\'aplomb, au millimètre !', 'It\'s up! Dead level, to the hair!'],
    ['Chantier fini ! Il reste trois briques. Ne cherchez pas.', 'Site finished! Three bricks left over. Don\'t ask.'],
  ],
  upgradeDone: [
    ['Amélioration finie ! Plus gros, plus lourd, plus beau !', 'Upgrade done! Bigger, heavier, prettier!'],
    ['On a renforcé, chef. Même le vent fait le tour.', 'We reinforced it, chief. Even the wind goes around.'],
    ['Travaux terminés ! Et dans les temps, notez-le !', 'Works complete! And on schedule, write that down!'],
  ],
  recruitDone: [
    ['Un nouveau gaillard, chef ! Bonne poigne, belle barbe.', 'A new recruit, chief! Good grip, fine beard.'],
    ['Recrue arrivée ! Elle a déjà trouvé le tonneau.', 'Recruit\'s here! Already found the barrel.'],
    ['Un héros de plus ! J\'ai commandé un tabouret.', 'One more hero! I\'ve ordered a stool.'],
  ],
  researchDone: [
    ['Recherche finie ! On a cassé trois enclumes, mais ça marche.', 'Research done! We broke three anvils, but it works.'],
    ['Du neuf à vendre, chef ! Faites chauffer la caisse !', 'New goods to sell, chief! Warm up the till!'],
    ['Nos forgerons ont trouvé ! C\'était derrière l\'établi.', 'Our smiths found it! It was behind the workbench.'],
  ],
  resurrectDone: [
    ['Votre héros est revenu, chef ! Les ancêtres ronflaient trop.', 'Your hero\'s back, chief! The ancestors snored too much.'],
    ['Il est debout ! Un peu poussiéreux, mais debout !', 'He\'s up! A bit dusty, but up!'],
    ['Ressuscité, comme neuf ! Ou presque : pas de garantie.', 'Resurrected, good as new! Nearly: no warranty.'],
  ],
  monsterRaid: [
    ['Des monstres arrivent, chef ! Fermez la cave d\'abord !', 'Monsters coming, chief! Lock the cellar first!'],
    ['Raid de bestioles ! Et des grosses !', 'Critter raid! And big ones!'],
    ['Une horde droit sur nous ! À vos marteaux !', 'A horde, headed straight for us! Hammers out!'],
  ],
  enemySighted: [
    ['L\'ennemi est là, chef ! Il est grand. Trop grand.', 'Enemy ahead, chief! They\'re tall. Too tall.'],
    ['Je vois l\'ennemi ! Leurs casques sont mal rivetés.', 'I see the enemy! Their helmets are badly riveted.'],
    ['Troupes ennemies en vue ! Je sors le grand marteau.', 'Enemy troops in sight! Getting the big hammer.'],
  ],
  allyAttacked: [
    ['Notre allié se fait cogner, chef ! On y va ?', 'Our ally\'s taking a beating, chief! Shall we?'],
    ['On attaque les copains ! C\'est non !', 'They\'re attacking our mates! Not having it!'],
    ['L\'allié est attaqué ! Il me doit de l\'or, sauvez-le !', 'Our ally\'s under attack! He owes me gold, save him!'],
  ],
  gift: [
    ['De l\'or d\'un allié ! J\'ai mordu dedans, il est vrai !', 'Gold from an ally! I bit it. It\'s real!'],
    ['Un cadeau, chef ! Je n\'y crois pas. Je recompte.', 'A gift, chief! I don\'t believe it. Counting again.'],
    ['On nous donne de l\'or ! J\'ai quelque chose dans l\'œil.', 'They gave us gold! There\'s something in my eye.'],
  ],
  notEnoughGold: [
    ['Pas assez d\'or, chef. Et je ne fais pas crédit.', 'Not enough gold, chief. And I don\'t do credit.'],
    ['Le coffre sonne creux. Ça me fend la barbe.', 'The chest sounds hollow. Breaks my beard, that does.'],
    ['Trop cher pour nous, chef. Je l\'ai dit doucement.', 'Too pricey for us, chief. I said it gently.'],
  ],
  edictDone: [
    ['C\'est gravé, chef ! Dans la pierre ! Pas question de changer d\'avis !', 'It\'s carved, chief! In stone! No changing your mind now!'],
    ['Édit proclamé ! Les gars ont tapé du poing sur la table. La table a cédé.', 'Edict proclaimed! The lads banged on the table. The table gave in.'],
    ['Nouvelle loi, chef ! Courte, solide, et qui tient debout toute seule.', 'New law, chief! Short, sturdy, and stands up by itself.'],
  ],
  itemGained: [
    ['Du légendaire au coffre, chef ! Donnez ça à un héros, ça rouille, sinon !', 'Legendary stuff in the vault, chief! Give it to a hero or it\'ll rust!'],
    ['Ça, c\'est de la belle ouvrage ! Reste à trouver des mains pour la tenir.', 'Now that is fine work! We just need a pair of hands to hold it.'],
    ['Une relique, chef ! Je l\'ai pesée, mordue et rangée. À vous de choisir le porteur.', 'A relic, chief! I weighed it, bit it and shelved it. You pick who carries it.'],
  ],
  itemDropped: [
    ['La relique est par terre, chef ! Ramassez ! RAMASSEZ !', 'The relic\'s on the ground, chief! Pick it up! PICK IT UP!'],
    ['Le porteur est tombé ! L\'objet n\'a rien, j\'ai entendu le bon bruit.', 'The bearer\'s down! The relic\'s fine, I heard the right clang.'],
    ['Du légendaire dans la boue ! Que quelqu\'un y aille, et avec un chiffon !', 'Legendary goods in the mud! Somebody get over there, and take a cloth!'],
  ],
  questStarted: [
    ['Il y a une relique à prendre, chef ! Une prime, et les gars y sont déjà !', 'There\'s a relic to grab, chief! One bounty and the lads are halfway there!'],
    ['Du légendaire en vue ! Et c\'est au premier qui cogne assez fort !', 'Legendary loot ahead! And it goes to whoever hits hardest!'],
    ['Ça brille là-bas, chef. Ça brille cher. Faut y aller.', 'Something\'s shining over there, chief. Shining expensively. We should go.'],
  ],
  titanRisen: [
    ['Ha ! Un colosse debout ! Ça, chef, c\'est du solide !', 'Ha! A colossus on its feet! Now that, chief, is solid work!'],
    ['Le plafond de la mine a tremblé, chef ! Y a un géant qui se promène !', 'The mine ceiling shook, chief! There is a giant out for a stroll!'],
    ['Un colosse, chef ! Si c\'est le nôtre, on trinque. Sinon, on trinque plus vite.', 'A colossus, chief! If it is ours, we drink. If not, we drink faster.'],
  ],
  questLost: [
    ['Raté, chef. La relique est partie. Je vais compter autre chose.', 'Missed it, chief. The relic\'s gone. I\'ll go and count something else.'],
    ['Trop tard ! La prochaine fois, on part avant le deuxième tonneau.', 'Too late! Next time, we leave before the second barrel.'],
    ['Perdu ! C\'était sûrement du plaqué. Sûrement. Laissez-moi seul.', 'Lost it! It was probably just gold plate. Probably. Leave me alone.'],
  ],
};

/** Notaire des défunts : voix d'outre-tombe, vocabulaire de succession. */
const undead: AdvisorScript = {
  welcome: [
    ['Votre Feue Majesté est de retour. Toutes nos condoléances.', 'Your Late Majesty has returned. Our deepest condolences.'],
    ['Bienvenue parmi les morts, Feue Majesté. L\'ambiance est calme.', 'Welcome among the dead, Late Majesty. The mood is quiet.'],
    ['Le royaume est à vous, à perpétuité. C\'est dans le testament.', 'The realm is yours, in perpetuity. It says so in the will.'],
  ],
  victory: [
    ['Victoire, Feue Majesté. L\'ennemi repose. Dessous.', 'Victory, Late Majesty. The enemy is at rest. Underneath.'],
    ['Nous avons gagné. J\'en suis mort de joie. Façon de parler.', 'We have won. I am dead with joy. In a manner of speaking.'],
    ['Leurs royaumes nous reviennent en héritage. Signez ici.', 'Their kingdoms are ours by inheritance. Sign here.'],
  ],
  defeat: [
    ['La nécropole est tombée. Nous revoilà morts, Feue Majesté.', 'The necropolis has fallen. Dead again, Late Majesty.'],
    ['C\'est la fin. Enfin, la deuxième.', 'It is the end. Well, the second one.'],
    ['Défaite. Je ferai suivre le courrier au cimetière.', 'Defeat. I shall have the mail forwarded to the graveyard.'],
  ],
  palaceAttacked: [
    ['On attaque la nécropole ! Même enterrés, on nous dérange !', 'The necropolis is under attack! Buried, and still disturbed!'],
    ['Le palais est assailli, Feue Majesté ! C\'est une question de vie ou de... enfin, de mort.', 'The palace is besieged, Late Majesty! It is a matter of life or... well, of death.'],
    ['Ils profanent le palais ! Réveillez tout le monde !', 'They are desecrating the palace! Wake everyone up!'],
  ],
  buildingAttacked: [
    ['Un de nos bâtiments est attaqué. Il y a des gens qui dorment, dedans.', 'One of our buildings is under attack. People are sleeping in there.'],
    ['On casse nos tombeaux, Feue Majesté ! Quel manque de savoir-mourir !', 'They are smashing our tombs, Late Majesty! No sense of dying etiquette!'],
    ['Atteinte à nos murs. Je prépare une mise en demeure. Dernière.', 'An assault on our walls. I am drafting a final notice. Very final.'],
  ],
  heroDied: [
    ['Un héros est mort. De nouveau. Il commence à maîtriser.', 'A hero has died. Again. He is getting the hang of it.'],
    ['Nous avons perdu quelqu\'un, Feue Majesté. Au sens strict.', 'We have lost someone, Late Majesty. In the strict sense.'],
    ['Un héros s\'est éteint. Il n\'éclairait pas beaucoup.', 'A hero has gone out. He was never very bright.'],
  ],
  collectorKilled: [
    ['L\'huissier est mort. Enfin, davantage. L\'or a disparu.', 'The bailiff is dead. Well, deader. The gold is gone.'],
    ['Notre collecteur ne répond plus. L\'ennemi hérite de tout.', 'Our collector no longer responds. The enemy inherits everything.'],
    ['On a tué l\'huissier, Feue Majesté. Même mort, il était détesté.', 'The bailiff was killed, Late Majesty. Hated even in death.'],
  ],
  flagDone: [
    ['Prime versée aux ayants droit. Dossier clos.', 'Bounty paid to the beneficiaries. Case closed.'],
    ['C\'est exécuté, Feue Majesté. Quelqu\'un aussi, probablement.', 'It has been executed, Late Majesty. So has someone, probably.'],
    ['Mission accomplie. Le trésor a rendu l\'âme, un peu.', 'Mission accomplished. The treasury died a little.'],
  ],
  buildDone: [
    ['Bâtiment achevé. Humide, sombre, parfait.', 'Building complete. Damp, dark, perfect.'],
    ['Le chantier est enterré. Pardon : terminé.', 'The project is buried. Pardon me: finished.'],
    ['Nouvelle demeure, Feue Majesté. La dernière, pour certains.', 'A new abode, Late Majesty. The last one, for some.'],
  ],
  upgradeDone: [
    ['Amélioration terminée. Encore plus lugubre, comme demandé.', 'Upgrade complete. Even gloomier, as requested.'],
    ['Nous avons creusé un étage de plus. Vers le bas.', 'We dug another floor. Downwards.'],
    ['Travaux finis, Feue Majesté. Les courants d\'air sont neufs.', 'Works finished, Late Majesty. The draughts are brand new.'],
  ],
  recruitDone: [
    ['Un nouveau mort nous rejoint. Il est très frais.', 'A new corpse joins us. He is very fresh.'],
    ['Recrue exhumée, Feue Majesté. Il manque peut-être un doigt.', 'Recruit exhumed, Late Majesty. Possibly missing a finger.'],
    ['Un héros s\'est levé pour nous. Du mauvais pied, et du seul.', 'A hero has risen for us. On the wrong foot. His only one.'],
  ],
  researchDone: [
    ['Recherche terminée. Aucun survivant, mais de bons résultats.', 'Research complete. No survivors, but good results.'],
    ['Nos érudits ont fini. Eux aussi, d\'ailleurs.', 'Our scholars have finished. In every sense.'],
    ['Du neuf dans nos échoppes, Feue Majesté. Enfin, du moins vieux.', 'Something new in our shops, Late Majesty. Well, less old.'],
  ],
  resurrectDone: [
    ['Votre héros est relevé. L\'administration s\'excuse pour l\'attente.', 'Your hero has risen. The office apologises for the wait.'],
    ['Il est revenu, Feue Majesté. Il connaît le chemin, maintenant.', 'He is back, Late Majesty. He knows the way by now.'],
    ['Résurrection validée, tampon à l\'appui.', 'Resurrection approved. Stamped in triplicate.'],
  ],
  monsterRaid: [
    ['Des monstres approchent. Vivants, hélas. Pour l\'instant.', 'Monsters approach. Alive, alas. For now.'],
    ['Une horde, Feue Majesté ! Elle va réveiller les morts !', 'A horde, Late Majesty! It will wake the dead!'],
    ['Raid de bêtes ! Rentrez les os !', 'Beast raid! Bring in the bones!'],
  ],
  enemySighted: [
    ['L\'ennemi est en vue. Il respire. C\'est écœurant.', 'The enemy is in sight. They are breathing. Disgusting.'],
    ['Des vivants à l\'horizon, Feue Majesté. Futurs collègues ?', 'Living folk on the horizon, Late Majesty. Future colleagues?'],
    ['Troupes ennemies repérées. Je prends leurs mesures.', 'Enemy troops spotted. I am taking their measurements.'],
  ],
  allyAttacked: [
    ['Notre allié est attaqué. Il est encore vivant, faites vite.', 'Our ally is under attack. Still alive, so do hurry.'],
    ['On attaque nos alliés, Feue Majesté. Je prépare deux dossiers.', 'Our allies are under attack, Late Majesty. I am opening two files.'],
    ['L\'allié agonise. Je connais, c\'est désagréable.', 'Our ally is dying. I know the feeling, most unpleasant.'],
  ],
  gift: [
    ['Un allié nous lègue de l\'or. De son vivant, c\'est rare.', 'An ally bequeaths us gold. While alive, how unusual.'],
    ['Une donation, Feue Majesté. Je cherche le piège.', 'A donation, Late Majesty. I am looking for the catch.'],
    ['De l\'or nous est offert. Ma mâchoire en tombe. Vraiment.', 'We are given gold. My jaw dropped. Literally.'],
  ],
  notEnoughGold: [
    ['Fonds insuffisants, Feue Majesté. Le coffre est un cercueil vide.', 'Insufficient funds, Late Majesty. The chest is an empty coffin.'],
    ['Pas assez d\'or. Il faudrait que quelqu\'un meure.', 'Not enough gold. Someone would have to die.'],
    ['Le trésor est mort. Lui non plus ne se relève pas seul.', 'The treasury is dead. It will not rise on its own either.'],
  ],
  edictDone: [
    ['L\'édit entre en vigueur, Feue Majesté. Il nous survivra, ce n\'est pas difficile.', 'The edict is in force, Late Majesty. It will outlive us, which is not hard.'],
    ['Proclamé, enregistré, archivé. Les défunts n\'ont émis aucune objection.', 'Proclaimed, recorded, filed. The deceased have raised no objection.'],
    ['Vos dernières volontés sont faites, Feue Majesté. En attendant les suivantes.', 'Your last wishes are done, Late Majesty. Until the next ones.'],
  ],
  itemGained: [
    ['Un legs exceptionnel, Feue Majesté. Il manque le nom du bénéficiaire : un héros.', 'An exceptional bequest, Late Majesty. It only needs a beneficiary: a hero.'],
    ['Une relique est au trésor. Son dernier porteur ne s\'est pas plaint. Il n\'a rien pu dire.', 'A relic is in the treasury. Its last bearer made no complaint. He could not.'],
    ['Objet légendaire reçu. À confier à un héros, contre signature et sans garantie.', 'Legendary object received. Give it to a hero, against signature, without warranty.'],
  ],
  itemDropped: [
    ['Le porteur est mort, sa relique est à terre. Succession ouverte. Dépêchons.', 'The bearer is dead, the relic is on the ground. The estate is open. Make haste.'],
    ['Un bien sans maître traîne, Feue Majesté. J\'aimerais qu\'il ait un maître. Nous.', 'Unclaimed property is lying about, Late Majesty. I want it claimed. By us.'],
    ['La relique est tombée. L\'ennemi n\'a pas qualité pour hériter.', 'The relic has fallen. The enemy is not entitled to inherit.'],
  ],
  questStarted: [
    ['Une relique est mise en jeu, Feue Majesté. Je vois déjà venir des héritiers.', 'A relic is at stake, Late Majesty. I can already see heirs approaching.'],
    ['On signale une légende. Je recommande une prime, et des volontaires déjà morts.', 'A legend has been reported. I advise a bounty, and volunteers who are already dead.'],
    ['Un objet cherche un propriétaire. Soyons les premiers sur l\'acte.', 'An object seeks an owner. Let us be first on the deed.'],
  ],
  titanRisen: [
    ['Un colosse s\'est levé, Feue Majesté. Même les nôtres se sont redressés pour voir.', 'A colossus has risen, Late Majesty. Even our own sat up to look.'],
    ['Quelque chose de colossal marche. Je préviens le cimetière : il faudra agrandir.', 'Something colossal is walking. I shall warn the graveyard: we must extend.'],
    ['Un géant debout. J\'admire. Mourir couché est devenu si banal.', 'A giant on its feet. I admire it. Dying in bed has become so ordinary.'],
  ],
  questLost: [
    ['La relique nous échappe. Je classe l\'affaire. Au fond. Sous le caveau.', 'The relic has escaped us. Case closed. And buried. Under the vault.'],
    ['Perdu, Feue Majesté. Nous avons l\'éternité pour nous en remettre.', 'Lost, Late Majesty. We have eternity to get over it.'],
    ['Trop tard. C\'est un peu notre devise, à bien y réfléchir.', 'Too late. That is rather our motto, come to think of it.'],
  ],
};

export const ADVISORS: Record<RaceId, AdvisorScript> = { human, elf, dwarf, undead };
export const ADVISOR_NAMES: Record<RaceId, Pair> = {
  human: ['Hippolyte de Bassecourt, chambellan', 'Hippolyte de Bassecourt, Chamberlain'],
  elf: ['Dame Ophélianthe, grande intendante', 'Lady Ophelianthe, High Steward'],
  dwarf: ['Maître Grobedaine, intendant', 'Master Grobedaine, Steward'],
  undead: ['Maître Malemort, notaire des défunts', 'Master Malemort, Notary to the Deceased'],
};
