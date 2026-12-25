/** Races, ambiances, IA, couleurs et phrases de discussion. */
import { RULES } from '../../sim/content/rules.ts';
import { bundle, merge, type Entries } from './kit.ts';

const pct = (n: number): number => Math.round(n * 100);

const races: Entries = {
  'human.name': ['Humains', 'Humans'],
  'human.desc': [
    'Polyvalents, courageux, et passionnés par les formulaires. Leur or circule vite et leurs caravanes vont loin.',
    'Versatile, brave, and devoted to paperwork. Their gold moves fast and their caravans go far.'],
  'human.trait': [
    `Impôts +${pct(RULES.humanTaxBonus - 1)} % à la collecte. Le Caravansérail envoie des caravanes vers vos comptoirs et marchés.`,
    `Taxes +${pct(RULES.humanTaxBonus - 1)}% when collected. The Caravanserai sends caravans to your posts and markets.`],
  'elf.name': ['Elfes', 'Elves'],
  'elf.desc': [
    'Rapides, précis, fragiles, et incapables de passer devant un arbre sans le complimenter.',
    'Fast, precise, fragile, and unable to walk past a tree without complimenting it.'],
  'elf.trait': [
    'Les forêts proches de leurs bâtiments rapportent de l\'or. Leurs bâtiments guérissent et grandissent tout seuls.',
    'Forests near their buildings earn gold. Their buildings heal and grow all by themselves.'],
  'dwarf.name': ['Nains', 'Dwarves'],
  'dwarf.desc': [
    'Lents, solides, chers. Rien ne les arrête, sauf un escalier trop haut ou un devis trop bas.',
    'Slow, sturdy, expensive. Nothing stops them, except tall stairs or a cheap quote.'],
  'dwarf.trait': [
    `Comptoirs ×${RULES.dwarfPostMultiplier}, murs plus épais mais plus longs à bâtir, héros redoutables contre les bâtiments, et un Grand Canon.`,
    `Posts earn ×${RULES.dwarfPostMultiplier}, thicker walls that take longer to build, heroes who flatten buildings, and a Great Cannon.`],
  'undead.name': ['Morts-vivants', 'Undead'],
  'undead.desc': [
    'Ils ont tout leur temps, peu de peau et beaucoup d\'amis au cimetière. Chaque bataille les enrichit.',
    'They have all the time in the world, little skin and many friends at the graveyard. Every battle makes them richer.'],
  'undead.trait': [
    `Chaque mort proche rapporte ${RULES.soulGold} or d'âmes. Leurs victimes se relèvent parfois en squelettes, et la mêlée les soigne.`,
    `Every nearby death yields ${RULES.soulGold} gold in souls. Victims may rise as skeletons, and melee hits heal them.`],
};

const misc: Entries = {
  'biome.meadow.name': ['Prairie', 'Meadow'],
  'biome.snow.name': ['Neige', 'Snow'],
  'biome.desert.name': ['Désert', 'Desert'],
  'biome.swamp.name': ['Marais maudit', 'Cursed swamp'],

  'bot.level.0.name': ['Paisible', 'Peaceful'],
  'bot.level.0.desc': ['Bâtit peu et jardine beaucoup. Ses rares héros, eux, vont parfois piller sans lui demander.', 'Builds little and gardens a lot. Its few heroes, though, sometimes go raiding without asking.'],
  'bot.level.1.name': ['Facile', 'Easy'],
  'bot.level.1.desc': ['Débutant sincère. Oublie parfois où il a rangé son armée.', 'An honest beginner. Sometimes forgets where it left its army.'],
  'bot.level.2.name': ['Normal', 'Normal'],
  'bot.level.2.desc': ['Un voisin compétent, donc agaçant.', 'A competent, and therefore annoying, neighbour.'],
  'bot.level.3.name': ['Difficile', 'Hard'],
  'bot.level.3.desc': ['Compte votre or mieux que vous et choisit bien son moment.', 'Counts your gold better than you do, and picks its moment well.'],
  'bot.level.4.name': ['Tyran', 'Tyrant'],
  'bot.level.4.desc': [
    `Joue très bien ET triche : +${RULES.tyrantGoldPerMinute} or par minute, sans le moindre remords.`,
    `Plays very well AND cheats: +${RULES.tyrantGoldPerMinute} gold per minute, without a hint of remorse.`],
  // « IA » est féminin : le niveau s'accorde.
  'bot.level.0.ai': ['IA paisible', 'Peaceful AI'],
  'bot.level.1.ai': ['IA facile', 'Easy AI'],
  'bot.level.2.ai': ['IA normale', 'Normal AI'],
  'bot.level.3.ai': ['IA difficile', 'Hard AI'],
  'bot.level.4.ai': ['Tyran (triche)', 'Tyrant (cheats)'],
  'bot.temperament.aggressive.name': ['Agressif', 'Aggressive'],
  'bot.temperament.balanced.name': ['Équilibré', 'Balanced'],
  'bot.temperament.economic.name': ['Économe', 'Thrifty'],

  'color.red': ['Rouge', 'Red'],
  'color.blue': ['Bleu', 'Blue'],
  'color.green': ['Vert', 'Green'],
  'color.yellow': ['Jaune', 'Yellow'],
  'color.orange': ['Orange', 'Orange'],
  'color.teal': ['Turquoise', 'Teal'],
  'color.black': ['Noir', 'Black'],
  'color.white': ['Blanc', 'White'],

  'chat.phrase.0': ['Mes hommages, Majestés !', 'My respects, Majesties!'],
  'chat.phrase.1': ['Bonne chance !', 'Good luck!'],
  'chat.phrase.2': ['Bien joué !', 'Well played!'],
  'chat.phrase.3': ['Au secours !', 'Help!'],
  'chat.phrase.4': ['Attaquons ensemble !', 'Let\'s attack together!'],
  'chat.phrase.5': ['Regardez par ici !', 'Look over here!'],
  'chat.phrase.6': ['Un peu d\'or, par charité ?', 'Spare some gold, for charity?'],
  'chat.phrase.7': ['Merci infiniment !', 'Thank you ever so much!'],
  'chat.phrase.8': ['Un instant, je vous prie.', 'One moment, please.'],
  'chat.phrase.9': ['Vous allez le regretter...', 'You will regret this...'],
  'chat.phrase.10': ['Oups.', 'Oops.'],
  'chat.phrase.11': ['Belle partie, Majestés !', 'Good game, Majesties!'],
};

export const realm = merge(bundle(races, 'race.'), bundle(misc));
