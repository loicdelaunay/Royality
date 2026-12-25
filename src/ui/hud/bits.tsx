/** Petites pièces partagées par les panneaux de l'écran de partie. */
import type { ComponentChildren, CSSProperties, JSX } from 'preact';
import { t } from '../../i18n/index.ts';
import { Icon, SpriteImg } from '../kit/index.ts';
import type { Lock } from './derive.ts';
import { num } from './format.ts';

const PATHS = {
  pause: <path class="solid" d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z" />,
  up: <path d="M12 19V6M6 11.5 12 5.5l6 6" />,
  trash: <path d="M5 7h14M9.5 7V4.5h5V7M7 7l1 13h8l1-13M10.5 10.5v6M13.5 10.5v6" />,
  save: <path d="M5 4.5h11l3 3v12H5zM8.5 4.5V9h6V4.5M8 19.5v-6h8v6" />,
  heart: <path class="solid" d="M12 20 4.6 12.4C1 8.500 6.200 2.700 12 8.200c5.800-5.500 11 .3 7.400 4.200z" />,
  hammer: <path d="M4 20 12.500 11.500M9.500 7 14 3.500l6.500 6.500-3.500 4.500z" />,
  tent: <path d="M3 19.500 12 5l9 14.500zM12 11l-4 8.500M12 11l4 8.500" />,
} as const;
export type HudGlyphName = keyof typeof PATHS;
export function HudGlyph({ name }: { name: HudGlyphName }): JSX.Element {
  return <svg class="k-glyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false">{PATHS[name]}</svg>;
}

/** Jauge à l'encre. `tone` = couleur ; par défaut elle suit la valeur (vert, or, rouge). */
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
