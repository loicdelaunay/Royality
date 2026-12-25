/** Numéro de version de l'accueil, et journal des versions. */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { t } from '../../i18n/index.ts';
import { Button, Modal } from '../kit/index.ts';
import { readStore, settings, writeStore } from '../store.ts';
import { CHANGELOG, VERSION } from './changelog.ts';

const KEY = 'royality.version';
/** Pastille quand le jeu a changé depuis la dernière lecture ; un nouveau venu n'a rien manqué. */
function unread(): boolean {
  const seen = readStore(KEY);
  if (typeof seen !== 'string') writeStore(KEY, VERSION);
  return typeof seen === 'string' && seen !== VERSION;
}
export function VersionLink(): JSX.Element {
  const [open, setOpen] = useState(false), [fresh, setFresh] = useState(unread);
  const lang = settings.lang.value, day = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const show = (): void => { setOpen(true); setFresh(false); writeStore(KEY, VERSION); };
  return (
    <>
      <button type="button" class="footlink footlink--version" data-testid="version" title={t('title.version', { v: VERSION })} aria-label={t('title.version', { v: VERSION })} onClick={show}>{t('title.versionShort', { v: VERSION })}{fresh && <span class="fresh">{t('title.fresh')}</span>}</button>
      {open && (
        <Modal title={t('changelog.title')} onClose={() => setOpen(false)} actions={<Button tone="gold" onClick={() => setOpen(false)}>{t('changelog.close')}</Button>}>
          <ol class="changelog" data-testid="changelog">{CHANGELOG.map((r) => (
            <li key={r.version}><h3>{t('changelog.version', { v: r.version })}{r.version === VERSION && <small>{t('changelog.current')}</small>}</h3>
              <time dateTime={r.date}>{day.format(new Date(r.date))}</time>
              <ul>{r.notes.map((_, i) => <li key={i}>{t(`changelog.${r.version}.${i}`)}</li>)}</ul></li>))}</ol>
        </Modal>
      )}
    </>
  );
}
