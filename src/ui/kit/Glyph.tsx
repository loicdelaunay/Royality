/** Pictogrammes d'interface au trait (vectoriels, héritent de la couleur du texte). Pour les images du jeu : Icon et SpriteImg. */
import type { JSX } from 'preact';

const PATHS = {
  back: <path d="M14.5 5 7.5 12l7 7" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  check: <path d="m5 12.5 4.5 4.5L19 7" stroke-width="2.8" />,
  caret: <path d="m7 10 5 5 5-5" />,
  play: <path class="solid" d="M7 4.5v15l12.5-7.5z" />,
  dice: <><rect x="4" y="4" width="16" height="16" rx="3" /><g class="solid"><circle cx="8.6" cy="8.6" r="1.5" /><circle cx="15.4" cy="8.6" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="8.6" cy="15.4" r="1.5" /><circle cx="15.4" cy="15.4" r="1.5" /></g></>,
  copy: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></>,
  share: <><circle cx="6" cy="12" r="2.6" /><circle cx="17.5" cy="5.8" r="2.6" /><circle cx="17.5" cy="18.2" r="2.6" /><path d="m8.3 10.8 6.9-3.8M8.3 13.2l6.9 3.8" /></>,
  qr: <><rect x="4" y="4" width="6" height="6" /><rect x="14" y="4" width="6" height="6" /><rect x="4" y="14" width="6" height="6" /><path d="M14 14h2v2M20 14v2M14 20h2M18 18h2v2" /></>,
  expand: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
  shrink: <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />,
  bot: <><path d="M4 18V8l4 3 4-6 4 6 4-3v10z" /><path d="M4 18h16" /></>,
  person: <><circle cx="12" cy="8" r="3.6" /><path d="M4.8 20c.6-4.2 3.4-6.2 7.2-6.2s6.6 2 7.2 6.2" /></>,
  lock: <><rect x="5" y="11" width="14" height="9" rx="1.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  door: <><path d="M6 20V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v14M3.5 20h17" /><circle class="solid" cx="14.5" cy="12.5" r="1.3" /></>,
  kick: <><path d="M13 4H6v16h7" /><path d="M10 12h10M16.5 8l4 4-4 4" /></>,
  chat: <path d="M4 5h16v11H11l-5 4v-4H4z" />,
  send: <path d="M4 12 20 5l-4.5 14-4-5.5zM11.5 13.5 20 5" />,
  crown: <><path class="solid" d="M3.5 18 2.5 7l5.3 4L12 4.5 16.2 11l5.3-4-1 11z" /></>,
  globe: <><circle cx="12" cy="12" r="8" /><path d="M4 12h16M12 4c5 5 5 11 0 16M12 4c-5 5-5 11 0 16" /></>,
  wifi: <><path d="M3.5 9.5c5-4.6 12-4.6 17 0M6.8 13c3-2.8 7.4-2.8 10.4 0" /><circle class="solid" cx="12" cy="17.3" r="1.7" /></>,
  signal: <path d="M5 18v-4M12 18V9M19 18V5" stroke-width="3" />,
  info: <><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5.5" /><circle class="solid" cx="12" cy="7.8" r="1.3" /></>,
  warn: <><path d="M12 4 2.8 19.5h18.4z" /><path d="M12 10v4.5" /><circle class="solid" cx="12" cy="17" r="1.1" /></>,
  refresh: <><path d="M19 12a7 7 0 1 1-2.2-5.1" /><path d="M19.5 3.5V8H15" /></>,
  map: <path d="m3.5 6.5 5.5-2 6 2 5.5-2v13l-5.5 2-6-2-5.5 2zM9 4.5v13M15 6.5v13" />,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M12 3.5v3M12 17.5v3M3.5 12h3M17.5 12h3M6 6l2.1 2.1M15.9 15.9 18 18M18 6l-2.1 2.1M8.1 15.9 6 18" stroke-width="2.6" /></>,
  help: <><circle cx="12" cy="12" r="8.5" /><path d="M9.5 9.7c0-3.4 5-3.2 5-.2 0 2-2.5 2-2.5 4" /><circle class="solid" cx="12" cy="16.6" r="1.2" /></>,
  rotate: <><rect x="8.5" y="3.5" width="7" height="12" rx="1.5" /><path d="M4 14c.5 4 4 6.5 8 6.5s7-2 8-5.5M20.5 18l-.5-3.5-3.3 1.2" /></>,
  dots: <g class="solid"><circle cx="5.5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="18.5" cy="12" r="2" /></g>,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  eye: <><path d="M2.5 12C6 6 18 6 21.5 12 18 18 6 18 2.5 12z" /><circle class="solid" cx="12" cy="12" r="2.6" /></>,
  sound: <><path class="solid" d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" /><path d="M15 9c1.7 1.7 1.7 4.3 0 6M17.8 6.5c3 3 3 8 0 11" /></>,
  home: <path d="M4 11.5 12 5l8 6.5M6.5 10v9.5h11V10M10.5 19.5V14h3v5.5" />,
} as const;
export type GlyphName = keyof typeof PATHS;

export function Glyph({ name, class: cls }: { name: GlyphName; class?: string }): JSX.Element {
  return <svg class={`k-glyph${cls ? ` ${cls}` : ''}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">{PATHS[name]}</svg>;
}
