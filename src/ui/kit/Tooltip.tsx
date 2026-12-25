import { createPortal } from 'preact/compat';
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { placeNear, type Rect } from './place.ts';

export interface TooltipProps {
  /** Contenu de la bulle ; vide = pas de bulle. */
  tip: ComponentChildren;
  children: ComponentChildren;
  /** Appui long au tactile avant d'ouvrir (ms). */
  holdMs?: number;
}
/** Bulle d'aide : survol, focus clavier, ou appui long au doigt. L'enfant doit être un élément focalisable. */
export function Tooltip({ tip, children, holdMs = 420 }: TooltipProps): JSX.Element {
  const id = useId();
  const wrap = useRef<HTMLSpanElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  const [at, setAt] = useState<Rect | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const target = (): Element | null => wrap.current?.firstElementChild ?? null;
  const open = (delay: number): void => {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { const r = target()?.getBoundingClientRect(); if (r) { setPos(null); setAt(r); } }, delay);
  };
  const close = (): void => { clearTimeout(timer.current); setAt(null); };

  useLayoutEffect(() => {
    if (!at || !box.current) return;
    const r = box.current.getBoundingClientRect();
    setPos(placeNear(at, r.width, r.height, innerWidth, innerHeight, 'center'));
    target()?.setAttribute('aria-describedby', id);
    return () => target()?.removeAttribute('aria-describedby');
  }, [at]);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!at) return;
    const esc = (e: KeyboardEvent): void => { if (e.key === 'Escape') close(); };
    addEventListener('keydown', esc);
    addEventListener('pointerdown', close);
    return () => { removeEventListener('keydown', esc); removeEventListener('pointerdown', close); };
  }, [at]);
  if (!tip) return <>{children}</>;
  return (
    <span class="k-tipwrap" ref={wrap}
      onPointerOver={(e) => { if (e.pointerType === 'mouse' && !at) open(180); }} onPointerOut={(e) => { if (e.pointerType === 'mouse') close(); }}
      onPointerDown={(e) => { if (e.pointerType !== 'mouse') open(holdMs); else close(); }} onPointerUp={(e) => { if (e.pointerType !== 'mouse') window.setTimeout(close, at ? 1600 : 0); }} onPointerCancel={close}
      onFocusCapture={(e) => { if (e.target instanceof Element && e.target.matches(':focus-visible')) open(120); }} onBlurCapture={close}>
      {children}
      {at && createPortal(<div class="k-tip sheet" role="tooltip" id={id} ref={box}
        style={pos ? { left: `${pos.left}px`, top: `${pos.top}px` } : { opacity: 0, left: 0, top: 0 }}>{tip}</div>, document.body)}
    </span>
  );
}
