/**
 * Journal des versions, montré depuis l'accueil. La première entrée est la version en cours : un essai vérifie qu'elle porte le
 * numéro de package.json, si bien qu'aucune version ne se publie sans dire ce qu'elle change. Écrit pour les joueurs, pas pour nous.
 */
import type { Pair } from '../../i18n/content/kit.ts';

export interface Release { version: string; /** AAAA-MM-JJ */ date: string; notes: readonly Pair[] }
export const CHANGELOG: readonly Release[] = [
  { version: '0.4.1', date: '2026-12-26', notes: [
    ['Le reliquaire de la campagne n\'est plus coupé en bas de l\'écran.', 'The campaign reliquary is no longer cut off at the bottom of the screen.'],
  ] },
  { version: '0.4.0', date: '2026-12-26', notes: [
    ['Campagne, livre II : « La Page blanche », huit missions plus difficiles et un nouvel ennemi, à ouvrir en battant le Grand Pâté.', 'Campaign, Book II: “The Blank Page”, eight harder missions and a new enemy, unlocked by beating the Great Blot.'],
    ['Quatre monuments de fin de partie : palais au niveau 3 et un sommet de l\'arbre des édits suffisent à les bâtir.', 'Four late-game monuments: a level 3 palace and one summit of the edict tree are enough to build them.'],
    ['Chaque monument réveille un colosse, un seul à la fois : statue du Fondateur, Cerf-Forêt, Nain à vapeur ou Grand-Oncle Fémur.', 'Each monument wakes a colossus, one at a time: the Founder\'s statue, the Forest Stag, the Steam Dwarf or Great-Uncle Femur.'],
    ['Les guildes enseignent les compétences : trois niveaux, une leçon plus forte et une place de héros de plus à chaque fois. Une leçon sert à toute la classe.', 'Guilds now teach skills: three levels, each with a stronger lesson and one more hero slot. A lesson benefits the whole class.'],
    ['Quatre nouvelles compétences pour l\'archère elfe, l\'arbalétrier, le bombardier et la goule.', 'Four new skills for the elven archer, the crossbowman, the bombardier and the ghoul.'],
    ['Les parties solo commencées avant cette version ne peuvent pas être reprises.', 'Solo games started before this version cannot be resumed.'],
  ] },
  { version: '0.3.4', date: '2026-12-26', notes: [
    ['Onze répliques des conseillers étaient lues avec une prononciation anglaise : elles sont redites en français.', 'Eleven advisor lines in French were read with English pronunciation: they have been recorded again.'],
  ] },
  { version: '0.3.3', date: '2026-12-25', notes: [
    ['Une application Android, à télécharger avec chaque version sur GitHub : plein écran, et toujours à jour.', 'An Android app, available with each version on GitHub: full screen and always up to date.'],
  ] },
  { version: '0.3.2', date: '2026-12-25', notes: [
    ['Un bâtiment en cours d\'amélioration se couvre d\'un échafaudage et de marteaux au travail, avec sa barre d\'avancement.', 'A building being upgraded now gets scaffolding and busy hammers, with a progress bar.'],
  ] },
  { version: '0.3.1', date: '2026-12-25', notes: [
    ['Le numéro de version et ce journal s\'affichent sur l\'écran d\'accueil.', 'The version number and this journal now appear on the title screen.'],
  ] },
  { version: '0.3.0', date: '2026-12-25', notes: [
    ['Au niveau 5, chaque héros apprend une maîtrise, à choisir entre deux : 32 nouvelles compétences pour les 16 classes.', 'At level 5, every hero learns a mastery, one of two to pick: 32 new skills for the 16 classes.'],
    ['Soigner et protéger les siens donne de l\'expérience.', 'Healing and protecting allies now grants experience.'],
    ['Les parties solo commencées avant cette version ne peuvent pas être reprises.', 'Solo games started before this version cannot be resumed.'],
  ] },
  { version: '0.2.1', date: '2026-12-25', notes: [
    ['Les titres de l\'accueil ne débordent plus sur les écrans de portable.', 'Titles on the home screen no longer overflow on laptop screens.'],
  ] },
  { version: '0.2.0', date: '2026-12-25', notes: [
    ['Campagne : une histoire en 12 missions, trois réglages de difficulté.', 'Campaign: one story in 12 missions, with three difficulty settings.'],
    ['Douze objets légendaires à gagner et à confier au héros de votre choix.', 'Twelve legendary items to win and hand to the hero of your choice.'],
    ['Un arbre de recherche par race, avec des choix qui s\'excluent.', 'One research tree per race, with choices that rule each other out.'],
    ['Comptes facultatifs : votre progression vous suit d\'un appareil à l\'autre.', 'Optional accounts: your progress follows you from one device to another.'],
    ['Résolution réglable, automatique ou fixe.', 'Adjustable resolution, automatic or fixed.'],
  ] },
  { version: '0.1.0', date: '2026-12-25', notes: [
    ['Première version : quatre races, escarmouches contre l\'IA, parties privées et publiques.', 'First version: four races, skirmishes against the AI, private and public games.'],
  ] },
];
export const VERSION = CHANGELOG[0]!.version;
