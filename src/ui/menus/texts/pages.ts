/** Textes : comment jouer, galerie des races. */
import type { Entries } from '../../../i18n/content/kit.ts';

export const pages: Entries = {
  'help.title': ['Comment jouer', 'How to play'],
  'help.nav': ['Panneaux', 'Panels'],
  'help.prev': ['Précédent', 'Previous'],
  'help.next': ['Suivant', 'Next'],
  'help.of': ['{n} sur {max}', '{n} of {max}'],
  'help.play': ['Jouer une escarmouche', 'Play a skirmish'],

  'help.1.title': ['Vous régnez, ils décident', 'You rule, they decide'],
  'help.1.text': [
    'Vous ne commandez pas vos héros. Chacun a sa bourse, ses envies et un avis sur les vôtres. Vous bâtissez, vous recrutez, vous payez ; eux choisissent quoi en faire.',
    'You do not command your heroes. Each has a purse, desires, and an opinion about yours. You build, you recruit, you pay; they choose what to do with it.'],
  'help.1.a': ['Attaquer ? Là, maintenant ?', 'Attack? What, now?'],
  'help.1.b': ['Je rentrais, justement.', 'I was just heading home.'],

  'help.2.title': ['Une prime vaut mieux qu\'un ordre', 'A bounty beats an order'],
  'help.2.text': [
    'Plantez un drapeau et mettez-y de l\'or : attaquer une cible, explorer un coin, défendre un lieu. Plus la prime est grosse, plus on accourt. Trop maigre, elle fait ricaner.',
    'Plant a flag and put gold on it: attack a target, explore a corner, defend a place. The bigger the bounty, the faster they run. Too small, and they snigger.'],
  'help.2.attack': ['Attaquer', 'Attack'],
  'help.2.explore': ['Explorer', 'Explore'],
  'help.2.defend': ['Défendre', 'Defend'],

  'help.3.title': ['L\'or tourne en rond, et c\'est le but', 'Gold goes round, and that is the point'],
  'help.3.text': [
    'Les héros gagnent de l\'or sur les monstres et le dépensent dans vos échoppes. Vos collecteurs ramènent la caisse au palais : protégez-les. Un comptoir posé sur un gisement rapporte sans rien demander.',
    'Heroes earn gold from monsters and spend it in your shops. Your collectors carry the takings to the palace: protect them. A post built on a deposit pays without being asked.'],
  'help.3.monster': ['Monstre', 'Monster'],
  'help.3.hero': ['Héros', 'Hero'],
  'help.3.shop': ['Échoppe', 'Shop'],
  'help.3.collector': ['Collecteur', 'Collector'],
  'help.3.palace': ['Palais', 'Palace'],

  'help.4.title': ['Bâtissez autour du palais', 'Build around the palace'],
  'help.4.text': [
    'Les guildes attirent les héros. Le marché et la forge les équipent, l\'auberge les remet sur pied, les tours tiennent la porte. Améliorez le palais pour débloquer la suite.',
    'Guilds attract heroes. The market and the forge equip them, the inn patches them up, towers hold the gate. Upgrade the palace to unlock the rest.'],

  'help.5.title': ['Vos sorts, vos seuls coups directs', 'Spells are your only direct blows'],
  'help.5.text': [
    'Soigner, foudroyer, relever les morts : chaque race a six sorts, payés en or. Bâtissez le sanctuaire pour les plus puissants, et gardez de quoi en lancer un quand le palais tremble.',
    'Heal, strike, raise the dead: each race has six spells, paid in gold. Build the sanctum for the strongest, and keep enough to cast one when the palace shakes.'],

  'help.6.title': ['Faites tomber leur palais', 'Bring down their palace'],
  'help.6.text': [
    'Un royaume sans palais disparaît. La dernière équipe debout gagne. Comptez 20 à 30 minutes ; après 45, tous les palais s\'effritent, pour que quelqu\'un finisse par gagner.',
    'A kingdom without a palace is gone. The last team standing wins. Allow 20 to 30 minutes; after 45, every palace crumbles, so that somebody finally wins.'],

  'help.7.title': ['Du bout du doigt', 'At your fingertips'],
  'help.7.text': ['Tout se joue au doigt comme à la souris.', 'Everything works by touch as well as by mouse.'],
  'help.7.pan': ['Se déplacer', 'Move around'],
  'help.7.panHow': ['Glisser la carte, ou toucher la mini-carte', 'Drag the map, or tap the mini-map'],
  'help.7.zoom': ['S\'approcher', 'Get closer'],
  'help.7.zoomHow': ['Pincer, ou tourner la molette', 'Pinch, or turn the mouse wheel'],
  'help.7.pick': ['Choisir', 'Select'],
  'help.7.pickHow': ['Toucher un bâtiment ou un héros pour voir sa fiche', 'Tap a building or a hero to see its sheet'],
  'help.7.place': ['Bâtir et viser', 'Build and aim'],
  'help.7.placeHow': ['Choisir dans la barre du bas, puis toucher la carte', 'Pick from the bottom bar, then tap the map'],

  'races.title': ['Les quatre races', 'The four races'],
  'races.tab.heroes': ['Héros', 'Heroes'],
  'races.tab.buildings': ['Bâtiments', 'Buildings'],
  'races.tab.spells': ['Sorts', 'Spells'],
  'races.sections': ['Rubriques', 'Sections'],
  'races.trait': ['Particularité', 'What sets them apart'],
  'races.cost': ['{n} or', '{n} gold'],
  'races.hp': ['Vie', 'Health'],
  'races.damage': ['Dégâts', 'Damage'],
  'races.range': ['Portée', 'Range'],
  'races.melee': ['Mêlée', 'Melee'],
  'races.speed': ['Vitesse', 'Speed'],
  'races.greed': ['Cupidité', 'Greed'],
  'races.courage': ['Courage', 'Courage'],
  'races.curiosity': ['Curiosité', 'Curiosity'],
  'races.loyalty': ['Loyauté', 'Loyalty'],
  'races.temper': ['Caractère', 'Temper'],
  'races.palaceNeed': ['Palais niveau {n}', 'Palace level {n}'],
  'races.sanctum0': ['Dès le début', 'From the start'],
  'races.sanctum': ['Sanctuaire niveau {n}', 'Sanctum level {n}'],
  'races.cooldown': ['Recharge {n} s', '{n}s cooldown'],
  'races.level': ['niveau {n}', 'level {n}'],
  'races.free': ['Offert', 'Free'],
  'races.recruits': ['Recrute : {name}', 'Recruits: {name}'],
  'races.play': ['Jouer cette race', 'Play this race'],
};
