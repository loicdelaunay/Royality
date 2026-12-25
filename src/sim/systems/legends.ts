/** Édits en préparation, et chef d'orchestre des légendes : objets, objectifs disputés, quêtes personnelles. */
import type { Verdict } from '../api.ts';
import { DOCTRINES } from '../content/index.ts';
import type { DoctrineDef, DoctrineId, Slot } from '../types.ts';
import { tickQuests } from './quests.ts';
import { tickRelics } from './relics.ts';
import { tickRoyal } from './royal.ts';
import { banned, no, palaceLevel } from './rules.ts';
import { bCx, bCy } from './stats.ts';
import { retune } from './tune.ts';
import type { World } from './world.ts';

const known = (id: DoctrineId): DoctrineDef | undefined => (Object.prototype.hasOwnProperty.call(DOCTRINES, id) ? DOCTRINES[id] : undefined);

export function canEdict(w: World, slot: Slot, id: DoctrineId): Verdict {
  const p = w.player(slot), d = known(id);
  if (!p.alive || !d || d.race !== p.race) return no('invalid');
  if (banned(w, slot, 'edict', id)) return no('invalid', 'banned');
  if (p.doctrines.includes(id)) return no('limit', 'done');
  if (p.edict?.id === id) return no('limit', 'queued');
  // Seul un royaume qui a déjà tranché se ferme l'autre voie ; un édit en préparation peut encore être annulé.
  const got = p.doctrines.map((o) => DOCTRINES[o]!);
  if (d.row === 3 ? got.some((o) => o.row === 3) : d.row === 2 && got.some((o) => o.row === 2 && o.branch === d.branch)) return no('limit', 'exclusive');
  if (d.row > 1 && !got.some((o) => o.branch === d.branch && o.row === d.row - 1)) return no('requirement', `row${d.row - 1}`);
  if (palaceLevel(w, slot) < d.palace) return no('requirement', `palace${d.palace}`);
  if (p.edict) return no('queueFull');
  return p.gold < d.cost ? no('gold') : { ok: true };
}
/** À n'appeler qu'après `canEdict`. */
export function startEdict(w: World, slot: Slot, id: DoctrineId): void {
  const d = DOCTRINES[id]!;
  w.spend(slot, d.cost);
  w.player(slot).edict = { id, ticksLeft: d.ticks, ticksTotal: d.ticks, paid: d.cost };
}
export function cancelEdict(w: World, slot: Slot): Verdict {
  const p = w.player(slot);
  if (!p.edict) return no('invalid');
  w.refund(slot, p.edict.paid);
  p.edict = null;
  return { ok: true };
}
/** L'édit prend effet aussitôt, pour les présents et les suivants. Une mission peut aussi en offrir un ainsi. */
export function proclaim(w: World, slot: Slot, id: DoctrineId): void {
  const p = w.player(slot), h = w.palace(slot);
  if (p.doctrines.includes(id)) return;
  retune(w, slot, () => { p.doctrines.push(id); });
  w.emit({ t: 'edictDone', slot, id });
  w.alert(slot, 'edictDone', h ? bCx(h) : -1, h ? bCy(h) : -1, id);
}

export function tickLegends(w: World): void {
  for (const p of w.s.players) {
    if (!p.alive || !p.edict || --p.edict.ticksLeft > 0) continue;
    const { id } = p.edict;
    p.edict = null;
    proclaim(w, p.slot, id);
  }
  tickQuests(w);
  tickRelics(w);
  if (w.tick % 10 === 0) tickRoyal(w);
}
