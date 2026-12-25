/** Textes de contenu : races, bâtiments, unités, sorts, répliques, conseillers, cartes. Chiffres tirés des données de jeu. */
import { mapTexts } from '../sim/map/texts.ts';
import { RACES } from '../sim/types.ts';
import type { Bundle } from './index.ts';
import { ADVISORS, ADVISOR_NAMES } from './content/advisors.ts';
import { buildings } from './content/buildings.ts';
import { bundle, merge } from './content/kit.ts';
import { powers } from './content/powers.ts';
import { realm } from './content/realm.ts';
import { speechAny } from './content/speech-any.ts';
import { speechDwarf } from './content/speech-dwarf.ts';
import { speechElf } from './content/speech-elf.ts';
import { speechHuman } from './content/speech-human.ts';
import { speechUndead } from './content/speech-undead.ts';
import { units } from './content/units.ts';

export const content: Bundle = merge(
  realm, buildings, units, powers, mapTexts,
  bundle(speechAny, 'speech.any.'),
  bundle(speechHuman, 'speech.human.'),
  bundle(speechElf, 'speech.elf.'),
  bundle(speechDwarf, 'speech.dwarf.'),
  bundle(speechUndead, 'speech.undead.'),
  ...RACES.map((r) => bundle({ ...ADVISORS[r], name: ADVISOR_NAMES[r] }, `advisor.${r}.`)),
);
