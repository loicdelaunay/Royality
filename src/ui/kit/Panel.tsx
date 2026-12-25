import type { ComponentChildren, JSX } from 'preact';

export type PanelTone = 'sheet' | 'stack' | 'kraft' | 'night';
export interface PanelProps {
  children?: ComponentChildren;
  /** sheet = feuille crème, stack = feuille doublée d'ocre (ce qui demande l'attention), kraft = carton clair, night = bleu nuit. */
  tone?: PanelTone;
  title?: ComponentChildren;
  tight?: boolean;
  class?: string;
  /** Nom lu par les lecteurs d'écran quand il n'y a pas de titre visible. */
  label?: string;
}
export function Panel({ children, tone = 'sheet', title, tight, class: cls, label }: PanelProps): JSX.Element {
  return (
    <section class={`k-panel ${tone === 'sheet' ? 'sheet' : `sheet-${tone}`}${tight ? ' k-panel--tight' : ''}${cls ? ` ${cls}` : ''}`} aria-label={label}>
      {title !== undefined && <h2 class="k-panel__title">{title}</h2>}
      {children}
    </section>
  );
}
