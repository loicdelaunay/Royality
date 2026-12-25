/** Objets légendaires vus des menus : image, silhouette tant qu'on ne l'a pas, effet en clair. */
import type { JSX } from 'preact';
import { t } from '../../i18n/index.ts';
import { MISSIONS } from '../../sim/scenario/meta.ts';
import type { ItemId } from '../../sim/types.ts';
import { SpriteImg } from '../kit/index.ts';

/** Une silhouette suffit à donner envie : le nom reste caché. */
export const RelicIcon = ({ id, owned = true }: { id: ItemId; owned?: boolean }): JSX.Element => <SpriteImg id={`i/item_${id}`} class={`relic__icon${owned ? '' : ' relic__icon--missing'}`} />;
export const relicName = (id: ItemId, owned = true): string => t(owned ? `item.${id}.name` : 'camp.relicMissing');
export const relicDesc = (id: ItemId): string => t(`item.${id}.desc`);

/** Mission qui donne cet objet. */
export const giverOf = (id: ItemId): number => MISSIONS.findIndex((m) => m.reward === id) + 1;

export const RelicText = ({ id }: { id: ItemId }): JSX.Element => <><p>{relicDesc(id)}</p><p class="relic__mood">{t(`item.${id}.lore`)}</p></>;
/** Fiche complète, dans la galerie. */
export const RelicCard = ({ id }: { id: ItemId }): JSX.Element => (
  <li class="gcard gcard--relic"><RelicIcon id={id} /><div class="gcard__main"><h3>{relicName(id)}</h3><RelicText id={id} /></div></li>
);
