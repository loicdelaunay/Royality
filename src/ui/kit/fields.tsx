/** Champs simples : curseur, bascule, saisie de texte. */
import type { ComponentChildren, CSSProperties, JSX } from 'preact';
import { useId } from 'preact/hooks';
import { t } from '../../i18n/index.ts';

export interface SliderProps {
  label: string; value: number; min?: number; max?: number; step?: number;
  /** Appelé en continu pendant le glissement. */
  onInput: (v: number) => void;
  /** Texte de la valeur (affiché et lu). Défaut : pourcentage. */
  format?: (v: number) => string;
}
export function Slider({ label, value, min = 0, max = 1, step = 0.05, onInput, format }: SliderProps): JSX.Element {
  const id = useId();
  const text = format ? format(value) : t('menu.percent', { n: Math.round(value * 100) });
  return (
    <div class="k-slider">
      <label class="k-slider__label" for={id}>{label}</label>
      <span class="k-slider__value" aria-hidden="true">{text}</span>
      <input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={text}
        style={{ '--fill': `${((value - min) / (max - min)) * 100}%` } as CSSProperties} onInput={(e) => onInput(Number(e.currentTarget.value))} />
    </div>
  );
}

export interface ToggleProps { label: ComponentChildren; hint?: ComponentChildren; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void }
export function Toggle({ label, hint, checked, disabled, onChange }: ToggleProps): JSX.Element {
  return (
    <button type="button" role="switch" class="k-toggle" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)}>
      <span class="k-toggle__label">{label}{hint !== undefined && <span class="k-toggle__hint">{hint}</span>}</span>
      <span class="k-toggle__track" aria-hidden="true" />
    </button>
  );
}

export interface TextFieldProps {
  label: string; value: string; onInput: (v: string) => void; onEnter?: () => void;
  hint?: ComponentChildren; placeholder?: string; maxLength?: number; hideLabel?: boolean; class?: string;
  autoComplete?: string; autoCapitalize?: 'characters' | 'words' | 'off'; enterKeyHint?: 'go' | 'done' | 'send' | 'next'; autoFocus?: boolean;
}
export function TextField(p: TextFieldProps): JSX.Element {
  const id = useId();
  return (
    <div class={`k-field${p.class ? ` ${p.class}` : ''}`}>
      <label class={p.hideLabel ? 'sr-only' : 'k-field__label'} for={id}>{p.label}</label>
      <input id={id} class="k-input" type="text" value={p.value} placeholder={p.placeholder} maxLength={p.maxLength} autoComplete={p.autoComplete ?? 'off'}
        autoCapitalize={p.autoCapitalize} spellcheck={false} enterKeyHint={p.enterKeyHint} autoFocus={p.autoFocus} aria-describedby={p.hint !== undefined ? `${id}-h` : undefined}
        onInput={(e) => p.onInput(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.isComposing) p.onEnter?.(); }} />
      {p.hint !== undefined && <span class="k-field__hint" id={`${id}-h`}>{p.hint}</span>}
    </div>
  );
}
