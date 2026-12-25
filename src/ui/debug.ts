import { readStore } from './store.ts';

/**
 * Prise de diagnostic des essais de bout en bout : `royality.debug = true` dans localStorage rend la partie lisible depuis
 * la console (`royality.session`, `.net`, `.view`). Rien n'est exposé sans ce réglage.
 */
export function expose(parts: Record<string, unknown>): void {
  if (readStore('royality.debug') !== true) return;
  const g = globalThis as { royality?: Record<string, unknown> };
  g.royality = { ...g.royality, ...parts };
}
