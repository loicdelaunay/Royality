/** Premier lancement : trois choix, posés une seule fois, et seulement sur l'accueil. */
import type { JSX } from 'preact';
import { service, stayLocal } from '../../../account/account.ts';
import { askToKeep } from '../../../account/keep.ts';
import { chosen } from '../../../account/profile.ts';
import { t } from '../../../i18n/index.ts';
import { Button, Glyph, Modal } from '../../kit/index.ts';
import { go, route } from '../route.ts';

/** Ce qui menace une progression gardée par le navigateur. */
export const Risks = (): JSX.Element => <ul class="risks">{(['clear', 'private', 'ios'] as const).map((r) => <li key={r}>{t(`account.risk.${r}`)}</li>)}</ul>;

/** Hors ligne, ou sans comptes sur ce serveur : on joue tout de suite, l'étiquette de l'accueil porte l'avertissement. */
export const isWelcome = (): boolean => !chosen.value && service.value === 'on' && route.value.page === 'title';

export function Welcome(): JSX.Element {
  return (
    <Modal title={t('welcome.title')} size="l">
      <div class="welcome" data-testid="welcome">
        <div class="welcome__with">
          <button type="button" class="k-btn k-btn--gold choice welcome__main" onClick={() => go('account', 'create')} data-testid="welcome-create">
            <Glyph name="crown" /><span><b>{t('welcome.create')}</b><small>{t('welcome.createHint')}</small></span>
          </button>
          <button type="button" class="k-btn choice" onClick={() => go('account', 'login')} data-testid="welcome-login">
            <Glyph name="door" /><span><b>{t('welcome.login')}</b><small>{t('welcome.loginHint')}</small></span>
          </button>
        </div>
        <section class="welcome__without">
          <h3><Glyph name="warn" />{t('welcome.local')}</h3>
          <p>{t('welcome.localText')}</p>
          <Risks />
          <Button tone="kraft" block testId="welcome-local" onClick={() => { stayLocal(); void askToKeep(); }}>{t('welcome.localGo')}</Button>
        </section>
      </div>
    </Modal>
  );
}
