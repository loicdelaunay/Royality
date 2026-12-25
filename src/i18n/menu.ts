/** Textes des menus, rangés par écran dans src/ui/menus/texts. */
import { bundle, merge } from './content/kit.ts';
import type { Bundle } from './index.ts';
import { campaign } from '../ui/menus/texts/campaign.ts';
import { common } from '../ui/menus/texts/common.ts';
import { legal } from '../ui/menus/texts/legal.ts';
import { lobby } from '../ui/menus/texts/lobby.ts';
import { pages } from '../ui/menus/texts/pages.ts';

export const menu: Bundle = merge(...[common, lobby, pages, campaign, legal].map((e) => bundle(e)));
