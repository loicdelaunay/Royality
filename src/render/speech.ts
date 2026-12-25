/** Bulles de répliques et étiquettes de noms. */
import { has, lang, t, tn } from '../i18n/index.ts';
import type { EntityId, SpeechKind } from '../sim/types.ts';
import { cardPoint, isMine, type Ctx } from './ctx.ts';
import type { Buildings } from './buildings.ts';
import type { Units, UnitView } from './units.ts';
import { TOP } from './labels.ts';
import { clamp, clamp01, easeOutBack } from './util.ts';

/** `sx`, `sy` : pointe de la bulle à l'écran, en pixels, une fois ramenée dans le cadre. */
interface Bubble { id: EntityId; key: string; text: string; weight: number; t: number; life: number; sx: number; sy: number }
interface Tag { id: EntityId; lang: string; kind: string; key: string; text: string; sub: string }
const newTag = (): Tag => ({ id: 0, lang: '', kind: '', key: '', text: '', sub: '' });
/** Bulles en même temps ; une mêlée doit rester lisible. */
const MAX = 4, MAX_FIGHT = 2;
/** Place d'une bulle autour de sa pointe, en pixels : deux bulles plus proches se couvriraient. */
const APART_X = 225, APART_Y = 96;
/** Durée d'escamotage, en secondes. */
const FOLD = 0.125;
interface Spot { sx: number; sy: number }
const crowds = (a: Spot, b: Spot): boolean => Math.abs(a.sx - b.sx) < APART_X && Math.abs(a.sy - b.sy) < APART_Y;
const alive = (b: Bubble): boolean => b.life - b.t > FOLD;
const fold = (b: Bubble): void => { b.t = Math.max(b.t, b.life - FOLD); };
/** Les répliques qui comptent passent devant les banalités. */
const WEIGHT: Record<SpeechKind, number> = {
  recruited: 3, flagAccept: 3, flagRefuse: 4, resurrected: 4, levelUp: 3, item: 4, flee: 2, raid: 2, defend: 2, kill: 1, shop: 1, rest: 1, explore: 1, idle: 0,
};

export class Speech {
  private readonly list: Bubble[] = [];
  private seq = 0;
  private quiet = 0;
  /** Secondes restantes de combat à l'écran. */
  private fighting = 0;
  /** Le joueur a coupé les bulles des héros. */
  muted = false;
  private readonly p = { x: 0, y: 0, h: 0 };
  private readonly s = { x: 0, y: 0 };

  /** Un coup vient d'être porté à l'écran. */
  fight(): void { this.fighting = 3; }

  say(c: Ctx, units: Units, id: EntityId, kind: SpeechKind, n: number): void {
    if (this.muted) return;
    const v = units.views.get(id), u = c.sim.unit(id);
    if (!v || !u || !v.onScreen || v.vis < 0.5) return;
    const mine = isMine(c, u.owner), w = WEIGHT[kind] + (mine ? 1 : -1);
    // Dosage : une banalité attend un moment calme, et personne ne parle deux fois de suite.
    if (this.talking(id) || (w < 3 && this.quiet > 0) || (!mine && w < 2)) return;
    const own = `speech.${v.def.race ?? 'any'}.${kind}`, key = has(own) ? own : `speech.any.${kind}`;
    if (!has(key)) return;
    const text = tn(key, n);
    const b: Bubble = { id, key: `s${this.seq++}`, text, weight: w, t: 0, life: Math.min(5.2, 1.9 + text.length * 0.048), sx: 0, sy: 0 };
    this.place(c, v, b);
    if (!this.makeRoom(b)) return;
    this.quiet = 2.6;
    this.list.push(b);
  }
  /** Pointe de la bulle : au sol dans `p`, à l'écran dans la bulle. Près du bord, plusieurs têtes partagent la même place. */
  private place(c: Ctx, v: UnitView, b: Bubble): void {
    cardPoint(c, v.x, v.y, 0, v.top * c.unitScale, this.p);
    const at = c.cam.groundToScreen(this.p.x, this.p.y, this.p.h + v.hover, this.s);
    b.sx = clamp(at.x, APART_X / 2, c.cam.width - APART_X / 2); b.sy = Math.max(at.y, TOP + APART_Y);
  }
  /** Une bulle ne couvre jamais sa voisine et ne répète pas ce qu'on lit déjà ; seule une réplique plus importante prend la place. */
  private makeRoom(b: Bubble): boolean {
    const live = this.list.filter(alive), near = live.filter((o) => crowds(o, b));
    if (live.some((o) => o.text === b.text) || near.some((o) => o.weight >= b.weight)) return false;
    if (live.length - near.length >= (this.fighting > 0 ? MAX_FIGHT : MAX)) return false;
    near.forEach(fold);
    return true;
  }

  draw(c: Ctx, units: Units, buildings: Buildings): void {
    this.quiet -= c.dt; this.fighting -= c.dt;
    if (this.muted) this.list.length = 0;
    for (let i = 0; i < this.list.length; i++) {
      const b = this.list[i]!, v = units.views.get(b.id);
      b.t += c.dt;
      if (b.t > b.life || !v) { this.list.splice(i--, 1); continue; }
      if (!v.onScreen) continue;
      this.place(c, v, b);
      // Deux bavards se sont rejoints : la réplique la plus ancienne reste.
      for (let j = 0; j < i; j++) if (alive(b) && alive(this.list[j]!) && crowds(this.list[j]!, b)) fold(b);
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
