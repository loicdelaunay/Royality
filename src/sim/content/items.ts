/** Objets légendaires : 12, chacun unique dans une partie. Peu de statistiques, une capacité spéciale. */
import type { ItemDef, ItemId } from '../types.ts';

const list: ItemDef[] = [
  // Couronne d'orage : la foudre tombe sur les groupes.
  { id: 'crown_storm', ability: 'storm_call', passive: null, mods: [{ k: 'dmg', v: 0.1 }] },
  // Plume du phénix : une seconde vie, sur place.
  { id: 'phoenix_feather', ability: null, passive: 'rebirth', mods: [{ k: 'regen', v: 1.5 }] },
  // Marteau du titan : fait tomber les murs.
  { id: 'titan_hammer', ability: 'titan_blow', passive: null, mods: [{ k: 'vsBuilding', v: 0.3 }] },
  // Bottes de sept lieues : bondit au contact.
  { id: 'league_boots', ability: 'league_leap', passive: null, mods: [{ k: 'speed', v: 0.35 }] },
  // Bouclier-miroir : protège toute la troupe.
  { id: 'mirror_shield', ability: 'mirror_wall', passive: null, mods: [{ k: 'armor', v: 4 }, { k: 'resist', v: 4 }] },
  // Grimoire à spirale : trois squelettes à la demande.
  { id: 'spiral_tome', ability: 'spiral_call', passive: null, mods: [{ k: 'resist', v: 3 }] },
  // Sablier renversé : fige les ennemis.
  { id: 'still_hourglass', ability: 'time_stop', passive: null, mods: [{ k: 'haste', v: 0.12 }] },
  // Œuf de dragon : un dragonneau très motivé.
  { id: 'dragon_egg', ability: 'hatch', passive: null, mods: [{ k: 'hp', v: 0.1 }] },
  // Étendard des rois perdus : galvanise les alentours.
  { id: 'lost_banner', ability: 'kings_call', passive: null, mods: [{ k: 'hp', v: 0.12 }] },
  // Oie aux œufs d'or : paie tant que son porteur vit.
  { id: 'golden_goose', ability: null, passive: null, mods: [{ k: 'goldPerMinute', v: 110 }, { k: 'speed', v: 0.1 }] },
  // Dent de vampire : boit la vie.
  { id: 'vampire_fang', ability: 'fang_drain', passive: null, mods: [{ k: 'lifesteal', v: 0.2 }] },
  // Cor d'avalanche : tout le monde s'enfuit.
  { id: 'avalanche_horn', ability: 'avalanche', passive: null, mods: [{ k: 'armor', v: 2 }] },
];
export const ITEMS: Record<ItemId, ItemDef> = Object.fromEntries(list.map((i) => [i.id, i]));
export const ITEM_IDS: readonly ItemId[] = list.map((i) => i.id);
