import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { at } from '../../base.ts';
import { t } from '../../i18n/index.ts';
import { Button, Modal, Panel, TabPanel, Tabs } from '../kit/index.ts';
import { eraseDevice } from './pwa.ts';
import { go } from './route.ts';
import { Screen } from './Screen.tsx';

const TABS = ['credits', 'notice', 'privacy'] as const;
type TabId = (typeof TABS)[number];
const FIELDS = ['name', 'director', 'id', 'address', 'phone', 'email', 'site'] as const;
type Party = Partial<Record<(typeof FIELDS)[number], string>>;
interface LegalFile { editor: Party; host: Party; logs: string; /** Durée de vie des sauvegardes de la base des comptes. */ backups: string }

const party = (v: unknown): Party => {
  const o = (v !== null && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  return Object.fromEntries(FIELDS.flatMap((f) => { const s = o[f]; return typeof s === 'string' && s.trim() ? [[f, s.trim()]] : []; }));
};
export function parseLegal(raw: unknown): LegalFile {
  const o = (raw !== null && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
  return { editor: party(o.editor), host: party(o.host), logs: text(o.logs), backups: text(o.backups) };
}

const Block = ({ k }: { k: string }): JSX.Element => <section><h2>{t(k)}</h2><p>{t(`${k}Text`)}</p></section>;
function PartyBlock({ title, p, failed }: { title: string; p: Party | null; failed: boolean }): JSX.Element {
  const rows = p ? FIELDS.filter((f) => p[f]) : [];
  return (
    <section><h2>{title}</h2>
      {failed ? <p>{t('legal.loadFailed')}</p> : p && rows.length === 0 ? <p>{t('legal.missing')}</p> : (
        <dl class="party">{rows.map((f) => <div key={f}><dt>{t(`legal.${f}`)}</dt><dd>
          {f === 'email' ? <a href={`mailto:${p![f]}`}>{p![f]}</a> : f === 'site' && /^https?:\/\//.test(p![f]!) ? <a href={p![f]} rel="noopener" target="_blank">{p![f]}</a> : p![f]}
        </dd></div>)}</dl>
      )}
    </section>
  );
}

export function Legal({ tab }: { tab: string }): JSX.Element {
  const id: TabId = TABS.find((x) => x === tab) ?? 'credits';
  const [file, setFile] = useState<LegalFile | null>(null);
  const [failed, setFailed] = useState(false);
  const [erase, setErase] = useState(false);
  useEffect(() => {
    let live = true;
    fetch(at('legal.json')).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<unknown>; })
      .then((j) => { if (live) setFile(parseLegal(j)); }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, []);
  return (
    <Screen title={t('legal.title')} onBack={() => go('title')}>
      <div class="tabbed">
        <Tabs<TabId> idBase="legal" label={t('legal.nav')} value={id} onChange={(x) => go('legal', x, { replace: true })} tabs={TABS.map((x) => ({ id: x, label: t(`legal.tab.${x}`) }))} />
        <TabPanel idBase="legal" value={id} class="tabbed__body">
          <Panel class="prose scroll">
            {id === 'credits' && <><Block k="legal.game" /><Block k="legal.ai" /><Block k="legal.fonts" /><Block k="legal.libs" /></>}
            {id === 'notice' && <><PartyBlock title={t('legal.editor')} p={file?.editor ?? null} failed={failed} /><PartyBlock title={t('legal.host')} p={file?.host ?? null} failed={failed} /><Block k="legal.reuse" /></>}
            {id === 'privacy' && (
              <>
                <Block k="privacy.short" /><Block k="privacy.account" /><Block k="privacy.cookie" />
                <section><h2>{t('privacy.keep')}</h2><p>{t('privacy.keepText')}{file?.backups ? ` ${t('privacy.keepBackups', { d: file.backups })}` : ''}</p></section>
                <Block k="privacy.net" /><Block k="privacy.peer" /><Block k="privacy.local" />
                <section><h2>{t('privacy.logs')}</h2><p>{t('privacy.logsText')}{file?.logs ? ` ${t('privacy.logsKeep', { d: file.logs })}` : ''}</p></section>
                <section><h2>{t('privacy.rights')}</h2><p>{t('privacy.rightsText')}{file?.editor.email ? <> <a href={`mailto:${file.editor.email}`}>{file.editor.email}</a></> : null}</p></section>
                <Button tone="seal" onClick={() => setErase(true)}>{t('privacy.erase')}</Button>
              </>
            )}
          </Panel>
        </TabPanel>
      </div>
      {erase && (
        <Modal size="s" title={t('privacy.eraseTitle')} onClose={() => setErase(false)}
          actions={<><Button onClick={() => setErase(false)}>{t('menu.cancel')}</Button><Button tone="seal" onClick={() => void eraseDevice().then(() => { location.replace(at('')); })}>{t('privacy.eraseGo')}</Button></>}>
          <p>{t('privacy.eraseText')}</p>
        </Modal>
      )}
    </Screen>
  );
}
