/** Écran Compte (#/account) : sans compte, l'avertissement et les deux portes d'entrée ; connecté, l'état et les réglages. */
import type { ComponentChildren, JSX } from 'preact';
import { signal } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import {
  account, accountGain, accountState, apart, askOffer, changePassword, clash, codeDue, createAccount, exportData, freshCode, homebound, localGain, login, logout, postponeClash, recover, removeAccount, renewCode, sendAll, service,
  syncedAt, syncNow, syncTrouble, type Gain,
} from '../../../account/account.ts';
import { checkKept, kept } from '../../../account/keep.ts';
import { DEMO } from '../../../base.ts';
import { t } from '../../../i18n/index.ts';
import { tidyAccountName } from '../../../net/accountApi.ts';
import { Button, Glyph, Modal, Panel, toast } from '../../kit/index.ts';
import { go } from '../route.ts';
import { Screen } from '../Screen.tsx';
import { CodePage } from './CodePage.tsx';
import { AccountForm, type FormKind } from './Form.tsx';
import { errorText, gainText, saveFile, useKeyboard, when } from './helpers.ts';
import { Seal } from './Tag.tsx';
import { Risks } from './Welcome.tsx';
import './account.css';

/** Pseudo déjà tapé : il suit d'un formulaire à l'autre. */
const draft = signal('');
type Entry = Extract<FormKind, 'create' | 'login' | 'recover'>;
const ENTRIES: readonly Entry[] = ['create', 'login', 'recover'];

const Page = ({ title, back, children, wide }: { title: string; back: () => void; children: ComponentChildren; wide?: boolean }): JSX.Element => {
  const box = useRef<HTMLDivElement>(null);
  useKeyboard(box);
  return <Screen title={title} onBack={back}><div class={`acct scroll${wide ? ' acct--wide' : ''}`} ref={box}>{children}</div></Screen>;
};

/** Entrer dans un compte : le créer, s'y connecter, ou le retrouver avec le code de secours. */
function Enter({ kind, home }: { kind: Entry; /** Page quittée par la flèche. */ home: 'title' | 'account' }): JSX.Element {
  const who = account.value, gain = kind === 'create' ? localGain() : null;
  const to = (k: Entry): void => go('account', k, { replace: true });
  const link = (k: Entry, key: string): JSX.Element => <Button tone="bare" onClick={() => to(k)}>{t(key)}</Button>;
  /** Session fermée, et le joueur préfère continuer sans ce compte : cet appareil en a peut-être la dernière copie. */
  const [leaving, setLeaving] = useState<Gain | null>(null);
  const quit = (keep: boolean): void => { void logout(keep); go('title', '', { replace: true }); };
  const done = (): void => {
    draft.value = '';
    if (freshCode.peek()) return;
    toast(t('account.login.hello', { name: account.peek()?.name ?? '' }), { tone: 'moss', key: 'account' });
    go('title', '', { replace: true, force: true });
  };
  return (
    <Page title={t(`account.${kind}.title`)} back={() => (kind === 'recover' ? to('login') : go(home, '', { replace: true }))}>
      <Panel tone="stack" class="acct__card">
        {who && kind === 'login' && <p class="note"><Glyph name="lock" />{t('account.state.expired')}</p>}
        {service.value === 'off' && <p class="note note--warn"><Glyph name="warn" />{t('account.off')}</p>}
        <AccountForm key={kind} kind={kind} name={draft.value || (who?.name ?? '')} go={t(`account.${kind}.go`)} onDone={done} onName={(n) => { draft.value = n; }}
          run={(v) => { const n = tidyAccountName(v.name); return kind === 'create' ? createAccount(n, v.next) : kind === 'login' ? login(n, v.password) : recover(n, v.code, v.next); }}
          aside={kind === 'create' ? link('login', 'account.haveOne') : kind === 'login' ? <>{link('recover', 'account.recover.link')}{who ? <Button tone="bare" testId="without" onClick={() => { const g = accountGain(); if (g) setLeaving(g); else quit(false); }}>{t('account.without')}</Button> : link('create', 'account.create.title')}</> : undefined}>
          {kind === 'recover' && <p>{t('account.recover.text')}</p>}
          {gain && <p class="note"><Glyph name="star" />{gainText('account.moves', gain)}</p>}
        </AccountForm>
        {kind === 'recover' && <p class="acct__lost">{t('account.recover.lost')} <Button tone="bare" onClick={() => go('legal', 'notice')}>{t('account.recover.write')}</Button></p>}
      </Panel>
      {leaving && (
        <Modal title={t('account.leave.title')} onClose={() => setLeaving(null)}
          actions={<><Button testId="leave-apart" onClick={() => quit(false)}>{t('account.leave.apart')}</Button><Button tone="gold" testId="leave-keep" onClick={() => quit(true)}>{t('account.leave.keep')}</Button></>}>
          <div class="acct__leave"><p>{gainText('account.leave.text', leaving)}</p><p>{t('account.leave.how', { name: who?.name ?? '' })}</p></div>
        </Modal>
      )}
    </Page>
  );
}

/** Sans compte : ce que l'on risque, et comment y remédier. */
function Local(): JSX.Element {
  useEffect(() => { void checkKept(); }, []);
  const off = service.value === 'off';
  return (
    <Page title={t('account.title')} back={() => go('title')} wide>
      <Panel class="acct__state" tone={off ? 'stack' : 'sheet'}>
        <header><Seal state="local" /><h2>{t('account.tag.local')}</h2></header>
        <p>{t('account.local.text')}</p>
        <Risks />
        {kept.value && <p class="note"><Glyph name="check" />{t('account.local.kept')}</p>}
        {off && <p class="note"><Glyph name="info" />{t(DEMO ? 'account.demo' : 'account.off')}</p>}
      </Panel>
      {!off && (
        <Panel tone="stack" class="acct__safe">
          <h2>{t('account.safe.title')}</h2>
          <p>{t('account.safe.text')}</p>
          <div class="acct__acts"><Button tone="gold" size="l" icon="crown" testId="go-create" onClick={() => go('account', 'create')}>{t('welcome.create')}</Button><Button size="l" testId="go-login" onClick={() => go('account', 'login')}>{t('account.haveOne')}</Button></div>
        </Panel>
      )}
    </Page>
  );
}

function Row({ id, seal, onClick, disabled }: { id: 'pass' | 'code' | 'data' | 'out' | 'delete'; seal?: boolean; onClick: () => void; disabled?: boolean }): JSX.Element {
  return (
    <li class="arow"><div><h3>{t(`account.${id}.row`)}</h3><p>{t(`account.${id}.hint`)}</p></div>
      <Button tone={seal ? 'seal' : 'kraft'} testId={`row-${id}`} disabled={disabled === true} onClick={onClick}>{t(id === 'code' ? 'account.code.new' : `account.${id}.go`)}</Button></li>
  );
}
type Ask = 'pass' | 'code' | 'out' | 'delete';
function Settings({ name }: { name: string }): JSX.Element {
  const [ask, setAsk] = useState<Ask | null>(null);
  const [busy, setBusy] = useState(false);
  const state = accountState.value, stays = homebound.value, more = apart.value, close = (): void => setAsk(null);
  const out = async (): Promise<void> => {
    close();
    setBusy(true);
    await logout();
    toast(t('account.out.done'), { key: 'account' });
    go('title', '', { replace: true, force: true });
  };
  const leave = async (): Promise<void> => {
    setBusy(true);
    const clear = await sendAll();
    setBusy(false);
    // Session fermée entre-temps : l'écran propose déjà de se reconnecter, ou de continuer sans compte.
    if (accountState.peek() === 'expired') return;
    if (clear) await out(); else setAsk('out');
  };
  const download = async (): Promise<void> => {
    setBusy(true);
    const r = await exportData();
    setBusy(false);
    if (r.ok) saveFile(r.value, 'royality.json'); else toast(errorText(r.error, r.retry), { tone: 'seal', key: 'account' });
  };
  return (
    <Page title={t('account.title')} back={() => go('title')} wide>
      <Panel tone="stack" class="acct__state">
        <header><Seal state={state} /><div><h2>{name}</h2><p role="status" data-testid="sync-state" data-state={state}>{t(`account.tag.${state}`)}</p></div></header>
        {codeDue.value && <div class="note note--warn"><Glyph name="warn" /><div><p>{t('account.code.due')}</p><Button tone="gold" testId="code-due" onClick={() => setAsk('code')}>{t('account.code.get')}</Button></div></div>}
        {(state !== 'synced' || !stays.size) && <p>{t(state === 'offline' && syncTrouble.value === 'full' ? 'account.state.full' : `account.state.${state}`)}</p>}
        {[...new Set(stays.values())].map((why) => <p class="note" key={why} data-testid={`stays-${why}`}><Glyph name="info" />{t(`account.stays.${why}`)}</p>)}
        {more && <div class="note"><Glyph name="star" /><div><p>{gainText('account.apart', more)}</p><Button testId="apart" onClick={askOffer}>{t('account.apart.go')}</Button></div></div>}
        {syncedAt.value > 0 && <p class="acct__when">{t('account.last', { d: when(syncedAt.value) })}</p>}
        <div class="acct__acts">
          {clash.value ? <Button tone="gold" icon="help" onClick={() => postponeClash(false)}>{t('account.choose')}</Button>
            : <Button icon="refresh" softDisabled={state === 'busy'} onClick={() => void syncNow()}>{t('account.sync')}</Button>}
        </div>
      </Panel>
      <Panel class="acct__rows"><ul>
        <Row id="pass" onClick={() => setAsk('pass')} /><Row id="code" onClick={() => setAsk('code')} /><Row id="data" disabled={busy} onClick={() => void download()} />
        <Row id="out" disabled={busy} onClick={() => void leave()} /><Row id="delete" seal onClick={() => setAsk('delete')} />
      </ul></Panel>
      {ask === 'pass' && <Modal title={t('account.pass.row')} size="s" onClose={close}>
        <AccountForm kind="change" name={name} go={t('account.recover.go')} run={(v) => changePassword(v.password, v.next)} onDone={() => { close(); toast(t('account.pass.done'), { tone: 'moss', key: 'account', ms: 6000 }); }} /></Modal>}
      {ask === 'code' && <Modal title={t('account.code.row')} size="s" onClose={close}>
        <AccountForm kind="renew" name={name} go={t('account.code.new')} run={(v) => renewCode(v.password)} onDone={close}><p>{t('account.code.hint')}</p></AccountForm></Modal>}
      {ask === 'delete' && <Modal title={t('account.delete.title')} size="s" onClose={close}>
        <AccountForm kind="delete" name={name} tone="seal" go={t('account.delete.sure')} run={(v) => removeAccount(v.password)} onDone={() => { toast(t('account.delete.done'), { key: 'account' }); go('title', '', { replace: true, force: true }); }}><p>{t('account.delete.text')}</p></AccountForm></Modal>}
      {ask === 'out' && <Modal title={t('account.out.title')} size="s" onClose={close}
        actions={<><Button onClick={close}>{t('menu.cancel')}</Button><Button tone="gold" onClick={() => void out()}>{t('account.out.go')}</Button></>}><p>{t('account.out.unsent')}</p></Modal>}
    </Page>
  );
}

export function Account({ arg }: { arg: string }): JSX.Element {
  const who = account.value, code = freshCode.value, entry = ENTRIES.find((k) => k === arg);
  if (code) return <CodePage code={code} name={who?.name ?? ''} back={entry ? 'title' : 'account'} />;
  if (who && accountState.value !== 'expired') return <Settings name={who.name} />;
  if (entry || who) return <Enter kind={entry ?? 'login'} home={who || !entry ? 'title' : 'account'} />;
  return <Local />;
}
