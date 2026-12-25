import { createPortal } from 'preact/compat';
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useId, useRef } from 'preact/hooks';
import { t } from '../../i18n/index.ts';
import { Button } from './Button.tsx';

export interface ModalProps {
  title: string;
  children?: ComponentChildren;
  /** Boutons du bas. */
  actions?: ComponentChildren;
  size?: 's' | 'm' | 'l';
  /** Absent : la fenêtre ne se ferme que par ses boutons. */
  onClose?: () => void;
}
const FOCUSABLE = 'button:not(:disabled), [href], input:not(:disabled), select, textarea, [tabindex]:not([tabindex="-1"])';
/** Pile des fenêtres ouvertes : seule la dernière réagit à Échap et retient le focus. */
const stack: symbol[] = [];

export function Modal({ title, children, actions, size = 'm', onClose }: ModalProps): JSX.Element {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const me = Symbol('modal');
    stack.push(me);
    const before = document.activeElement;
    const first = box.current?.querySelector<HTMLElement>('[autofocus], [data-autofocus]') ?? box.current;
    first?.focus();
    const key = (e: KeyboardEvent): void => {
      if (stack[stack.length - 1] !== me || !box.current) return;
      if (e.key === 'Escape' && closeRef.current) { e.preventDefault(); e.stopPropagation(); closeRef.current(); return; }
      if (e.key !== 'Tab') return;
      const all = [...box.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((n) => n.offsetParent !== null);
      const a = all[0], z = all[all.length - 1];
      if (!a || !z) { e.preventDefault(); return; }
      const now = document.activeElement;
      if (e.shiftKey && (now === a || now === box.current)) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && now === z) { e.preventDefault(); a.focus(); }
    };
    document.addEventListener('keydown', key, true);
    return () => {
      document.removeEventListener('keydown', key, true);
      stack.splice(stack.indexOf(me), 1);
      if (before instanceof HTMLElement && before.isConnected) before.focus();
    };
  }, []);
  return createPortal(
    <div class="k-veil" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div class={`k-modal sheet${size !== 'm' ? ` k-modal--${size}` : ''}`} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} ref={box}>
        <div class="k-modal__head">
          <h2 class="k-modal__title" id={id}>{title}</h2>
          {onClose && <Button tone="bare" icon="close" iconOnly label={t('menu.close')} onClick={onClose} />}
        </div>
        <div class="k-modal__body scroll">{children}</div>
        {actions !== undefined && <div class="k-modal__foot">{actions}</div>}
      </div>
    </div>, document.body);
}
