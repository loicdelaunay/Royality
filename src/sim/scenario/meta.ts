/**
 * Fiche de chaque mission de campagne : ce que les menus, les textes, les voix et la logique partagent.
 * La logique (cartes, déclencheurs, vagues) est dans les autres fichiers de ce dossier. Données pures.
 *
 * Fil de l'histoire : dans un monde de papier, l'encre déborde. Dame Rature, scribe dont le dossier a été refusé pour
 * « case mal cochée », raye le monde ligne après ligne ; de son encrier renversé naît le Grand Pâté, une tache vivante
 * qui avale tout, elle comprise. Les quatre peuples, que rien n'accorde, finissent par signer le même formulaire.
 */
import type { BiomeId, ItemId, RaceId, ScenarioId } from '../types.ts';

/** Qui parle : le conseiller d'une race, la scribe, le notaire. */
export type Speaker = RaceId | 'rature' | 'notary';
export interface MissionObjective {
  id: string; main: boolean;
  /** Quand l'objectif est réussi, exactement (pour écrire son texte, jamais affiché). Les seuils se lisent dans ObjectiveState. */
  goal: string;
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
  id: ScenarioId; act: 1 | 2 | 3 | 4; race: RaceId; biome: BiomeId;
  /** Difficulté annoncée, 1 à 10. */
  level: number;
  /** Durée typique en minutes, mesurée au banc d'essai (tests/scenario/arena.ts) et un peu arrondie pour un joueur qui lit. */
  minutes: number;
  objectives: readonly MissionObjective[];
  dialogs: readonly MissionDialog[];
  /** Objet légendaire ajouté au reliquaire à la première réussite. */
  reward: ItemId;
  /** Ce qui rend la mission particulière, pour l'écrire et la dessiner (jamais affiché). */
  brief: string;
}
const main = (id: string, goal: string): MissionObjective => ({ id, main: true, goal });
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
      main('realms', 'Garder au moins deux royaumes debout, dont le sien (compteur : royaumes debout).'),
      bonus('all_realms', 'Finir avec les quatre palais debout.'),
      bonus('legend', 'À la fin, un héros du joueur porte un objet légendaire.'),
    ],
    dialogs: [d('intro', ['human', 'elf', 'dwarf', 'undead'], 'les quatre conseillers signent, chacun une clause'), d('boss', ['rature'], 'il arrive'), d('phase2', ['rature'], 'il se répand : tarir les encriers'), d('phase3', ['dwarf', 'elf'], 'seconde fois, plus fort'), d('outro', ['rature', 'undead'], 'le Pâté sèche'), d('epilogue', ['human', 'elf', 'dwarf', 'undead'], 'le monde est sec ; le dossier de Rature est enfin accepté')] },
];
export const MISSION: Record<ScenarioId, MissionMeta> = Object.fromEntries(MISSIONS.map((m) => [m.id, m]));
/** Clé de texte et de voix d'une réplique : `campaign.${mission}.${dialogue}.${rang}`. */
export const dialogKeys = (m: MissionMeta): { key: string; who: Speaker }[] => m.dialogs.flatMap((x) => x.who.map((who, i) => ({ key: `campaign.${m.id}.${x.id}.${i}`, who })));
