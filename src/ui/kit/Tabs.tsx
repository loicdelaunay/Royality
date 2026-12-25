import type { ComponentChildren, JSX } from 'preact';
import { useRef } from 'preact/hooks';
import { Glyph, type GlyphName } from './Glyph.tsx';

export interface TabDef<T extends string> { id: T; label: string; icon?: GlyphName; badge?: number }
export interface TabsProps<T extends string> {
  tabs: readonly TabDef<T>[];
  value: T;
  onChange: (id: T) => void;
  /** Nom du groupe pour les lecteurs d'écran. */
  label: string;
  /** Préfixe des id : le panneau associé doit porter `${idBase}-panel` (voir TabPanel). */
  idBase: string;
  class?: string;
}
/** Onglets : flèches gauche/droite, Début, Fin ; un seul arrêt de tabulation. */
export function Tabs<T extends string>({ tabs, value, onChange, label, idBase, class: cls }: TabsProps<T>): JSX.Element {
  const box = useRef<HTMLDivElement>(null);
  const move = (e: KeyboardEvent): void => {
    const i = tabs.findIndex((t) => t.id === value);
    const to = e.key === 'ArrowRight' ? (i + 1) % tabs.length : e.key === 'ArrowLeft' ? (i + tabs.length - 1) % tabs.length
      : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : -1;
    const next = tabs[to];
    if (!next) return;
    e.preventDefault();
    onChange(next.id);
    box.current?.querySelector<HTMLElement>(`#${idBase}-${next.id}`)?.focus();
  };
  return (
    <div class={`k-tabs${cls ? ` ${cls}` : ''}`} role="tablist" aria-label={label} ref={box} onKeyDown={move}>
      {tabs.map((t) => (
        <button key={t.id} type="button" role="tab" id={`${idBase}-${t.id}`} class="k-tabs__tab" aria-selected={t.id === value} aria-controls={`${idBase}-panel`}
          tabIndex={t.id === value ? 0 : -1} onClick={() => onChange(t.id)}>
          {t.icon && <Glyph name={t.icon} />}<span>{t.label}</span>{t.badge ? <span class="k-badge">{t.badge}</span> : null}
        </button>
      ))}
    </div>
  );
}
export function TabPanel({ idBase, value, class: cls, children }: { idBase: string; value: string; class?: string; children: ComponentChildren }): JSX.Element {
  return <div role="tabpanel" id={`${idBase}-panel`} aria-labelledby={`${idBase}-${value}`} class={cls}>{children}</div>;
}
