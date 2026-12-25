import type { ComponentChildren, JSX, TargetedMouseEvent } from 'preact';
import { Glyph, type GlyphName } from './Glyph.tsx';

export type ButtonTone = 'paper' | 'gold' | 'seal' | 'night' | 'moss' | 'kraft' | 'bare';
export interface ButtonProps {
  children?: ComponentChildren;
  /** gold = l'action principale de l'écran (une seule), seal = destructive, bare = sans papier. */
  tone?: ButtonTone;
  size?: 's' | 'm' | 'l';
  icon?: GlyphName;
  /** Bouton carré sans texte : `label` devient obligatoire pour les lecteurs d'écran. */
  iconOnly?: boolean;
  label?: string;
  /** Reste cliquable et focalisable, mais présenté comme indisponible (pour expliquer pourquoi au clic). */
  softDisabled?: boolean;
  disabled?: boolean;
  pressed?: boolean;
  expanded?: boolean;
  block?: boolean;
  type?: 'button' | 'submit';
  class?: string;
  title?: string;
  describedBy?: string;
  autoFocus?: boolean;
  /** Repère pour les essais. */
  testId?: string;
  onClick?: (e: TargetedMouseEvent<HTMLButtonElement>) => void;
}
export function Button(p: ButtonProps): JSX.Element {
  const cls = ['k-btn', p.tone && p.tone !== 'paper' ? `k-btn--${p.tone}` : '', p.size && p.size !== 'm' ? `k-btn--${p.size}` : '',
    p.iconOnly ? 'k-btn--icon' : '', p.block ? 'k-btn--block' : '', p.class ?? ''].filter(Boolean).join(' ');
  return (
    <button type={p.type ?? 'button'} class={cls} disabled={p.disabled} aria-disabled={p.softDisabled ? 'true' : undefined}
      aria-label={p.label} aria-pressed={p.pressed} aria-expanded={p.expanded} aria-describedby={p.describedBy} title={p.title ?? (p.iconOnly ? p.label : undefined)}
      autoFocus={p.autoFocus} data-testid={p.testId} onClick={p.onClick}>
      {p.icon && <Glyph name={p.icon} />}
      {!p.iconOnly && p.children !== undefined && <span class="k-btn__label">{p.children}</span>}
    </button>
  );
}
