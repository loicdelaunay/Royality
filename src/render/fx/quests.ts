/** Objectifs disputés : cercle d'occupation de l'autel, prix qui flotte, part de chaque royaume sur une bête ou un coffre. */
import { RULES } from '../../sim/content/index.ts';
import type { ItemId, Quest, QuestKind, Slot } from '../../sim/types.ts';
import { RIGHT } from '../camera.ts';
import { colorOf, type Ctx } from '../ctx.ts';
import { clamp01, easeOutBack, TAU, type RGB } from '../util.ts';
import { BAR } from './bars.ts';
import { DECAL } from './decals.ts';
import type { Effects } from './effects.ts';
import { putItem } from './itemCard.ts';
import { burst } from './kit.ts';
import { shaft } from './legendFx.ts';
import { GOLD_COLOR } from './numbers.ts';
import { iconSize } from './relics.ts';

const GOLD: RGB = [0.88, 0.67, 0.2], WAR: RGB = [0.78, 0.25, 0.18], REST: RGB = [0.93, 0.87, 0.72];
/** Les jauges partent du haut de l'écran et tournent dans le sens des aiguilles d'une montre. */
const NOON = Math.PI / 4;

/** Qui se tient sur l'autel : un royaume, personne (-1), ou plusieurs camps à la fois. */
export function holder(c: Ctx, x: number, y: number): { slot: Slot; contested: boolean } {
  let slot = -1, contested = false;
  const r = RULES.altarRadius;
  for (const u of c.sim.state.units) {
    if (!u.hero || u.inside > 0 || u.hp <= 0) continue;
    const dx = u.x - x, dy = u.y - y;
    if (dx * dx + dy * dy > r * r) continue;
    if (slot < 0) slot = u.owner; else if (u.owner !== slot && !c.sim.isAlly(u.owner, slot)) contested = true;
  }
  return { slot, contested };
}

export class Quests {
  draw(c: Ctx, _fx: Effects): void {
    for (const q of c.sim.state.quests) {
      const born = clamp01((c.now - q.bornAt) / 8);
      if (q.kind === 'altar') { if (c.cam.sees(q.x, q.y, RULES.altarRadius, 7)) this.altar(c, q, born); }
      else if (q.kind === 'chest' && c.cam.sees(q.x, q.y, 2, 7)) this.prize(c, q.item, q.x, q.y, 3 + 0.2 * Math.sin(c.time * 1.7), born);
      // Le repaire d'une bête reste marqué quand elle s'éloigne ou se cache dans le brouillard.
      if (q.kind === 'beast' && c.cam.sees(q.x, q.y, 2, 7)) {
        c.decals.put(DECAL.dashes, q.x, q.y, 1.5 * born, 1.5 * born, 0, 0.09, c.time * 0.1, GOLD[0], GOLD[1], GOLD[2], 1);
        if (!c.sim.unit(q.target) || !(c.reveal || c.fog.visible(q.x, q.y))) this.prize(c, q.item, q.x, q.y, 1.5, born);
      }
    }
  }
  /** Ce qu'il y a à gagner, sous un rai de lumière visible de loin. */
  private prize(c: Ctx, item: ItemId, x: number, y: number, h: number, k: number): void {
    if (!item) return;
    const s = iconSize(c, x, y, 0.95, 38) * easeOutBack(k);
    shaft(c, x, y, h, 5.5, s * 1.1, 0.4 * k);
    c.world.put(c.atlas.get('sunburst'), x, y, h, s * 1.65, s * 1.65, c.time * 0.4, 0.8, 1, 1, 1, 1);
    putItem(c, c.stand, item, x, y, h, { size: s * 1.2, turn: Math.sin(c.time * 0.9) * 0.8, bias: 1.2 });
  }

  private altar(c: Ctx, q: Quest, born: number): void {
    const { x, y } = q, R = RULES.altarRadius * easeOutBack(born, 1.1), { slot, contested } = holder(c, x, y), mine = slot >= 0 && !contested, col = contested ? WAR : mine ? colorOf(c, slot) : REST;
    const beat = 0.5 + 0.5 * Math.sin(c.time * (contested ? 9 : 3));
    c.decals.put(DECAL.area, x, y, R, R, 0, 0.3, 0, col[0], col[1], col[2], (contested ? 0.5 + 0.25 * beat : mine ? 0.6 : 0.5) * born);
    if (contested) c.decals.put(DECAL.dashes, x, y, R + 0.12, R + 0.12, 0, 0.13, c.time * 0.5, WAR[0], WAR[1], WAR[2], 1);
    else c.decals.put(DECAL.ring, x, y, R + 0.1, R + 0.1, 0, 0.1, 1, GOLD[0], GOLD[1], GOLD[2], 1);
    // Une jauge par royaume, du plus avancé (dehors) au moins avancé.
    const rows = q.score.map((v, i) => ({ v, i })).filter((e) => e.v > 0).sort((a, b) => b.v - a.v || a.i - b.i);
    rows.forEach((e, row) => {
      const r = R - 0.24 - row * 0.3, k = clamp01(e.v / RULES.altarTicks), t = colorOf(c, e.i);
      if (r < 0.7) return;
      c.decals.put(DECAL.ring, x, y, r, r, NOON, 0.06, 1, 0.86, 0.79, 0.64, 0.5); c.decals.put(DECAL.ring, x, y, r, r, NOON, 0.12, k, t[0], t[1], t[2], 1);
      // Un jeton marche en tête de jauge.
      const a = -0.75 * Math.PI + k * TAU, live = mine && e.i === slot ? 0.05 * beat : 0;
      c.decals.put(DECAL.pawn, x + Math.cos(a) * (r - 0.2), y + Math.sin(a) * (r - 0.2), 0.27 + live, 0.27 + live, 0, 0, 0, t[0], t[1], t[2], 1);
    });
    const h = 2.35 + 0.12 * Math.sin(c.time * 1.7);
    if (contested) { const s = iconSize(c, x, y, 1.15, 44) * (1 + 0.12 * beat); c.over.put(c.atlas.get('crossedSwords'), x, y, h + 1.15, s, s, Math.sin(c.time * 11) * 0.12, 0, 1, 1, 1, 1); }
    if (q.item) this.prize(c, q.item, x, y, h, born);
    else shaft(c, x, y, 1.1, 5, 1.2, 0.4 * born);
    if (mine && Math.random() < c.dt * 7) { const e = c.parts.e.reset(), a = Math.random() * TAU; e.x = x + Math.cos(a) * R * 0.9; e.y = y + Math.sin(a) * R * 0.9; e.h = 0.1; e.up = 1.1; e.size = 0.2; e.life = 0.9; e.floor = false; e.r = 0.5 + col[0] * 0.5; e.g = 0.5 + col[1] * 0.5; e.b = 0.5 + col[2] * 0.5; c.parts.emit('dot', 1); }
  }

  // ───────────── Événements ─────────────
  started(c: Ctx, fx: Effects, kind: QuestKind, x: number, y: number): void {
    fx.shock(c, x, y, 4, GOLD_COLOR, 0.9); fx.rays(x, y, 3, 16, 1.8, GOLD_COLOR);
    fx.play(1.8, (k, t) => shaft(k, x, y, 0, 9, 2.6 * easeOutBack(clamp01(t / 0.25)), 0.4 * clamp01((1.8 - t) * 2)));
    if (kind !== 'beast') burst(c, fx, 'puffWhite', x, y, 1.6, 12, 0.6, 1, 0, 1.1);
  }
  ended(c: Ctx, fx: Effects, slot: Slot, x: number, y: number): void {
    if (slot < 0) { burst(c, fx, 'puff', x, y, 1.2, 14, 0.6, 1, 0, 1.2); fx.word(c, 'poof', x, y, 1.8, 1.1, true); return; }
    const col = colorOf(c, slot);
    fx.shock(c, x, y, 5, col, 0.9); fx.shock(c, x, y, 3, GOLD_COLOR, 0.6); fx.confetti(c, x, y, 1.2, 40, 1.7);
  }
}

/** Sous la barre d'une bête ou d'un coffre : la part de chaque royaume, en couleurs. Le plus long bout gagnera. `dy` en px. */
export function shares(c: Ctx, target: number, x: number, y: number, h: number, dy: number, w: number): void {
  const q = c.sim.state.quests.find((o) => o.target === target);
  if (!q || q.kind === 'altar') return;
  let sum = 0;
  for (const v of q.score) sum += v;
  if (sum <= 0) return;
  const px = c.cam.worldPerPxAt(x, y);
  let at = -w / 2;
  q.score.forEach((v, i) => {
    if (v <= 0) return;
    const len = (v / sum) * w, o = (at + len / 2) * px, t = colorOf(c, i);
    c.bars.put(x + RIGHT.x * o, y + RIGHT.y * o, h, dy, Math.max(3, len - 1.5), 5, 1, BAR.chip, t[0], t[1], t[2], 0);
    at += len;
  });
}
