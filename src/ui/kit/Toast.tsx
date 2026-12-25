/** Annonces brèves. `toast('…')` de n'importe où ; <ToastHost /> est monté une fois par l'application. */
import { signal } from '@preact/signals';
import type { JSX } from 'preact';

export interface ToastOptions { tone?: 'paper' | 'moss' | 'seal'; ms?: number; action?: { label: string; run: () => void }; /** Remplace l'annonce de même clé au lieu d'empiler. */ key?: string }
interface Entry { id: number; text: string; opts: ToastOptions }
const list = signal<Entry[]>([]);
let next = 1;

export function toast(text: string, opts: ToastOptions = {}): () => void {
  const id = next++;
  const close = (): void => { list.value = list.peek().filter((e) => e.id !== id); };
  list.value = [...list.peek().filter((e) => !opts.key || e.opts.key !== opts.key), { id, text, opts }].slice(-3);
  const ms = opts.ms ?? (opts.action ? 9000 : 3600);
  if (Number.isFinite(ms)) setTimeout(close, ms);
  return close;
}
export function ToastHost(): JSX.Element {
  return (
    <div class="k-toasts" role="status" aria-live="polite">
      {list.value.map(({ id, text, opts }) => (
        <div key={id} class={`k-toast ${opts.tone && opts.tone !== 'paper' ? `tag tag-${opts.tone}` : 'tag'}`}>
          <span>{text}</span>
          {opts.action && <button type="button" class="k-toast__act" onClick={() => { list.value = list.peek().filter((e) => e.id !== id); opts.action?.run(); }}>{opts.action.label}</button>}
        </div>
      ))}
    </div>
  );
}
