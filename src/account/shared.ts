/** Lecture et écriture du rangement « progress ». Ce qui vient du serveur n'est jamais cru sur parole. */
import { sanitizeProgress } from '../game/campaign.ts';
import { cleanName } from '../ui/store.ts';
import type { Shared } from './merge.ts';
import { cleanEnded, type SyncMeta } from './profile.ts';

export type Carry = NonNullable<SyncMeta['carry']>;
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Ce que `raw` contient de plus que ce que cette version y a compris ; undefined s'il n'y a rien. Pour une valeur simple, la nôtre fait foi. */
function unknownIn(raw: unknown, known: unknown): unknown {
  if (Array.isArray(raw) && Array.isArray(known)) {
    const more = raw.filter((x) => typeof x === 'string' && !known.includes(x));
    return more.length ? more : undefined;
  }
  if (!isObj(raw) || !isObj(known)) return undefined;
  const more = Object.entries(raw).flatMap(([k, v]) => { const x = Object.hasOwn(known, k) ? unknownIn(v, known[k]) : v; return x === undefined ? [] : [[k, x] as const]; });
  return more.length ? Object.fromEntries(more) : undefined;
}
function withUnknown(known: unknown, more: unknown): unknown {
  if (Array.isArray(known) && Array.isArray(more)) return [...known, ...more.filter((x) => !known.includes(x))];
  if (!isObj(known) || !isObj(more)) return known;
  return { ...more, ...Object.fromEntries(Object.entries(known).map(([k, v]) => [k, Object.hasOwn(more, k) ? withUnknown(v, more[k]) : v])) };
}
const plain = (s: Shared): Obj => ({ missions: s.campaign.missions, relics: s.campaign.relics, last: s.campaign.last, name: s.name, ended: s.ended });

export function decodeShared(data: string | null): { shared: Shared; carry: Carry | null } {
  let raw: unknown = null;
  try { raw = JSON.parse(data ?? 'null') as unknown; } catch { /* abîmé : on repart de ce que l'appareil a */ }
  const o = isObj(raw) ? raw : {}, name = isObj(o.name) ? o.name : {};
  const shared: Shared = {
    campaign: sanitizeProgress(o), ended: cleanEnded(o.ended),
    name: { value: typeof name.value === 'string' ? cleanName(name.value) : '', at: typeof name.at === 'number' && Number.isFinite(name.at) ? name.at : 0 },
  };
  // Rangé par une version plus récente du jeu : on ne le comprend pas, mais on le rendra. La liste des parties finies, elle, s'élague.
  const { v: _, ended: __, ...rest } = o, more = unknownIn(rest, plain(shared));
  return { shared, carry: isObj(more) ? more : null };
}
export const encodeShared = (s: Shared, carry?: Carry): string => JSON.stringify({ v: 1, ...(withUnknown(plain(s), carry) as Obj) });
