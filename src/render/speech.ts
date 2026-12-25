/** Bulles de répliques et étiquettes de noms. */
import { has, lang, t, tn } from '../i18n/index.ts';
import type { EntityId, SpeechKind } from '../sim/types.ts';
import { cardPoint, isMine, type Ctx } from './ctx.ts';
import type { Buildings } from './buildings.ts';
import type { Units } from './units.ts';
import { clamp01, easeOutBack } from './util.ts';

interface Bubble { id: EntityId; key: string; text: string; t: number; life: number }
interface Tag { id: EntityId; lang: string; kind: string; key: string; text: string; sub: string }
const newTag = (): Tag => ({ id: 0, lang: '', kind: '', key: '', text: '', sub: '' });
const MAX = 5;
/** Les répliques qui comptent passent devant les banalités. */
const WEIGHT: Record<SpeechKind, number> = {
  recruited: 3, flagAccept: 3, flagRefuse: 4, resurrected: 4, levelUp: 3, flee: 2, raid: 2, defend: 2, kill: 1, shop: 1, rest: 1, explore: 1, idle: 0,
};

export class Speech {
  private readonly list: Bubble[] = [];
  private seq = 0;
  private quiet = 0;
  /** Le joueur a coupé les bulles des héros. */
  muted = false;
  private readonly p = { x: 0, y: 0, h: 0 };

  say(c: Ctx, units: Units, id: EntityId, kind: SpeechKind, n: number): void {
    if (this.muted) return;
    const v = units.views.get(id), u = c.sim.unit(id);
    if (!v || !u || !v.onScreen || v.vis < 0.5) return;
    const mine = isMine(c, u.owner), w = WEIGHT[kind] + (mine ? 1 : -1);
    // Dosage : une banalité attend un moment calme, et personne ne parle deux fois de suite.
    if (this.talking(id) || this.list.length >= MAX || (w < 3 && this.quiet > 0) || (!mine && w < 2)) return;
    const own = `speech.${v.def.race ?? 'any'}.${kind}`, key = has(own) ? own : `speech.any.${kind}`;
    if (!has(key)) return;
    const text = tn(key, n);
    this.quiet = 2.6;
    this.list.push({ id, key: `s${this.seq++}`, text, t: 0, life: Math.min(5.2, 1.9 + text.length * 0.048) });
  }

  draw(c: Ctx, units: Units, buildings: Buildings): void {
    this.quiet -= c.dt;
    if (this.muted) this.list.length = 0;
    for (let i = 0; i < this.list.length; i++) {
      const b = this.list[i]!, v = units.views.get(b.id);
      b.t += c.dt;
      if (b.t > b.life || !v) { this.list.splice(i--, 1); continue; }
      if (!v.onScreen) continue;
      cardPoint(c, v.x, v.y, 0, v.top * c.unitScale, this.p);
      const k = easeOutBack(clamp01(b.t / 0.2)) * clamp01((b.life - b.t) * 8);
      c.labels.put('say', b.key, b.text, '', c.cam, this.p.x, this.p.y, this.p.h + v.hover, -22, Math.round(k * 50) / 50);
    }
    if (c.hover !== c.selection) this.name(c, units, buildings, c.hover, 1);
    this.name(c, units, buildings, c.selection, 0);
  }

  private talking(id: EntityId): boolean {
    for (const b of this.list) if (b.id === id) return true;
    return false;
  }
  /** Textes de l'étiquette, traduits une seule fois tant que ni l'entité ni la langue ne changent. */
  private readonly tags: [Tag, Tag] = [newTag(), newTag()];
  private tag(i: 0 | 1, id: EntityId, kind: string, hero: string): Tag {
    const g = this.tags[i], now = lang.peek();
    if (g.id !== id || g.lang !== now || g.kind !== kind) { g.id = id; g.lang = now; g.kind = kind; g.key = `${kind}${id}${now}`; const name = t(`${kind}.name`); g.text = hero || name; g.sub = hero ? name : ''; }
    return g;
  }

  private name(c: Ctx, units: Units, buildings: Buildings, id: EntityId, i: 0 | 1): void {
    if (!id || this.talking(id)) return;
    const v = units.views.get(id);
    if (v) {
      const u = c.sim.unit(id);
      if (!v.onScreen || !u || v.vis < 0.5) return;
      const g = this.tag(i, id, v.label, u.hero ? u.hero.name : '');
      cardPoint(c, v.x, v.y, 0, v.top * c.unitScale, this.p);
      c.labels.put('name', g.key, g.text, g.sub, c.cam, this.p.x, this.p.y, this.p.h + v.hover, -18, 1);
      return;
    }
    const b = buildings.views.get(id);
    if (!b || !b.onScreen) return;
    const g = this.tag(i, id, b.label, '');
    cardPoint(c, b.ax, b.ay, 0, b.top, this.p);
    c.labels.put('name', g.key, g.text, '', c.cam, this.p.x, this.p.y, this.p.h, -22, 1);
  }
  clear(): void { this.list.length = 0; }
}
