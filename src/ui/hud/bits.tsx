/** Petites pièces partagées par les panneaux de l'écran de partie. */
import type { ComponentChildren, CSSProperties, JSX } from 'preact';
import { t } from '../../i18n/index.ts';
import { Icon, SpriteImg } from '../kit/index.ts';
import type { Lock } from './derive.ts';
import { num } from './format.ts';

const PATHS = {
  pause: <path d="M5.8 4.2h4.6v15.6H5.8zM13.6 4.2h4.6v15.6h-4.6z" />,
  up: <path d="M12 3.4 20 12h-4.8v8.6H8.8V12H4z" />,
  trash: <><path d="M4 5.4h5V3.4h6v2h5v2.8H4z" /><path fill-rule="evenodd" d="M5.4 9.6h13.2l-1.2 11.2H6.6zM9.2 12h1.8v6H9.2zM13 12h1.8v6H13z" /></>,
  save: <path fill-rule="evenodd" d="M4 4h12.4L20 7.6V20H4zM8 4v5h7V4zM7.6 13v7h8.8v-7z" />,
  heart: <path d="M12 20.5 4.2 12.6C.3 8.3 6.2 2.5 12 8c5.8-5.5 11.7.3 7.8 4.6z" />,
  hammer: <><path class="under" d="m2.8 18.8 9-9 2.6 2.6-9 9z" /><path d="M9 6.8 13.6 2.4 21.6 10.4 17.2 15z" /></>,
  arrow: <path d="M3 9.4h9.4V4l9 8-9 8v-5.4H3z" />,
  tent: <><path class="under" d="M12 4 2.2 20.4h19.6z" /><path d="M12 10.4 6.6 20.4h10.8z" /></>,
} as const;
export type HudGlyphName = keyof typeof PATHS;
export function HudGlyph({ name }: { name: HudGlyphName }): JSX.Element {
  return <svg class="k-glyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false">{PATHS[name]}</svg>;
}

/** Images que le catalogue n'a pas : l'édit scellé et le coffret, en papier découpé comme les autres icônes. */
export function EdictIcon({ size = 1.9 }: { size?: number }): JSX.Element {
  return (
    <svg class="h-pic" viewBox="0 0 48 48" style={{ width: `${size}rem`, height: `${size}rem` }} aria-hidden="true" focusable="false">
      <path d="M11 8.5 38 7l1.6 31.5L12.4 40z" fill="#23170a" fill-opacity=".28" />
      <path d="m9.4 6 27-1.4L38 36 10.8 37.6z" fill="#fbf4e3" />
      <path d="m6.6 4 33-1.6.4 6.4L7 10.6z" fill="#cdb98d" /><path d="m7 8.4 33-1.7.1 2.1L7.1 10.6z" fill="#a8905f" />
      <path d="M14 15.8 32.6 15l.1 2.6-18.6.8zM14.3 21.4 28 20.8l.1 2.6-13.7.6z" fill="#b09a6c" />
      <path d="m25.6 34.6-3 9.2 4.8-2 2.6 4 3-10z" fill="#8c281f" />
      <circle cx="30.6" cy="32.4" r="7.6" fill="#8c281f" /><circle cx="29.9" cy="31.2" r="7.3" fill="#c2402f" /><path d="m29.8 26.8 1.3 2.8 3 .4-2.2 2.1.6 3-2.7-1.4-2.7 1.5.5-3.1-2.2-2.1 3.1-.4z" fill="#f3dda4" />
    </svg>
  );
}
export function ChestIcon({ size = 1.7 }: { size?: number }): JSX.Element {
  return (
    <svg class="h-pic" viewBox="0 0 48 48" style={{ width: `${size}rem`, height: `${size}rem` }} aria-hidden="true" focusable="false">
      <path d="m24 1.6 3 6 6.6.8-4.9 4.5 1.3 6.6-6-3.2-6 3.3 1.2-6.7-4.8-4.6 6.6-.8z" fill="#e4ab30" />
      <path d="M7 24.4 42.4 23l.8 20.6L8 45z" fill="#23170a" fill-opacity=".28" />
      <path d="M5 22 40.4 21l.8 21L6 43z" fill="#8a5a30" /><path d="M4 18.4 41.6 17l.6 9.2L4.2 27.4z" fill="#a9713f" /><path d="m4.2 25 38-1.2v2.4L4.2 27.4z" fill="#6e4522" />
      <path d="m19.2 22.4 8-.2.2 10-8 .2z" fill="#e4ab30" /><path d="m21.8 25.6 2.8-.1.1 4-2.8.1z" fill="#6e4522" />
    </svg>
  );
}

/** Jauge. `tone` = couleur ; par défaut elle suit la valeur (vert, or, rouge). */
export function Bar({ value, label, tone, class: cls }: { value: number; label: string; tone?: 'gold' | 'night' | 'moss'; class?: string }): JSX.Element {
  const auto = value > 60 ? 'moss' : value > 30 ? 'gold' : 'seal';
  return (
    <span class={`h-bar h-bar--${tone ?? auto}${cls ? ` ${cls}` : ''}`} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} title={label}
      style={{ '--v': `${value}%` } as CSSProperties} />
  );
}

export function Cost({ gold, lack }: { gold: number; lack?: boolean }): JSX.Element {
  return <span class={`h-cost${lack ? ' h-cost--lack' : ''}`}><Icon name="gold" size={1.1} /><span class="num">{num(gold)}</span><span class="sr-only"> {t('hud.build.cost', { gold: '' }).trim()}</span></span>;
}

/** Bouton d'ordre payant : libellé, prix, et la raison du verrou écrite dessous. */
export function OrderButton({ label, icon, cost, lock, tone, id, onClick }: { label: string; icon?: ComponentChildren; cost: number; lock: Lock | null; tone?: 'gold' | 'moss' | 'seal'; id?: string; onClick: () => void }): JSX.Element {
  return (
    <button type="button" class={`k-btn h-order${tone && !lock ? ` k-btn--${tone}` : ''}`} aria-disabled={lock ? 'true' : undefined} data-testid={id} onClick={onClick}>
      {icon}
      <span class="h-order__text"><span>{label}</span>{lock && lock.reason !== 'gold' && <small>{lock.text}</small>}</span>
      <Cost gold={cost} lack={lock?.reason === 'gold'} />
    </button>
  );
}

export function Portrait({ type, hex, size = 2.75, level }: { type: string; hex: string; size?: number; level?: number }): JSX.Element {
  return (
    <span class="h-portrait" style={{ '--team': hex, '--size': `${size}rem` } as CSSProperties}>
      <SpriteImg id={`p/${type}`} team={hex} />
      {level !== undefined && <span class="h-portrait__lvl">{level}</span>}
    </span>
  );
}
