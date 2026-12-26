/** Accès aux images à l'exécution. Implémentation : src/assets/load.ts (atlas généré, sinon dessin en code). */
import type { BiomeId, RaceId } from '../sim/types.ts';

export interface SpriteRef {
  page: number;                  // index dans SpriteLibrary.pages
  u0: number; v0: number; u1: number; v1: number; // v0 = haut de l'image
  aspect: number;                // largeur / hauteur réelle du rectangle
  ax: number; ay: number;        // ancrage au sol, fraction de l'image depuis le coin haut-gauche
}
export type PageImage = ImageBitmap | HTMLCanvasElement | HTMLImageElement;

export interface SpriteLibrary {
  /** Pages d'atlas prêtes à être envoyées au GPU (≤ 8 pour une partie). */
  readonly pages: readonly PageImage[];
  /** Toujours défini pour un id du catalogue concerné par la partie (repli dessiné en code). */
  get(id: string): SpriteRef;
  /** Texture de sol répétable (t/...). */
  texture(id: string): PageImage;
  dispose(): void;
}
export interface LoadOptions {
  races: readonly RaceId[]; biome: BiomeId; quality: 'low' | 'medium' | 'high';
  /** Campagne, ou objectifs légendaires permis : charge aussi l'encre, les bêtes, les lieux et les objets à terre. */
  legends?: boolean;
  /** Livre II de la campagne : charge aussi le Blanc, ses créatures et ses Plumiers. */
  blank?: boolean;
  onProgress?: (p: number) => void;
}
export type LoadSprites = (opts: LoadOptions) => Promise<SpriteLibrary>;
/**
 * Pour l'UI (<img src>) : URL d'une image du catalogue (icône, portrait, scène, bâtiment du menu...), avec repli dessiné en code.
 * `teamHex` remplace la clé magenta par cette couleur. Résultat mis en cache.
 */
export type SpriteUrl = (id: string, teamHex?: string) => Promise<string>;
