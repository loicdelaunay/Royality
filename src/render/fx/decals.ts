/** Papiers et traits d'encre posés à plat sur le sol : anneaux, zones, emprises, fissures. Dessinés dans l'ordre des appels. */
import {
  BufferAttribute, DoubleSide, DynamicDrawUsage, GLSL3, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh,
  NormalBlending, RawShaderMaterial, type IUniform, type Object3D,
} from 'three';
import type { SpriteRef } from '../../assets/library.ts';
import type { SharedUniforms } from '../cutouts.ts';
import { FADED } from '../cutoutGlsl.ts';
import { ORDER } from '../order.ts';

const STRIDE = 16;
export const DECAL = {
  /** Trait d'encre sur liseré clair. p0 = épaisseur, p1 = fraction tracée (0..1). */
  ring: 0,
  /** Tirets. p0 = épaisseur, p1 = phase. */
  dashes: 1,
  /** Feuille ronde déchirée. p0 = force du motif, p1 = animation du bord. */
  sheet: 2,
  /** Image de la page d'effets, teintée. */
  image: 3,
  /** Onde de choc. p0 = avancée 0..1. */
  shock: 4,
  /** Case d'emprise. p0 = 1 si libre. */
  cell: 5,
  /** Terrain préparé sous un bâtiment. */
  pad: 6,
  /** Points de trame qui s'éclaircissent vers le bord. p0 = taille des points. */
  halftone: 7,
  /** Socle de pion. */
  pawn: 8,
  /** Ombre ronde. */
  blot: 9,
} as const;

const VERT = /* glsl */ `
precision highp float;
uniform mat4 projectionMatrix, viewMatrix;
uniform sampler2D uFog;
uniform vec2 uMapSize;
in vec2 corner;
in vec4 iPos, iParam, iColor, iUv;
out vec2 vL, vP, vUv;
flat out vec4 vParam;
flat out vec4 vColor;
flat out vec2 vR;
flat out vec2 vSeen;
void main() {
  vec2 c = corner * 2.0 - 1.0;
  vec2 l = c * iPos.zw;
  float s = sin(iParam.x), k = cos(iParam.x);
  vP = iPos.xy + vec2(l.x * k - l.y * s, l.x * s + l.y * k);
  vL = c; vUv = mix(iUv.xy, iUv.zw, corner); vParam = iParam; vColor = iColor; vR = iPos.zw;
  vec2 f = texture(uFog, iPos.xy / uMapSize).rg;
  vSeen = vec2(smoothstep(0.3, 0.7, f.r), f.g);
  gl_Position = projectionMatrix * viewMatrix * vec4(vP.x, 0.0, vP.y, 1.0);
}`;
const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uPage, uNoise;
uniform float uTime;
in vec2 vL, vP, vUv;
flat in vec4 vParam;
flat in vec4 vColor;
flat in vec2 vR;
flat in vec2 vSeen;
out vec4 outColor;
const vec3 EDGE = vec3(0.968, 0.941, 0.880);
const vec3 INK = vec3(0.169, 0.129, 0.094);
${FADED}
void over(inout vec4 o, vec3 c, float a) { float k = a + o.a * (1.0 - a); o = vec4(mix(o.rgb * o.a, c, a) + 0.0, k); o.rgb = k > 0.0 ? o.rgb / k : c; }
void main() {
  int kind = int(vParam.y + 0.5);
  float px = max(length(fwidth(vP)) * 0.6, 0.003);
  vec4 n = texture(uNoise, vP / 9.0);
  vec4 o = vec4(0.0);
  float R = vR.x, rad = length(vL * vR), ang = atan(vL.y, vL.x) / 6.2831853 + 0.5;
  vec3 col = vColor.rgb;
  if (kind == 0 || kind == 1) {
    float th = max(vParam.z, px * 1.3);
    float w = th * (0.65 + 0.7 * n.g);
    float d = abs(rad - (R - th * 2.2) + (n.r - 0.5) * th * 1.6);
    float on = kind == 0 ? step(ang, vParam.w) : smoothstep(0.32, 0.26, abs(fract(ang * floor(R * 6.2831853 / 0.62) + vParam.w) - 0.5));
    over(o, EDGE, (1.0 - smoothstep(w + th * 0.55, w + th * 0.55 + px, d)) * 0.8 * on);
    over(o, col, (1.0 - smoothstep(w * 0.5, w * 0.5 + px, d)) * on);
  } else if (kind == 2) {
    float d = R - 0.12 - rad + (n.r - 0.5) * 0.5 + (n.g - 0.5) * 0.3 + 0.05 * sin(ang * 50.0 + vParam.w * 3.0);
    float c = smoothstep(-px, px, d);
    vec3 b = col * (0.88 + 0.22 * n.r);
    vec2 q = vec2(vP.x - vP.y, vP.x + vP.y) * 0.7071;
    float dots = smoothstep(0.30, 0.18, length(fract(q * 1.7 + vec2(floor(q.y * 1.7) * 0.5, 0.0)) - 0.5));
    b = mix(b, b * 0.72, dots * vParam.z);
    over(o, b, c);
    over(o, EDGE, c * (1.0 - smoothstep(0.09, 0.09 + px, d)));
  } else if (kind == 3) {
    float a = texture(uPage, vUv).a;
    over(o, col, smoothstep(0.35, 0.65, a));
  } else if (kind == 4) {
    float t = vParam.z, r = R * t - 0.02, w = 0.05 + 0.24 * (1.0 - t);
    float d = abs(rad - r + (n.g - 0.5) * 0.22);
    over(o, EDGE, (1.0 - smoothstep(w + 0.05, w + 0.05 + px, d)) * step(t, 0.999));
    over(o, col, (1.0 - smoothstep(w, w + px, d)) * step(t, 0.999));
    o.a *= 1.0 - smoothstep(0.7, 1.0, t);
  } else if (kind == 5) {
    vec2 e = (1.0 - abs(vL)) * vR;
    float d = min(e.x, e.y) - 0.03 + (n.g - 0.5) * 0.05;
    float c = smoothstep(-px, px, d);
    float line = 1.0 - smoothstep(0.035, 0.035 + px, d);
    float hatch = smoothstep(0.5, 0.5 + px * 6.0, abs(fract((vP.x + vP.y) * 2.2) - 0.5) * 2.0);
    over(o, col, c * mix(0.5 + 0.28 * hatch, 0.95, line));
    over(o, EDGE, c * line * 0.55);
  } else if (kind == 6) {
    vec2 e = (1.0 - abs(vL)) * vR;
    float d = min(e.x, e.y);
    // Coins arrondis.
    vec2 k = max(vec2(0.0), 0.7 - e);
    d = min(d, 0.7 - length(k)) - 0.1 + (n.r - 0.5) * 0.34 + (n.g - 0.5) * 0.2;
    float c = smoothstep(-px, px, d);
    float sh = smoothstep(-0.10, 0.02, d);
    over(o, INK, sh * 0.26);
    over(o, col * (0.95 + 0.1 * n.g), c);
    over(o, EDGE, c * (1.0 - smoothstep(0.07, 0.07 + px, d)));
  } else if (kind == 7) {
    vec2 q = vec2(vP.x - vP.y, vP.x + vP.y) * 0.7071 / vParam.z;
    q.x += 0.5 * mod(floor(q.y), 2.0);
    float t = 1.0 - rad / R;
    float s = 0.62 * sqrt(clamp(t, 0.0, 1.0));
    over(o, col, 1.0 - smoothstep(s - px / vParam.z, s + px / vParam.z, length(fract(q) - 0.5)));
    if (t <= 0.0) o.a = 0.0;
  } else if (kind == 9) {
    o = vec4(col, 1.0 - smoothstep(1.0 - 2.0 * px / R, 1.0, length(vL)));
  } else {
    float r = length(vL);
    float w = px / R;
    over(o, INK, (1.0 - smoothstep(1.0 - w, 1.0, r)) * 0.9);
    over(o, col, 1.0 - smoothstep(0.86 - w, 0.86, r));
    over(o, EDGE, (1.0 - smoothstep(0.86 - w, 0.86, r)) * smoothstep(0.70 - w, 0.70, r) * 0.75);
  }
  outColor = vec4(mix(faded(o.rgb), o.rgb, smoothstep(0.2, 0.8, vSeen.y)), o.a * vColor.a * vSeen.x);
  if (outColor.a < 0.004) discard;
}`;

const corners = new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2);
const quad = new BufferAttribute(new Uint16Array([0, 2, 1, 1, 2, 3]), 1);
const CAP = 1200;

export class Decals {
  private readonly data = new Float32Array(CAP * STRIDE);
  private readonly buffer: InstancedInterleavedBuffer;
  private readonly mesh: Mesh<InstancedBufferGeometry, RawShaderMaterial>;
  private readonly range = { start: 0, count: 0 };
  private readonly parent: Object3D;
  private n = 0;

  constructor(parent: Object3D, shared: SharedUniforms & { uFxPage: IUniform }) {
    this.parent = parent;
    this.buffer = new InstancedInterleavedBuffer(this.data, STRIDE, 1);
    this.buffer.setUsage(DynamicDrawUsage);
    const g = new InstancedBufferGeometry();
    g.setAttribute('corner', corners); g.setIndex(quad);
    (['iPos', 'iParam', 'iColor', 'iUv'] as const).forEach((name, i) => g.setAttribute(name, new InterleavedBufferAttribute(this.buffer, 4, i * 4)));
    g.instanceCount = 0;
    const m = new RawShaderMaterial({
      glslVersion: GLSL3, vertexShader: VERT, fragmentShader: FRAG, side: DoubleSide,
      uniforms: { uPage: shared.uFxPage, uNoise: shared.uNoise, uFog: shared.uFog, uMapSize: shared.uMapSize, uTime: shared.uTime },
      transparent: true, blending: NormalBlending, depthTest: false, depthWrite: false,
    });
    this.mesh = new Mesh(g, m);
    this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = ORDER.decals;
    parent.add(this.mesh);
  }
  begin(): void { this.n = 0; }

  put(kind: number, x: number, y: number, rx: number, ry: number, rot: number, p0: number, p1: number, r: number, g: number, b: number, a: number, ref: SpriteRef | null = null): void {
    if (this.n >= CAP || a <= 0) return;
    const d = this.data, o = this.n++ * STRIDE;
    d[o] = x; d[o + 1] = y; d[o + 2] = rx; d[o + 3] = ry;
    d[o + 4] = rot; d[o + 5] = kind; d[o + 6] = p0; d[o + 7] = p1;
    d[o + 8] = r; d[o + 9] = g; d[o + 10] = b; d[o + 11] = a;
    if (ref) { d[o + 12] = ref.u0; d[o + 13] = ref.v0; d[o + 14] = ref.u1; d[o + 15] = ref.v1; }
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
