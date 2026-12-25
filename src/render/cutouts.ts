/**
 * Découpes de papier debout, instanciées : un appel de dessin par page d'atlas (plus un pour les ombres projetées).
 * On remplit `d` puis on appelle `put` : rien n'est alloué pendant une image.
 */
import {
  AlwaysStencilFunc, BufferAttribute, DynamicDrawUsage, EqualStencilFunc, GLSL3, GreaterDepth, InstancedBufferGeometry, InstancedInterleavedBuffer,
  InterleavedBufferAttribute, KeepStencilOp, LessEqualDepth, Mesh, NoBlending, NormalBlending, NotEqualStencilFunc, RawShaderMaterial,
  ReplaceStencilOp, type IUniform, type Object3D, type StencilFunc, type StencilOp, type Texture,
} from 'three';
import type { SpriteRef } from '../assets/library.ts';
import { ORDER } from './order.ts';
import { CUTOUT_FRAG, CUTOUT_VERT } from './cutoutGlsl.ts';

export const STRIDE = 24;

/** Champs d'une instance. `reset` avant chaque usage. */
export class Draw {
  x = 0; y = 0; h = 0;            // point d'ancrage (sol) et hauteur
  bias = 0;                       // avance vers la caméra pour le tri, en tuiles
  w = 1; tall = 1;                // taille monde, avant étirement
  mirror = false;
  roll = 0;                       // bascule dans le plan de la carte
  lean = 0;                       // 0 = debout, π/2 = couchée vers le fond, négatif = vers l'avant
  sx = 1; sy = 1;
  r = 1; g = 1; b = 1;            // couleur du royaume
  flash = 0;                      // -1..1 : négatif = teinte rouge, positif = blanc
  /** 0..1 : le papier se consume. Négatif : chantier, -avancement (au-dessus, simple croquis). */
  dissolve = 0;
  /** 0 = suit le brouillard, 1 = se déplie quand la zone est découverte, 2 = ignore le brouillard. */
  fog = 0;
  /** Balancement au vent. Négatif : jamais visible à travers ce qui cache. */
  sway = 0;
  opacity = 1;
  reset(): this {
    this.x = this.y = this.h = this.bias = this.roll = this.lean = this.flash = this.dissolve = this.fog = this.sway = 0;
    this.w = this.tall = this.sx = this.sy = this.r = this.g = this.b = this.opacity = 1;
    this.mirror = false;
    return this;
  }
}

export interface SharedUniforms {
  uTime: IUniform<number>;
  uFog: IUniform<Texture>;
  uNoise: IUniform<Texture>;
  uMapSize: IUniform<{ x: number; y: number }>;
  uStretch: IUniform<number>;
  /** Points à dégager : x, y, demi-largeur, actif. */
  uFocus: IUniform<Float32Array>;
}
export const FOCUS_MAX = 6;

const corners = new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2);
const quadIndex = new BufferAttribute(new Uint16Array([0, 2, 1, 1, 2, 3]), 1);

interface Page {
  buffer: InstancedInterleavedBuffer;
  data: Float32Array;
  geo: InstancedBufferGeometry;
  meshes: Mesh[];
  count: number;
  range: { start: number; count: number };
}

export interface LayerOptions {
  order: number;
  shadows: boolean;
  /** Silhouette visible à travers ce qui la cache (unités derrière un bâtiment ou un arbre). */
  behind: boolean;
  /** Marque laissée au pochoir : 2 = cache les unités, 0 = non. */
  stencil: number;
  capacity: number;
  focus: boolean;
}

export class CutoutLayer {
  readonly d = new Draw();
  private readonly pages: Page[] = [];
  private readonly materials: RawShaderMaterial[] = [];
  private readonly parent: Object3D;

  constructor(parent: Object3D, textures: readonly Texture[], shared: SharedUniforms, opts: LayerOptions, smoothEdges: boolean, fine: boolean) {
    this.parent = parent;
    for (const tex of textures) {
      const uniforms = { ...shared, uPage: { value: tex } };
      const base = { glslVersion: GLSL3, vertexShader: CUTOUT_VERT, fragmentShader: CUTOUT_FRAG, uniforms, transparent: true } as const;
      const defs: Record<string, number> = { ...(fine ? { THICK: 1 } : {}), ...(smoothEdges ? { SMOOTH: 1 } : {}), ...(opts.focus ? { FOCUS: 1 } : {}) };
      const body = new RawShaderMaterial({
        ...base, defines: defs, blending: NoBlending, depthTest: true, depthWrite: true, depthFunc: LessEqualDepth, alphaToCoverage: smoothEdges,
      });
      stencil(body, opts.stencil, AlwaysStencilFunc, ReplaceStencilOp);
      const mats: [RawShaderMaterial, number][] = [[body, opts.order]];
      if (opts.shadows) {
        const s = new RawShaderMaterial({ ...base, defines: { ...(opts.focus ? { FOCUS: 1 } : {}), SHADOW: 1 }, blending: NormalBlending, depthTest: false, depthWrite: false });
        // Le pochoir empêche deux ombres superposées de s'additionner.
        stencil(s, 1, NotEqualStencilFunc, ReplaceStencilOp);
        mats.push([s, ORDER.shadows]);
      }
      if (opts.behind) {
        const g = new RawShaderMaterial({ ...base, defines: { GHOST: 1 }, blending: NormalBlending, depthTest: true, depthWrite: false, depthFunc: GreaterDepth });
        stencil(g, 2, EqualStencilFunc, KeepStencilOp);
        mats.push([g, ORDER.behind]);
      }
      const page = this.allocate(opts.capacity);
      for (const [m, order] of mats) {
        const mesh = new Mesh(page.geo, m);
        mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = order;
        parent.add(mesh); page.meshes.push(mesh); this.materials.push(m);
      }
      this.pages.push(page);
    }
  }

  begin(): void { for (const p of this.pages) p.count = 0; }

  put(ref: SpriteRef): void {
    const p = this.pages[ref.page]!, d = this.d;
    if ((p.count + 1) * STRIDE > p.data.length) this.grow(p);
    const a = p.data, o = p.count++ * STRIDE;
    a[o] = d.x; a[o + 1] = d.h; a[o + 2] = d.y; a[o + 3] = d.bias;
    a[o + 4] = ref.u0; a[o + 5] = ref.v0; a[o + 6] = ref.u1; a[o + 7] = ref.v1;
    a[o + 8] = d.mirror ? -d.w : d.w; a[o + 9] = d.tall; a[o + 10] = ref.ax; a[o + 11] = ref.ay;
    a[o + 12] = d.roll; a[o + 13] = d.lean; a[o + 14] = d.sx; a[o + 15] = d.sy;
    a[o + 16] = d.r; a[o + 17] = d.g; a[o + 18] = d.b; a[o + 19] = d.flash;
    a[o + 20] = d.dissolve; a[o + 21] = d.fog; a[o + 22] = d.sway; a[o + 23] = d.opacity;
  }

  /** Copie une instance déjà encodée (décor statique). */
  putRaw(page: number, src: Float32Array, from: number): void {
    const p = this.pages[page]!;
    if ((p.count + 1) * STRIDE > p.data.length) this.grow(p);
    const a = p.data, o = p.count++ * STRIDE;
    for (let i = 0; i < STRIDE; i++) a[o + i] = src[from + i]!;
  }

  end(): void {
    for (const p of this.pages) {
      p.geo.instanceCount = p.count;
      for (const m of p.meshes) m.visible = p.count > 0;
      if (p.count === 0) continue;
      p.range.start = 0; p.range.count = p.count * STRIDE;
      p.buffer.updateRanges.length = 0;
      p.buffer.updateRanges.push(p.range);
      p.buffer.needsUpdate = true;
    }
  }
  get instances(): number { let n = 0; for (const p of this.pages) n += p.count; return n; }

  dispose(): void {
    for (const p of this.pages) { for (const m of p.meshes) this.parent.remove(m); p.geo.dispose(); }
    for (const m of this.materials) m.dispose();
    this.pages.length = this.materials.length = 0;
  }

  private allocate(capacity: number): Page {
    const data = new Float32Array(capacity * STRIDE);
    const buffer = new InstancedInterleavedBuffer(data, STRIDE, 1);
    buffer.setUsage(DynamicDrawUsage);
    return { buffer, data, geo: geometry(buffer), meshes: [], count: 0, range: { start: 0, count: 0 } };
  }
  private grow(p: Page): void {
    const data = new Float32Array(p.data.length * 2);
    data.set(p.data);
    const buffer = new InstancedInterleavedBuffer(data, STRIDE, 1);
    buffer.setUsage(DynamicDrawUsage);
    const geo = geometry(buffer);
    for (const m of p.meshes) m.geometry = geo;
    p.geo.dispose();
    p.data = data; p.buffer = buffer; p.geo = geo;
  }
}

function geometry(buffer: InstancedInterleavedBuffer): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry();
  g.setAttribute('corner', corners);
  g.setIndex(quadIndex);
  (['iPos', 'iUv', 'iGeo', 'iMove', 'iTint', 'iFx'] as const).forEach((name, i) => g.setAttribute(name, new InterleavedBufferAttribute(buffer, 4, i * 4)));
  g.instanceCount = 0;
  return g;
}

function stencil(m: RawShaderMaterial, ref: number, func: StencilFunc, pass: StencilOp): void {
  m.stencilWrite = true;
  m.stencilRef = ref; m.stencilFunc = func; m.stencilFuncMask = 0xff;
  m.stencilZPass = pass; m.stencilZFail = KeepStencilOp; m.stencilFail = KeepStencilOp;
}
