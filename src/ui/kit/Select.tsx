import { createPortal } from 'preact/compat';
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { t } from '../../i18n/index.ts';
import { Glyph } from './Glyph.tsx';
import { placeNear } from './place.ts';

export interface SelectOption<T> {
  value: T; label: string;
  /** Deuxième ligne, plus discrète. */
  hint?: string;
  icon?: ComponentChildren;
  disabled?: boolean;
  /** Intertitre affiché avant cette option. */
  group?: string;
}
export interface SelectProps<T> {
  label: string;
  value: T;
  options: readonly SelectOption<T>[];
  onChange: (v: T) => void;
  disabled?: boolean;
  /** Ne montre que l'icône de l'option choisie (colonnes étroites). */
  compact?: boolean;
  /** Remplace le contenu du bouton fermé. */
  render?: (o: SelectOption<T> | undefined) => ComponentChildren;
  class?: string;
  /** Prévenu quand une option est survolée ou atteinte au clavier ; null à la fermeture. */
  onPeek?: (v: T | null) => void;
}
/** Liste déroulante en papier : clavier complet (flèches, Début/Fin, frappe, Échap), doigt et souris. */
export function Select<T extends string | number>(p: SelectProps<T>): JSX.Element {
  const id = useId();
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: '', at: 0 });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const current = p.options.find((o) => o.value === p.value);

  const spoken = `${p.label}${t('menu.colon')}${current?.label ?? ''}`;

  const show = (): void => {
    if (p.disabled) return;
    setActive(Math.max(0, p.options.findIndex((o) => o.value === p.value)));
    setPos(null);
    setOpen(true);
  };
  const hide = (refocus: boolean): void => {
    setOpen(false);
    p.onPeek?.(null);
    if (refocus) btn.current?.focus();
  };
  const choose = (i: number): void => {
    const o = p.options[i];
    if (!o || o.disabled) return;
    hide(true);
    if (o.value !== p.value) p.onChange(o.value);
  };
  const go = (i: number, dir: 1 | -1): void => {
    const n = p.options.length;
    for (let k = 0, j = ((i % n) + n) % n; k < n; k++, j = (j + dir + n) % n) if (!p.options[j]!.disabled) { setActive(j); p.onPeek?.(p.options[j]!.value); return; }
  };

  useLayoutEffect(() => {
    if (!open || !btn.current || !pop.current) return;
    const r = pop.current.getBoundingClientRect();
    setPos(placeNear(btn.current.getBoundingClientRect(), r.width, r.height, innerWidth, innerHeight));
    pop.current.focus({ preventScroll: true });
  }, [open]);
  useLayoutEffect(() => {
    if (open) pop.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);
  useEffect(() => {
    if (!open) return;
    const out = (e: Event): void => {
      if (e.target instanceof Node && !pop.current?.contains(e.target) && !btn.current?.contains(e.target)) hide(false);
    };
    const gone = (): void => hide(false);
    addEventListener('pointerdown', out, true);
    addEventListener('resize', gone);
    return () => { removeEventListener('pointerdown', out, true); removeEventListener('resize', gone); };
  }, [open]);

  const key = (e: KeyboardEvent): void => {
    e.stopPropagation();
    const n = p.options.length;
    if (e.key === 'Escape' || e.key === 'Tab') { if (e.key === 'Escape') e.preventDefault(); hide(e.key === 'Escape'); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); go(active + 1, 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); go(active - 1, -1); }
    else if (e.key === 'Home') { e.preventDefault(); go(0, 1); }
    else if (e.key === 'End') { e.preventDefault(); go(n - 1, -1); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(active); }
    else if (e.key.length === 1) {
      const now = Date.now();
      typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : '') + e.key.toLowerCase(), at: now };
      const i = p.options.findIndex((o) => !o.disabled && o.label.toLowerCase().startsWith(typed.current.text));
      if (i >= 0) setActive(i);
    }
  };
  return (
    <div class={`k-select${p.compact ? ' k-select--compact' : ''}${p.class ? ` ${p.class}` : ''}`}>
      <button type="button" ref={btn} class="k-select__btn" disabled={p.disabled} aria-haspopup="listbox" aria-expanded={open}
        aria-label={spoken} title={p.compact ? spoken : undefined}
        onClick={() => (open ? hide(true) : show())}
        onKeyDown={(e) => { if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); show(); } }}>
        {p.render ? p.render(current) : <>{current?.icon}{!p.compact && <span class="k-select__text">{current?.label}</span>}</>}
        {!p.compact && <Glyph name="caret" class="k-select__caret" />}
      </button>
      {open && createPortal(
        <div ref={pop} class="k-pop sheet scroll" role="listbox" tabIndex={-1} aria-label={p.label} aria-activedescendant={`${id}-${active}`} onKeyDown={key}
          style={pos ? { left: `${pos.left}px`, top: `${pos.top}px` } : { opacity: 0, left: 0, top: 0 }}>
          {p.options.map((o, i) => (
            <>
              {o.group && <div class="k-pop__group" role="presentation">{o.group}</div>}
              <div key={String(o.value)} id={`${id}-${i}`} class="k-pop__item" role="option" aria-selected={o.value === p.value} aria-disabled={o.disabled ? 'true' : undefined}
                data-active={i === active} onClick={() => choose(i)} onPointerMove={() => { if (i !== active) { setActive(i); p.onPeek?.(o.value); } }}>
                {o.icon}<span>{o.label}{o.hint && <small>{o.hint}</small>}</span>
              </div>
            </>
          ))}
        </div>, document.body)}
    </div>
  );
}
