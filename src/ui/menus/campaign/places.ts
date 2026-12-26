/** Où chaque mission se pose sur la carte de son livre, en % de l'image (16:9), et le tracé qui les relie. */
import { BOOKS, type Book } from '../../../game/campaign.ts';
import type { ScenarioId } from '../../../sim/types.ts';

export interface Place { id: ScenarioId; x: number; y: number }
/**
 * Relevé sur l'illustration s/campaign, au milieu du chemin de carton : à reprendre si elle change. Un quart d'image par acte.
 * Deux étapes voisines restent à 39 px au moins l'une de l'autre sur un téléphone debout (tests/ui-menus/campaign.test.ts).
 */
const INK: readonly (readonly [number, number])[] = [
  [6.5, 78.5], [16.3, 69.5], [21.6, 50.5],
  [26.4, 32.5], [36.5, 22.8], [44.8, 35.2],
  [50.5, 56], [60, 74], [71, 66.8],
  [76.4, 46], [83.4, 29.6], [94, 22.8],
];
/** Livre II : l'illustration s/campaign2 est faite pour suivre CES points. Ne pas les bouger. Deux étapes par acte. */
const BLANK: readonly (readonly [number, number])[] = [
  [8, 72], [19, 50],
  [31, 30], [43.5, 40],
  [54, 62], [67, 74],
  [80, 56], [91, 32],
];
const lay = (b: Book, spots: readonly (readonly [number, number])[]): readonly Place[] => BOOKS[b].map((m, i) => ({ id: m.id, x: spots[i]?.[0] ?? 50, y: spots[i]?.[1] ?? 50 }));
export const PLACES: Readonly<Record<Book, readonly Place[]>> = { 1: lay(1, INK), 2: lay(2, BLANK) };

/** Tracé doux de l'étape `from` à l'étape `to`, dans un repère de 160 x 90 (courbe de Catmull-Rom). */
export function trail(places: readonly Place[], from: number, to: number): string {
  const p = places.map((a) => [a.x * 1.6, a.y * 0.9] as const), at = (i: number): readonly [number, number] => p[Math.max(0, Math.min(p.length - 1, i))]!;
  if (to <= from) return '';
  let d = `M${at(from)[0].toFixed(1)} ${at(from)[1].toFixed(1)}`;
  for (let i = from; i < to; i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)] as const;
    d += `C${[b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6, c[0], c[1]].map((v) => v.toFixed(1)).join(' ')}`;
  }
  return d;
}
