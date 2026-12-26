/** Objectifs suivis en haut de l'écran : l'objectif disputé, la quête personnelle, et ceux d'une mission de campagne. */
import { t } from '../../i18n/index.ts';
import type { ISim } from '../../sim/api.ts';
import { RULES } from '../../sim/content/index.ts';
import { MISSION } from '../../sim/scenario/meta.ts';
import type { EntityId, FlagKind, ItemId, ObjectiveState, Quest, QuestKind, RoyalQuestKind, Slot } from '../../sim/types.ts';
import { num, ratio } from './format.ts';
import { teamHex } from './names.ts';

// ───────────────────────────── Objectif disputé ─────────────────────────────
export interface ScoreRow { slot: Slot; name: string; hex: string; mine: boolean; /** Part du but atteint, 0 à 100. */ done: number; text: string }
export interface QuestVM {
  id: EntityId; kind: QuestKind; item: ItemId; x: number; y: number; target: EntityId;
  /** Ticks restants, null sans limite (missions). `item` vaut '' quand rien n'est à gagner. */
  left: number | null;
  /** En tuiles, depuis notre palais. */
  away: number;
  /** PV restants de la bête ou du coffre, en %, tant qu'on les voit ; null pour l'autel ou hors de vue. */
  life: number | null;
  scores: ScoreRow[];
  /** Prime qui sert cet objectif, et la nôtre si elle est déjà posée. */
  flag: FlagKind; placed: { id: EntityId; gold: number } | null;
}
/** L'autel s'occupe : on y monte la garde. La bête et le coffre se frappent. */
export const questFlag = (q: Quest): FlagKind => (q.kind === 'altar' ? 'defend' : 'attack');
/** Centre du lieu ; la bête rôde, on suit ce qu'on en voit. */
export function questSpot(sim: ISim, slot: Slot, q: Quest): { x: number; y: number } {
  const u = sim.unit(q.target);
  return u && sim.isVisible(sim.player(slot).team, u.x, u.y) ? { x: u.x, y: u.y } : { x: q.x, y: q.y };
}
function placedFlag(sim: ISim, slot: Slot, q: Quest): { id: EntityId; gold: number } | null {
  const kind = questFlag(q);
  const f = sim.state.flags.find((x) => x.owner === slot && x.kind === kind && (x.target ? x.target === q.target : (x.x - q.x) ** 2 + (x.y - q.y) ** 2 <= (RULES.altarRadius + 2) ** 2));
  return f ? { id: f.id, gold: Math.floor(f.gold) } : null;
}
export function questVM(sim: ISim, slot: Slot, q: Quest): QuestVM {
  const home = sim.building(sim.player(slot).palace), team = sim.player(slot).team, at = questSpot(sim, slot, q);
  const u = sim.unit(q.target), b = sim.building(q.target), seen = sim.isVisible(team, at.x, at.y);
  const total = q.kind === 'altar' ? RULES.altarTicks : Math.max(1, u?.maxHp ?? (b ? sim.buildingDef(b).hp[0]! : 1));
  const life = q.kind === 'altar' || !seen ? null : Math.ceil(ratio(u?.hp ?? b?.hp ?? 0, total) * 100);
  const scores = q.score.map((v, s) => ({ v, s })).filter(({ v, s }) => v > 0 && sim.player(s).alive).sort((a, b2) => b2.v - a.v || a.s - b2.s).slice(0, 3).map(({ v, s }): ScoreRow => ({
    slot: s, name: sim.player(s).name, hex: teamHex(sim, s), mine: s === slot, done: Math.round(ratio(v, total) * 100),
    text: q.kind === 'altar' ? t('hud.quest.held', { n: Math.floor(v / 10), max: Math.round(total / 10) }) : t('hud.quest.dealt', { n: num(v) }),
  }));
  return {
    id: q.id, kind: q.kind, item: q.item, x: Math.round(at.x * 2) / 2, y: Math.round(at.y * 2) / 2, target: q.target, left: q.until > 0 ? Math.max(0, Math.ceil((q.until - sim.state.tick) / 10) * 10) : null,
    away: home ? Math.round(Math.sqrt((home.x + 2 - at.x) ** 2 + (home.y + 2 - at.y) ** 2)) : 0, life, scores, flag: questFlag(q), placed: placedFlag(sim, slot, q),
  };
}

/** Celui que l'on suit en haut de l'écran : le seul en escarmouche ; en mission, le plus avancé de ceux qui se jouent. */
export function trackedQuest(sim: ISim): Quest | undefined {
  const { quests, scenario } = sim.state, sum = (q: Quest): number => q.score.reduce((a, b) => a + b, 0);
  if (!scenario) return quests[0];
  return quests.filter((q) => sum(q) > 0).sort((a, b) => sum(b) - sum(a) || a.id - b.id)[0];
}

// ───────────────────────────── Quête personnelle ─────────────────────────────
export interface RoyalVM { kind: RoyalQuestKind; have: number; need: number; item: ItemId }
export function royalVM(sim: ISim, slot: Slot): RoyalVM | null {
  const q = sim.player(slot).royalQuest, p = q && sim.royalProgress(slot);
  return q && p ? { kind: q.kind, have: Math.min(p.need, Math.floor(p.have)), need: p.need, item: q.item } : null;
}

// ───────────────────────────── Campagne ─────────────────────────────
export interface ObjectiveVM {
  id: string; main: boolean; status: ObjectiveState['status']; have: number; need: number;
  /** « Garder au moins `need` » : `have` est alors le vrai compte, souvent au-dessus. */
  floor: boolean;
  /** Ticks restants, null sans limite. */
  left: number | null;
  spot: { x: number; y: number } | null;
}
export function objectiveSpot(sim: ISim, o: ObjectiveState): { x: number; y: number } | null {
  const u = o.target ? sim.unit(o.target) : undefined, b = o.target && !u ? sim.building(o.target) : undefined;
  if (u) return { x: u.x, y: u.y };
  if (b) { const s = sim.buildingDef(b).size / 2; return { x: b.x + s, y: b.y + s }; }
  return o.x >= 0 && o.y >= 0 ? { x: o.x, y: o.y } : null;
}
export function objectiveRows(sim: ISim): ObjectiveVM[] {
  const sheet = MISSION[sim.state.scenario?.id ?? '']?.objectives;
  return (sim.state.scenario?.objectives ?? []).filter((o) => o.status !== 'hidden').map((o) => {
    const at = o.status === 'active' ? objectiveSpot(sim, o) : null, floor = sheet?.find((m) => m.id === o.id)?.floor === true, have = Math.floor(o.have);
    return { id: o.id, main: o.main, status: o.status, have: floor ? have : Math.min(o.need, have), need: o.need, floor, left: o.until > 0 && o.status === 'active' ? Math.max(0, Math.ceil((o.until - sim.state.tick) / 10) * 10) : null, spot: at && { x: Math.round(at.x), y: Math.round(at.y) } };
  }).sort((a, b) => Number(b.main) - Number(a.main));
}
/** Un objectif que d'autres visent aussi (concours de prestige) : la mission tient leur score dans `vars.<objectif><emplacement>`. */
export function rivalRows(sim: ISim): (ScoreRow & { goal: string })[] {
  const sc = sim.state.scenario;
  return (sc?.objectives ?? []).filter((o) => o.status === 'active' && o.need > 1).flatMap((o) => sim.state.players.flatMap((p) => {
    const v = p.slot > 0 && p.alive ? sc!.vars[`${o.id}${p.slot}`] : undefined;
    return v === undefined ? [] : [{ goal: o.id, slot: p.slot, name: p.name, hex: teamHex(sim, p.slot), mine: false, done: Math.round(ratio(v, o.need) * 100), text: num(Math.floor(v)) }];
  }));
}
/** Sous cette limite, le compte à rebours passe au rouge. */
export const HURRY = 450;
