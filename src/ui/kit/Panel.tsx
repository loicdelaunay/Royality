import type { ComponentChildren, JSX } from 'preact';

export type PanelTone = 'sheet' | 'framed' | 'kraft' | 'night';
export interface PanelProps {
  children?: ComponentChildren;
  /** sheet = feuille déchirée, framed = avec filet d'encre, kraft = carton clair, night = bleu nuit. */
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
