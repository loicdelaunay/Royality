/** Objectifs disputés : autel à occuper, bête à abattre, coffre à forcer. Le royaume qui réussit gagne un objet légendaire. */
import { BUILDINGS, ITEM_IDS, RULES } from '../content/index.ts';
import { NEUTRAL, Terrain, type EntityId, type ItemId, type Quest, type QuestKind, type Slot, type Unit, type UnitTypeId } from '../types.ts';
import { destroyBuilding } from './death.ts';
import { closeFlagsOn } from './flags.ts';
import { gainItem } from './relics.ts';
import { bCx, bCy, bMaxHp } from './stats.ts';
import type { World } from './world.ts';

const KINDS: readonly QuestKind[] = ['altar', 'beast', 'chest'];
const BEASTS: readonly UnitTypeId[] = ['leg_boar', 'leg_owl', 'leg_knight'];
/** Gardiens que le coffre libère à 75, 50 puis 25 % de ses PV. */
const WARDENS: readonly (readonly UnitTypeId[])[] = [['mon_mummy', 'mon_mummy'], ['mon_orc', 'mon_orc'], ['mon_spider', 'mon_mummy', 'mon_orc']];
const WARDEN_TICKS = 1800;
/** Ni collé à un bâtiment, ni sous le nez d'une tanière ou d'un palais. */
const CLEAR = 5, HOME_CLEAR = 13;

/** Un objet jamais vu dans la partie, aussitôt réservé ; null quand il n'en reste plus. */
export function drawItem(w: World): ItemId | null {
  const left = ITEM_IDS.filter((i) => !w.s.itemsSeen.includes(i));
  if (left.length === 0) return null;
  const item = left[w.int(0, left.length - 1)]!;
  w.s.itemsSeen.push(item);
  return item;
}
/** Personne ne l'a gagné : il pourra revenir. */
export function releaseItem(w: World, item: ItemId): void { w.s.itemsSeen = w.s.itemsSeen.filter((i) => i !== item); }

// ───────────── Où ? ─────────────
/** Pas à pas depuis un palais ; -1 = inaccessible. */
function walk(w: World, slot: Slot): Int32Array {
  const { w: W, h: H } = w.map, out = new Int32Array(W * H).fill(-1), queue = new Int32Array(W * H), palace = w.palace(slot);
  if (!palace) return out;
  const d = w.door(palace, 0), first = Math.floor(d.y) * W + Math.floor(d.x);
  let n = 1;
  const visit = (x: number, y: number, far: number): void => {
    const i = y * W + x;
    if (w.grid.isBlocked(x, y) || out[i] !== -1) return;
    out[i] = far; queue[n++] = i;
  };
  out[first] = 0; queue[0] = first;
  for (let i = 0; i < n; i++) {
    const at = queue[i]!, x = at % W, y = (at - x) / W, far = out[at]! + 1;
    visit(x + 1, y, far); visit(x - 1, y, far); visit(x, y + 1, far); visit(x, y - 1, far);
  }
  return out;
}
/** Un carré de 2 x 2 au milieu d'un espace dégagé. */
function roomy(w: World, x: number, y: number): boolean {
  const { w: W, terrain } = w.map;
  for (let ty = y - 2; ty < y + 4; ty++) for (let tx = x - 2; tx < x + 4; tx++) {
    const t = terrain[ty * W + tx], core = tx >= x && tx < x + 2 && ty >= y && ty < y + 2;
    if (w.grid.isBlocked(tx, ty) || (core && (t === Terrain.Ford || w.depositAt.has(ty * W + tx)))) return false;
  }
  return w.nearBuildings(x + 1, y + 1, CLEAR, []).length === 0;
}
/** Coin haut-gauche d'une place à égale distance des camps encore debout, tirée au sort parmi les plus équitables. */
export function fairSpot(w: World): { x: number; y: number } | null {
  const { w: W, h: H } = w.map, camps = new Map<number, Int32Array[]>();
  for (const p of w.s.players) if (p.alive) { const l = camps.get(p.team), far = walk(w, p.slot); if (l) l.push(far); else camps.set(p.team, [far]); }
  const teams = [...camps.values()], spots: number[] = [], costs: number[] = [];
  const ox = w.int(3, 4), oy = w.int(3, 4);
  for (let y = oy; y < H - 5; y += 2) for (let x = ox; x < W - 5; x += 2) {
    const i = y * W + x;
    let near = Infinity, last = 0;
    for (const maps of teams) {
      let d = Infinity;
      for (const far of maps) if (far[i]! >= 0 && far[i]! < d) d = far[i]!;
      if (d < near) near = d;
      if (d > last) last = d;
    }
    if (last === Infinity || near < HOME_CLEAR) continue;
    // Quelques pas d'écart ne se sentent pas ; au-delà, l'un des camps serait servi avant l'autre.
    spots.push(i); costs.push(Math.max(0, last - near - 6) + w.rand() * 14 + last * 0.08);
  }
  for (let tries = 0; tries < spots.length; tries++) {
    let k = 0;
    for (let i = 1; i < costs.length; i++) if (costs[i]! < costs[k]!) k = i;
    const x = spots[k]! % W, y = (spots[k]! - x) / W;
    if (costs[k] === Infinity || roomy(w, x, y)) return costs[k] === Infinity ? null : { x, y };
    costs[k] = Infinity;
  }
  return null;
}

// ───────────── Apparition ─────────────
export interface QuestOrder {
  kind: QuestKind;
  /** Coin haut-gauche du carré de 2 x 2 (autel, coffre) ; la bête apparaît en son centre. */
  x: number; y: number;
  /** '' = aucun objet à gagner (missions). */
  item: ItemId;
  /** Durée, 0 = sans limite. */
  life: number;
  beast?: UnitTypeId;
}
/** Pose un objectif et l'annonce à tous. Sert aussi aux missions, qui peuvent en ouvrir plusieurs à la fois. */
export function openQuest(w: World, o: QuestOrder): Quest {
  const x = o.x + 1, y = o.y + 1, id = w.s.nextId++;
  let target: EntityId;
  if (o.kind === 'beast') {
    const u = w.addUnit(o.beast ?? BEASTS[0]!, NEUTRAL, x, y, 0);
    u.home = id; u.activity = 'wander'; target = u.id;
  } else {
    const type = o.kind === 'altar' ? 'quest_altar' : 'quest_chest';
    target = w.addBuilding(type, NEUTRAL, o.x, o.y, true).id;
    w.emit({ t: 'buildingPlaced', id: target, type, owner: NEUTRAL });
  }
  const q: Quest = { id, kind: o.kind, item: o.item, x, y, target, bornAt: w.tick, until: o.life > 0 ? w.tick + o.life : 0, score: w.s.players.map(() => 0) };
  w.s.quests.push(q);
  w.emit({ t: 'questStarted', id, kind: q.kind, x, y });
  for (const p of w.s.players) if (p.alive) w.alert(p.slot, 'questStarted', x, y, q.kind);
  return q;
}
function schedule(w: World): void {
  const s = w.s;
  if (s.nextQuestAt === 0 || s.tick < s.nextQuestAt || s.quests.length > 0) return;
  const at = fairSpot(w);
  // Carte encombrée : on réessaie un peu plus tard.
  if (!at) { s.nextQuestAt = s.tick + 300; return; }
  const item = drawItem(w);
  if (!item) { s.nextQuestAt = 0; return; }
  s.nextQuestAt = s.tick + RULES.questEveryTicks + w.int(-RULES.questJitterTicks, RULES.questJitterTicks);
  openQuest(w, { kind: KINDS[w.int(0, KINDS.length - 1)]!, ...at, item, life: RULES.questLifeTicks, beast: BEASTS[w.int(0, BEASTS.length - 1)]! });
}

// ───────────── Déroulement ─────────────
/** Dégâts infligés à une bête ou à un coffre. */
export function creditQuest(w: World, target: EntityId, slot: Slot, dmg: number): void {
  if (slot >= 0) for (const q of w.s.quests) if (q.target === target) q.score[slot]! += dmg;
}
/** Repère d'une bête légendaire : elle rôde autour. */
export const lairOf = (w: World, u: Unit): Quest | undefined => w.s.quests.find((q) => q.id === u.home);

const near: Unit[] = [];
/** L'autel compte pour ceux qui l'occupent, tant qu'aucun héros ennemi n'y met les pieds. */
function hold(w: World, q: Quest): Slot {
  const here = new Set<Slot>();
  for (const u of w.near(q.x, q.y, RULES.altarRadius, near)) if (u.hero) here.add(u.owner);
  if (here.size === 0) return NEUTRAL;
  const slots = [...here].sort((a, b) => a - b);
  if (slots.some((a) => !w.ally(a, slots[0]!))) return NEUTRAL;
  let won: Slot = NEUTRAL;
  for (const a of slots) if (++q.score[a]! >= RULES.altarTicks && (won < 0 || q.score[a]! > q.score[won]!)) won = a;
  return won;
}
const best = (q: Quest): Slot => q.score.reduce((b, v, i) => (v > (q.score[b] ?? 0) ? i : b), NEUTRAL);
function wardens(w: World, q: Quest): void {
  const b = w.buildings.get(q.target);
  if (!b) return;
  const stage = Math.min(3, Math.floor(4 - (4 * b.hp) / bMaxHp(b)));
  // `timer` = salves déjà libérées.
  while (b.timer < stage) for (const type of WARDENS[b.timer++]!) {
    const at = w.door(b, w.s.nextId), u = w.addUnit(type, NEUTRAL, at.x, at.y, b.id);
    u.activity = 'wander'; u.expireAt = w.tick + WARDEN_TICKS;
  }
}
/** Le vainqueur emporte l'objet ; `slot` -1 = personne, l'objet pourra revenir. */
function close(w: World, q: Quest, slot: Slot): void {
  w.s.quests = w.s.quests.filter((o) => o !== q);
  const fallen = w.recent().find((e) => e.t === 'unitDied' && e.id === q.target), at = fallen?.t === 'unitDied' ? fallen : q;
  const b = w.buildings.get(q.target), u = w.units.get(q.target);
  if (b) destroyBuilding(w, b, NEUTRAL, 0, true);
  if (u) {
    w.dropUnit(u);
    w.emit({ t: 'unitDied', id: u.id, type: u.type, owner: u.owner, x: u.x, y: u.y, face: u.face, killer: NEUTRAL });
    closeFlagsOn(w, u.id, u.x, u.y, false);
  }
  w.emit({ t: 'questEnded', id: q.id, slot, item: q.item, x: at.x, y: at.y });
  if (q.item) { if (slot >= 0) gainItem(w, slot, q.item, at.x, at.y); else releaseItem(w, q.item); }
  for (const p of w.s.players) if (p.alive && (slot < 0 || !w.ally(p.slot, slot))) w.alert(p.slot, 'questLost', at.x, at.y, q.kind);
}
export function tickQuests(w: World): void {
  for (const q of w.s.quests) {
    let won: Slot = NEUTRAL, over = false;
    if (q.kind === 'altar') { won = hold(w, q); over = won >= 0; }
    else if (w.units.has(q.target) || w.buildings.has(q.target)) { if (q.kind === 'chest') wardens(w, q); }
    else { won = best(q); over = true; }
    if (won >= 0 && !w.player(won).alive) won = NEUTRAL;
    if (over || (q.until > 0 && w.tick >= q.until)) close(w, q, won);
  }
  if (w.s.winner === -1) schedule(w);
}
/** On ne bâtit pas sur l'arène d'un objectif. */
export const onQuestGround = (w: World, x: number, y: number, n: number): boolean => w.s.quests.some((q) => {
  const b = w.buildings.get(q.target), d = b ? BUILDINGS[b.type]!.size / 2 + 2 : 0;
  return b !== undefined && x < bCx(b) + d && x + n > bCx(b) - d && y < bCy(b) + d && y + n > bCy(b) - d;
});
