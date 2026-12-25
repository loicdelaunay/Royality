/** Arbre des édits, tel que l'écran le montre : état de chaque édit et raison du refus, en clair. */
import { t } from '../../i18n/index.ts';
import type { ISim } from '../../sim/api.ts';
import { DOCTRINES_BY_RACE } from '../../sim/content/index.ts';
import type { DoctrineBranch, DoctrineDef, DoctrineId, Slot } from '../../sim/types.ts';
import { ratio } from './format.ts';
import { edictName } from './names.ts';

/**
 * done : proclamé. active : en préparation. ready : à portée. poor : il ne manque que l'or. busy : un autre se prépare.
 * locked : rang ou palais trop bas. barred : un choix déjà fait l'a écarté pour toute la partie.
 */
export type EdictState = 'done' | 'active' | 'ready' | 'poor' | 'busy' | 'locked' | 'barred';
export interface EdictCard {
  id: DoctrineId; branch: DoctrineBranch; row: 1 | 2 | 3; alt: 'a' | 'b' | null; cost: number; ticks: number; palace: number;
  state: EdictState;
  /** Pourquoi pas maintenant ; vide si rien ne s'y oppose. */
  why: string;
  /** Ce que ce choix ferme : l'autre édit de la paire, ou les deux autres sommets. */
  closes: DoctrineId[];
}
export interface EdictNow { id: DoctrineId; done: number; left: number; paid: number }
export interface EdictTreeVM { palace: number; now: EdictNow | null; cards: EdictCard[] }

/** Ceux qui s'excluent : l'autre branche du choix de rang 2, ou tous les sommets. */
export const rivals = (d: DoctrineDef): DoctrineDef[] =>
  DOCTRINES_BY_RACE[d.race].filter((o) => o.id !== d.id && o.row === d.row && (d.row === 3 || (d.row === 2 && o.branch === d.branch)));
/** Édits qui ouvrent celui-ci : un seul suffit. */
export const opens = (d: DoctrineDef): DoctrineDef[] => DOCTRINES_BY_RACE[d.race].filter((o) => o.branch === d.branch && o.row === d.row - 1);

export function edictNow(sim: ISim, slot: Slot): EdictNow | null {
  const e = sim.player(slot).edict;
  return e && { id: e.id, done: Math.round(ratio(e.ticksTotal - e.ticksLeft, e.ticksTotal) * 100), left: Math.ceil(e.ticksLeft / 10) * 10, paid: e.paid };
}

function stateOf(sim: ISim, slot: Slot, d: DoctrineDef): { state: EdictState; why: string } {
  const p = sim.player(slot), now = p.edict?.id ?? null;
  if (p.doctrines.includes(d.id)) return { state: 'done', why: '' };
  if (now === d.id) return { state: 'active', why: '' };
  const taken = rivals(d).find((o) => p.doctrines.includes(o.id) || o.id === now);
  if (taken) return { state: 'barred', why: t(d.row === 3 ? 'hud.edict.why.summit' : 'hud.edict.why.barred', { name: edictName(taken.id) }) };
  const before = opens(d);
  if (before.length && !before.some((o) => p.doctrines.includes(o.id))) return { state: 'locked', why: before.length === 1 ? t('hud.need.research', { name: edictName(before[0]!.id) }) : t('hud.edict.why.either', { a: edictName(before[0]!.id), b: edictName(before[1]!.id) }) };
  if (sim.palaceLevel(slot) < d.palace) return { state: 'locked', why: t('hud.need.palace', { n: d.palace }) };
  if (now) return { state: 'busy', why: t('hud.edict.why.busy', { name: edictName(now) }) };
  const v = sim.canEdict(slot, d.id);
  if (v.ok) return { state: 'ready', why: '' };
  return v.reason === 'gold' ? { state: 'poor', why: t('hud.reject.gold') } : { state: 'locked', why: t(`hud.reject.${v.reason}`) };
}

export function edictTree(sim: ISim, slot: Slot): EdictTreeVM {
  return {
    palace: sim.palaceLevel(slot), now: edictNow(sim, slot),
    cards: DOCTRINES_BY_RACE[sim.player(slot).race].map((d) => ({ id: d.id, branch: d.branch, row: d.row, alt: d.alt, cost: d.cost, ticks: d.ticks, palace: d.palace, closes: rivals(d).map((o) => o.id), ...stateOf(sim, slot, d) })),
  };
}
/** Édits que l'on peut proclamer tout de suite : le bouton le signale, le conseil de première partie l'attend. */
export const edictsReady = (sim: ISim, slot: Slot): number =>
  (sim.player(slot).edict ? 0 : DOCTRINES_BY_RACE[sim.player(slot).race].reduce((n, d) => n + (sim.canEdict(slot, d.id).ok ? 1 : 0), 0));
/** Les premières missions se jouent sans l'arbre : une chose à la fois. Même règle que `banned` de la sim. */
export function edictsOpen(sim: ISim, slot: Slot): boolean {
  const list = sim.state.scenario?.banned;
  return !list || !(list.includes('edict') || list.includes(`${slot}:edict`));
}

/** Édit montré à l'ouverture : celui qui se prépare, sinon le premier possible, sinon le prochain pas du règne. */
export function firstEdict(vm: EdictTreeVM): DoctrineId {
  const by = (s: EdictState): EdictCard | undefined => vm.cards.find((c) => c.state === s);
  return (by('active') ?? by('ready') ?? by('poor') ?? by('busy') ?? by('locked') ?? vm.cards[0]!).id;
}
