/** Textes de contenu : races, bâtiments, unités, sorts, édits, objets, campagne, répliques, conseillers, cartes. Chiffres tirés des données de jeu. */
import { UNITS } from '../sim/content/units.ts';
import { mapTexts } from '../sim/map/texts.ts';
import { realmTexts } from '../sim/scenario/texts.ts';
import { RACES } from '../sim/types.ts';
import type { Bundle } from './index.ts';
import { ADVISORS, ADVISOR_NAMES } from './content/advisors.ts';
import { buildings } from './content/buildings.ts';
import { campaign } from './content/campaign.ts';
import { edicts } from './content/edicts.ts';
import { items } from './content/items.ts';
import { bundle, merge } from './content/kit.ts';
import { abilityText, powers } from './content/powers.ts';
import { legends } from './content/quests.ts';
import { realm } from './content/realm.ts';
import { speechAny } from './content/speech-any.ts';
import { speechDwarf } from './content/speech-dwarf.ts';
import { speechElf } from './content/speech-elf.ts';
import { speechHuman } from './content/speech-human.ts';
import { speechUndead } from './content/speech-undead.ts';
import { units } from './content/units.ts';

export const content: Bundle = merge(
  realm, buildings, units, powers, mapTexts, realmTexts, legends, campaign,
  edicts(abilityText), items(abilityText, UNITS['sum_whelp']?.hp ?? 0),
  bundle(speechAny, 'speech.any.'),
  bundle(speechHuman, 'speech.human.'),
  bundle(speechElf, 'speech.elf.'),
  bundle(speechDwarf, 'speech.dwarf.'),
  bundle(speechUndead, 'speech.undead.'),
  ...RACES.map((r) => bundle({ ...ADVISORS[r], name: ADVISOR_NAMES[r] }, `advisor.${r}.`)),
);
