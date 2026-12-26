/** Sorts de souverain, recherches et capacités de héros. Toutes les valeurs {x} sont lues dans les données. */
import { LESSON_LIST } from '../../sim/content/lessons.ts';
import { MASTERY_LEVEL } from '../../sim/content/masteries.ts';
import { ABILITIES } from '../../sim/content/units.ts';
import { SHOP, SPELLS } from '../../sim/content/spells.ts';
import { TICKS_PER_SECOND } from '../../sim/types.ts';
import { bundle, cards, fill, merge, type Card, type Entries, type Pair, type Vars } from './kit.ts';

/** Aplatis les champs numériques d'un effet en variables de texte (durées en secondes, magnitudes en %). */
export function effectVars(effect: object, radius: number): Vars {
  const v: Vars = { r: radius };
  for (const [k, val] of Object.entries(effect)) if (typeof val === 'number') v[k] = val;
  if (typeof v['radius'] === 'number' && v['radius'] > 0) v['r'] = v['radius'];
  if (typeof v['ticks'] === 'number') v['s'] = v['ticks'] / TICKS_PER_SECOND;
  if (typeof v['stun'] === 'number') v['s'] = v['stun'] / TICKS_PER_SECOND;
  if ('k' in effect && effect.k === 'blink') v['blink'] = v['range'] ?? 0;
  if (typeof v['mag'] === 'number') {
    v['pct'] = Math.round(v['mag'] * 100);
    v['half'] = Math.round(v['mag'] * 50);
    if (typeof v['s'] === 'number') v['total'] = v['mag'] * v['s'];
  }
  return v;
}
const spellVars = (id: string): Vars => { const s = SPELLS[id]; return s ? effectVars(s.effect, s.radius) : {}; };
/** Les effets de plus d'une capacité ont les mêmes variables, numérotées : {amount2}, {s2}, {pct3}... */
export const abilityVars = (id: string): Vars => {
  const a = ABILITIES[id];
  if (!a) return {};
  const more = (a.also ?? []).flatMap((e, i) => Object.entries(effectVars(e, a.range)).map(([k, v]) => [`${k}${i + 2}`, v] as const));
  return { ...effectVars(a.effect, a.range), ...Object.fromEntries(more), range: a.range, cd: a.cooldown / TICKS_PER_SECOND };
};

const spellCards: Record<string, Card> = {
  human_heal: ['Pansement royal', 'Royal Bandage',
    'Rend {amount} PV à tous vos gens dans la zone. Le bisou magique est en supplément.',
    'Restores {amount} HP to all your people in the area. Kissing it better costs extra.'],
  human_eye: ['Œil du héraut', 'Herald\'s Eye',
    'Révèle une vaste zone pendant {s} s. Parfait pour regarder chez les voisins.',
    'Reveals a wide area for {s} s. Perfect for peeking at the neighbours.'],
  human_bless: ['Bénédiction', 'Blessing',
    'Vos troupes de la zone infligent +{pct} % de dégâts pendant {s} s. Se sentent aussi très importantes.',
    'Your troops in the area deal +{pct}% damage for {s} s. They also feel very important.'],
  human_lightning: ['Foudre du souverain', 'Sovereign\'s Lightning',
    '{amount} dégâts magiques aux ennemis de la zone, bâtiments compris. Gare aux casques pointus.',
    '{amount} magic damage to enemies in the area, buildings included. Pointy helmets beware.'],
  human_recall: ['Clairon du rappel', 'Recall Bugle',
    'Ramène aussitôt au palais vos héros de la zone. Fonctionne aussi à l\'heure de la soupe.',
    'Instantly brings your heroes in the area back to the palace. Also works at supper time.'],
  human_judgement: ['Jugement céleste', 'Heavenly Judgement',
    '{amount} dégâts magiques sur une large zone, encore plus contre les bâtiments. Le ciel ne prend pas d\'appel.',
    '{amount} magic damage over a wide area, even more against buildings. Heaven accepts no appeals.'],

  elf_bloom: ['Floraison', 'Bloom',
    'Un parterre soigne vos gens de {mag} PV par seconde pendant {s} s. Interdiction de marcher sur les tulipes.',
    'A flower bed heals your people for {mag} HP per second for {s} s. Keep off the tulips.'],
  elf_wind: ['Vent dans le dos', 'Tailwind',
    'Vos troupes de la zone vont {pct} % plus vite pendant {s} s. Chapeaux non remboursés.',
    'Your troops in the area move {pct}% faster for {s} s. Lost hats not refunded.'],
  elf_thorns: ['Tapis de ronces', 'Bramble Carpet',
    'Les ennemis de la zone ralentissent et subissent {mag} dégâts par seconde pendant {s} s. Bio et local.',
    'Enemies in the area slow down and take {mag} damage per second for {s} s. Organic and locally sourced.'],
  elf_mist: ['Brume complice', 'Friendly Mist',
    'Pendant {s} s, vos gens dans la brume ne peuvent être visés que de tout près. L\'ennemi jure avoir vu quelque chose.',
    'For {s} s, your people in the mist can only be targeted at point-blank range. The enemy swears he saw something.'],
  elf_treants: ['Réveil de la forêt', 'Forest Awakening',
    '{count} arbres marcheurs combattent pour vous pendant {s} s. Ils sont du matin, mais lentement.',
    '{count} walking trees fight for you for {s} s. They are morning people, only slowly.'],
  elf_starfall: ['Pluie d\'étoiles', 'Starfall',
    '{amount} dégâts magiques aux ennemis d\'une large zone. Faites un vœu, eux aussi.',
    '{amount} magic damage to enemies in a wide area. Make a wish. So will they.'],

  dwarf_ale: ['Tournée générale', 'Drinks on the House',
    'Vos troupes de la zone entrent en rage : +{pct} % de dégâts et +{half} % de cadence pendant {s} s. Hic.',
    'Your troops in the area fly into a rage: +{pct}% damage and +{half}% attack speed for {s} s. Hic.'],
  dwarf_repair: ['Coup de truelle', 'Trowel Strike',
    'Rend aussitôt {amount} PV à un bâtiment à vous ou allié. Garantie décennale non incluse.',
    'Instantly restores {amount} HP to one of your or your allies\' buildings. Ten-year warranty not included.'],
  dwarf_stoneskin: ['Peau de pierre', 'Stoneskin',
    'Vos troupes de la zone subissent {pct} % de dégâts en moins pendant {s} s. Les câlins sont déconseillés.',
    'Your troops in the area take {pct}% less damage for {s} s. Hugs are not recommended.'],
  dwarf_barrage: ['Tir de barrage', 'Barrage',
    '{amount} dégâts de siège dans la zone, ×{vsBuilding} contre les bâtiments. Visé au doigt mouillé.',
    '{amount} siege damage in the area, ×{vsBuilding} against buildings. Aimed by licking a finger.'],
  dwarf_golem: ['Golem de forge', 'Forge Golem',
    'Un golem de forge se bat pour vous pendant {s} s. Tenir à l\'écart des bibliothèques.',
    'A forge golem fights for you for {s} s. Keep away from libraries.'],
  dwarf_quake: ['Colère de la montagne', 'Wrath of the Mountain',
    'Pendant {s} s, {mag} dégâts par seconde aux bâtiments ennemis ; les troupes en prennent moins, mais titubent. La montagne s\'excuse après.',
    'For {s} s, {mag} damage per second to enemy buildings; troops take less, but stagger. The mountain apologises later.'],

  undead_raise: ['Debout les morts', 'Rise and Shine',
    'Relève jusqu\'à {max} cadavres en squelettes pendant {s} s. Aucun n\'est du matin.',
    'Raises up to {max} corpses as skeletons for {s} s. None of them is a morning person.'],
  undead_drain: ['Souffle du caveau', 'Crypt Draught',
    '{amount} dégâts magiques à une unité ennemie. Haleine de caveau comprise.',
    '{amount} magic damage to an enemy unit. Crypt breath included.'],
  undead_plague: ['Nuage pestilentiel', 'Pestilent Cloud',
    'Les ennemis de la zone subissent {mag} dégâts par seconde pendant {s} s. L\'odeur, elle, reste.',
    'Enemies in the area take {mag} damage per second for {s} s. The smell lasts longer.'],
  undead_terror: ['Grande frousse', 'Great Fright',
    'Les ennemis de la zone s\'enfuient pendant {s} s. « Bouh » n\'est pas une formule, mais ça aide.',
    'Enemies in the area flee for {s} s. “Boo” is not a spell, but it helps.'],
  undead_curse: ['Mauvais œil', 'Evil Eye',
    'Les ennemis de la zone infligent {pct} % de dégâts en moins et en subissent {half} % de plus pendant {s} s.',
    'Enemies in the area deal {pct}% less damage and take {half}% more for {s} s.'],
  undead_horde: ['Réunion de famille', 'Family Reunion',
    '{count} squelettes se battent pour vous pendant {s} s. Oncle Hector est venu sans sa tête.',
    '{count} skeletons fight for you for {s} s. Uncle Hector came without his head.'],
};

const w = Math.round(SHOP.weaponBonus * 100);
const researchCards: Record<string, Card> = {
  potions: ['Potions de soin', 'Healing Potions',
    `Vos héros peuvent acheter des potions (${SHOP.potion} or) qui rendent ${Math.round(SHOP.potionHeal * 100)} % de leurs PV. Goût navet.`,
    `Your heroes can buy potions (${SHOP.potion} gold) that restore ${Math.round(SHOP.potionHeal * 100)}% of their HP. Turnip flavour.`],
  trinkets: ['Amulettes', 'Amulets',
    `Vos héros peuvent acheter une amulette (${SHOP.trinket} or) : plus de PV, un peu de régénération et beaucoup de superstition.`,
    `Your heroes can buy an amulet (${SHOP.trinket} gold): more HP, slight regeneration and plenty of superstition.`],
  weapon1: ['Armes affûtées', 'Sharpened Weapons',
    `Met en vente des armes de palier 1 (${SHOP.weapon[0]} or) : +${w} % de dégâts. Attention, ça coupe désormais.`,
    `Puts tier 1 weapons on sale (${SHOP.weapon[0]} gold): +${w}% damage. Careful, they now actually cut.`],
  weapon2: ['Armes de maître', 'Master Weapons',
    `Met en vente des armes de palier 2 (${SHOP.weapon[1]} or) : +${2 * w} % de dégâts en tout. Signées, numérotées.`,
    `Puts tier 2 weapons on sale (${SHOP.weapon[1]} gold): +${2 * w}% damage in total. Signed and numbered.`],
  weapon3: ['Armes légendaires', 'Legendary Weapons',
    `Met en vente des armes de palier 3 (${SHOP.weapon[2]} or) : +${3 * w} % de dégâts en tout. Elles ont un nom et un caractère.`,
    `Puts tier 3 weapons on sale (${SHOP.weapon[2]} gold): +${3 * w}% damage in total. They come with a name and a temper.`],
  armor1: ['Armures renforcées', 'Reinforced Armour',
    `Met en vente des armures de palier 1 (${SHOP.armor[0]} or) : +${SHOP.armorBonus} d'armure. Gratte un peu dans le cou.`,
    `Puts tier 1 armour on sale (${SHOP.armor[0]} gold): +${SHOP.armorBonus} armour. Slightly itchy at the collar.`],
  armor2: ['Armures de maître', 'Master Armour',
    `Met en vente des armures de palier 2 (${SHOP.armor[1]} or) : +${2 * SHOP.armorBonus} d'armure en tout. Avec poches.`,
    `Puts tier 2 armour on sale (${SHOP.armor[1]} gold): +${2 * SHOP.armorBonus} armour in total. Now with pockets.`],
  armor3: ['Armures légendaires', 'Legendary Armour',
    `Met en vente des armures de palier 3 (${SHOP.armor[2]} or) : +${3 * SHOP.armorBonus} d'armure en tout. On s'assoit difficilement.`,
    `Puts tier 3 armour on sale (${SHOP.armor[2]} gold): +${3 * SHOP.armorBonus} armour in total. Sitting down is a challenge.`],
};

const abilityCards: Record<string, Card> = {
  shield_wall: ['Mur de boucliers', 'Shield Wall', 'Subit {pct} % de dégâts en moins pendant {s} s.', 'Takes {pct}% less damage for {s} s.'],
  charge: ['Charge héroïque', 'Heroic Charge', 'Fonce sur l\'ennemi : {amount} dégâts et {s} s d\'étourdissement.', 'Rushes the enemy: {amount} damage and a {s} s stun.'],
  double_shot: ['Doublé', 'Double Shot', 'Deux flèches pour le prix d\'une : {amount} dégâts.', 'Two arrows for the price of one: {amount} damage.'],
  snare: ['Collet', 'Snare', 'Immobilise un ennemi pendant {s} s. Marche aussi sur les lapins.', 'Roots an enemy for {s} s. Also works on rabbits.'],
  heal_ally: ['Imposition des mains', 'Laying on of Hands', 'Rend {amount} PV à un allié. Mains lavées, promis.', 'Restores {amount} HP to an ally. Hands washed, promise.'],
  holy_light: ['Lumière sacrée', 'Sacred Light', 'Rend {amount} PV aux alliés à {r} cases à la ronde.', 'Restores {amount} HP to allies within {r} tiles.'],
  fireball: ['Boule de feu', 'Fireball', '{amount} dégâts magiques dans un rayon de {r} cases. Classique indémodable.', '{amount} magic damage within {r} tiles. A timeless classic.'],
  frost_nova: ['Nova de givre', 'Frost Nova', 'Ralentit de {pct} % les ennemis à {r} cases à la ronde pendant {s} s.', 'Slows enemies within {r} tiles by {pct}% for {s} s.'],
  whirl: ['Pirouette', 'Pirouette', '{amount} dégâts à tous les ennemis autour. Note artistique : 9,5.', '{amount} damage to all enemies around. Artistic score: 9.5.'],
  wind_step: ['Pas du vent', 'Wind Step', 'Court {pct} % plus vite pendant {s} s.', 'Runs {pct}% faster for {s} s.'],
  autumn_rain: ['Pluie d\'automne', 'Autumn Rain', '{amount} dégâts à {r} cases à la ronde, et des ennemis ralentis de {pct2} % pendant {s2} s. Ça tombe, ça glisse.', '{amount} damage within {r} tiles, and enemies slowed by {pct2}% for {s2} s. It falls, they slip.'],
  volley: ['Volée', 'Volley', '{amount} dégâts à tous les ennemis dans un rayon de {r} cases.', '{amount} damage to all enemies within {r} tiles.'],
  regrowth: ['Repousse', 'Regrowth', 'Un allié récupère {mag} PV par seconde pendant {s} s. Sans effet sur les cheveux.', 'An ally regains {mag} HP per second for {s} s. No effect on hair.'],
  entangle: ['Racines', 'Entangling Roots', 'Immobilise les ennemis proches de la cible pendant {s} s.', 'Roots enemies around the target for {s} s.'],
  war_song: ['Chant de guerre', 'War Song', 'Les alliés à {r} cases à la ronde infligent +{pct} % de dégâts pendant {s} s.', 'Allies within {r} tiles deal +{pct}% damage for {s} s.'],
  lullaby: ['Berceuse', 'Lullaby', 'Étourdit les ennemis du groupe visé pendant {s} s. Le public s\'endort, enfin exprès.', 'Stuns the targeted group for {s} s. The audience falls asleep, on purpose for once.'],
  sunder: ['Coup de masse', 'Sledgehammer', '{amount} dégâts de siège à un bâtiment. Frapper avant d\'entrer.', '{amount} siege damage to a building. Knock before entering.'],
  stomp: ['Grosse semelle', 'Big Boot', 'Étourdit les ennemis à {r} cases à la ronde pendant {s} s.', 'Stuns enemies within {r} tiles for {s} s.'],
  triple_rivet: ['Triple rivet', 'Triple Rivet', '{amount} dégâts à {r} cases à la ronde, et des ennemis cloués au sol {s2} s. Travail soigné.', '{amount} damage within {r} tiles, and enemies nailed to the floor for {s2} s. Tidy work.'],
  heavy_bolt: ['Carreau lourd', 'Heavy Bolt', 'Un carreau à {amount} dégâts. Le récupérer après usage.', 'A bolt dealing {amount} damage. Please return after use.'],
  rune_shield: ['Rune de garde', 'Warding Rune', 'Un allié subit {pct} % de dégâts en moins pendant {s} s.', 'An ally takes {pct}% less damage for {s} s.'],
  mend: ['Rafistolage', 'Patch-Up', 'Rend {amount} PV à un allié. Deux clous et une prière.', 'Restores {amount} HP to an ally. Two nails and a prayer.'],
  powder_keg: ['Baril de poudre', 'Powder Keg', '{amount} dégâts de siège à {r} cases à la ronde, contre un bâtiment. Ne pas fumer à côté. Ni dedans.', '{amount} siege damage within {r} tiles, against a building. No smoking nearby. Or inside.'],
  bomb: ['Bombe artisanale', 'Homemade Bomb', '{amount} dégâts de siège dans un rayon de {r} cases. Mèche fournie, délai inconnu.', '{amount} siege damage within {r} tiles. Fuse included, delay unknown.'],
  soul_drain: ['Ponction', 'Soul Siphon', 'Vole {amount} PV à l\'ennemi et se les garde.', 'Steals {amount} HP from the enemy and keeps them.'],
  dread: ['Effroi', 'Dread', 'Fait fuir les ennemis à {r} cases à la ronde pendant {s} s.', 'Sends enemies within {r} tiles running for {s} s.'],
  second_helping: ['Deuxième service', 'Second Helping', 'Mord pour {amount} dégâts et récupère autant de PV. La cantine était fermée.', 'Bites for {amount} damage and regains as much HP. The canteen was closed.'],
  frenzy: ['Fringale', 'The Munchies', 'Entre en rage : +{pct} % de dégâts pendant {s} s.', 'Flies into a rage: +{pct}% damage for {s} s.'],
  raise_dead: ['Rappel au travail', 'Back to Work', 'Relève un cadavre en squelette pendant {s} s.', 'Raises a corpse as a skeleton for {s} s.'],
  bone_spear: ['Javelot d\'os', 'Bone Javelin', '{amount} dégâts magiques à un ennemi. Fémur de premier choix.', '{amount} magic damage to an enemy. Prime-cut femur.'],
  wail: ['Contre-ut', 'High C', '{amount} dégâts magiques aux ennemis dans un rayon de {r} cases. Et à leurs verres.', '{amount} magic damage to enemies within {r} tiles. And to their glassware.'],
  hex: ['Guigne', 'Jinx', 'Les ennemis visés infligent {pct} % de dégâts en moins pendant {s} s.', 'Targeted enemies deal {pct}% less damage for {s} s.'],
  web: ['Toile collante', 'Sticky Web', 'Immobilise un ennemi pendant {s} s.', 'Roots an enemy for {s} s.'],
  ground_slam: ['Coup de poing au sol', 'Ground Slam', '{amount} dégâts aux ennemis à {r} cases à la ronde.', '{amount} damage to enemies within {r} tiles.'],
  // ── Maîtrises, au choix
  oath_strike: ['Coup de serment', 'Oathstrike', 'Jure, puis frappe : {amount} dégâts et {s2} s d\'étourdissement. Le serment varie.', 'Swears, then strikes: {amount} damage and a {s2} s stun. The oath varies.'],
  living_wall: ['Rempart vivant', 'Living Rampart', 'Les alliés à {r} cases à la ronde subissent {pct} % de dégâts en moins pendant {s} s. Il suffisait de se mettre devant.', 'Allies within {r} tiles take {pct}% less damage for {s} s. Someone simply had to stand in front.'],
  lynx_eye: ['Œil de lynx', 'Lynx Eye', 'Un tir parfait à {amount} dégâts. Le lynx n\'a pas souhaité commenter.', 'A perfect shot for {amount} damage. The lynx declined to comment.'],
  light_fingers: ['Main leste', 'Light Fingers', 'Vole jusqu\'à {gold} or au royaume adverse, puis s\'efface pendant {s2} s. Rapporte moins sur les monstres.', 'Steals up to {gold} gold from the enemy realm, then fades from sight for {s2} s. Monsters carry less.'],
  sunburn: ['Coup de soleil', 'Sunburn', '{amount} dégâts magiques dans un rayon de {r} cases, et des ennemis {pct2} % moins efficaces pendant {s2} s.', '{amount} magic damage within {r} tiles, and enemies deal {pct2}% less damage for {s2} s.'],
  spare_halo: ['Auréole de rechange', 'Spare Halo', 'Rend {amount} PV à un allié, qui subit {pct2} % de dégâts en moins pendant {s2} s. À rendre après usage.', 'Restores {amount} HP to an ally, who takes {pct2}% less damage for {s2} s. Please return after use.'],
  sky_pebble: ['Caillou céleste', 'Pebble from Above', '{amount} dégâts magiques dans un rayon de {r} cases. « Caillou » est un terme technique.', '{amount} magic damage within {r} tiles. “Pebble” is a technical term.'],
  vanishing_act: ['Escamotage', 'Vanishing Act', 'En danger, réapparaît jusqu\'à {blink} cases plus près du palais, protégé à {pct2} % pendant {s2} s. Le chapeau suit.', 'In danger, reappears up to {blink} tiles closer to the palace, taking {pct2}% less damage for {s2} s. The hat follows.'],
  curtain_call: ['Rappel du public', 'Curtain Call', '{amount} dégâts à tous les ennemis autour, puis +{pct2} % de dégâts pendant {s2} s. Bravo, bravo.', '{amount} damage to all enemies around, then +{pct2}% damage for {s2} s. Bravo, bravo.'],
  stage_exit: ['Sortie de scène', 'Stage Exit', 'Blessée, elle disparaît {s} s, court {pct2} % plus vite et récupère {mag3} PV par seconde.', 'When hurt, vanishes for {s} s, runs {pct2}% faster and regains {mag3} HP per second.'],
  dipped_arrow: ['Flèche trempée', 'Dipped Arrow', '{amount} dégâts, puis {mag2} par seconde pendant {s2} s. Trempée dans quoi ? Dans le potage.', '{amount} damage, then {mag2} per second for {s2} s. Dipped in what? In the soup.'],
  vine_arrow: ['Flèche-liane', 'Vine Arrow', 'Immobilise un groupe dans un rayon de {r} cases pendant {s} s, et {amount2} dégâts à la cible.', 'Roots a group within {r} tiles for {s} s, and deals {amount2} damage to the target.'],
  inner_bear: ['L\'ours intérieur', 'The Inner Bear', 'Pendant {s} s : +{pct} % de dégâts, {pct2} % de dégâts subis en moins, et une forte envie de miel.', 'For {s} s: +{pct}% damage dealt, {pct2}% less damage taken, and a strong craving for honey.'],
  grove_breath: ['Souffle du bosquet', 'Breath of the Grove', 'Les alliés à {r} cases à la ronde récupèrent {mag} PV par seconde pendant {s} s. Haleine de menthe.', 'Allies within {r} tiles regain {mag} HP per second for {s} s. Minty.'],
  encore: ['Une autre !', 'One More Song!', 'Les alliés à {r} cases à la ronde courent {pct} % plus vite et infligent +{pct2} % de dégâts pendant {s} s.', 'Allies within {r} tiles run {pct}% faster and deal +{pct2}% damage for {s} s.'],
  biting_satire: ['Satire mordante', 'Biting Satire', 'Un groupe vexé inflige {pct} % de dégâts en moins pendant {s} s, et en subit {amount2}. Tout est vrai, hélas.', 'An offended group deals {pct}% less damage for {s} s, and takes {amount2}. Sadly, it is all true.'],
  battle_beard: ['Barbe en bataille', 'Beard Rage', 'Blessé, il voit rouge {s} s : +{pct} % de dégâts, +{pct2} % de vitesse et {mag3} PV par seconde.', 'When hurt, sees red for {s} s: +{pct}% damage, +{pct2}% speed and {mag3} HP per second.'],
  downstairs_neighbours: ['Voisins du dessous', 'Downstairs Neighbours', 'Tape du pied : {amount} dégâts à {r} cases à la ronde, et des ennemis ralentis de {pct2} % pendant {s2} s.', 'Stamps the floor: {amount} damage within {r} tiles, and enemies slowed by {pct2}% for {s2} s.'],
  site_bolt: ['Carreau de chantier', 'Site Bolt', '{amount} dégâts de siège à un bâtiment, sans s\'approcher. Permis de démolir non fourni.', '{amount} siege damage to a building, from a distance. Demolition permit not included.'],
  gift_net: ['Filet garni', 'Hamper Net', 'Immobilise un groupe pendant {s} s, et le rend {pct2} % moins efficace pendant {s2} s. Contient un saucisson.', 'Roots a group for {s} s, and makes it deal {pct2}% less damage for {s2} s. Contains one sausage.'],
  striking_blessing: ['Bénédiction frappante', 'Striking Blessing', '{amount} dégâts et {s2} s d\'étourdissement. La foi soulève les marteaux.', '{amount} damage and a {s2} s stun. Faith can move hammers.'],
  ancestor_choir: ['Chœur des ancêtres', 'Choir of the Ancestors', 'Rend {amount} PV aux alliés à {r} cases à la ronde, qui infligent +{pct2} % de dégâts pendant {s2} s.', 'Restores {amount} HP to allies within {r} tiles, who deal +{pct2}% damage for {s2} s.'],
  grand_finale: ['Bouquet final', 'Grand Finale', '{amount} dégâts de siège dans un rayon de {r} cases. Le public est prié de reculer.', '{amount} siege damage within {r} tiles. The audience is asked to step back.'],
  smoking_pot: ['Pot fumant', 'Smoking Pot', 'Menacé, il fait fuir les ennemis proches pendant {s} s et décampe {pct2} % plus vite.', 'When threatened, sends nearby enemies running for {s} s and leaves {pct2}% faster.'],
  fresh_scythe: ['Coupe fraîche', 'Fresh Cut', '{amount} dégâts à tous les ennemis autour, puis {mag2} PV récupérés par seconde pendant {s2} s.', '{amount} damage to all enemies around, then regains {mag2} HP per second for {s2} s.'],
  notice_of_death: ['Préavis de décès', 'Notice of Death', 'Presque détruit, il subit {pct} % de dégâts en moins pendant {s} s. Un préavis se respecte.', 'Nearly destroyed, takes {pct}% less damage for {s} s. A notice period must be honoured.'],
  bad_breath: ['Mauvaise haleine', 'Bad Breath', '{amount} dégâts, puis {mag2} par seconde pendant {s2} s. Quatre siècles sans dentiste.', '{amount} damage, then {mag2} per second for {s2} s. Four centuries without a dentist.'],
  grave_robber: ['Pilleur de tombes', 'Grave Robber', 'Vole jusqu\'à {gold} or au royaume adverse et récupère {mag2} PV par seconde pendant {s2} s.', 'Steals up to {gold} gold from the enemy realm and regains {mag2} HP per second for {s2} s.'],
  overtime: ['Heures supplémentaires', 'Overtime', 'Convoque {count} squelettes pour {s} s, sans cadavre et sans majoration.', 'Summons {count} skeletons for {s} s, no corpse needed, no extra pay.'],
  shared_shroud: ['Linceul familial', 'Family Shroud', 'Les alliés à {r} cases à la ronde subissent {pct} % de dégâts en moins pendant {s} s. On se serre.', 'Allies within {r} tiles take {pct}% less damage for {s} s. Everyone squeeze in.'],
  higher_c: ['Contre-contre-ut', 'Even Higher C', '{amount} dégâts magiques dans un rayon de {r} cases, et des ennemis ralentis de {pct2} % pendant {s2} s.', '{amount} magic damage within {r} tiles, and enemies slowed by {pct2}% for {s2} s.'],
  visiting_hours: ['Droit de visite', 'Visiting Hours', 'Fait fuir un ennemi pendant {s} s et le laisse {pct2} % moins efficace pendant {s2} s.', 'Sends an enemy running for {s} s and leaves it dealing {pct2}% less damage for {s2} s.'],
  // ── Apprises par un édit
  miracle: ['Miracle homologué', 'Certified Miracle', 'Rend {amount} PV à tous les alliés à {r} cases à la ronde. Tampon du Ciel à l\'appui.', 'Restores {amount} HP to all allies within {r} tiles. Stamped by Heaven itself.'],
  leaf_storm: ['Tempête de feuilles', 'Leaf Storm', '{amount} dégâts à tous les ennemis à {r} cases à la ronde. Prévoir un râteau.', '{amount} damage to all enemies within {r} tiles. Bring a rake.'],
  stone_heart: ['Cœur de pierre', 'Heart of Stone', 'Les alliés à {r} cases à la ronde subissent {pct} % de dégâts en moins pendant {s} s.', 'Allies within {r} tiles take {pct}% less damage for {s} s.'],
  raise_many: ['Convocation collective', 'Group Summons', 'Relève {count} squelettes d\'un coup pendant {s} s. Présence obligatoire.', 'Raises {count} skeletons at once for {s} s. Attendance is mandatory.'],
  // ── Données par un objet légendaire
  storm_call: ['Appel de l\'orage', 'Storm Call', 'La foudre frappe un groupe : {amount} dégâts magiques dans un rayon de {r} cases.', 'Lightning strikes a group: {amount} magic damage within {r} tiles.'],
  titan_blow: ['Coup du titan', 'Titan\'s Blow', '{amount} dégâts de siège à un bâtiment. Le mur porteur ne porte plus rien.', '{amount} siege damage to a building. That wall was load-bearing.'],
  league_leap: ['Sept lieues d\'un bond', 'Seven-League Leap', 'Bondit sur un ennemi jusqu\'à {range} cases : {amount} dégâts et {s} s d\'étourdissement.', 'Leaps at an enemy up to {range} tiles away: {amount} damage and a {s} s stun.'],
  mirror_wall: ['Mur de miroirs', 'Wall of Mirrors', 'Les alliés à {r} cases à la ronde subissent {pct} % de dégâts en moins pendant {s} s. L\'ennemi se recoiffe.', 'Allies within {r} tiles take {pct}% less damage for {s} s. The enemy fixes his hair.'],
  spiral_call: ['Page perforée', 'Perforated Page', 'Arrache une page, et {count} squelettes en sortent pour {s} s.', 'Tears out a page, and {count} skeletons climb out of it for {s} s.'],
  time_stop: ['Pause syndicale', 'Tea Break', 'Fige les ennemis à {r} cases à la ronde pendant {s} s. Eux aussi avaient besoin de souffler.', 'Freezes enemies within {r} tiles for {s} s. They needed a rest too.'],
  hatch: ['Éclosion', 'Hatching', 'Appelle un dragonneau très motivé, qui combat pendant {s} s.', 'Calls a highly motivated dragon whelp, who fights for {s} s.'],
  kings_call: ['Appel des rois', 'Call of the Kings', 'Les alliés à {r} cases à la ronde infligent +{pct} % de dégâts pendant {s} s.', 'Allies within {r} tiles deal +{pct}% damage for {s} s.'],
  fang_drain: ['Petite gorgée', 'Just a Sip', 'Vole {amount} PV à l\'ennemi. Il paraît que ça ne fait mal qu\'à l\'autre.', 'Steals {amount} HP from the enemy. It only hurts the other person.'],
  avalanche: ['Coup de cor', 'Horn Blast', 'Fait fuir les ennemis à {r} cases à la ronde pendant {s} s. Ils croient tous à une avalanche.', 'Sends enemies within {r} tiles running for {s} s. They all think it is an avalanche.'],
  // ── Encre et bêtes légendaires
  ink_spit: ['Crachat d\'encre', 'Ink Spit', 'Les ennemis visés infligent {pct} % de dégâts en moins pendant {s} s. Au lavage, ça ne part pas.', 'Targeted enemies deal {pct}% less damage for {s} s. It does not wash out.'],
  // ── Colosses et Blanc
  crown_verdict: ['Verdict de pierre', 'Stone Verdict', '{amount} dégâts aux ennemis à {r} cases à la ronde, et {s2} s d\'étourdissement. L\'appel n\'est pas prévu.', '{amount} damage to enemies within {r} tiles, and a {s2} s stun. No appeal is provided for.'],
  antler_grove: ['Sous-bois', 'Undergrowth', 'Enracine les ennemis à {r} cases à la ronde pendant {s} s, les blesse et soigne les alliés proches.', 'Roots enemies within {r} tiles for {s} s, hurts them and heals nearby allies.'],
  full_steam: ['Pleine vapeur', 'Full Steam', '{amount} dégâts de siège à {r} cases à la ronde, puis il accélère. La soupape est décorative.', '{amount} siege damage within {r} tiles, then he speeds up. The safety valve is decorative.'],
  family_reunion: ['Réunion de famille', 'Family Reunion', 'Relève {count} squelettes et fait fuir les ennemis proches, qui n\'aiment pas les repas de famille.', 'Raises {count} skeletons and sends nearby enemies fleeing: they dislike family dinners.'],
  white_out: ['Coup de blanc', 'White-Out', 'Ralentit les ennemis à {r} cases à la ronde pendant {s} s et les blesse un peu.', 'Slows enemies within {r} tiles for {s} s and hurts them a little.'],
  rub_out: ['Gommage', 'Rubbing Out', '{amount} dégâts à un bâtiment. Les murs partent très bien.', '{amount} damage to a building. Walls come off very easily.'],
  clean_sweep: ['Table rase', 'Clean Sweep', '{amount} dégâts aux ennemis à {r} cases à la ronde, puis les ralentit.', '{amount} damage to enemies within {r} tiles, then slows them.'],
  ink_wave: ['Bavure', 'Smudge', '{amount} dégâts magiques aux ennemis à {r} cases à la ronde.', '{amount} magic damage to enemies within {r} tiles.'],
  beast_roar: ['Cri légendaire', 'Legendary Cry', 'Fait fuir les ennemis à {r} cases à la ronde pendant {s} s.', 'Sends enemies within {r} tiles running for {s} s.'],
  fire_breath: ['Haleine de dragon', 'Dragon Breath', '{amount} dégâts magiques dans un rayon de {r} cases. La menthe n\'y peut rien.', '{amount} magic damage within {r} tiles. Mints will not help.'],
};

/** Nom et effet chiffré d'une capacité, pour les textes qui la citent (édits). */
export function abilityText(id: string): { name: Pair; desc: Pair } {
  const c = abilityCards[id], v = abilityVars(id);
  return c ? { name: [c[0], c[1]], desc: [fill(c[2], v, true), fill(c[3], v, false)] } : { name: [id, id], desc: ['', ''] };
}
/** Leçons de guilde : le nom et l'effet de la compétence, tels quels ; les maîtrises ont le leur. */
const lessonTexts: Entries = Object.fromEntries(LESSON_LIST.flatMap((l): [string, Pair][] => {
  const a = l.ability ? abilityText(l.ability) : null;
  return [[`${l.id}.name`, a ? a.name : ['Leçon de maître', 'Master Class']],
    [`${l.id}.desc`, a ? a.desc : [`Chaque héros de cette classe choisit une maîtrise en atteignant le niveau ${MASTERY_LEVEL}. Apporter son goûter.`, `Every hero of this class picks a mastery on reaching level ${MASTERY_LEVEL}. Bring your own snack.`]]];
}));
export const powers = merge(
  cards('spell', spellCards, spellVars),
  cards('research', researchCards),
  bundle(lessonTexts, 'research.'),
  cards('ability', abilityCards, abilityVars),
);
