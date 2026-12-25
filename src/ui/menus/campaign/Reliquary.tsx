/** Reliquaire : les objets gagnés, et la silhouette de ceux qui manquent. En étagère sous la carte, en fenêtre pour les détails. */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { progress, summary } from '../../../game/campaign.ts';
import { t } from '../../../i18n/index.ts';
import { ITEM_IDS } from '../../../sim/content/items.ts';
import { MISSIONS } from '../../../sim/scenario/meta.ts';
import type { ItemId } from '../../../sim/types.ts';
import { Modal, Panel } from '../../kit/index.ts';
import { giverOf, RelicIcon, relicName, RelicText } from '../gear.tsx';
import { missionName } from './words.ts';

/** Rangés dans l'ordre où l'histoire les donne. */
const ORDER: readonly ItemId[] = [...ITEM_IDS].sort((a, b) => giverOf(a) - giverOf(b));

function Shelf({ picked, onPick, names }: { picked?: ItemId | undefined; onPick: (id: ItemId) => void; names?: boolean }): JSX.Element {
  const owned = progress.value.relics;
  return (
    <ul class="shelf">
      {ORDER.map((id) => {
        const got = owned.includes(id);
        return (
          <li key={id}>
            <button type="button" class="shelf__slot" aria-pressed={picked === undefined ? undefined : picked === id} data-owned={got} onClick={() => onPick(id)}
              aria-label={got ? relicName(id) : `${relicName(id, false)}. ${t('camp.relicFrom', { n: giverOf(id) })}`}>
              <RelicIcon id={id} owned={got} />{names && <span class="shelf__name" aria-hidden="true">{got ? relicName(id) : t('camp.relicFrom', { n: giverOf(id) })}</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
const count = (): string => t('camp.relicCount', { n: summary.value.relics, max: summary.value.maxRelics });

export function RelicShelf({ onPick, names }: { onPick: (id: ItemId) => void; names?: boolean }): JSX.Element {
  return (
    <Panel tone="kraft" tight class="camp__shelf">
      <header><h2>{t('camp.relics')}</h2><span>{count()}</span></header>
      <Shelf onPick={onPick} {...(names ? { names } : {})} />
    </Panel>
  );
}

export function RelicModal({ start, onClose }: { start: ItemId | null; onClose: () => void }): JSX.Element {
  const owned = progress.value.relics;
  const [id, setId] = useState<ItemId>(start ?? owned.at(-1) ?? ORDER[0]!);
  const got = owned.includes(id), from = giverOf(id), giver = MISSIONS[from - 1];
  return (
    <Modal title={`${t('camp.relics')}${t('menu.colon')}${count()}`} size="l" onClose={onClose}>
      <div class="reliquary">
        <Shelf picked={id} onPick={setId} />
        <div class="reliquary__card" aria-live="polite" key={id}>
          <RelicIcon id={id} owned={got} />
          <div>
            <h3>{relicName(id, got)}</h3>
            {got ? <RelicText id={id} /> : giver && <p>{t('camp.relicWin', { n: from, name: missionName(giver.id) })}</p>}
          </div>
        </div>
        <p class="reliquary__how">{t('camp.relicsHow')}</p>
      </div>
    </Modal>
  );
}
