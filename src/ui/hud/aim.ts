/** Visée : où l'ordre tomberait et s'il serait accepté. Mêmes règles que la sim (canPlace, canCastAt), jamais une copie. */
import type { Pick, Tool } from '../../game/contracts.ts';
import type { ISim } from '../../sim/api.ts';
import { BUILDINGS, RULES, SPELLS } from '../../sim/content/index.ts';
import { Terrain, type EntityId, type RejectReason, type Slot } from '../../sim/types.ts';

/** `warn` : clé d'un avertissement ; l'ordre reste permis, mais il risque de décevoir. */
export interface AimResult { x: number; y: number; radius: number; target: EntityId; ok: boolean; reason: RejectReason | null; detail: string; warn: string }
type Point = { x: number; y: number };

/** Coin haut-gauche du bâtiment centré sur le point ; un comptoir s'aimante au gisement libre le plus proche. */
export function snapBuild(sim: ISim, type: string, at: Point): Point {
  const def = BUILDINGS[type];
  const size = def?.size ?? 1;
  const x = Math.round(at.x - size / 2), y = Math.round(at.y - size / 2);
  if (def?.role !== 'post') return { x, y };
  let best: Point | null = null, bestD = 4.5 * 4.5;
  for (const d of sim.map.deposits) {
    const dx = d.x + 1 - at.x, dy = d.y + 1 - at.y;
    const dist = dx * dx + dy * dy;
    if (dist < bestD) { bestD = dist; best = d; }
  }
  return best ? { x: best.x, y: best.y } : { x, y };
}

/**
 * Premier emplacement valable près du point, pour que la visée au doigt ne démarre pas en rouge sur le palais.
 * Un comptoir va au gisement libre et accessible le plus proche, où qu'il soit sur la carte.
 */
export function nearestSpot(sim: ISim, slot: Slot, type: string, at: Point): Point | null {
  const def = BUILDINGS[type];
  if (!def) return null;
  const half = def.size / 2;
  if (def.role === 'post') {
    const free = sim.map.deposits.filter((d) => sim.canPlace(slot, type, d.x, d.y).ok);
    const far = (d: Point): number => (d.x + 1 - at.x) ** 2 + (d.y + 1 - at.y) ** 2;
    const best = free.sort((a, b) => far(a) - far(b) || a.y - b.y || a.x - b.x)[0];
    return best ? { x: best.x + half, y: best.y + half } : null;
  }
  const x0 = Math.round(at.x - half), y0 = Math.round(at.y - half);
  for (let r = 0; r <= 12; r++) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      if (sim.canPlace(slot, type, x0 + dx, y0 + dy).ok) return { x: x0 + dx + half, y: y0 + dy + half };
    }
  }
  return null;
}

/** Les héros voient plus loin que le rayon qui les paie : une prime au bord du connu découvre encore quelque chose. */
const EXPLORE_SIGHT = RULES.exploreRadius + 3;
/** Rien à découvrir autour de ce point : une exploration y serait payée pour rien. */
export function allKnown(sim: ISim, slot: Slot, at: Point): boolean {
  const { w, h } = sim.map, vis = sim.visibility(sim.player(slot).team), R = EXPLORE_SIGHT;
  for (let y = Math.max(0, Math.floor(at.y - R)); y <= Math.min(h - 1, at.y + R); y++) {
    for (let x = Math.max(0, Math.floor(at.x - R)); x <= Math.min(w - 1, at.x + R); x++) {
      if (vis[y * w + x] === 0 && (x + 0.5 - at.x) ** 2 + (y + 0.5 - at.y) ** 2 <= R * R) return false;
    }
  }
  return true;
}
/** Zone inconnue la plus proche du point où l'on peut aller à pied depuis le palais ; null s'il n'en reste pas. */
export function nearestUnknown(sim: ISim, slot: Slot, at: Point): Point | null {
  const { w, h, terrain } = sim.map, vis = sim.visibility(sim.player(slot).team), home = sim.building(sim.player(slot).palace);
  if (!home) return null;
  const seen = new Uint8Array(w * h), queue = [Math.floor(home.y) * w + Math.floor(home.x)];
  seen[queue[0]!] = 1;
  let best: Point | null = null, bestD = Infinity;
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i]!, x = p % w, y = (p - x) / w;
    const d = (x + 0.5 - at.x) ** 2 + (y + 0.5 - at.y) ** 2;
    if (vis[p] === 0 && d < bestD) { bestD = d; best = { x: x + 0.5, y: y + 0.5 }; }
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
      const n = ny * w + nx, t = terrain[n];
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || seen[n] || t === Terrain.Water || t === Terrain.Rock || t === Terrain.Forest) continue;
      seen[n] = 1; queue.push(n);
    }
  }
  return best;
}

const hostile = (sim: ISim, slot: Slot, owner: Slot): boolean => owner < 0 || !sim.isAlly(slot, owner);

/** Entité retenue sous le pointeur pour cet outil, 0 si elle ne convient pas. */
export function targetFor(sim: ISim, slot: Slot, tool: Tool, hit: Pick): EntityId {
  if (hit.k !== 'unit' && hit.k !== 'building') return 0;
  const owner = hit.k === 'unit' ? sim.unit(hit.id)?.owner : sim.building(hit.id)?.owner;
  if (owner === undefined) return 0;
  if (tool.k === 'flag') {
    if (tool.flag === 'explore') return 0;
    return hostile(sim, slot, owner) === (tool.flag === 'attack') ? hit.id : 0;
  }
  if (tool.k === 'spell') {
    const def = SPELLS[tool.spell];
    if (!def || def.aim === 'area' || def.aim === 'none') return 0;
    // « unit » accepte aussi un bâtiment ennemi quand la sim l'autorise : canCastAt tranche.
    if (def.aim === 'building' && hit.k !== 'building') return 0;
    if (def.side === 'any') return hit.id;
    return hostile(sim, slot, owner) === (def.side === 'enemy') ? hit.id : 0;
  }
  return 0;
}

function center(sim: ISim, id: EntityId): Point | null {
  const u = sim.unit(id);
  if (u) return u.inside ? null : { x: u.x, y: u.y };
  const b = sim.building(id);
  if (!b) return null;
  const s = sim.buildingDef(b).size / 2;
  return { x: b.x + s, y: b.y + s };
}

export function evaluateAim(sim: ISim, slot: Slot, tool: Tool, at: Point, wanted: EntityId): AimResult {
  const inMap = at.x >= 0 && at.y >= 0 && at.x < sim.map.w && at.y < sim.map.h;
  const out = (ok: boolean, reason: RejectReason | null, radius: number, p: Point = at, target: EntityId = 0, detail = '', warn = ''): AimResult =>
    ({ x: p.x, y: p.y, radius, target, ok, reason: ok ? null : reason, detail, warn });
  if (tool.k === 'build') {
    const place = sim.canPlace(slot, tool.type, at.x, at.y);
    const buy = place.ok ? sim.canBuild(slot, tool.type) : place;
    return out(buy.ok, buy.ok ? null : buy.reason, 0, at, 0, buy.ok ? '' : buy.detail ?? '');
  }
  if (tool.k === 'ping') return out(inMap, 'placement', 1.5);
  const target = wanted ? center(sim, wanted) : null;
  const p = target ?? at;
  const id = target ? wanted : 0;
  if (tool.k === 'spell') {
    const def = SPELLS[tool.spell];
    const v = sim.canCastAt(slot, tool.spell, p.x, p.y, id);
    return out(v.ok, v.ok ? null : v.reason, Math.max(def?.radius ?? 0, 0.9), p, id, v.ok ? '' : v.detail ?? '');
  }
  if (tool.k === 'flag') {
    const radius = tool.flag === 'explore' ? RULES.exploreRadius : tool.flag === 'defend' ? RULES.defendRadius : 1.4;
    if (!inMap) return out(false, 'placement', radius);
    if (sim.player(slot).gold < tool.gold) return out(false, 'gold', radius, p, id);
    if (sim.state.flags.reduce((n, f) => n + (f.owner === slot ? 1 : 0), 0) >= RULES.flagsPerPlayer) return out(false, 'limit', radius, p, id);
    if (tool.flag === 'attack' && !id) return out(false, 'target', radius);
    return out(true, null, radius, p, id, '', tool.flag === 'explore' && allKnown(sim, slot, p) ? 'hud.aim.known' : '');
  }
  return out(false, 'invalid', 0);
}

const DETAILS: Partial<Record<RejectReason, [prefix: string, known: readonly string[]]>> = {
  placement: ['place', ['bounds', 'deposit', 'terrain', 'occupied', 'spacing', 'range', 'blocked']],
  target: ['target', ['corpses', 'intact', 'unreachable']],
};
/** Clé du texte qui explique un refus : le détail donné par la sim s'il est connu, sinon la raison. */
export function rejectKey(r: { reason: RejectReason | null; detail: string }): string {
  const d = r.reason ? DETAILS[r.reason] : undefined;
  return d?.[1].includes(r.detail) ? `hud.${d[0]}.${r.detail}` : `hud.reject.${r.reason ?? 'invalid'}`;
}
