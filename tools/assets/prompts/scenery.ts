/** Décors, textures de sol, icônes, portraits, emblèmes et grandes scènes. */
import type { BiomeId, RaceId } from '../../../src/sim/types.ts';

type DecorName = 'tree1' | 'tree2' | 'tree3' | 'rock1' | 'rock2' | 'bush' | 'prop1' | 'prop2';
export const DECOR_SUBJECTS: Record<BiomeId, Record<DecorName, string>> = {
  meadow: {
    tree1: 'a round oak tree: one thick brown trunk and two big overlapping green blobs of foliage', tree2: 'a tall slender poplar: one thin trunk and one long pointed green shape', tree3: 'a small apple tree: one round green crown with three red apples',
    rock1: 'one low rounded grey boulder with a smaller stone beside it', rock2: 'one tall angular grey rock made of three facets',
    bush: 'one low round green bush with three white flowers', prop1: 'three red poppies with two blades of grass', prop2: 'one short crooked wooden fence with an old straw hat hanging on it',
  },
  snow: {
    tree1: 'a tall fir tree: three stacked dark green triangles, each with a white snow edge', tree2: 'a narrow dark pine: one long pointed shape with one patch of snow', tree3: 'a small bare white birch with four branches and one red bird',
    rock1: 'one low slate boulder with a thick white cap of snow', rock2: 'three pale blue-grey ice shards',
    bush: 'one round snowy shrub with three red berries', prop1: 'a clumsy snowman: two white balls, one bucket hat, one carrot nose', prop2: 'one bent wooden signpost with one blank board and two icicles',
  },
  desert: {
    tree1: 'a palm tree: one curved trunk and six big dusty green fronds', tree2: 'a big cactus: one fat green column with two raised arms and one yellow flower', tree3: 'a dry acacia: one twisted trunk and one flat olive crown',
    rock1: 'one terracotta boulder in three horizontal layers', rock2: 'one simple tall sandstone arch',
    bush: 'one round dry tumbleweed', prop1: 'one bleached cattle skull with a small green lizard on it', prop2: 'one broken antique column leaning in a little sand',
  },
  swamp: {
    tree1: 'a dead tree: one gnarled dark trunk with three bare branches, one strip of hanging moss, one sleepy owl', tree2: 'a swamp willow: one crooked trunk and one big drooping olive curtain of leaves', tree3: 'one hollow rotten trunk with three orange shelf mushrooms',
    rock1: 'one dark boulder with a yellow-green moss cap', rock2: 'one leaning cracked standing stone with one vine, no inscription',
    bush: 'four tall reeds with two brown cattails', prop1: 'two big pale toadstools with a smug green frog on one', prop2: 'one half-sunken broken rowing boat with one lost boot',
  },
};

export const COMMON_SUBJECTS: Record<string, string> = {
  'd/deposit': 'a gold deposit: one small dark rock split open by big gold nuggets',
  'd/flag_attack': 'a bounty banner: one tall wooden pole in two stones, one big pennant flying right with a simple cream crossed-swords shape on it, one small money bag tied to the pole',
  'd/flag_explore': 'a bounty banner: one tall wooden pole in two stones, one big pennant flying right with a simple cream compass-star shape on it, one small money bag tied to the pole',
  'd/flag_defend': 'a bounty banner: one tall wooden pole in two stones, one big pennant flying right with a simple cream shield shape on it, one small money bag tied to the pole',
  'd/scaffold': 'an empty square wooden scaffold: four posts, two levels of planks, one ladder, one bucket on a rope',
  'd/rubble': 'a heap of rubble: four broken cream and grey blocks, two broken beams, one crumpled sheet of paper',
  'd/campfire': 'a campfire: three crossed logs and three simple flame shapes in orange, amber and cream',
  'd/bones': 'one comical ivory skull, two bones and one dented helmet in a small pile',
};

const GROUND: Record<BiomeId, Record<'grass' | 'dirt' | 'road' | 'water' | 'rock' | 'forest', string>> = {
  meadow: { grass: 'plain moss-green paper with a few tiny scattered cut-paper grass blades in a slightly lighter green', dirt: 'plain warm brown paper with a few small darker paper pebbles', road: 'plain light beige paper with a few small paler paper pebbles', water: 'plain muted blue paper with a few short curved cut-paper wave strips in a lighter blue', rock: 'large angular pieces of grey-brown paper in two close tones', forest: 'plain dark green paper with scattered cut-paper leaves in a close tone' },
  snow: { grass: 'plain off-white paper with a few very pale blue-grey soft-edged cut shapes', dirt: 'plain cold grey-brown paper with a few off-white patches', road: 'plain pale grey paper with a few small off-white pebbles', water: 'plain pale blue-grey paper with a few off-white angular ice plates', rock: 'large angular pieces of slate paper in two close tones', forest: 'plain dark pine-green paper with a few off-white specks' },
  desert: { grass: 'plain sand-coloured paper with a few long gentle wave strips in a slightly darker sand', dirt: 'plain terracotta paper with a few simple crack lines cut out', road: 'plain pale ochre paper with a few small pebbles', water: 'plain teal paper with a few short curved cut-paper wave strips in a lighter teal', rock: 'large horizontal strips of terracotta paper in two close tones', forest: 'plain dusty olive paper with a few small twigs' },
  swamp: { grass: 'plain murky olive paper with a few small moss shapes in a close tone', dirt: 'plain dark peat-brown paper with a few small wet darker shapes', road: 'plain grey-brown paper with a few pale flat plank strips', water: 'plain dark teal-green paper with a few round lily pads in a close tone', rock: 'large angular pieces of dark grey-green paper in two close tones', forest: 'plain very dark green-brown paper with a few root shapes in a close tone' },
};
export const groundSubject = (b: BiomeId, layer: keyof (typeof GROUND)['meadow']): string => GROUND[b][layer];
export const PAPER_SUBJECT = 'plain cream craft paper (#f6efdf) with very fine visible fibres, nothing else';
export const PARCHMENT_SUBJECT = 'plain blank warm cream paper with very light fibres and two or three barely visible creases, nothing else';

export const SPELL_ICONS: Record<string, string> = {
  human_heal: 'a golden hand holding a clean bandage roll, warm light', human_eye: 'a wide open golden eye above tiny rooftops', human_bless: 'a sword under a shining halo', human_lightning: 'a golden lightning bolt striking a pointy helmet',
  human_recall: 'a brass bugle with footprints curving back to a tiny castle', human_judgement: 'a giant beam of sunlight falling from a cloud on a tower',
  elf_bloom: 'a tulip opening with a soft green glow and sparkling pollen', elf_wind: 'a leafy boot running on a swirl of wind', elf_thorns: 'interlaced brambles with sharp thorns', elf_mist: 'two elven eyes peeking out of a curl of grey mist',
  elf_treants: 'a walking tree stretching its branch arms', elf_starfall: 'falling cream and gold stars in a night-blue sky',
  dwarf_ale: 'an overflowing foamy beer mug with angry eyebrows', dwarf_repair: 'a trowel and fresh mortar on a granite brick', dwarf_stoneskin: 'a flexed dwarven arm turning into granite', dwarf_barrage: 'three black cannonballs falling with smoke trails',
  dwarf_golem: 'a forge golem face with a glowing orange mouth', dwarf_quake: 'the ground splitting open with orange light',
  undead_raise: 'a skeletal hand bursting out of the soil with a thumbs-up', undead_drain: 'icy green breath coming out of a dark vault', undead_plague: 'a bulging sickly yellow-green cloud with a tiny skull', undead_terror: 'a ghost shouting boo at a fleeing knight',
  undead_curse: 'a big sinister green evil eye with cracks', undead_horde: 'a family group portrait of many grinning skeletons, one without its head',
};
export const RESEARCH_ICONS: Record<string, string> = {
  potions: 'three red healing potions in round corked bottles', trinkets: 'a golden amulet with a green stone on a chain',
  weapon1: 'one simple sharpened iron sword on a whetstone', weapon2: 'two crossed finely engraved steel swords', weapon3: 'a legendary golden flaming sword with a little face on the pommel',
  armor1: 'one reinforced leather and iron breastplate', armor2: 'a polished steel plate armour with a crest', armor3: 'a legendary golden winged plate armour',
};
export const SYMBOL_ICONS: Record<string, string> = {
  gold: 'a small stack of three gold coins with a crown stamped on them', attack: 'two crossed swords in front of a red wax seal', explore: 'a brass spyglass over a folded blank map', defend: 'a sturdy shield with a gold rim and a tower emblem',
  build: 'a hammer crossed with a trowel over a brick', spells: 'an open old book with blank pages and a golden spark rising', heroes: 'a knight helmet with a laurel wreath', gift: 'a small parcel tied with a red ribbon leaking gold coins',
  settings: 'a big copper cog wheel held by a wooden peg', star: 'a five-pointed golden star', potion: 'a round red healing potion bottle with a cork', weapon: 'a short broad steel sword', armor: 'a steel breastplate with gold rivets', trinket: 'a golden amulet with a green gem',
  skull: 'a small comical ivory skull', clock: 'an hourglass with golden sand',
};

export const ADVISOR_SUBJECTS: Record<RaceId, string> = {
  human: 'bust of a pompous elderly royal chamberlain: round powdered grey wig, monocle, double chin, one enormous cream ruff, blue coat with a gold chain, one finger raised, alarmed eyebrows',
  elf: 'bust of a haughty ageless elven stewardess: long pointed ears, tall white bun with one twig in it, half-closed eyes, leaf-green collar, one tiny teacup held between two fingers',
  dwarf: 'bust of a gruff dwarf steward: gigantic ginger beard with an abacus hanging in it, copper half-moon glasses, granite-grey jacket, pencil behind the ear, one eyebrow up',
  undead: 'bust of a dry undead notary: polite ivory skull face, tall black hat with a melting candle on top, black suit with a green cravat, one feather quill',
};
export const EMBLEM_SUBJECTS: Record<RaceId, string> = {
  human: 'heraldic emblem: one round-bottomed shield in magenta paper with a simple gold crowned lion head yawning, thick cream frame',
  elf: 'heraldic emblem: one leaf-shaped shield in magenta paper with a simple white stag head, thick honey wood frame',
  dwarf: 'heraldic emblem: one squat square shield in magenta paper with a simple copper hammer over an anvil, thick granite-grey frame',
  undead: 'heraldic emblem: one coffin-shaped shield in magenta paper with a simple ivory crowned skull, thick slate frame',
};
export const SCENE_SUBJECTS: Record<string, string> = {
  human: 'a cream castle with blue cone roofs on a green hill at golden hour, one knight riding a small fat horse in the foreground, three simple clouds',
  elf: 'one giant white tree palace with a round green crown at dawn, one rope bridge, one elf playing a lute on a branch, pale green hills',
  dwarf: 'one granite mountain with a huge round copper door glowing amber at dusk, two dwarves raising beer mugs on a scaffold, dark blue sky',
  undead: 'one crooked slate necropolis under a big pale green moon, a polite queue of four skeletons in the foreground, dark blue-grey hills',
  title: 'four tiny rival castles on one round table seen like a paper theatre: a cream castle with blue roofs, a white tree palace, a granite hall with a copper door, a crooked slate necropolis with green windows; small paper soldiers on sticks running at each other in the middle; the upper third is calm empty cream sky',
  victory: 'a royal banquet: one knight, one elf, one dwarf and one skeleton raising mugs behind one long table, one huge gold crown hanging from strings, a few pieces of confetti',
  defeat: 'one collapsed cream paper castle in light rain, one small king sitting on a suitcase under an umbrella held by his chamberlain, one crown in a puddle',
};
