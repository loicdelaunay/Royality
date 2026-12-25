/** Les formulaires du compte. De vrais <form>, des champs nommés comme l'attendent les gestionnaires de mots de passe, et chaque refus à côté du champ en cause. */
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import type { Reply, Trouble } from '../../../account/api.ts';
import { t } from '../../../i18n/index.ts';
import { ACCOUNT_LIMITS, checkName, checkPassword, tidyCode } from '../../../net/accountApi.ts';
import { Button, Glyph } from '../../kit/index.ts';
import { errorText, isExposed } from './helpers.ts';

/** next = mot de passe que l'on choisit ; password = celui que l'on a déjà. */
type FieldId = 'name' | 'password' | 'next' | 'code';
export type Values = Record<FieldId, string>;
export type FormKind = 'create' | 'login' | 'recover' | 'change' | 'renew' | 'delete';
const FIELDS: Record<FormKind, readonly FieldId[]> = {
  create: ['name', 'next'], login: ['name', 'password'], recover: ['name', 'code', 'next'], change: ['password', 'next'], renew: ['password'], delete: ['password'],
};
const TYPES: Record<FieldId, string> = { name: 'username', password: 'current-password', next: 'new-password', code: 'off' };

interface FieldProps { id: FieldId; label: string; hint?: string; error?: string | undefined; value?: string; last: boolean; onEdit: () => void }
function Field({ id, label, hint, error, value, last, onEdit }: FieldProps): JSX.Element {
  const key = useId(), [shown, setShown] = useState(false);
  const secret = id === 'password' || id === 'next', note = error ?? hint;
  return (
    <div class={`k-field afield${error ? ' afield--bad' : ''}`}>
      <label class="k-field__label" for={key}>{label}</label>
      <span class="afield__box">
        <input id={key} name={id} class={`k-input${id === 'code' ? ' afield__code' : ''}`} {...(secret && !shown ? { type: 'password' as const } : { type: 'text' as const })} defaultValue={value} autoComplete={TYPES[id]}
          autoCapitalize={id === 'code' ? 'characters' : 'none'} autoCorrect="off" spellcheck={false} enterKeyHint={last ? 'go' : 'next'} maxLength={secret ? ACCOUNT_LIMITS.passwordMax * 2 : 60}
          aria-invalid={error ? 'true' : undefined} aria-describedby={note ? `${key}-n` : undefined} aria-required="true" onInput={onEdit} />
        {secret && <Button tone="bare" class="afield__eye" icon="eye" iconOnly label={t('account.show')} pressed={shown} onClick={() => setShown(!shown)} />}
      </span>
      {note && <span class={error ? 'fielderror' : 'k-field__hint'} id={`${key}-n`}>{note}</span>}
    </div>
  );
}

/** Ce que la page sait déjà refuser, sans déranger le serveur. */
function check(kind: FormKind, v: Values): { field: FieldId; text: string } | null {
  for (const f of FIELDS[kind]) if (!v[f].trim()) return { field: f, text: t('account.error.empty') };
  if (kind === 'create' && checkName(v.name)) return { field: 'name', text: t('account.error.name') };
  if (kind === 'recover' && tidyCode(v.code).length !== 20) return { field: 'code', text: t('account.error.code') };
  const bad = FIELDS[kind].includes('next') ? checkPassword(v.next, v.name) : null;
  return bad && { field: 'next', text: t(`account.error.${bad}`) };
}
/** Le champ que vise un refus du serveur ; null = tout le formulaire. */
function blame(kind: FormKind, e: Trouble): { field: FieldId | null; text?: string } {
  if (e === 'name' || e === 'nameTaken' || e === 'nameRude') return { field: 'name' };
  if (e === 'password' || e === 'passwordWeak') return { field: 'next' };
  if (e !== 'credentials') return { field: null };
  return kind === 'login' ? { field: 'password', text: t('account.error.login') } : kind === 'recover' ? { field: 'code', text: t('account.error.recover') } : { field: 'password' };
}

export interface AccountFormProps {
  kind: FormKind;
  /** Pseudo connu : prérempli, ou caché pour que le gestionnaire de mots de passe sache de quel compte on parle. */
  name?: string;
  run: (v: Values) => Promise<Reply<unknown>>;
  onDone: (v: Values) => void;
  go: string;
  tone?: 'gold' | 'seal';
  /** Avant les champs, puis à côté du bouton. */
  children?: ComponentChildren;
  aside?: ComponentChildren;
  onName?: (name: string) => void;
}
export function AccountForm({ kind, name = '', run, onDone, go, tone = 'gold', children, aside, onName }: AccountFormProps): JSX.Element {
  const form = useRef<HTMLFormElement>(null), alive = useRef(true);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState<{ field: FieldId | null; text: string } | null>(null);
  const fields = FIELDS[kind], named = fields.includes('name');
  useEffect(() => () => { alive.current = false; }, []);
  // À la souris on écrit tout de suite ; au doigt, le clavier ne surgit pas avant qu'on l'ait demandé.
  useEffect(() => {
    if (!matchMedia('(pointer: fine)').matches) return;
    const id = setTimeout(() => { [...form.current?.querySelectorAll<HTMLInputElement>('.k-input') ?? []].find((i) => !i.value)?.focus(); }, 60);
    return () => clearTimeout(id);
  }, [kind]);
  const refuse = (field: FieldId | null, text: string): void => {
    setBad({ field, text });
    if (field) form.current?.querySelector<HTMLInputElement>(`[name=${field}]`)?.focus();
  };
  const submit = async (e: Event): Promise<void> => {
    e.preventDefault();
    if (busy || !form.current) return;
    // Lu dans le formulaire : certains gestionnaires remplissent les champs sans prévenir la page.
    const data = new FormData(form.current), read = (f: FieldId): string => String(data.get(f) ?? '');
    const v: Values = { name: named ? read('name') : name, password: read('password'), next: read('next'), code: read('code') };
    const wrong = check(kind, v);
    if (wrong) { refuse(wrong.field, wrong.text); return; }
    setBad(null);
    setBusy(true);
    const r = await run(v);
    if (r.ok) { onDone(v); if (alive.current) setBusy(false); return; }
    if (!alive.current) return;
    setBusy(false);
    const { field, text } = blame(kind, r.error);
    refuse(field, text ?? errorText(r.error, r.retry));
  };
  const label = (f: FieldId): string => t(f === 'name' ? 'account.name' : f === 'code' ? 'account.code' : f === 'next' ? (kind === 'create' ? 'account.password' : 'account.next') : kind === 'login' ? 'account.password' : 'account.current');
  const hint = (f: FieldId): string | undefined => (f === 'next' ? t('account.passwordHint') : f === 'code' ? t('account.codeHint') : f === 'name' && kind === 'create' ? t('account.nameHint') : undefined);
  return (
    <form class={`aform aform--${kind}`} method="post" action="#" noValidate ref={form} onSubmit={(e) => void submit(e)} data-testid={`form-${kind}`}>
      {children}
      {!named && <input type="text" name="username" autoComplete="username" value={name} readOnly hidden />}
      <div class="aform__fields">
        {fields.map((f, i) => {
          const h = hint(f), error = bad?.field === f ? bad.text : undefined;
          return <Field key={f} id={f} label={label(f)} {...(h ? { hint: h } : {})} error={error} {...(f === 'name' ? { value: name } : {})} last={i === fields.length - 1}
            onEdit={() => { if (error) setBad(null); if (f === 'name') onName?.(form.current?.querySelector<HTMLInputElement>('[name=name]')?.value ?? ''); }} />;
        })}
      </div>
      {isExposed() && <p class="note note--warn"><Glyph name="warn" />{t('account.http')}</p>}
      {/* Toujours présente : un lecteur d'écran n'annonce que ce qui change dans une zone déjà là. */}
      <p class="aform__error fielderror" role="alert">{bad ? (bad.field ? <span class="sr-only">{bad.text}</span> : bad.text) : ''}</p>
      <div class="aform__foot"><Button type="submit" tone={tone} size="l" softDisabled={busy} testId="submit">{busy ? t('account.wait') : go}</Button>{aside}</div>
    </form>
  );
}
