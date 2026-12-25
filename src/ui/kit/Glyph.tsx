/** Pictogrammes d'interface découpés dans un seul papier : des aplats qui héritent de la couleur du texte. Pour les images du jeu : Icon et SpriteImg. */
import type { JSX } from 'preact';

/** Rond et rectangle en tracé, pour ajourer une forme (fill-rule « evenodd »). */
const o = (x: number, y: number, r: number): string => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const box = (x: number, y: number, w: number, h: number): string => `M${x} ${y}h${w}v${h}h${-w}z`;
const Cut = ({ d }: { d: string }): JSX.Element => <path fill-rule="evenodd" d={d} />;

/** Roue dentée : huit dents franches et un moyeu ajouré. */
const GEAR = `M${Array.from({ length: 32 }, (_, i) => {
  const a = ((i - 0.5) / 32) * Math.PI * 2, r = i % 4 < 2 ? 10 : 7.2;
  return `${(12 + r * Math.cos(a)).toFixed(1)} ${(12 + r * Math.sin(a)).toFixed(1)}`;
}).join('L')}Z${o(12, 12, 3)}`;

const PATHS = {
  back: <path d="M14.3 3.8 17 6.3 11.3 12l5.7 5.7-2.7 2.5L6.2 12z" />,
  close: <path d="M5 7.2 7.3 4.9 12 9.6l4.7-4.7L19 7.2 14.3 12l4.7 4.8-2.3 2.3L12 14.4l-4.7 4.7L5 16.8 9.7 12z" />,
  check: <path d="M3.4 12.7 6 10l3.9 3.7L18 5l2.7 2.5L10 18.9z" />,
  caret: <path d="M5.5 9.6 7.6 7.5 12 11.9l4.4-4.4 2.1 2.1L12 16.2z" />,
  play: <path d="M6.3 3.6 20.3 12 6.3 20.4z" />,
  dice: <Cut d={`M4.2 3.6 20 4l.3 16-16.2.4z${o(8.4, 8.4, 1.6)}${o(15.6, 8.4, 1.6)}${o(12, 12, 1.6)}${o(8.4, 15.6, 1.6)}${o(15.6, 15.6, 1.6)}`} />,
  copy: <><path class="under" d="M3.4 3.6 15 3.4l.2 11.8H3.2z" /><path d="M8.8 8.6 20.6 9l-.2 11.8L8.6 20.6z" /></>,
  share: <><path class="under" d="m6.6 10.2 10.8-6 1.2 2.6-9.4 5.2 9.4 5.2-1.2 2.6-10.8-6z" /><path d={`${o(6, 12, 3.2)}${o(18, 5.6, 3)}${o(18, 18.4, 3)}`} /></>,
  qr: <Cut d={`${box(3.4, 3.4, 7.4, 7.4)}${box(5.6, 5.6, 3, 3)}${box(13.2, 3.4, 7.4, 7.4)}${box(15.4, 5.6, 3, 3)}${box(3.4, 13.2, 7.4, 7.4)}${box(5.6, 15.4, 3, 3)}${box(13.2, 13.2, 3.4, 3.4)}${box(17.2, 17.2, 3.4, 3.4)}`} />,
  expand: <path d="M3.5 3.5H10v3.1H6.6V10H3.5zM14 3.5h6.5V10h-3.1V6.6H14zM3.5 14h3.1v3.4H10v3.1H3.5zM17.4 14h3.1v6.5H14v-3.1h3.4z" />,
  shrink: <path d="M6.9 3.5H10V10H3.5V6.9h3.4zM14 3.5h3.1v3.4h3.4V10H14zM3.5 14H10v6.5H6.9v-3.4H3.5zM14 14h6.5v3.1h-3.4v3.4H14z" />,
  bot: <><path d="M3.4 15.6V7.2l4.6 3L12 4.4l4 5.8 4.6-3v8.4z" /><path class="under" d="M3.4 17h17.2v3.2H3.4z" /></>,
  person: <><path d={o(12, 7.4, 4.2)} /><path d="M3.8 20.6c.5-5.2 3.6-7.8 8.2-7.8s7.7 2.6 8.2 7.8z" /></>,
  lock: <><path class="under" fill-rule="evenodd" d="M6.8 11V8.2a5.2 5.2 0 0 1 10.4 0V11h-2.8V8.2a2.4 2.4 0 0 0-4.8 0V11z" /><Cut d={`M4.6 10.4h14.8v10H4.6z${box(10.9, 13.4, 2.2, 4)}`} /></>,
  door: <><path class="under" d="M4 3.6h16v17H4z" /><Cut d={`M7 20.6V9.4a5 5 0 0 1 10 0v11.2z${o(14.4, 14, 1.2)}`} /></>,
  kick: <><path class="under" d="M4 3.6h9v17H4z" /><path d="M9.5 10.5h5.3V7l6 5-6 5v-3.5H9.5z" /></>,
  chat: <path d="M3.2 4.2 20.8 4l-.3 13-8 .2L7 21.4v-4.2l-3.6-.2z" />,
  send: <><path d="m3 11.4 18-8-5.5 17.2-4.3-6z" /><path class="under" d="M3 11.4 21 3.4 8.4 13.8v5z" /></>,
  crown: <><path d="M3.7 19.4 2 7.4l5.7 4L12 3.8l4.3 7.6 5.7-4-1.7 12z" /></>,
  globe: <Cut d={`${o(12, 12, 9.4)}M7 12a5 9.4 0 1 0 10 0a5 9.4 0 1 0-10 0zM8.8 12a3.2 9.4 0 1 0 6.4 0a3.2 9.4 0 1 0-6.4 0z${box(2.6, 11.1, 4.4, 1.8)}${box(8.8, 11.1, 6.4, 1.8)}${box(17, 11.1, 4.4, 1.8)}`} />,
  wifi: <><path class="band" d="M3 9.8c5.3-4.8 12.7-4.8 18 0" /><path class="band" d="M6.8 14.2c3.2-2.7 7.2-2.7 10.4 0" /><path d={o(12, 18.4, 2.1)} /></>,
  signal: <path d="M3.6 14h4v6.4h-4zM10 9h4v11.4h-4zM16.4 3.8h4v16.6h-4z" />,
  info: <Cut d={`${o(12, 12, 9)}${o(12, 7.7, 1.6)}${box(10.6, 10.6, 2.8, 6.6)}`} />,
  warn: <Cut d={`M12 3 22 20.6H2z${box(10.7, 9.4, 2.6, 5.2)}${o(12, 17.3, 1.5)}`} />,
  refresh: <><path class="band" d="M18.3 14.2A6.7 6.7 0 1 1 16.8 7.2" /><path d="M20.8 2.9v8.4h-8.2z" /></>,
  map: <><path d="m2.8 6.4 6-2.6v14l-6 2.6zM15.2 6.4l6-2.6v14l-6 2.6z" /><path class="under" d="m8.8 3.8 6.4 2.6v14l-6.4-2.6z" /></>,
  gear: <Cut d={GEAR} />,
  star: <path d="M12 2.6 14.9 8.9 21.8 9.7 16.7 14.4 18.1 21.2 12 17.8 5.9 21.2 7.3 14.4 2.2 9.7 9.1 8.9z" />,
  relic: <><path class="under" d="M3.6 11.4h16.8v9H3.6z" /><Cut d={`M3 11.6V8.8C3 5.6 6 3.8 12 3.8s9 1.8 9 5v2.8h-6.6v3.2H9.6v-3.2z${o(12, 11.8, 1.3)}`} /></>,
  help: <><path class="under" d={o(12, 12, 9)} /><path d={`M7.8 9.6c0-5.8 8.8-5.7 8.8-.3 0 3-3.1 3-3.1 5h-3c0-3.4 3-3.2 3-4.9 0-1.7-2.7-1.7-2.7.2z${o(12, 17.3, 1.7)}`} /></>,
  rotate: <><path class="under" d="M8 2.8h8v13H8z" /><path class="band" d="M4 13.6c.4 4.3 4 6.8 8 6.8 3 0 5.6-1.1 7.2-3.6" /><path d="m22.4 18-1.6-6-5 3.4z" /></>,
  dots: <path d={`${o(5, 12, 2.4)}${o(12, 12, 2.4)}${o(19, 12, 2.4)}`} />,
  plus: <path d="M10.3 4h3.4v6.3H20v3.4h-6.3V20h-3.4v-6.3H4v-3.4h6.3z" />,
  minus: <path d="M4 10.3h16v3.4H4z" />,
  eye: <Cut d={`M1.8 12C6 4.4 18 4.4 22.2 12 18 19.6 6 19.6 1.8 12z${o(12, 12, 4.4)}${o(12, 12, 2.2)}`} />,
  sound: <><path d="M3.4 8.8h4L13 4.2v15.6l-5.6-4.6h-4z" /><path class="band" d="M16.2 7.4c2.6 2.6 2.6 6.6 0 9.2" /></>,
  home: <><path d="M12 3 2.4 11.6l1.9 2L12 6.8l7.7 6.8 1.9-2z" /><Cut d={`M5.6 13.8 12 8.2l6.4 5.6v6.8H5.6z${box(10.4, 15, 3.2, 5.6)}`} /></>,
} as const;
export type GlyphName = keyof typeof PATHS;

export function Glyph({ name, class: cls }: { name: GlyphName; class?: string }): JSX.Element {
  return <svg class={`k-glyph${cls ? ` ${cls}` : ''}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">{PATHS[name]}</svg>;
}
