/** Papiers posés à plat sur le sol : anneaux, zones, socles, fissures. Dessinés dans l'ordre des appels. */
import {
  BufferAttribute, DoubleSide, GLSL3, InstancedBufferGeometry, InterleavedBufferAttribute, Mesh,
  NormalBlending, RawShaderMaterial, type IUniform, type Object3D,
} from 'three';
import type { SpriteRef } from '../../assets/library.ts';
import type { SharedUniforms } from '../cutouts.ts';
import { FADED } from '../cutoutGlsl.ts';
import { SHEET_GLSL } from '../ground/glsl.ts';
import { ORDER } from '../order.ts';
import { send, stream, type Stream } from '../stream.ts';
import type { RGB } from '../util.ts';

const STRIDE = 16;
export const DECAL = {
  /** Bande de papier. p0 = épaisseur, p1 = fraction tracée (0..1). */
  ring: 0,
  /** Tirets. p0 = épaisseur, p1 = phase. */
  dashes: 1,
  /** Feuille ronde coupée aux ciseaux, avec une seconde feuille en son centre. p0 = écart de ton, p1 = temps. */
  sheet: 2,
  /** Image de la page d'effets, teintée. */
  image: 3,
  /** Onde de choc. p0 = avancée 0..1. */
  shock: 4,
  /** Case d'emprise. p0 = 1 si libre. */
  cell: 5,
  /** Terre battue sous un bâtiment, posée sur une feuille à la couleur du royaume (voir `pad`). */
  pad: 6,
  /** Zone éclairée : deux feuilles rondes translucides. */
  area: 7,
  /** Jeton à la couleur du royaume, sous une unité. */
  pawn: 8,
  /** Rond uni (ombre, pas). */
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
flat out vec4 vExtra;
flat out vec2 vR;
flat out vec2 vSeen;
void main() {
  vec2 c = corner * 2.0 - 1.0;
  vec2 l = c * iPos.zw;
  float s = sin(iParam.x), k = cos(iParam.x);
  vP = iPos.xy + vec2(l.x * k - l.y * s, l.x * s + l.y * k);
  vL = c; vUv = mix(iUv.xy, iUv.zw, corner); vParam = iParam; vColor = iColor; vExtra = iUv; vR = iPos.zw;
  vec2 f = texture(uFog, iPos.xy / uMapSize).rg;
  vSeen = vec2(smoothstep(0.3, 0.7, f.r), f.g);
  gl_Position = projectionMatrix * viewMatrix * vec4(vP.x, 0.0, vP.y, 1.0);
}`;
const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uPage, uNoise;
in vec2 vL, vP, vUv;
flat in vec4 vParam;
flat in vec4 vColor;
flat in vec4 vExtra;
flat in vec2 vR;
flat in vec2 vSeen;
out vec4 outColor;
${SHEET_GLSL}
const vec3 DARK = vec3(0.17, 0.13, 0.10);
${FADED}
float px;
void over(inout vec4 o, vec3 c, float a) { float k = a + o.a * (1.0 - a); o = k > 0.0 ? vec4((c * a + o.rgb * o.a * (1.0 - a)) / k, k) : o; }
float on(float d) { return smoothstep(-px, px, d); }
// Tranche claire, sauf autour d'un papier presque blanc : le royaume blanc se perdrait sur la neige.
vec3 rimOf(vec3 c) { return dot(c, vec3(0.3, 0.55, 0.15)) > 0.8 ? vec3(0.33, 0.32, 0.36) : EDGE; }
// Pièce posée au sol : ombre franche, papier, tranche. Distances positives à l'intérieur.
void piece(inout vec4 o, float d, float ds, vec3 c, vec3 edge, float w) {
  over(o, DARK, on(ds) * 0.30);
  over(o, c, on(d));
  over(o, edge, on(d) * (1.0 - smoothstep(w - px, w + px, d)));
}
float box(vec2 p, float half2, float r) { vec2 q = abs(p) - half2 + r; return r - length(max(q, 0.0)) - min(max(q.x, q.y), 0.0); }

void main() {
  int kind = int(vParam.y + 0.5);
  px = max(length(fwidth(vP)) * 0.5, 0.003);
  vec2 l = vL * vR, s = l + LIGHT * 0.6;
  float n = texture(uNoise, vP / 17.0).r - 0.5, R = vR.x, rad = length(l), rads = length(s), ang = atan(vL.y, vL.x) / 6.2831853 + 0.5;
  vec4 o = vec4(0.0);
  vec3 col = vColor.rgb;
  if (kind == 0 || kind == 1) {
    float th = max(vParam.z, px * 1.4), mid = R - th * 1.8, w = max(th * 0.45, px);
    float mask = kind == 0 ? step(ang, vParam.w) : on((0.27 - abs(fract(ang * floor(R * 6.2831853 / 0.7) + vParam.w) - 0.5)) * 0.7);
    float d = th - abs(rad - mid), ds = th - abs(rads - mid);
    over(o, DARK, on(ds) * 0.26 * mask);
    over(o, EDGE, on(d) * mask);
    over(o, col, on(d - w) * mask);
  } else if (kind == 2) {
    float wave = n * 0.7 + 0.03 * sin(ang * 31.4 + vParam.w * 2.0), d = R - 0.2 - rad + wave;
    piece(o, d, R - 0.2 - rads + wave, col, EDGE, 0.05);
    float e = R * 0.62 - rad - n * 1.1;
    over(o, col * (1.0 - 0.16 * vParam.z), on(e));
  } else if (kind == 3) {
    over(o, col, smoothstep(0.35, 0.65, texture(uPage, vUv).a));
  } else if (kind == 4) {
    float t = vParam.z, w = 0.05 + 0.20 * (1.0 - t), mid = R * t - w;
    over(o, EDGE, on(w + 0.05 - abs(rad - mid)));
    over(o, col, on(w - abs(rad - mid)));
    o.a *= 1.0 - smoothstep(0.65, 1.0, t);
  } else if (kind == 5) {
    float d = box(l, R - 0.035, 0.1);
    over(o, col, on(d) * 0.72);
    over(o, EDGE, on(d) * (1.0 - smoothstep(0.045 - px, 0.045 + px, d)) * 0.8);
  } else if (kind == 6) {
    // Deux feuilles : couleur du royaume dessous, terre battue dessus.
    float cut = n * 0.22, H = R - 0.14, d = box(l, H, 0.55) + cut, ds = box(s, H, 0.55) + cut;
    if (vExtra.a > 0.5) {
      piece(o, d, ds, vExtra.rgb, rimOf(vExtra.rgb), 0.03);
      piece(o, d - 0.13, ds - 0.13, col, rimOf(vExtra.rgb), 0.03);
    } else piece(o, d - 0.1, ds - 0.1, col, EDGE, 0.045);
  } else if (kind == 7) {
    over(o, col, on(R - 0.02 - rad) * 0.42);
    over(o, col, on(R * 0.6 - rad) * 0.42);
  } else if (kind == 9) {
    o = vec4(col, on(R - px - rad));
  } else {
    float K = R * 0.84;
    piece(o, K - rad, K - rads, col, rimOf(col), max(R * 0.11, px));
    over(o, col * 0.80, on(K * 0.62 - rad));
  }
  outColor = vec4(mix(faded(o.rgb), o.rgb, smoothstep(0.2, 0.8, vSeen.y)), o.a * vColor.a * vSeen.x);
  if (outColor.a < 0.004) discard;
}`;

const corners = new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2);
const quad = new BufferAttribute(new Uint16Array([0, 2, 1, 1, 2, 3]), 1);
const CAP = 1200;

export class Decals {
  private readonly data = new Float32Array(CAP * STRIDE);
  private readonly stream: Stream;
  private readonly mesh: Mesh<InstancedBufferGeometry, RawShaderMaterial>;
  private readonly parent: Object3D;
  private n = 0;

  constructor(parent: Object3D, shared: SharedUniforms & { uFxPage: IUniform }) {
    this.parent = parent;
    this.stream = stream(this.data, STRIDE);
    const g = new InstancedBufferGeometry();
    g.setAttribute('corner', corners); g.setIndex(quad);
    (['iPos', 'iParam', 'iColor', 'iUv'] as const).forEach((name, i) => g.setAttribute(name, new InterleavedBufferAttribute(this.stream.buffer, 4, i * 4)));
    g.instanceCount = 0;
    const m = new RawShaderMaterial({
      glslVersion: GLSL3, vertexShader: VERT, fragmentShader: FRAG, side: DoubleSide,
      uniforms: { uPage: shared.uFxPage, uNoise: shared.uNoise, uFog: shared.uFog, uMapSize: shared.uMapSize },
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
  /** Socle de bâtiment : terre battue `earth`, débordant sur une feuille `team` (null = sans royaume). */
  pad(x: number, y: number, r: number, earth: RGB, team: RGB | null): void {
    if (this.n >= CAP) return;
    this.put(DECAL.pad, x, y, r, r, 0, 0, 0, earth[0], earth[1], earth[2], 1);
    const d = this.data, o = (this.n - 1) * STRIDE + 12;
    d[o] = team ? team[0] : 0; d[o + 1] = team ? team[1] : 0; d[o + 2] = team ? team[2] : 0; d[o + 3] = team ? 1 : 0;
  }
  end(): void {
    this.mesh.geometry.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    if (!this.n) return;
    send(this.stream, this.n * STRIDE);
  }
  dispose(): void { this.parent.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
