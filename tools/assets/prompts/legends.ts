/** Légendes : objets, édits de l'arbre de recherche, personnages et vues de la campagne. Même règle : 2 à 5 grandes pièces. */
import type { DoctrineBranch, RaceId } from '../../../src/sim/types.ts';

/** L'encre a toujours la même matière, sinon chaque image inventerait la sienne (et tirerait vers le violet). */
export const INK = 'All ink is one matte blue-black paper (#1d2230) with smooth rounded edges like a drop of liquid and exactly one small pale highlight piece, never purple, never violet.';

/** Le Blanc, ennemi du livre II : toujours la même matière, et jamais la gomme rose, que la clé magenta mangerait. */
export const BLANK = 'All eraser creatures are made of very clean matte white paper with pale cool blue-grey (#c9d3da) shadow pieces and one single plain blue band (#5b8db3), unnaturally spotless, never pink, never purple.';

/** Découpes : l'objet seul, vu de trois quarts, assez trapu pour rester lisible à terre. */
export const ITEM_ICONS: Record<string, string> = {
  crown_storm: 'a gold crown with five simple points wearing one small dark grey cloud on top, one big yellow zigzag lightning bolt coming out of the cloud',
  phoenix_feather: 'one big curved feather in three layers, dark red, orange and golden yellow, its tip shaped like a small flame',
  titan_hammer: 'one enormous squat stone mallet: one huge light grey block with one gold band, one very short thick wooden handle',
  league_boots: 'a pair of tall old brown leather boots with folded cream cuffs and one small gold wing on each heel, taking a big step',
  mirror_shield: 'one round shield whose whole front is a pale blue-white mirror with two broad white reflection strips, thick gold rim',
  spiral_tome: 'one thick closed teal notebook bound with a big copper wire spiral along its left side, one gold bookmark ribbon, one simple green eye shape on the cover',
  still_hourglass: 'one wooden hourglass whose golden sand is frozen in the middle and stays entirely in the upper bulb, two wide wooden ends',
  dragon_egg: 'one big upright brick-red egg with four large orange scales, one zigzag crack and one curious yellow eye looking out of the crack',
  lost_banner: 'one tall wooden pole with one wide old royal banner in deep red with a ragged lower edge and one big simple gold crown on it, one gold ball on top of the pole',
  golden_goose: 'one plump proud golden goose sitting on one shiny golden egg, orange beak, tiny gold crown',
  vampire_fang: 'one big ivory tooth pendant with a sharp tip, held by a dark red paper cap and a gold cord',
  avalanche_horn: 'one big curved cream blowing horn with two copper bands and a thick cap of snow on its wide end, three small snowballs falling out',
};

/** Fond des édits : la feuille dit la race, le disque dit la branche. Identiques d'une icône à l'autre. */
const SHEET: Record<RaceId, string> = {
  human: 'deep navy blue (#24375f)', elf: 'deep leaf green (#3f5f3a)', dwarf: 'dark granite grey (#3d3f44)', undead: 'dark slate blue-grey (#25323d)',
};
const DISC: Record<DoctrineBranch, string> = { wealth: 'pale straw yellow (#ecdcb4)', war: 'dark brick red (#9c3b2e)', lore: 'dusty blue (#4c7ea3)' };
export const edictGround = (race: RaceId, branch: DoctrineBranch, summit: boolean): string =>
  `The background is always exactly the same: one plain empty sheet of ${SHEET[race]} paper that fills the whole square, and on it one plain empty round disc of ${DISC[branch]} paper, perfectly centred, three quarters of the width of the square${summit ? ', edged with one thick plain gold paper ring' : ''}. Nothing else on the background.`;

/** Un symbole par édit, choisi pour raconter son effet sans légende et trancher sur la couleur du disque. */
export const EDICT_ICONS: Record<string, string> = {
  human_wealth1: 'one big gold coin with a very simple smiling face, two dots and one curve',
  human_wealth2a: 'one market stall awning with wide blue and cream stripes above one big round orange cheese',
  human_wealth2b: 'one bored brown camel standing in profile with two big blue sacks on its back',
  human_wealth3: 'three thick closed royal blue books in a pile with one gold coin standing on top',
  human_war1: 'one wooden training dummy: one post, one crossbar and one round straw head with two dots for eyes',
  human_war2a: 'one round-bellied polished steel breastplate with a completely blank front and two brown straps',
  human_war2b: 'one round cream archery target with one blue ring and one long arrow stuck exactly in the centre',
  human_war3: 'one long brass herald trumpet pointing up right with one plain blue pennant hanging from it',
  human_lore1: 'one fat cream candle with one golden flame and one blank cardboard price tag hanging from it on a string',
  human_lore2a: 'one round brown soup bowl full of golden broth with one wooden spoon and one simple curl of cream steam',
  human_lore2b: 'one short wooden wand with one very large gold star bursting out of its tip',
  human_lore3: 'one small cream cloud with one gold handbell hanging from it on a cord',

  elf_wealth1: 'one plump red-brown squirrel hugging one big golden acorn',
  elf_wealth2a: 'one green watering can pouring three big gold drops on one tiny sprout with two leaves',
  elf_wealth2b: 'one small round glass bottle with a cork, one big green dew drop inside, one gold ribbon at the neck',
  elf_wealth3: 'one terracotta flower pot in which one tiny white house with a green roof grows on a thick green stem instead of a flower',
  elf_war1: 'one slender white doe leaping in profile',
  elf_war2a: 'two long slim almost straight white blades with long honey wood handles crossed like an X, one pale green ribbon tied where they meet',
  elf_war2b: 'one tall elegant honey wood bow with one shining white string and one leaf at each end',
  // Ni étoile ni fleur à cinq branches sur du rouge : ce serait un emblème bien réel.
  elf_war3: 'one long wavy cream gust of wind crossing the disc diagonally from the lower left to the upper right, with three big separate bright green oak leaves of different sizes flying along it at different angles, not arranged as a flower',
  elf_lore1: 'one pale green leaf-shaped hammock hanging between two thin white birch trunks, one bare foot sticking out',
  elf_lore2a: 'one gentle honey wood face with closed eyes, two small antlers and one long pale green beard with three white flowers in it',
  elf_lore2b: 'one pear-shaped honey wood lute with one long cream feather tucked behind its strings',
  elf_lore3: 'one very big pale yellow full moon and in front of it one small dark walking tree with two branch arms',

  dwarf_wealth1: 'one copper pickaxe stuck in one big gold nugget',
  dwarf_wealth2a: 'one copper hard hat resting on two stacked granite blocks',
  dwarf_wealth2b: 'one big wooden beer barrel with two iron hoops, one tap and one puff of cream foam on top',
  dwarf_wealth3: 'one thick round copper vault door standing half open with bright gold light behind it',
  dwarf_war1: 'one big golden blond braided beard held by three wide steel rings, no face',
  dwarf_war2a: 'one huge light grey stone hammer resting against one small granite wall with one big crack',
  dwarf_war2b: 'one round black firework ball wearing big brass goggles, one short fuse with one yellow spark',
  dwarf_war3: 'one short fat dark iron cannon with two brass bands pointing up right on top of one light grey crenellated tower',
  dwarf_lore1: 'one copper cooking pot full of thick light grey mortar with one wooden spoon standing upright in it',
  dwarf_lore2a: 'one square light granite face with a square beard, a flat mouth and one raised sceptical eyebrow',
  dwarf_lore2b: 'one big copper wind-up key turned in one round dark iron keyhole plate glowing amber',
  dwarf_lore3: 'one thick light grey stone heart with one glowing amber crack across it',

  undead_wealth1: 'one rounded slate tombstone with a slot in its top like a money box and one gold coin dropping into the slot, no inscription',
  undead_wealth2a: 'three narrow slate tombstones side by side shaped like tiny row houses, each with one small green window and one little chimney',
  undead_wealth2b: 'one small dark open coffin filled to the brim with big gold coins',
  undead_wealth3: 'one ivory skeleton hand in a black sleeve holding up one plain blank green ticket',
  undead_war1: 'one cheerful ivory skull with one small beige sticking plaster on its forehead',
  undead_war2a: 'one cream plate with one big ivory bone on it, one fork on the left and one knife on the right',
  undead_war2b: 'one near-black closed knight helmet with two green eyes and one small ivory crown of spikes',
  undead_war3: 'two small ivory skeletons holding hands and dancing with one leg up',
  undead_lore1: 'one round brass alarm clock with two little bells, a plain dial with two hands and no digits, standing on a small dark mound of earth',
  undead_lore2a: 'one pale green-white ghost head in profile with an enormous open mouth and three big curved cream sound waves in front of it',
  undead_lore2b: 'one rolled cream letter closed by one round green wax seal and tied with a cord to one big ivory bone',
  undead_lore3: 'one big crystal ball glowing spectral green on a small stand made of three ivory bones',
};

const NOTARY = 'a small thin nervous notary with a long neck, round spectacles bigger than his face, one drop of sweat, a flat black hat too large for him, a grey-brown coat with two cream neck bands';
/** Personnages de la campagne : [description en pied, portrait]. */
export const NOTARY_FULL = `${NOTARY}, hugging in both arms a huge pile of cream papers tied with one red ribbon`;
export const CAST_SUBJECTS: Record<string, string> = {
  rature: 'bust of a brilliant, offended royal scribe, a sharp thin woman of fifty with a long straight nose: jet-black hair cut in a severe angular bob with one cream streak, one thin raised eyebrow, tight lips, small square gold glasses on the tip of the nose, dark blue-black dress with a very high stiff cream collar, one long cream quill tucked behind the ear, three ink-stained fingertips holding up one sheet of paper covered by one big horizontal black stroke',
  inspector: 'bust of a storybook puppet, a very tidy ghost-pale butler made of plain white paper: egg-shaped head with two small calm dot eyes and one tiny polite curved smile, a neat side-parted white paper wig, a spotless white coat with a high collar and one plain blue sash (#5b8db3), white gloves, holding one small white feather duster upright',
  notary: `bust of ${NOTARY}, clutching a few cream papers tied with one red ribbon against his chest`,
};

/**
 * Carte du monde : vue d'aplomb, sans repère dessiné, car l'interface pose les étapes et leur tracé par-dessus.
 * Le chemin suit PLACES (src/ui/menus/campaign/places.ts) ; les monuments restent dans les creux de la courbe.
 */
export const CAMPAIGN_MAP = 'one world map for a storybook board game, seen exactly from above like a tabletop, with no sky and no horizon. One single wide cream paper path (#e6d6ae), always clearly visible, never hidden, never forking, crosses the picture in one big smooth wave: it starts at the lower left corner, climbs steeply to the top edge area at one third of the width, plunges down to the bottom edge area just right of the centre, climbs again to the top right area and stops near the right edge. The land changes from left to right in four overlapping sheets of coloured paper with soft wavy scissor-cut edges, each one quarter of the width: first a sunny light green meadow with one tiny cream castle with blue cone roofs near the left edge at mid height; second a deeper green elven forest with one tiny white tree palace and a few round tree crowns just under the top of the wave; third a warm sand and grey dwarven land with one small group of big faceted mountains and one tiny round copper door above the bottom of the wave; fourth a grey olive marsh with two dead trees and one tiny crooked slate tower under the end of the path. In the lower right corner one enormous round-edged stain of ink pours out of one tipped-over ink pot and swallows the corner of the marsh, with five or six smaller round drops around it. The path and a wide margin of plain empty paper on both sides of it stay completely free of objects along the whole way, so that game markers can be placed there. Do not draw any marker, dot, number, arrow, compass, flag or label';

/** Livre II. Le chemin suit les étapes posées par l'écran (src/ui/menus/campaign/places.ts). */
export const CAMPAIGN_MAP_2 = 'one world map for a storybook board game, seen exactly from above like a tabletop, with no sky and no horizon. One single wide cream paper path (#e6d6ae), always clearly visible, never hidden, never forking, crosses the picture in one lying S-curve: it enters at the left edge at three quarters of the height, climbs smoothly to its highest point at one third of the width and one third of the height, comes down through the exact centre to its lowest point at two thirds of the width and three quarters of the height, then climbs again and leaves at the right edge at one quarter of the height. The land changes from left to right in four overlapping sheets of coloured paper with soft wavy scissor-cut edges, each one quarter of the width: first a sunny light green meadow with one tiny cream castle with blue cone roofs in the upper left corner; second a deeper green elven forest with one tiny white tree palace and a few round tree crowns at the bottom; third a warm sand and grey dwarven land with one small group of big faceted mountains and one tiny copper forge near the top; fourth a grey olive marsh with one tiny crooked slate tower. The colours fade progressively from left to right: on the right side large rounded areas of the land are simply wiped away and replaced by plain blank white paper, and in the lower right corner stands one enormous rounded white eraser block with one plain blue band, with a trail of blank white behind it. The path and a wide margin of plain empty paper on both sides of it stay completely free of objects along the whole way, so that game markers can be placed there. Do not draw any marker, dot, number, arrow, compass, flag or label';

const SMALL = 'All characters are small, simple and comical, with dot eyes';
/** Vignettes de mission : un seul gag visuel par image, lisible en petit. */
export const MISSION_SCENES: Record<string, string> = {
  m01: 'a small cream castle with two blue cone roofs on a green hill in clear morning light on the left; in the foreground on the right one round brown earth burrow with a dark hole, and beside it one single tiny drop of ink with two round cream eyes, looking up innocently',
  m02: `a long winding cream road through a wide green valley; one small nervous clerk with huge round spectacles and a flat black hat walks along it carrying a pile of papers twice his height, two short armoured knights march behind him; three pairs of big green goblin ears stick out behind one round bush. ${SMALL}`,
  m03: 'a misty olive swamp; far left one small cream castle, far right one crooked slate necropolis with green windows; between them walks one gigantic empty suit of dark grey armour, as tall as the hills, with nothing but darkness in its open helmet, politely holding one small letter in its huge gauntlet. The armour is the only character',
  m04: `one giant white tree palace with a round green crown in the middle of a small green clearing, a ring of tiny elven archers around its foot; from the left and from the right two big rounded waves of ink roll towards it, with a few pairs of round cream eyes. ${SMALL}`,
  m05: `a snowy valley with five small stone pedestals on five white hills, each pedestal carrying one big plain red wax disc without any mark; in the foreground one slender elf and one stout dwarf run side by side towards the nearest pedestal, elbowing each other. ${SMALL}`,
  m06: `a sunny desert fair with two striped tents; in the centre one big gold trophy cup on a sandstone step, crossed out by one thick straight stroke of ink; around it one elf, one chubby knight and one dwarf stare at it, outraged. ${SMALL}`,
  m07: `one big terracotta mountain shaped like a sleeping face with a huge round nose and closed eyes, a mine door as its mouth, sneezing out one large cream cloud of dust with a dozen gold nuggets; in the foreground two dwarves hold one umbrella, one wooden mine cart. ${SMALL}`,
  m08: `a snowy hill with one tall pale fortress whose four towers have ink-coloured roofs shaped like pen nibs, one thin woman with a high collar at a lit window; in the foreground one huge copper cannon and three proud dwarves seen from behind. ${SMALL}`,
  m09: `a quiet moonlit elven garden with two tall white trees; one long cream quill floats above a cushion under one glass dome on a stone table, glowing softly; one very wide dwarf with a ginger beard tiptoes towards it, one finger on his lips. ${SMALL}`,
  m10: `a misty swamp graveyard under a pale green moon; a long tidy queue of cheerful skeletons climbs out of the ground and waits in front of one small wooden desk where one skeleton with a tall black hat holds a blank sheet; behind the hill rises one rounded wave of ink. ${SMALL}`,
  m11: `golden desert dunes at dusk; in the foreground one chubby knight and one skeleton in a cape shake hands stiffly; behind them three giant tipped-over ink pots lie on three dunes, each pouring one thick stream of ink. ${SMALL}`,
  m12: `a wide snowy plain at dusk; in the foreground, seen from behind, one knight, one elf, one dwarf and one skeleton stand side by side with raised tools; facing them one colossal rounded blob of ink fills the right half of the picture, two big mismatched round cream eyes, one wide silly grin and one tiny gold crown. ${SMALL}`,
  m13: `a cheerful small town of cream houses with blue roofs on a green hill; the right side of the town is being wiped away into plain blank white paper, one half-erased house shows only its left half; two giant open wooden pencil cases stand on the horizon left and right, small round white eraser creatures hop out of them. ${SMALL}`,
  m14: `a snowy town square; one gigantic cream stone statue of a bearded king with a gold crown steps down from its pedestal, one foot already on the ground, looking slightly annoyed; one tiny advisor in a tall black hat holds up a scarf for him. ${SMALL}`,
  m15: `a green elven forest where the right half is blank white paper; in the middle one thin woman with a black angular bob, small gold glasses, a dark blue-black dress and a very high cream collar kneels and draws a new tree on the white part with a long quill, the tree she draws is a little crooked; two slender elves stand guard back to back. ${SMALL}`,
  m16: `a snowy ballroom without walls under one big plain golden chandelier; two colossal figures bow to each other before a dance, one huge copper steam-boiler giant and one huge bone giant, both dusted with white; tiny elves in evening capes watch from a balcony. ${SMALL}`,
  m17: `a sandstone desert with three small striped camps on three dunes; in the foreground one stout ginger-bearded dwarf runs away carrying one enormous plain wooden toy block on his back; two round white eraser creatures chase him. No letters anywhere. ${SMALL}`,
  m18: `one huge dwarven forge of grey granite with a glowing amber mouth stands in the middle of a snowy mountain pass; from three gaps between the mountains roll three rows of big blocky white erasers; small dwarves behind a low stone wall. ${SMALL}`,
  m19: `a misty swamp graveyard with a dozen plain blank tombstones; cheerful skeletons sit on the tombstones with folded arms, refusing to stand up, one of them holds one completely blank sign; one tall skeleton in a black hat checks a pocket watch. ${SMALL}`,
  m20: `a wide golden desert at dusk; on the left four colossal friendly giants stand shoulder to shoulder, one stone king, one stag with a small forest in its antlers, one copper steam-boiler dwarf, one tall crowned skeleton; on the right one even bigger white rounded eraser block with a calm tiny face and one blue band leaves a trail of blank white paper behind it. ${SMALL}`,
};
