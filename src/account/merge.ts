/**
 * Fusion de deux progressions : rien ne se perd, et le résultat ne dépend ni de l'ordre ni du nombre de fois où l'on fusionne.
 * Meilleur temps, union des étoiles et des objets ; pour un choix du joueur (nom, dernier réglage), le plus récent. Fonctions pures.
 */
import type { CampaignProgress, MissionRecord } from '../game/campaign.ts';
import { MISSIONS } from '../sim/scenario/meta.ts';
import type { CampaignDifficulty, ItemId } from '../sim/types.ts';
import { cleanEnded, laterMark, type Mark } from './profile.ts';

/** Un choix et sa date (ms). À date égale, un départage fixe : tous les appareils retiennent le même. */
export interface Stamped<T> { value: T; at: number }
/** Le rangement « progress » : campagne, nom de souverain, parties finies. */
export interface Shared { campaign: CampaignProgress; name: Stamped<string>; ended: Record<string, Mark> }

const LEVELS: readonly CampaignDifficulty[] = ['story', 'normal', 'heroic'];
const RANK = new Map<ItemId, number>(MISSIONS.flatMap((m, i) => (m.reward ? [[m.reward, i] as const] : [])));
const rank = (i: ItemId): number => RANK.get(i) ?? RANK.size;

const both = (order: readonly string[], a: MissionRecord, b: MissionRecord): MissionRecord =>
  ({ best: Math.min(a.best, b.best), bonus: order.filter((id) => a.bonus.includes(id) || b.bonus.includes(id)) });

type Last = CampaignProgress['last'];
/** À date égale, un vrai choix passe avant le réglage d'origine. */
const weight = (l: Last): string => `${l.relic ? 1 : 0}${l.difficulty === 'normal' ? 0 : 1}${l.difficulty}/${l.relic ?? ''}`;
const laterLast = (a: Last, b: Last): Last => {
  const d = (a.at ?? 0) - (b.at ?? 0);
  return d > 0 || (d === 0 && weight(a) >= weight(b)) ? a : b;
};
const laterName = (a: Stamped<string>, b: Stamped<string>): Stamped<string> => (a.at > b.at || (a.at === b.at && a.value >= b.value) ? a : b);

export function mergeProgress(a: CampaignProgress, b: CampaignProgress): CampaignProgress {
  const missions: CampaignProgress['missions'] = {};
  for (const m of MISSIONS) {
    const x = a.missions[m.id], y = b.missions[m.id];
    if (!x && !y) continue;
    const order = m.objectives.filter((o) => !o.main).map((o) => o.id), kept: Partial<Record<CampaignDifficulty, MissionRecord>> = {};
    for (const d of LEVELS) {
      const p = x?.[d], q = y?.[d];
      if (p && q) kept[d] = both(order, p, q); else if (p ?? q) kept[d] = (p ?? q)!;
    }
    missions[m.id] = kept;
  }
  // Deux listes identiques gardent leur ordre ; sinon, celui de l'histoire, le même sur tous les appareils.
  const same = a.relics.length === b.relics.length && a.relics.every((r, i) => r === b.relics[i]);
  const relics = same ? [...a.relics] : [...new Set([...a.relics, ...b.relics])].sort((i, j) => rank(i) - rank(j) || (i < j ? -1 : 1));
  return { missions, relics, last: laterLast(a.last, b.last) };
}
export function mergeShared(a: Shared, b: Shared): Shared {
  const ended = { ...a.ended };
  for (const [id, mark] of Object.entries(b.ended)) ended[id] = laterMark(ended[id], mark);
  return { campaign: mergeProgress(a.campaign, b.campaign), name: laterName(a.name, b.name), ended: cleanEnded(ended) };
}

/** Empreinte lisible, indifférente à l'ordre des clés : deux progressions qui se valent ont la même. */
export function printProgress(p: CampaignProgress): string {
  return JSON.stringify([MISSIONS.map((m) => LEVELS.map((d) => { const r = p.missions[m.id]?.[d]; return r ? [r.best, [...r.bonus].sort()] : 0; })), [...p.relics].sort()]);
}
export const printShared = (s: Shared): string =>
  JSON.stringify([printProgress(s.campaign), s.campaign.last.difficulty, s.campaign.last.relic, s.campaign.last.at ?? 0, s.name.value, s.name.at, Object.entries(s.ended).sort((a, b) => (a[0] < b[0] ? -1 : 1))]);
