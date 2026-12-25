/** Petites images face caméra (projectiles, particules, chiffres) : un seul appel de dessin par lot. */
import {
  BufferAttribute, DoubleSide, DynamicDrawUsage, GLSL3, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh,
  NoBlending, NormalBlending, RawShaderMaterial, type IUniform, type Object3D,
} from 'three';
import type { SpriteRef } from '../../assets/library.ts';
import type { SharedUniforms } from '../cutouts.ts';

const STRIDE = 16;
const VERT = /* glsl */ `
precision highp float;
uniform mat4 projectionMatrix, viewMatrix;
uniform vec3 uUp;
in vec2 corner;
in vec4 iPos, iUv, iShape, iColor;
out vec2 vUv;
flat out vec4 vColor;
const vec3 RIGHT = vec3(0.70710678, 0.0, -0.70710678);
void main() {
  vec2 c = corner - 0.5;
  vec2 l = vec2(c.x * iShape.x, -c.y * iShape.y);
  float a = iPos.w, s = sin(a), k = cos(a);
  l = vec2(l.x * k + l.y * s, l.y * k - l.x * s);
  vec3 P = iPos.xyz + RIGHT * l.x + uUp * l.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0);
  // Avance vers la caméra pour passer devant la découpe voisine.
  vec4 z = projectionMatrix * viewMatrix * vec4(P + vec3(0.70710678, 0.0, 0.70710678) * iShape.z, 1.0);
  gl_Position.z = z.z / z.w * gl_Position.w;
  vUv = mix(iUv.xy, iUv.zw, corner);
  vColor = iColor;
}`;
const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uPage;
in vec2 vUv;
flat in vec4 vColor;
out vec4 outColor;
float grain() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); }
void main() {
  vec4 t = texture(uPage, vUv, -0.6);
  float a = clamp((t.a - 0.5) / max(fwidth(t.a), 0.001) + 0.5, 0.0, 1.0);
  if (a < 0.03) discard;
  vec3 c = t.rgb / max(t.a, 0.02) * vColor.rgb;
#ifdef SOLID
  if (vColor.a < 0.999 && grain() > vColor.a) discard;
#ifndef SMOOTH
  if (a < 0.5) discard;
#endif
  outColor = vec4(c, a);
#else
  outColor = vec4(c, a * vColor.a);
#endif
}`;

const corners = new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2);
const quad = new BufferAttribute(new Uint16Array([0, 2, 1, 1, 2, 3]), 1);

export class FxBatch {
  private readonly data: Float32Array;
  private readonly buffer: InstancedInterleavedBuffer;
  private readonly mesh: Mesh<InstancedBufferGeometry, RawShaderMaterial>;
  private readonly range = { start: 0, count: 0 };
  private readonly parent: Object3D;
  private readonly capacity: number;
  private n = 0;

  /** `solid` : découpes opaques testées en profondeur ; sinon par-dessus tout, avec vraie transparence. */
  constructor(parent: Object3D, shared: SharedUniforms & { uUp: IUniform<{ x: number; y: number; z: number }>; uFxPage: IUniform }, order: number, capacity: number, solid: boolean, smoothEdges: boolean) {
    this.parent = parent;
    this.capacity = capacity;
    this.data = new Float32Array(capacity * STRIDE);
    this.buffer = new InstancedInterleavedBuffer(this.data, STRIDE, 1);
    this.buffer.setUsage(DynamicDrawUsage);
    const g = new InstancedBufferGeometry();
    g.setAttribute('corner', corners); g.setIndex(quad);
    (['iPos', 'iUv', 'iShape', 'iColor'] as const).forEach((name, i) => g.setAttribute(name, new InterleavedBufferAttribute(this.buffer, 4, i * 4)));
    g.instanceCount = 0;
    const m = new RawShaderMaterial({
      glslVersion: GLSL3, vertexShader: VERT, fragmentShader: FRAG, side: DoubleSide,
      uniforms: { uUp: shared.uUp, uPage: shared.uFxPage },
      defines: { ...(solid ? { SOLID: 1 } : {}), ...(smoothEdges ? { SMOOTH: 1 } : {}) },
      transparent: true, blending: solid ? NoBlending : NormalBlending, depthTest: solid, depthWrite: solid, alphaToCoverage: solid && smoothEdges,
    });
    this.mesh = new Mesh(g, m);
    this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = order;
    parent.add(this.mesh);
  }
  begin(): void { this.n = 0; }

  /** w, h en tuiles ; rot en radians (sens horaire) ; bias en tuiles vers la caméra. */
  put(ref: SpriteRef, x: number, y: number, height: number, w: number, h: number, rot: number, bias: number, r: number, g: number, b: number, a: number): void {
    if (this.n >= this.capacity) return;
    const d = this.data, o = this.n++ * STRIDE;
    d[o] = x; d[o + 1] = height; d[o + 2] = y; d[o + 3] = rot;
    d[o + 4] = ref.u0; d[o + 5] = ref.v0; d[o + 6] = ref.u1; d[o + 7] = ref.v1;
    d[o + 8] = w; d[o + 9] = h; d[o + 10] = bias; d[o + 11] = 0;
    d[o + 12] = r; d[o + 13] = g; d[o + 14] = b; d[o + 15] = a;
  }
  end(): void {
    this.mesh.geometry.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    if (!this.n) return;
    this.range.start = 0; this.range.count = this.n * STRIDE;
    this.buffer.updateRanges.length = 0;
    this.buffer.updateRanges.push(this.range);
    this.buffer.needsUpdate = true;
  }
  dispose(): void { this.parent.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
