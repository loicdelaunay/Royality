/**
 * Fiche de chaque mission de campagne : ce que les menus, les textes, les voix et la logique partagent.
 * La logique (cartes, déclencheurs, vagues) est dans les autres fichiers de ce dossier. Données pures.
 *
 * Fil de l'histoire : dans un monde de papier, l'encre déborde. Dame Rature, scribe dont le dossier a été refusé pour
 * « case mal cochée », raye le monde ligne après ligne ; de son encrier renversé naît le Grand Pâté, une tache vivante
 * qui avale tout, elle comprise. Les quatre peuples, que rien n'accorde, finissent par signer le même formulaire.
 */
import type { BiomeId, ItemId, RaceId, ScenarioId } from '../types.ts';

/** Qui parle : le conseiller d'une race, la scribe, le notaire, l'inspecteur Blanc. */
export type Speaker = RaceId | 'rature' | 'notary' | 'inspector';
export interface MissionObjective {
  id: string; main: boolean;
  /** Quand l'objectif est réussi, exactement (pour écrire son texte, jamais affiché). Les seuils se lisent dans ObjectiveState. */
  goal: string;
  /** « Garder au moins `need` » : le vrai compte dépasse le seuil, l'interface le montre en entier. */
  floor?: true;
}
export interface MissionDialog {
  /** Suffixe de l'événement 'dialog' : la clé complète est `${mission}.${id}`. */
  id: string;
  /** Une ou deux répliques qui s'enchaînent, dans l'ordre des voix. */
  who: readonly Speaker[];
  /** Quand et pourquoi, pour écrire la réplique (jamais affiché). */
  cue: string;
}
export interface MissionMeta {
  id: ScenarioId; /** 1 à 4 : livre I, l'encre. 5 à 8 : livre II, le Blanc. */ act: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8; race: RaceId; biome: BiomeId;
  /** Difficulté annoncée, 1 à 10 au livre I, 9 à 15 au livre II. */
  level: number;
  /** Durée typique en minutes, mesurée au banc d'essai (tests/scenario/arena.ts) et un peu arrondie pour un joueur qui lit. */
  minutes: number;
  objectives: readonly MissionObjective[];
  dialogs: readonly MissionDialog[];
  /** Objet légendaire ajouté au reliquaire à la première réussite. */
  reward: ItemId | null;
  /** Ce qui rend la mission particulière, pour l'écrire et la dessiner (jamais affiché). */
  brief: string;
}
const main = (id: string, goal: string): MissionObjective => ({ id, main: true, goal });
/** Principal à préserver : garder au moins tant de choses debout. */
const keep = (id: string, goal: string): MissionObjective => ({ ...main(id, goal), floor: true });
const bonus = (id: string, goal: string): MissionObjective => ({ id, main: false, goal });
const d = (id: string, who: readonly Speaker[], cue: string): MissionDialog => ({ id, who, cue });

export const MISSIONS: readonly MissionMeta[] = [
  // ── Acte I. Humains : apprendre à régner
  { id: 'm01', act: 1, race: 'human', biome: 'meadow', level: 1, minutes: 6, reward: 'lost_banner',
    brief: 'Apprentissage, sans royaume ennemi. Bâtir une guilde, recruter deux héros, poser une prime sur le terrier voisin. À la chute du terrier, une première tache d’encre apparaît.',
    objectives: [
      main('guild', 'Achever une guilde, n’importe laquelle.'),
      main('recruit', 'Compter deux héros (0/2).'),
      main('burrow', 'Raser le terrier, puis nettoyer les taches d’encre qui en sortent (compteur : le terrier et chaque tache).'),
      bonus('no_loss', 'Aucun héros mort de toute la mission.'),
      bonus('quick', 'Finir avant le délai affiché (`until`, ne pas écrire de chiffre dans le texte).'),
    ],
    dialogs: [d('intro', ['human'], 'arrivée au pouvoir, il manque des héros'), d('guild', ['human'], 'guilde achevée : il faut recruter'), d('flag', ['human'], 'deux héros : expliquer la prime sur le terrier'), d('blot', ['human'], 'une tache d’encre sort des décombres, il n’en trouve pas le formulaire'), d('outro', ['human'], 'victoire, mais l’encre inquiète')] },
  { id: 'm02', act: 1, race: 'human', biome: 'meadow', level: 2, minutes: 9, reward: 'league_boots',
    brief: 'Escorte. Le notaire royal doit traverser la vallée jusqu’à la chancellerie avec le dossier « Encre ». Il marche seul et s’arrête quand des ennemis approchent ; trois embuscades de gobelins et de taches.',
    objectives: [
      main('escort', 'Amener le notaire à la chancellerie (compteur : bornes atteintes).'),
      main('notary', 'Le notaire survit.'),
      bonus('lairs', 'Raser les tanières de la vallée avant l’arrivée du notaire (compteur).'),
      bonus('unhurt', 'Le notaire ne passe jamais sous la moitié de ses points de vie.'),
    ],
    dialogs: [d('intro', ['human', 'notary'], 'le notaire refuse de partir sans escorte'), d('depart', ['notary'], 'il se met en marche'), d('ambush1', ['notary'], 'première embuscade'), d('ambush2', ['notary'], 'deuxième, avec de l’encre'), d('outro', ['notary', 'human'], 'le dossier est arrivé : la coupable s’appelle Rature')] },
  { id: 'm03', act: 1, race: 'human', biome: 'swamp', level: 3, minutes: 18, reward: 'mirror_shield',
    brief: 'Premier royaume adverse : des Morts-vivants vexés, IA facile. À 6 minutes, le Chevalier sans visage, un colosse, marche sur le palais du joueur.',
    objectives: [
      main('palace', 'Raser le palais mort-vivant.'),
      bonus('veteran', 'Avoir un héros de niveau 5 (compteur : meilleur niveau).'),
      bonus('knight', 'Abattre le Chevalier sans visage.'),
    ],
    dialogs: [d('intro', ['human', 'undead'], 'malentendu diplomatique avec la Nécropole'), d('knight', ['human'], 'le Chevalier sans visage arrive'), d('knight_falls', ['undead'], 'le colosse tombe, il n’était pas assuré'), d('outro', ['undead', 'human'], 'les Morts-vivants aussi perdent leurs archives dans l’encre : on se parle')] },
  // ── Acte II. Elfes : tenir et se disputer
  { id: 'm04', act: 2, race: 'elf', biome: 'meadow', level: 4, minutes: 10, reward: 'phoenix_feather',
    brief: 'Survie. Tenir 10 minutes contre des vagues d’encre de plus en plus fortes venues de deux côtés ; l’Arbre-Mère, déjà debout, ne doit pas tomber.',
    objectives: [
      main('survive', 'Tenir jusqu’au bout du compte à rebours (compteur en secondes, et `until`).'),
      main('mother', 'L’Arbre-Mère reste debout.'),
      bonus('well', 'Raser l’Encrier caché dans la forêt.'),
      bonus('houses', 'Ne perdre aucune maison.'),
    ],
    dialogs: [d('intro', ['elf'], 'l’encre ronge la lisière'), d('wave2', ['elf'], 'elles reviennent plus nombreuses'), d('scribe', ['rature'], 'première apparition de Dame Rature : elle raye'), d('last', ['elf'], 'dernière minute'), d('outro', ['elf', 'rature'], 'la forêt tient, la scribe promet une annexe')] },
  { id: 'm05', act: 2, race: 'elf', biome: 'snow', level: 5, minutes: 13, reward: 'still_hourglass',
    brief: 'Course. Cinq sceaux gardés, qui s’éveillent par paires puis celui du centre ; en rompre l’enchantement en occupant chaque autel. Un royaume nain les veut aussi : il faut en prendre trois avant lui, en 16 minutes au plus.',
    objectives: [
      main('seals', 'Rompre trois sceaux avant les Nains et avant la fin du délai (compteur 0/3).'),
      bonus('all_seals', 'Gagner sans que les Nains en aient rompu un seul.'),
      bonus('owl', 'Abattre la Chouette qui garde le sceau du centre.'),
    ],
    dialogs: [d('intro', ['elf', 'dwarf'], 'les deux conseillers se disputent les sceaux'), d('seal1', ['elf'], 'premier sceau pris'), d('rival', ['dwarf'], 'les Nains prennent un sceau'), d('taunt', ['rature'], 'Rature se moque : les sceaux ferment son encrier'), d('outro', ['elf', 'dwarf'], 'trêve à contrecœur')] },
  { id: 'm06', act: 2, race: 'elf', biome: 'desert', level: 5, minutes: 14, reward: 'golden_goose',
    brief: 'Concours de prestige à trois royaumes (Humains, Nains) : monstres, tanières et primes payées rapportent des points. Premier à 120. Règlement : ni tour ni sanctuaire.',
    objectives: [
      main('fame', 'Atteindre le premier le score de prestige (compteur : points du joueur ; rivaux dans vars.fame1 et vars.fame2).'),
      bonus('spotless', 'Ne perdre aucun bâtiment.'),
      bonus('humble', 'Gagner sans jamais agrandir le palais.'),
    ],
    dialogs: [d('intro', ['elf', 'human'], 'le grand concours d’élégance, règlement à l’appui'), d('lead', ['human'], 'le joueur passe en tête'), d('behind', ['dwarf'], 'un rival mène'), d('ink', ['rature'], 'Rature s’invite : le trophée a été rayé'), d('outro', ['elf', 'human', 'dwarf'], 'les trois jurés s’accordent : c’est l’encre qui perd')] },
  // ── Acte III. Nains : or, siège, vol
  { id: 'm07', act: 3, race: 'dwarf', biome: 'desert', level: 6, minutes: 16, reward: 'titan_hammer',
    brief: 'Économie sous pression : 5 000 or au trésor et trois comptoirs debout en même temps, en 18 minutes, avec des raids toutes les deux minutes. À mi-chemin, la mine éternue : un séisme et le Sanglier de Carton.',
    objectives: [
      main('gold', 'Réunir la somme au trésor, comptoirs debout en même temps (compteur : or au trésor).'),
      main('posts', 'Tenir trois comptoirs achevés en même temps que la somme (compteur).'),
      bonus('no_post_lost', 'Ne perdre aucun comptoir achevé.'),
      bonus('boar', 'Abattre le Sanglier de Carton.'),
    ],
    dialogs: [d('intro', ['dwarf'], 'la banque réclame, la mine a le rhume'), d('post3', ['dwarf'], 'trois comptoirs'), d('sneeze', ['dwarf'], 'la mine éternue'), d('half', ['dwarf'], 'moitié de la somme'), d('outro', ['dwarf', 'notary'], 'le notaire certifie, et apporte une carte de l’encrier')] },
  { id: 'm08', act: 3, race: 'dwarf', biome: 'snow', level: 7, minutes: 18, reward: 'dragon_egg',
    brief: 'Siège. Une forteresse de scribes (royaume humain passé à l’encre, IA normale) hérissée de tours. Le joueur part avec un Grand Canon et une escouade aguerrie. Abattre quatre tours, puis le palais.',
    objectives: [
      main('towers', 'Raser les quatre grandes tours de l’enceinte (compteur).'),
      main('palace', 'Raser le palais des scribes.'),
      bonus('cannon', 'Le Grand Canon du départ est encore debout à la fin.'),
      bonus('quick', 'Finir avant le délai affiché (`until`).'),
    ],
    dialogs: [d('intro', ['dwarf', 'rature'], 'devant la forteresse ; Rature à la fenêtre'), d('tower1', ['dwarf'], 'première tour'), d('towers', ['rature'], 'les quatre tours sont tombées, elle commence à douter'), d('outro', ['rature', 'dwarf'], 'elle s’enfuit et renverse son encrier : une forme se lève')] },
  { id: 'm09', act: 3, race: 'dwarf', biome: 'meadow', level: 7, minutes: 12, reward: 'vampire_fang',
    brief: 'Vol. La Plume qui n’a jamais raturé est exposée au cœur du royaume elfe (IA normale, d’abord endormie ; elle se rendort si l’on se fait oublier). Un héros doit la ramasser et la rapporter au palais ; l’alarme lance tout le royaume à ses trousses.',
    objectives: [
      main('grab', 'Un héros ramasse la Plume dans la cour elfe.'),
      main('bring', 'Le porteur la rapporte au palais ; s’il tombe, un autre peut la reprendre.'),
      bonus('swift', 'La rapporter avant le délai affiché (`until`).'),
      bonus('polite', 'Ne raser aucun bâtiment elfe.'),
    ],
    dialogs: [d('intro', ['dwarf'], 'emprunter, pas voler'), d('spotted', ['elf'], 'l’alarme elfe'), d('grabbed', ['dwarf'], 'la plume est prise'), d('lost', ['elf'], 'le porteur est tombé, la plume est à terre'), d('outro', ['dwarf', 'elf'], 'les Elfes apprennent pourquoi, et signent aussi')] },
  // ── Acte IV. Morts-vivants, puis tous ensemble
  { id: 'm10', act: 4, race: 'undead', biome: 'swamp', level: 8, minutes: 18, reward: 'spiral_tome',
    brief: 'Relever 60 morts tout en tenant contre trois assauts d’encre de plus en plus lourds (5, 10 et 15 minutes). Une IA encrée (elfes passés à l’encre, normale) harcèle le joueur.',
    objectives: [
      main('raised', 'Relever des morts : sorts, nécromanciens ou ennemis abattus (compteur).'),
      main('assaults', 'Repousser les trois assauts d’encre (compteur 0/3).'),
      bonus('scribes', 'Abattre des Scribes d’encre (compteur).'),
      bonus('raze', 'Raser le palais des elfes encrés.'),
    ],
    dialogs: [d('intro', ['undead'], 'embauche massive, contrat à durée très indéterminée'), d('first', ['undead'], 'premier relevé'), d('assault2', ['undead'], 'deuxième assaut'), d('assault3', ['rature', 'undead'], 'Rature perd le contrôle de son encre'), d('outro', ['rature', 'undead'], 'elle demande de l’aide, sur papier libre')] },
  { id: 'm11', act: 4, race: 'undead', biome: 'desert', level: 9, minutes: 19, reward: 'avalanche_horn',
    brief: 'Avec un allié humain (IA), tarir trois Encriers très gardés pendant qu’un royaume d’encre (IA difficile) attaque. L’allié doit survivre.',
    objectives: [
      main('wells', 'Raser les trois Encriers (compteur 0/3).'),
      main('ally', 'Le palais allié reste debout.'),
      bonus('raze', 'Raser le palais du royaume d’encre.'),
      bonus('quick', 'Finir avant le délai affiché (`until`).'),
    ],
    dialogs: [d('intro', ['undead', 'human'], 'premier contrat commun'), d('well1', ['human'], 'premier encrier tari'), d('well2', ['rature'], 'Rature explique la faille du Pâté'), d('ally', ['human'], 'l’allié est en difficulté'), d('outro', ['human', 'undead'], 'le dernier encrier tarit, mais le Pâté marche déjà')] },
  { id: 'm12', act: 4, race: 'undead', biome: 'snow', level: 10, minutes: 17, reward: 'crown_storm',
    brief: 'Final. Quatre royaumes alliés contre le Grand Pâté. Quatre minutes de préparation sous les vagues, puis le colosse marche sur les palais ; à 66 % et 33 % de ses PV il se répand en deux Encriers et reste intouchable tant qu’ils coulent.',
    objectives: [
      main('boss', 'Assécher le Grand Pâté (intouchable tant que ses Encriers coulent).'),
      keep('realms', 'Garder au moins deux royaumes debout, dont le sien (compteur : royaumes debout).'),
      bonus('all_realms', 'Finir avec les quatre palais debout.'),
      bonus('legend', 'À la fin, un héros du joueur porte un objet légendaire.'),
    ],
    dialogs: [d('intro', ['human', 'elf', 'dwarf', 'undead'], 'les quatre conseillers signent, chacun une clause'), d('boss', ['rature'], 'il arrive'), d('phase2', ['rature'], 'il se répand : tarir les encriers'), d('phase3', ['dwarf', 'elf'], 'seconde fois, plus fort'), d('outro', ['rature', 'undead'], 'le Pâté sèche'), d('epilogue', ['human', 'elf', 'dwarf', 'undead'], 'le monde est sec ; le dossier de Rature est enfin accepté')] },
  // ═════════════ Livre II : la Page blanche ═════════════
  // L'encre a séché, mais elle a laissé des traces partout. L'inspecteur Blanc, de l'Inspection générale de la Propreté, vient
  // rendre le monde impeccable : il l'efface. Poli, ganté, persuadé de bien faire. Rature, seule à savoir retracer ce qui
  // disparaît, devient l'espoir des quatre peuples. Au bout de sa règle attend la Grande Gomme.
  { id: 'm13', act: 5, race: 'human', biome: 'meadow', level: 9, minutes: 13, reward: null,
    brief: 'Deux fronts. Des Plumiers posés à l’est et à l’ouest crachent des Pelures et des Gommes qui visent les murs. Tenir le bourg déjà bâti ; chaque Plumier refermé fait cesser les vagues de son côté.',
    objectives: [
      main('cases', 'Raser les deux Plumiers (compteur 0/2).'),
      keep('town', 'Ne jamais tomber sous huit bâtiments debout (compteur : bâtiments achevés debout, palais compris, sans les maisons ni le cimetière).'),
      bonus('intact', 'Ne perdre aucune guilde ni aucun marché.'),
      bonus('quick', 'Finir avant le délai affiché (`until`).'),
    ],
    dialogs: [d('intro', ['human'], 'le grand ménage de printemps, puis le mur du fond disparaît'), d('inspector', ['inspector'], 'première apparition : il se présente et efface poliment'), d('half', ['human'], 'un Plumier refermé'), d('low', ['human'], 'le bourg fond à vue d’œil'), d('outro', ['human', 'rature'], 'Rature reconnaît la méthode : on n’efface pas, on retrace')] },
  { id: 'm14', act: 5, race: 'human', biome: 'snow', level: 10, minutes: 17, reward: null,
    brief: 'Le premier colosse. Palais 3 et arbre déjà avancé : il manque un sommet, le monument, et l’or. En face, un royaume humain blanchi (IA difficile) derrière des murs deux fois plus épais, que seuls les colosses abattent vite. Réveiller le sien, puis raser le palais.',
    objectives: [
      main('titan', 'Réveiller le colosse du royaume.'),
      main('palace', 'Raser le palais blanchi.'),
      bonus('proud', 'Le premier colosse est encore debout à la fin.'),
      bonus('quick', 'Finir avant le délai affiché (`until`).'),
    ],
    dialogs: [d('intro', ['human'], 'la statue du fondateur se plaint d’avoir froid'), d('summit', ['human'], 'sommet proclamé : place au monument'), d('risen', ['human'], 'le colosse descend de son socle'), d('counter', ['inspector'], 'l’inspecteur envoie ses Gommes contre lui'), d('outro', ['inspector', 'human'], 'il recule sans se froisser')] },
  // ── Acte VI. Elfes
  { id: 'm15', act: 6, race: 'elf', biome: 'meadow', level: 11, minutes: 15, reward: null,
    brief: 'Escorte à étapes. Rature doit retracer quatre lieux effacés de la forêt : elle marche de l’un à l’autre et dessine une minute à chacun, pendant que des vagues convergent sur elle, puis laisse sécher une minute et demie avant de repartir. Elle ne marche qu’avec un héros à portée de voix, et s’arrête si des ennemis sont proches. Ce qu’elle retrace reste au joueur : une auberge, une tour, un Arbre-Mère.',
    objectives: [
      main('redraw', 'Rature retrace les quatre lieux (compteur 0/4).'),
      main('rature', 'Rature reste en vie.'),
      bonus('steady', 'Rature ne tombe jamais sous la moitié de ses PV.'),
      bonus('erasers', 'Abattre des Gommes (compteur).'),
    ],
    dialogs: [d('intro', ['elf', 'rature'], 'les elfes et la scribe, politesse glaciale'), d('first', ['rature'], 'premier lieu retracé, un peu de travers'), d('third', ['elf'], 'la forêt revient, l’ennemi aussi'), d('inspector', ['inspector'], 'il signale qu’elle dépasse'), d('outro', ['elf', 'rature'], 'un compliment, presque')] },
  { id: 'm16', act: 6, race: 'elf', biome: 'snow', level: 12, minutes: 17, reward: null,
    brief: 'Le bal des colosses. Deux royaumes blanchis alliés (morts-vivants et nains, IA difficiles) ; chacun réveille son colosse à heure annoncée, l’un vers 7 minutes, l’autre vers 13. Abattre les deux, à l’aide des primes et du sien.',
    objectives: [
      main('titans', 'Abattre les deux colosses blanchis (compteur 0/2) ; raser leur monument avant l’heure, ou leur royaume, compte aussi.'),
      bonus('own', 'Réveiller son propre colosse.'),
      bonus('raze', 'Raser un des deux palais.'),
    ],
    dialogs: [d('intro', ['elf'], 'carton d’invitation : tenue blanche exigée'), d('warn1', ['elf'], 'le premier colosse va s’éveiller'), d('risen1', ['inspector'], 'il ouvre le bal'), d('risen2', ['elf'], 'le second entre en piste'), d('outro', ['elf', 'inspector'], 'fin du bal, l’inspecteur note tout')] },
  // ── Acte VII. Nains
  { id: 'm17', act: 7, race: 'dwarf', biome: 'desert', level: 12, minutes: 14, reward: null,
    brief: 'Les lettres volées. L’inspecteur a retiré trois lettres de l’alphabet et les garde dans trois camps du désert. Un héros doit prendre chaque lettre et la rapporter au palais ; porteur abattu, la lettre reste à terre. Un héros n’en porte qu’une. Chaque lettre rapportée rend l’ennemi plus nerveux : raids plus gros et plus rapprochés.',
    objectives: [
      main('letters', 'Rapporter les trois lettres au palais (compteur 0/3).'),
      main('time', 'Avant le délai affiché (`until`).'),
      bonus('undropped', 'Aucune lettre ne tombe à terre une fois prise.'),
      bonus('camps', 'Raser les trois camps.'),
    ],
    dialogs: [d('intro', ['dwarf'], 'il manque des lettres sur toutes les enseignes, il râle'), d('first', ['dwarf'], 'une lettre rentre, les mots reviennent'), d('dropped', ['dwarf'], 'lettre à terre'), d('second', ['inspector'], 'il réclame le retour du matériel'), d('outro', ['dwarf', 'notary'], 'le notaire relit tout à voix haute, très ému')] },
  { id: 'm18', act: 7, race: 'dwarf', biome: 'snow', level: 13, minutes: 15, reward: null,
    brief: 'Le barrage. La Grande Forge des ancêtres (le monument du colosse, déjà debout, aux murs plus épais) doit tenir 15 minutes contre des vagues venues de trois cols, menées par des Gommes de plus en plus nombreuses. Le colosse nain peut y être réveillé dès qu’on a l’or.',
    objectives: [
      main('survive', 'Tenir jusqu’au délai (`until`, réussi à échéance).'),
      main('forge', 'Le monument reste debout.'),
      bonus('titan', 'Réveiller le colosse avant la dixième minute.'),
      bonus('walls', 'Finir avec au moins six tours ou canons debout.'),
    ],
    dialogs: [d('intro', ['dwarf'], 'trois cols, une forge, et pas de retraite'), d('north', ['dwarf'], 'le col du nord cède à son tour'), d('siege', ['inspector'], 'il promet que cela ne fera pas mal'), d('last', ['dwarf'], 'dernières minutes'), d('outro', ['dwarf', 'rature'], 'la forge fume toujours ; Rature a trouvé où dort la Grande Gomme')] },
  // ── Acte VIII. Morts-vivants, puis tous ensemble
  { id: 'm19', act: 8, race: 'undead', biome: 'swamp', level: 14, minutes: 15, reward: null,
    brief: 'La grève des morts. Le cimetière est effacé : aucun héros tombé ne revient, et le joueur ne peut en perdre que dix. Il faut raser deux palais blanchis (elfes et humains, IA difficiles) qui ne sont pas alliés entre eux mais détestent tous deux le joueur.',
    objectives: [
      main('palaces', 'Raser les deux palais (compteur 0/2).'),
      main('losses', 'Ne pas perdre plus de dix héros (compteur : pertes).'),
      bonus('few', 'Perdre cinq héros au plus.'),
      bonus('titan', 'Réveiller le colosse.'),
    ],
    dialogs: [d('intro', ['undead'], 'le syndicat des défunts a voté'), d('five', ['undead'], 'cinq pertes, on fait les comptes'), d('one', ['undead'], 'un palais de moins'), d('inspector', ['inspector'], 'il propose l’oubli, sans douleur'), d('outro', ['undead', 'inspector'], 'l’oubli est refusé, sur papier noir')] },
  { id: 'm20', act: 8, race: 'undead', biome: 'desert', level: 15, minutes: 20, reward: null,
    brief: 'Final. Quatre royaumes alliés, chacun avec son monument déjà debout, contre la Grande Gomme. Elle traverse la carte vers les Humains, puis, dès sa première retraite, se retourne contre le joueur. Chaque allié réveille son colosse à un moment du combat. À 70 % et 35 % de ses PV elle se retire derrière trois Plumiers et reste intouchable tant qu’ils tiennent ; à la fin, elle est plus rapide.',
    objectives: [
      main('boss', 'User la Grande Gomme jusqu’au bout (intouchable tant que ses Plumiers tiennent).'),
      keep('realms', 'Garder au moins deux royaumes debout, dont le sien (compteur : royaumes debout).'),
      bonus('all_realms', 'Finir avec les quatre palais debout.'),
      bonus('titan', 'Finir avec son propre colosse debout.'),
    ],
    dialogs: [d('intro', ['human', 'elf', 'dwarf', 'undead'], 'quatre colosses, quatre avis'), d('boss', ['inspector'], 'il présente la Grande Gomme, avec fierté'), d('phase2', ['rature'], 'fermer les Plumiers'), d('phase3', ['inspector', 'rature'], 'il commence à s’effacer lui-même'), d('outro', ['inspector', 'rature'], 'il ne reste de lui qu’une signature, elle lui redessine un visage'), d('epilogue', ['human', 'elf', 'dwarf', 'undead'], 'le monde garde ses taches, et on y tient')] },
];
export const MISSION: Record<ScenarioId, MissionMeta> = Object.fromEntries(MISSIONS.map((m) => [m.id, m]));
/** Clé de texte et de voix d'une réplique : `campaign.${mission}.${dialogue}.${rang}`. */
export const dialogKeys = (m: MissionMeta): { key: string; who: Speaker }[] => m.dialogs.flatMap((x) => x.who.map((who, i) => ({ key: `campaign.${m.id}.${x.id}.${i}`, who })));
