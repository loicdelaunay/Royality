/** Coffre maudit : l'image est coupée en deux, le couvercle se soulève à mesure qu'on le force et la lumière s'en échappe. */
import type { SpriteRef } from '../../assets/library.ts';
import type { BuildingView } from '../buildings.ts';
import { cardPoint, type Ctx } from '../ctx.ts';
import type { Draw } from '../cutouts.ts';
import { clamp01, damp, lerp, wobble } from '../util.ts';

/** Hauteur de la coupe, en fraction du dessin depuis son sommet : au ras de la gueule. */
const CUT = 0.46;
interface Halves { lid: SpriteRef; box: SpriteRef; /** Hauteur de la coupe au-dessus du sol, et part du dessin prise par le couvercle, en fractions de l'image. */ at: number; share: number }

/** Paliers franchis, 0 à 3 : les gardiens sortent à 75, 50 et 25 % de ses PV. */
export const ajarStage = (hp: number, max: number): number => (hp > max * 0.75 ? 0 : hp > max * 0.5 ? 1 : hp > max * 0.25 ? 2 : 3);

export class Chest {
  private halves: Halves | null = null;
  private from: SpriteRef | null = null;
  private readonly open = new Map<number, number>();
  private readonly p = { x: 0, y: 0, h: 0 };

  private split(c: Ctx, ref: SpriteRef): Halves {
    if (this.halves && this.from === ref) return this.halves;
    const b = c.shapes.bounds(ref), f = b.top + (b.bottom - b.top) * CUT, v = ref.v0 + (ref.v1 - ref.v0) * f, h = 1 - f;
    this.from = ref;
    return (this.halves = {
      lid: { ...ref, v1: v, aspect: ref.aspect / f, ay: 1 }, box: { ...ref, v0: v, aspect: ref.aspect / h, ay: (ref.ay - f) / h },
      at: ref.ay - f, share: f,
    });
  }

  /** `d` porte déjà la pose du bâtiment entier : place, rebond, éclat des coups. */
  draw(c: Ctx, v: BuildingView, d: Draw): void {
    const k = this.split(c, v.ref), stage = ajarStage(v.hp, v.maxHp), was = this.open.get(v.id) ?? stage, now = lerp(was, stage, damp(6, c.dt));
    if (this.open.size > 8 && !this.open.has(v.id)) this.open.clear();
    this.open.set(v.id, now);
    // Il tremble par à-coups, de plus en plus souvent.
    const beat = (c.time * (0.45 + stage * 0.28) + v.id * 0.37) % 1, fit = beat < 0.24 ? Math.sin(c.time * 62) * (0.6 + stage * 0.35) * (1 - beat / 0.24) : 0, bump = v.hit < 0.4 ? wobble(v.hit, 50, 9) : 0;
    const tall = v.tall * d.sy, whole = d.w, roll = d.roll + fit * 0.018, { x, y, bias, lean, flash } = d, sx = d.sx;
    d.roll = roll; d.tall = v.tall * (1 - k.share);
    c.stand.put(k.box);
    const gap = now * 0.15 + (now > 0.05 ? Math.abs(fit) * 0.05 : 0) + Math.abs(bump) * 0.08, tilt = now * 0.055 + fit * 0.03;
    if (now > 0.05) {
      cardPoint(c, x, y, 0, k.at * tall + gap * 0.5, this.p);
      const s = (0.62 + now * 0.27) * (0.94 + 0.06 * Math.sin(c.time * 9)), ref = c.atlas.get('fan');
      c.world.put(ref, this.p.x, this.p.y, this.p.h + s * 0.42, s * 2, s, Math.sin(c.time * 1.3) * 0.08, bias - 0.06, 1, 0.88, 0.5, 1);
      c.world.put(c.atlas.get('dot'), this.p.x, this.p.y, this.p.h, whole * 0.74, gap * 2 + 0.08, 0, bias + 0.03, 1, 0.94, 0.66, 1);
      if (Math.random() < c.dt * (1 + now * 2.5)) { const e = c.parts.e.reset(); e.x = this.p.x; e.y = this.p.y; e.h = this.p.h; e.spread = 0.5; e.speed = 0.5; e.up = 1.7; e.upVar = 0.5; e.gravity = 1.6; e.size = 0.22; e.life = 1; e.floor = false; e.bias = 0.5; c.parts.emit(Math.random() < 0.4 ? 'rune1' : 'sparkle', 1); }
    }
    cardPoint(c, x, y, 0, k.at * tall + gap, this.p);
    d.reset();
    d.x = this.p.x; d.y = this.p.y; d.h = this.p.h; d.bias = bias + 0.08; d.w = whole; d.tall = v.tall * k.share; d.sx = sx; d.sy = clamp01(tall / v.tall); d.lean = lean; d.roll = roll - tilt; d.flash = flash;
    c.stand.put(k.lid);
  }
}
