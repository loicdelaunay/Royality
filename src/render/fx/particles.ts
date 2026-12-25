/** Bouts de papier animés. Tout vit dans des tableaux fixes ; quand c'est plein, les nouveaux sont ignorés. */
import type { FxAtlas } from './atlas.ts';
import type { FxName } from './art.ts';
import type { SpriteRef } from '../../assets/library.ts';
import type { FxBatch } from './batch.ts';
import { TAU } from '../util.ts';

/** Réglages d'une émission. `reset` rend les valeurs par défaut ; l'appelant ne change que l'utile. */
export class Emit {
  x = 0; y = 0; h = 0;
  spread = 0;                    // dispersion de départ au sol
  speed = 0;                     // vitesse horizontale, direction au hasard
  dirX = 0; dirY = 0;            // vitesse horizontale imposée
  up = 0; upVar = 0;             // vitesse verticale
  gravity = 0; drag = 0;
  size = 0.3; sizeVar = 0.3; grow = 1; // taille finale = taille × grow
  life = 0.8; lifeVar = 0.3;
  spin = 0;
  rot = 0; rotVar = TAU;
  r = 1; g = 1; b = 1;
  flutter = 0;                   // balancement de confetti
  delay = 0; delayVar = 0;
  over = false;                  // par-dessus tout
  bias = 0.3;
  floor = true;                  // se pose au sol
  reset(): this {
    this.x = this.y = this.h = this.spread = this.speed = this.dirX = this.dirY = this.up = this.upVar = this.gravity = this.drag = this.spin = this.rot = this.flutter = this.delay = this.delayVar = 0;
    this.size = this.sizeVar = this.lifeVar = this.bias = 0.3; this.life = 0.8; this.grow = this.r = this.g = this.b = 1; this.rotVar = TAU;
    this.over = false; this.floor = true;
    return this;
  }
}

const F = 20;
export class Particles {
  readonly e = new Emit();
  /** 0..1 : réduit le nombre de bouts émis sur les petites machines. */
  density = 1;
  /** Grossissement quand la caméra s'éloigne, pour que les effets restent lisibles. */
  scale = 1;
  private readonly d: Float32Array;
  private readonly ref: (SpriteRef | null)[];
  private readonly over: Uint8Array;
  private readonly cap: number;
  private readonly atlas: FxAtlas;
  private n = 0;

  constructor(atlas: FxAtlas, capacity: number) {
    this.atlas = atlas;
    this.cap = capacity;
    this.d = new Float32Array(capacity * F);
    this.ref = new Array<SpriteRef | null>(capacity).fill(null);
    this.over = new Uint8Array(capacity);
  }
  get count(): number { return this.n; }

  emit(name: FxName, count: number): void { this.emitRef(this.atlas.get(name), count); }
  emitRef(ref: SpriteRef, count: number): void {
    const e = this.e, d = this.d;
    let k = count * (count > 1 ? this.density : 1);
    k = Math.floor(k) + (Math.random() < k % 1 ? 1 : 0);
    for (; k > 0 && this.n < this.cap; k--) {
      const i = this.n++, o = i * F;
      const a = Math.random() * TAU, sp = Math.sqrt(Math.random()) * e.spread, v = e.speed * (0.45 + Math.random() * 0.75), va = e.spread > 0 && e.speed > 0 ? a : Math.random() * TAU;
      d[o] = e.x + Math.cos(a) * sp; d[o + 1] = e.y + Math.sin(a) * sp; d[o + 2] = e.h;
      d[o + 3] = e.dirX + Math.cos(va) * v; d[o + 4] = e.dirY + Math.sin(va) * v; d[o + 5] = e.up + (Math.random() - 0.5) * 2 * e.upVar;
      d[o + 6] = e.gravity; d[o + 7] = e.drag;
      const s = e.size * this.scale * (1 + (Math.random() - 0.5) * 2 * e.sizeVar);
      d[o + 8] = s; d[o + 9] = s * e.grow;
      d[o + 10] = -(e.delay + Math.random() * e.delayVar);
      d[o + 11] = e.life * (1 + (Math.random() - 0.5) * 2 * e.lifeVar);
      d[o + 12] = e.rot + (Math.random() - 0.5) * e.rotVar; d[o + 13] = e.spin * (Math.random() - 0.5) * 2;
      d[o + 14] = e.r; d[o + 15] = e.g; d[o + 16] = e.b;
      d[o + 17] = e.flutter * (0.6 + Math.random() * 0.8); d[o + 18] = e.bias; d[o + 19] = e.floor ? 1 : 0;
      this.ref[i] = ref; this.over[i] = e.over ? 1 : 0;
    }
  }

  update(dt: number, world: FxBatch, over: FxBatch): void {
    const d = this.d;
    for (let i = 0; i < this.n; i++) {
      const o = i * F;
      const age = d[o + 10]! + dt;
      d[o + 10] = age;
      if (age < 0) continue;
      const life = d[o + 11]!;
      if (age >= life) { this.kill(i--); continue; }
      const drag = Math.max(0, 1 - d[o + 7]! * dt);
      let vh = d[o + 5]!;
      vh = (vh - d[o + 6]! * dt) * (d[o + 7]! > 0 ? drag : 1);
      d[o + 3] = d[o + 3]! * drag; d[o + 4] = d[o + 4]! * drag;
      const fl = d[o + 17]!;
      if (fl > 0 && vh < 0) vh = Math.max(vh, -1.1);
      let h = d[o + 2]! + vh * dt;
      if (h < 0.03 && d[o + 19]!) { h = 0.03; d[o + 3] = d[o + 3]! * 0.3; d[o + 4] = d[o + 4]! * 0.3; d[o + 13] = 0; vh = d[o + 6]! > 6 && vh < -1.5 ? -vh * 0.35 : 0; }
      d[o + 5] = vh; d[o + 2] = h;
      d[o] = d[o]! + d[o + 3]! * dt; d[o + 1] = d[o + 1]! + d[o + 4]! * dt;
      d[o + 12] = d[o + 12]! + d[o + 13]! * dt;
      // Le papier ne devient pas transparent : il grandit vite, puis se ratatine.
      const t = age / life, grow = d[o + 8]! + (d[o + 9]! - d[o + 8]!) * t;
      const s = grow * Math.min(1, age * 14 + 0.25) * (t > 0.75 ? (1 - t) * 4 : 1);
      const w = fl > 0 ? s * Math.cos(age * fl * 9 + i) : s;
      const x = d[o]! + (fl > 0 ? Math.sin(age * fl * 4 + i) * 0.06 : 0);
      (this.over[i] ? over : world).put(this.ref[i]!, x, d[o + 1]!, h, w * this.ref[i]!.aspect, s, d[o + 12]!, d[o + 18]!, d[o + 14]!, d[o + 15]!, d[o + 16]!, 1);
    }
  }
  clear(): void { this.n = 0; }
  private kill(i: number): void {
    const l = --this.n;
    if (i !== l) {
      this.d.copyWithin(i * F, l * F, l * F + F);
      this.ref[i] = this.ref[l]!; this.over[i] = this.over[l]!;
    }
    this.ref[l] = null;
  }
}
