/** Les deux questions que pose la synchronisation : quelle partie garder, et faut-il ajouter la progression de l'appareil. */
import type { JSX } from 'preact';
import { answerClash, clash, clashLater, leaveOffer, offer, postponeClash, takeOffer, type Gain } from '../../../account/account.ts';
import type { Clash } from '../../../account/sync.ts';
import { t } from '../../../i18n/index.ts';
import { Button, Modal, SpriteImg } from '../../kit/index.ts';
import { campaignSave, soloSave, type SoloSave } from '../../store.ts';
import { missionName } from '../campaign/words.ts';
import { saveInfo } from '../saveInfo.ts';
import { gainText, when } from './helpers.ts';

function Side({ title, save, keep, id }: { title: string; save: SoloSave; keep: () => void; id: string }): JSX.Element {
  const { mission, race, at } = save.info, game = `${saveInfo(save)}${mission === undefined ? '' : `, ${missionName(mission)}`}, ${when(at)}`;
  return (
    <section class="clash__side" aria-label={title}>
      <h3>{title}</h3>
      <SpriteImg id={`p/${race}_advisor`} class="clash__face" />
      <p><b>{saveInfo(save)}</b>{mission !== undefined && <span>{missionName(mission)}</span>}<small>{when(at)}</small></p>
      <Button tone="gold" block label={`${t('clash.keep')}${t('menu.colon')}${title}, ${game}`} onClick={keep} testId={`keep-${id}`}>{t('clash.keep')}</Button>
    </section>
  );
}
function ClashModal({ c }: { c: Clash }): JSX.Element {
  // La partie de l'appareil a pu avancer depuis que la question est posée.
  const mine = (c.kind === 'campaign' ? campaignSave : soloSave).value ?? c.mine;
  return (
    <Modal title={t('clash.title')} actions={<Button onClick={() => postponeClash(true)}>{t('clash.later')}</Button>}>
      <p>{t(`clash.${c.kind}`)}</p>
      <div class="clash" data-testid="clash">
        <Side title={t('clash.mine')} save={mine} keep={() => answerClash('mine')} id="mine" />
        <Side title={t('clash.theirs')} save={c.theirs} keep={() => answerClash('theirs')} id="theirs" />
      </div>
    </Modal>
  );
}
function OfferModal({ g }: { g: Gain }): JSX.Element {
  return (
    <Modal title={t('offer.title')} actions={<><Button onClick={leaveOffer} testId="offer-leave">{t('offer.leave')}</Button><Button tone="gold" icon="plus" onClick={() => void takeOffer()} testId="offer-take">{t('offer.take')}</Button></>}>
      <div class="offer" data-testid="offer"><p>{gainText('offer.text', g)}</p>{g.saves.length > 0 && <p>{t('offer.saves')}</p>}</div>
    </Modal>
  );
}
/** Une question à la fois, et jamais pendant une partie. */
export function AccountDialogs(): JSX.Element | null {
  const g = offer.value, c = clash.value;
  if (g) return <OfferModal g={g} key="offer" />;
  return c && !clashLater.value ? <ClashModal c={c} key={`${c.kind}${c.rev}`} /> : null;
}
