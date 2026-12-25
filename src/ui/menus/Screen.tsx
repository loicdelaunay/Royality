/** Cadre commun des écrans : bandeau avec retour et titre, puis le contenu posé sur le fond de scène. */
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { t } from '../../i18n/index.ts';
import { Button } from '../kit/index.ts';

export interface ScreenProps {
  title: string;
  /** À côté du titre, quand la largeur le permet. */
  subtitle?: string;
  onBack: () => void;
  backLabel?: string;
  /** À droite du titre. */
  tools?: ComponentChildren;
  /** Remplace le titre dans le bandeau étroit (onglets du salon). */
  middle?: ComponentChildren;
  class?: string;
  children: ComponentChildren;
}
export function Screen({ title, subtitle, onBack, backLabel, tools, middle, class: cls, children }: ScreenProps): JSX.Element {
  const head = useRef<HTMLHeadingElement>(null);
  // Le lecteur d'écran annonce le nouvel écran, et Tab repart du haut.
  useEffect(() => { head.current?.focus({ preventScroll: true }); document.title = `${title} | Royality`; }, [title]);
  return (
    <main class={`screen${cls ? ` ${cls}` : ''}`}>
      <header class="screen__bar">
        <Button icon="back" iconOnly label={backLabel ?? t('menu.back')} onClick={onBack} />
        <h1 class={middle ? 'sr-only' : 'screen__title'} tabIndex={-1} ref={head}>{title}{subtitle && <small>{subtitle}</small>}</h1>
        {middle}
        {tools !== undefined && <div class="screen__tools">{tools}</div>}
      </header>
      {children}
    </main>
  );
}
