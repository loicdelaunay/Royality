/** Le code de secours, montré une seule fois : un billet à découper et à ranger. On ne quitte la page qu'après l'avoir noté. */
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { codeNoted } from '../../../account/account.ts';
import { t } from '../../../i18n/index.ts';
import { showCode } from '../../../net/accountApi.ts';
import { Button, Glyph, Panel, toast } from '../../kit/index.ts';
import { copyText } from '../lobby/side.tsx';
import { go, setGuard } from '../route.ts';
import { Screen } from '../Screen.tsx';
import { saveFile } from './helpers.ts';

export function CodePage({ code, name, back }: { code: string; name: string; back: 'title' | 'account' }): JSX.Element {
  const [noted, setNoted] = useState(false);
  const seen = useRef(false);
  seen.current = noted;
  const nudge = (): void => { toast(t('account.code.first'), { key: 'code' }); };
  useEffect(() => setGuard(() => { if (!seen.current) nudge(); return seen.current; }), []);
  useEffect(() => {
    // Fermer l'onglet ici, c'est perdre le code.
    const warn = (e: BeforeUnloadEvent): void => { if (!seen.current) e.preventDefault(); };
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, []);
  const leave = (): void => {
    if (!noted) { nudge(); return; }
    codeNoted();
    go(back, '', { replace: true, force: true });
  };
  const text = showCode(code);
  return (
    <Screen title={t('account.code.title')} onBack={leave}>
      <div class="acct scroll">
        <Panel tone="stack" class="acct__card acct__card--code">
          <div class="ticket" data-testid="recovery-code">
            <span class="ticket__name">{name}</span>
            <output class="ticket__code" aria-label={text}>{text.split('-').map((g, i) => <span key={i}>{g}</span>)}</output>
          </div>
          <p>{t('account.code.text')}</p>
          <div class="acct__acts">
            <Button icon="copy" onClick={() => void copyText(text).then((ok) => toast(t(ok ? 'account.code.copied' : 'account.code.copyFailed'), { tone: ok ? 'moss' : 'seal', key: 'code' }))}>{t('account.code.copy')}</Button>
            <Button icon="send" onClick={() => saveFile(t('account.code.file', { site: location.host, name, code: text }), 'royality-code.txt')}>{t('account.code.save')}</Button>
          </div>
          <div class="acct__end">
            <label class="tick"><input type="checkbox" checked={noted} onChange={(e) => setNoted(e.currentTarget.checked)} data-testid="noted" /><span class="tick__box"><Glyph name="check" /></span>{t('account.code.noted')}</label>
            <Button tone="gold" size="l" softDisabled={!noted} onClick={leave} testId="code-go">{t('account.code.go')}</Button>
          </div>
        </Panel>
      </div>
    </Screen>
  );
}
