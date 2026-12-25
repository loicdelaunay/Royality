/** Textes des menus, rangés par écran dans src/ui/menus/texts. */
import { bundle, merge } from './content/kit.ts';
import type { Bundle } from './index.ts';
import { CHANGELOG } from '../ui/menus/changelog.ts';
import { account } from '../ui/menus/texts/account.ts';
import { campaign } from '../ui/menus/texts/campaign.ts';
import { common } from '../ui/menus/texts/common.ts';
import { legal } from '../ui/menus/texts/legal.ts';
import { lobby } from '../ui/menus/texts/lobby.ts';
import { pages } from '../ui/menus/texts/pages.ts';

export const menu: Bundle = merge(...[common, account, lobby, pages, campaign, legal].map((e) => bundle(e)),
  bundle(Object.fromEntries(CHANGELOG.flatMap((r) => r.notes.map((n, i) => [`changelog.${r.version}.${i}`, n])))));
