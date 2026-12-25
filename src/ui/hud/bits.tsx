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
  tent: <><path class="under" d="M12 4 2.2 20.4h19.6z" /><path d="M12 10.4 6.6 20.4h10.8z" /></>,
} as const;
export type HudGlyphName = keyof typeof PATHS;
export function HudGlyph({ name }: { name: HudGlyphName }): JSX.Element {
  return <svg class="k-glyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false">{PATHS[name]}</svg>;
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
