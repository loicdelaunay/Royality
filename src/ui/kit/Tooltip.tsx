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
  /** Sélecteur d'un parent que la bulle ne doit pas couvrir (elle se pose au-dessus ou au-dessous de lui). */
  clear?: string;
}
/** Temps de lecture au doigt, une fois l'écran lâché ; un autre toucher la referme plus tôt. */
const READ_MS = 4000;
/**
 * Bulle d'aide : survol, focus clavier, ou au doigt un appui long (un simple toucher suffit si l'enfant n'est pas un bouton).
 * L'enfant doit être un élément focalisable.
 */
export function Tooltip({ tip, children, holdMs = 420, clear }: TooltipProps): JSX.Element {
  const id = useId();
  const wrap = useRef<HTMLSpanElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  /** L'appui long a servi à lire : le clic qui suit le relâchement ne doit rien déclencher. */
  const held = useRef(false);
  /** Ouverte au doigt : elle tient le temps de la lecture, même si le bouton perd le focus. */
  const touched = useRef(false);
  const [at, setAt] = useState<{ el: Rect; clear: Rect | null } | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const target = (): Element | null => wrap.current?.firstElementChild ?? null;
  const show = (): void => {
    const el = target(), r = el?.getBoundingClientRect(), c = clear ? el?.closest(clear)?.getBoundingClientRect() : undefined;
    if (r) { setPos(null); setAt({ el: r, clear: c ? { left: r.left, right: r.right, width: r.width, top: c.top, bottom: c.bottom, height: c.height } : null }); }
  };
  const open = (delay: number, byHold = false): void => {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { held.current = byHold; show(); }, delay);
  };
  const close = (): void => { clearTimeout(timer.current); setAt(null); };
  const press = (e: PointerEvent): void => { held.current = false; touched.current = e.pointerType !== 'mouse'; if (e.pointerType === 'mouse') close(); else open(holdMs, true); };
  const release = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse') return;
    clearTimeout(timer.current);
    const readOnly = !target()?.matches('button, a, input');
    if (!held.current && !readOnly) { close(); return; }
    // Le clic éventuel suit de près ; au-delà, un clic au clavier ne doit pas être avalé.
    if (held.current) window.setTimeout(() => { held.current = false; }, 350); else show();
    timer.current = window.setTimeout(close, READ_MS);
  };

  useLayoutEffect(() => {
    if (!at || !box.current) return;
    const r = box.current.getBoundingClientRect();
    // Pas la place de dégager le parent (petite fenêtre) : mieux vaut coller à l'élément.
    const free = at.clear && r.height + 16 <= Math.max(at.clear.top, innerHeight - at.clear.bottom);
    setPos(placeNear(free ? at.clear! : at.el, r.width, r.height, innerWidth, innerHeight, 'center'));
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
      onPointerDown={press} onPointerUp={release} onPointerCancel={close}
      onClickCapture={(e) => { if (held.current) { held.current = false; e.preventDefault(); e.stopPropagation(); } }}
      onFocusCapture={(e) => { if (e.target instanceof Element && e.target.matches(':focus-visible')) { touched.current = false; open(120); } }} onBlurCapture={() => { if (!touched.current) close(); }}>
      {children}
      {at && createPortal(<div class="k-tip sheet-stack" role="tooltip" id={id} ref={box}
        style={pos ? { left: `${pos.left}px`, top: `${pos.top}px` } : { opacity: 0, left: 0, top: 0 }}>{tip}</div>, document.body)}
    </span>
  );
}
