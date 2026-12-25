/** Petits outils de montage : temps normalisé, courbes, feuilles de papier posées à la main. */
export type Frame = (t: number) => void;
export interface Shot { frame: Frame; dispose?: () => void }
export type MakeShot = (film: HTMLElement) => Promise<Shot>;

export const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
/** Avancement 0..1 entre a et b. */
export const k = (t: number, a: number, b: number): number => clamp((t - a) / (b - a));
export const out = (x: number): number => 1 - (1 - x) ** 3;
export const inOut = (x: number): number => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
export const back = (x: number): number => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.1 * (x - 1) ** 3 + 1.1 * (x - 1) ** 2);
export const lerp = (a: number, b: number, x: number): number => a + (b - a) * x;

export function el(parent: HTMLElement, cls = '', html = '', css: Partial<CSSStyleDeclaration> = {}): HTMLDivElement {
  const d = document.createElement('div');
  d.className = cls; d.innerHTML = html; Object.assign(d.style, css); parent.append(d);
  return d;
}
export async function image(parent: HTMLElement, src: string, cls: string, css: Partial<CSSStyleDeclaration>): Promise<HTMLImageElement> {
  const i = new Image();
  i.className = cls; i.src = src; i.style.position = 'absolute'; Object.assign(i.style, css);
  await i.decode(); parent.append(i);
  return i;
}
/** Étiquette de papier : tombe à `at`, tient, repart à `off`. Ancrée par son centre. */
export function label(film: HTMLElement, text: string, o: { x: number; y: number; at: number; off?: number; tilt?: number; kind?: 'gold' | 'night' | 'seal' | ''; small?: boolean }): Frame {
  const w = el(film, 'shade', `<div class="sheet${o.kind ? ` sheet--${o.kind}` : ''}${o.small ? ' sheet--small' : ''}">${text}</div>`, { left: `${o.x}px`, top: `${o.y}px`, zIndex: '20' });
  const tilt = o.tilt ?? -2;
  return (t) => {
    const a = k(t, o.at, o.at + 0.38), b = o.off === undefined ? 0 : k(t, o.off, o.off + 0.25), s = lerp(1.5, 1, back(a)) * (1 - b * 0.15);
    w.style.visibility = a <= 0 || b >= 1 ? 'hidden' : 'visible';
    w.style.opacity = String(Math.min(1, a * 4) * (1 - b));
    w.style.transform = `translate(-50%, -50%) translateY(${b * 40}px) rotate(${tilt + (1 - a) * 6}deg) scale(${s})`;
  };
}
/** Collines de papier superposées, du fond vers l'avant. */
export function hills(parent: HTMLElement, colors: readonly string[], seed = 1): (shift: number) => void {
  const layers = colors.map((c, i) => {
    const y = 560 + i * 120, a = 70 + ((seed * 37 + i * 53) % 60), p = (seed * 91 + i * 140) % 400;
    const d = `M-300 1200V${y + a * 0.4}C${200 + p * 0.3} ${y - a} ${520 + p * 0.4} ${y + a} ${900 + p * 0.2} ${y}S${1500 + p * 0.2} ${y - a * 0.8} 2300 ${y + a * 0.5}V1200Z`;
    const e = el(parent, 'fill', `<svg class="fill" viewBox="0 0 1920 1080" style="overflow:visible"><path d="${d}" fill="rgb(24 20 14 / .2)" transform="translate(0 -9)"/><path d="${d}" fill="${c}"/></svg>`, { position: 'absolute' });
    return e;
  });
  return (s) => layers.forEach((e, i) => { e.style.transform = `translateX(${s * (i + 1) * 0.35}px)`; });
}
