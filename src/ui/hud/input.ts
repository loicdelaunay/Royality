/** Entrées de la carte : souris, doigts, clavier. Tout passe par HudState ; aucune règle de jeu ici. */
import type { Dir, HudState } from './state.ts';

type Mode = 'press' | 'pan' | 'pinch' | 'aim';
interface Finger { id: number; x: number; y: number; type: string }

const SLOP = { mouse: 5, touch: 11 };
/** Rayon (px) autour de la visée où le doigt l'attrape au lieu de déplacer la carte. */
const GRAB = 64;

export function bindPointer(el: HTMLElement, hud: HudState): () => void {
  const fingers = new Map<number, Finger>();
  let mode: Mode = 'press';
  let button = 0;
  let start = { x: 0, y: 0 };
  let grab = { x: 0, y: 0 };
  let hoverQueued = false;

  const local = (e: { clientX: number; clientY: number }): { x: number; y: number } => {
    const r = el.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const pair = (): [Finger, Finger] | null => {
    const [a, b] = [...fingers.values()];
    return a && b ? [a, b] : null;
  };

  const down = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse' && fingers.size) return;
    e.preventDefault();
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== document.body) active.blur();
    try { el.setPointerCapture(e.pointerId); } catch { /* pointeur déjà relâché */ }
    const p = local(e);
    const touch = e.pointerType !== 'mouse';
    hud.touch.value = touch;
    if (touch) hud.catchCamera();
    fingers.set(e.pointerId, { id: e.pointerId, ...p, type: e.pointerType });
    if (fingers.size >= 2) { mode = 'pinch'; hud.grabbing = false; return; }
    button = e.button;
    start = p;
    mode = 'press';
    const view = hud.view.peek();
    if (touch && hud.aimAt && view && hud.tool.peek().k !== 'select') {
      const tool = hud.tool.peek();
      const half = tool.k === 'build' ? hud.sizeOf(tool.type) / 2 : 0;
      const s = view.groundToScreen(hud.aimAt.x + half, hud.aimAt.y + half);
      if (Math.hypot(s.x - p.x, s.y - p.y) <= GRAB) { mode = 'aim'; hud.grabbing = true; grab = { x: s.x - p.x, y: s.y - p.y }; }
    }
  };

  const move = (e: PointerEvent): void => {
    const p = local(e);
    if (e.pointerType === 'mouse') { hud.mouse.x = p.x; hud.mouse.y = p.y; hud.mouse.inside = true; }
    const f = fingers.get(e.pointerId);
    if (!f) {
      if (e.pointerType !== 'mouse') return;
      hud.touch.value = false;
      if (hoverQueued) return;
      hoverQueued = true;
      requestAnimationFrame(() => {
        hoverQueued = false;
        if (fingers.size) return;
        hud.hover(hud.mouse.x, hud.mouse.y);
        el.style.cursor = hud.tool.peek().k !== 'select' ? 'crosshair' : hud.overEntity ? 'pointer' : 'default';
      });
      return;
    }
    const view = hud.view.peek();
    if (mode === 'pinch') {
      const before = pair();
      if (!before || !view) { f.x = p.x; f.y = p.y; return; }
      const [a, b] = before;
      const c0 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, d0 = Math.hypot(a.x - b.x, a.y - b.y);
      f.x = p.x; f.y = p.y;
      const c1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, d1 = Math.hypot(a.x - b.x, a.y - b.y);
      hud.pan(c1.x - c0.x, c1.y - c0.y);
      if (d0 > 8 && d1 > 8) view.camera.zoomAt(d1 / d0, c1.x, c1.y);
      return;
    }
    const dx = p.x - f.x, dy = p.y - f.y;
    if (mode === 'press') {
      const slop = f.type === 'mouse' ? SLOP.mouse : SLOP.touch;
      if (Math.hypot(p.x - start.x, p.y - start.y) < slop) return;
      mode = 'pan';
      if (f.type === 'mouse') el.style.cursor = 'grabbing';
    }
    f.x = p.x; f.y = p.y;
    if (mode === 'pan') {
      hud.pan(dx, dy);
    } else if (mode === 'aim' && view) hud.moveAim(view.screenToGround(p.x + grab.x, p.y + grab.y));
  };

  const end = (e: PointerEvent, cancelled: boolean): void => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    fingers.delete(e.pointerId);
    hud.grabbing = false;
    if (fingers.size) {
      // Un doigt levé après un pincement : l'autre reprend la carte, sans produire de tap.
      mode = 'pan';
      return;
    }
    const was = mode;
    mode = 'press';
    if (f.type === 'mouse') el.style.cursor = 'default';
    if (cancelled) return;
    if (was === 'press') {
      const touch = f.type !== 'mouse';
      if (button === 2) hud.cancel();
      else if (button === 0) hud.tap(start.x, start.y, touch, e.shiftKey);
    }
  };
  const up = (e: PointerEvent): void => end(e, false);
  const cancel = (e: PointerEvent): void => end(e, true);

  const wheel = (e: WheelEvent): void => {
    e.preventDefault();
    const p = local(e);
    const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 400 : 1;
    // Un pavé tactile envoie de petits deltas : l'exponentielle rend molette et pavé cohérents.
    const d = Math.max(-240, Math.min(240, e.deltaY * unit)) * (e.ctrlKey ? 4 : 1);
    hud.view.peek()?.camera.zoomAt(Math.exp(-d * 0.0016), p.x, p.y);
  };
  const stop = (e: Event): void => e.preventDefault();

  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', cancel);
  el.addEventListener('lostpointercapture', cancel);
  el.addEventListener('wheel', wheel, { passive: false });
  el.addEventListener('contextmenu', stop);
  return () => {
    el.removeEventListener('pointerdown', down);
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerup', up);
    el.removeEventListener('pointercancel', cancel);
    el.removeEventListener('lostpointercapture', cancel);
    el.removeEventListener('wheel', wheel);
    el.removeEventListener('contextmenu', stop);
  };
}

/** Bloque ce que le navigateur ferait de la page : zoom, sélection, menu contextuel. Suit la souris pour les bords. */
export function guardPage(root: HTMLElement, hud: HudState): () => void {
  const stop = (e: Event): void => e.preventDefault();
  const ctrlWheel = (e: WheelEvent): void => { if (e.ctrlKey) e.preventDefault(); };
  const track = (e: PointerEvent): void => {
    if (e.pointerType !== 'mouse') return;
    const r = root.getBoundingClientRect();
    hud.mouse.x = e.clientX - r.left; hud.mouse.y = e.clientY - r.top; hud.mouse.inside = true;
  };
  const leave = (): void => { hud.mouse.inside = false; };
  const blur = (): void => { hud.keys.clear(); hud.mouse.inside = false; };
  const menu = (e: Event): void => {
    if (!(e.target instanceof HTMLElement && e.target.closest('input, textarea'))) e.preventDefault();
  };
  // Safari iOS ignore touch-action pour son propre geste de zoom.
  root.addEventListener('gesturestart', stop);
  root.addEventListener('gesturechange', stop);
  root.addEventListener('dblclick', stop);
  root.addEventListener('contextmenu', menu);
  root.addEventListener('wheel', ctrlWheel, { passive: false });
  root.addEventListener('pointermove', track);
  document.documentElement.addEventListener('mouseleave', leave);
  window.addEventListener('blur', blur);
  return () => {
    root.removeEventListener('gesturestart', stop);
    root.removeEventListener('gesturechange', stop);
    root.removeEventListener('dblclick', stop);
    root.removeEventListener('contextmenu', menu);
    root.removeEventListener('wheel', ctrlWheel);
    root.removeEventListener('pointermove', track);
    document.documentElement.removeEventListener('mouseleave', leave);
    window.removeEventListener('blur', blur);
  };
}

/** Touches de déplacement, par POSITION physique : ZQSD et WASD sont les mêmes touches. */
const PAN: Record<string, Dir> = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
  KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down',
};
export const SPEEDS = [1, 1.5, 2, 3] as const;

export type KeyAction =
  | { k: 'build' } | { k: 'flags' } | { k: 'heroes' } | { k: 'edicts' } | { k: 'relics' } | { k: 'spell'; index: number } | { k: 'alert' } | { k: 'cancel' }
  | { k: 'speed'; step: 1 | -1 } | { k: 'pause' } | { k: 'confirm' };

/** Traduit une touche en action. Les chiffres passent avant « - », qui partage la touche du 6 sur un clavier AZERTY. */
export function keyAction(e: { code: string; key: string }): KeyAction | null {
  const digit = /^(?:Digit|Numpad)([1-6])$/.exec(e.code);
  if (digit) return { k: 'spell', index: Number(digit[1]) - 1 };
  switch (e.code) {
    case 'Space': return { k: 'alert' };
    case 'Escape': return { k: 'cancel' };
    case 'Enter': case 'NumpadEnter': return { k: 'confirm' };
    case 'NumpadAdd': case 'Equal': return { k: 'speed', step: 1 };
    case 'NumpadSubtract': case 'Minus': return { k: 'speed', step: -1 };
  }
  switch (e.key.toLowerCase()) {
    case 'b': return { k: 'build' };
    case 'f': return { k: 'flags' };
    case 'h': return { k: 'heroes' };
    case 'r': return { k: 'edicts' };
    case 't': return { k: 'relics' };
    case 'p': return { k: 'pause' };
    case '+': return { k: 'speed', step: 1 };
    case '-': return { k: 'speed', step: -1 };
  }
  return null;
}

export function bindKeyboard(hud: HudState, act: (a: KeyAction) => void): () => void {
  const typing = (): boolean => {
    const a = document.activeElement;
    return a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement || a instanceof HTMLSelectElement;
  };
  const down = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey || typing()) return;
    const action = keyAction(e);
    // Dans un menu ouvert, seules Échap et P agissent : le reste sert à parcourir les boutons.
    if (hud.menu.peek() && action?.k !== 'cancel' && action?.k !== 'pause') return;
    const pan = PAN[e.code];
    if (pan && hud.steering.peek() && e.code.startsWith('Arrow')) { hud.stepAim(pan); e.preventDefault(); return; }
    if (pan) { hud.keys.add(pan); e.preventDefault(); return; }
    if (!action) return;
    // Un bouton atteint au clavier (Tab) garde Espace et Entrée pour lui.
    const focused = document.activeElement;
    if ((action.k === 'alert' || action.k === 'confirm') && focused instanceof HTMLElement && focused.matches('button:focus-visible, a:focus-visible, [role="button"]:focus-visible')) return;
    e.preventDefault();
    if (e.repeat && action.k !== 'speed') return;
    act(action);
  };
  const up = (e: KeyboardEvent): void => {
    const pan = PAN[e.code];
    if (pan) hud.keys.delete(pan);
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); hud.keys.clear(); };
}
