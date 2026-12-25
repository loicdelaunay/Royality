/** Où en est la progression, d'un coup d'œil : le cachet de couleur, l'étiquette pendue au ciel de l'accueil, le rappel de la campagne. */
import type { JSX } from 'preact';
import { account, accountState, type AccountState } from '../../../account/account.ts';
import { t } from '../../../i18n/index.ts';
import { Glyph, type GlyphName } from '../../kit/index.ts';
import { go } from '../route.ts';

const GLYPHS: Record<AccountState, GlyphName> = { local: 'warn', synced: 'check', busy: 'refresh', offline: 'wifi', choice: 'help', expired: 'lock' };
/** Cachet de cire : sa couleur et son signe disent la même chose. */
export const Seal = ({ state }: { state: AccountState }): JSX.Element => <span class={`seal seal--${state}`} aria-hidden="true"><Glyph name={GLYPHS[state]} /></span>;

export function AccountTag(): JSX.Element {
  const state = accountState.value, who = account.value;
  return (
    <button type="button" class={`hangtag hangtag--${state}`} onClick={() => go('account')} data-testid="account-tag" data-state={state}
      aria-label={`${who ? who.name : t('welcome.local')}${t('menu.colon')}${t(`account.tag.${state}`)}`}>
      <Seal state={state} /><span class="hangtag__text">{who ? <><b>{who.name}</b><small>{t(`account.tag.${state}`)}</small></> : <b>{t('account.tag.local')}</b>}</span>
    </button>
  );
}
/** Sur la carte de campagne, sans compte : un mot, pas une affiche. */
export function LocalReminder(): JSX.Element | null {
  return accountState.value !== 'local' ? null : (
    <button type="button" class="k-btn k-btn--bare camp__local" onClick={() => go('account')} title={t('account.tag.local')}><Glyph name="warn" /><span>{t('account.tag.local')}</span></button>
  );
}
