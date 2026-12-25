/**
 * Charte graphique en mots, partagée par toutes les images. Les quatre premiers textes sont ceux de docs/style/STYLE.md,
 * validés par le propriétaire : ne pas les reformuler. En anglais : c'est la langue où le modèle obéit le mieux.
 */
import type { BiomeId, RaceId } from '../../../src/sim/types.ts';

export const CRAFT = 'Real cut-paper craft (papercut / kirigami collage) photographed flat: every element is a separate piece of coloured construction paper with crisp scissor-cut edges, stacked in 3-4 visible layers, each layer casting a small hard-edged darker flat shadow on the piece below (cel-shaded, one shadow tone). Subtle paper grain. Almost no drawn lines: only a few short ink strokes (#2b2118) for eyes and key details. Radically minimalist: use as FEW shapes as possible, large simple geometric pieces, big empty flat areas, no texture detail, no individual bricks or tiles, no scratches, no rivets, no gradients. Strong value contrast between neighbouring pieces. Muted warm storybook palette of 4-5 paper colours.';
export const CUTOUT = 'A clean off-white paper border (#f6efdf) follows the outer silhouette. No ground plane, no cast shadow on the ground, no scenery, no text, no watermark. One single isolated subject on a fully transparent background, nothing cropped.';
export const TEAM = 'All fabric (banners, flags, awnings, capes, tabards) is flat pure saturated magenta #FF00FF paper with one darker magenta #B000B0 for its shadow side; nothing else is magenta. No purple, violet or pink anywhere else.';
export const NO_TEAM = 'No purple, violet, pink or magenta anywhere.';
export const FULL_FRAME = 'The paper collage fills the whole frame edge to edge. No text, no letters, no watermark, no border.';

export const BUILDING_VIEW = 'Single game building seen from a fixed three-quarter view from above (about 40 degrees down, isometric-like, two visible faces), centred, whole building visible with a small margin, instantly recognisable at 100 pixels.';
export const UNIT_VIEW = 'Single full-body game character, three-quarter view facing RIGHT, chunky simple proportions (3 heads tall), dot eyes, simplified hands, whole body visible with a small margin, instantly recognisable at 80 pixels tall.';
export const BEAST_VIEW = 'Single full-body game creature, three-quarter view facing RIGHT, chunky simple shapes, dot eyes, whole body visible with a small margin, instantly recognisable at 80 pixels tall.';
export const PROP_VIEW = 'Single scenery prop seen from slightly above, standing upright with a level base, centred, with a small margin, instantly recognisable at 60 pixels.';

/** Trois ou quatre papiers par race : c'est la palette qui fait l'unité, pas les ornements. */
export const RACE_STYLE: Record<RaceId, string> = {
  human: 'Human kingdom paper palette: pale cream limestone, royal blue roofs, a touch of gold, warm brown wood.',
  elf: 'Elven kingdom paper palette: pale birch white, honey wood, tender leaf green, a touch of gold. Slender curved shapes.',
  dwarf: 'Dwarven kingdom paper palette: mid grey granite, dark grey, copper orange, a touch of glowing amber. Squat massive shapes.',
  undead: 'Undead kingdom paper palette: slate blue-grey, near-black, ivory bone, a touch of spectral green (#7fe0a0). Crooked shapes, comical rather than scary, never gory.',
};
export const BIOME_STYLE: Record<BiomeId, string> = {
  meadow: 'Meadow paper palette: moss green, straw yellow, warm brown.',
  snow: 'Snow paper palette: off-white, pale blue-grey, dark pine green, slate.',
  desert: 'Desert paper palette: sand, ochre, terracotta, dusty olive.',
  swamp: 'Cursed swamp paper palette: murky olive, dark teal green, peat brown, pale dead wood.',
};
