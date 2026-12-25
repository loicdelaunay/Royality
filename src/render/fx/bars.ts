/** Barres de vie et de chantier en papier, avec pastille de niveau : un appel de dessin. */
import {
  BufferAttribute, DoubleSide, DynamicDrawUsage, GLSL3, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh,
  NormalBlending, RawShaderMaterial, Vector2, Vector4, type IUniform, type Object3D, type Texture,
} from 'three';
import type { FxAtlas } from './atlas.ts';
import { ORDER } from '../order.ts';

const STRIDE = 12;
const CAP = 400;
export const BAR = { life: 0, build: 1, none: 2 } as const;

const VERT = /* glsl */ `
precision highp float;
uniform mat4 projectionMatrix, viewMatrix;
uniform vec2 uScreen;
in vec2 corner;
in vec4 iPos, iBar, iTeam;     // xyz + décalage px ; largeur, hauteur, remplissage, sorte ; couleur + niveau
out vec2 vPx;
flat out vec4 vBar;
flat out vec4 vTeam;
void main() {
  gl_Position = projectionMatrix * viewMatrix * vec4(iPos.xyz, 1.0);
  float badge = iTeam.a > 0.5 ? max(iBar.y * 2.9, 17.0) : 0.0;
  vec2 lo = vec2(-iBar.x * 0.5 - badge - 3.0, -max(iBar.y, badge) * 0.5 - 3.0), hi = vec2(max(iBar.x * 0.5 + 3.0, badge * 0.75), max(iBar.y, badge) * 0.5 + 3.0);
  vPx = mix(lo, hi, corner);
  gl_Position.xy += vec2(vPx.x, -vPx.y + iPos.w) / uScreen * 2.0 * gl_Position.w;
  vBar = iBar; vTeam = iTeam;
}`;
const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uPage;
uniform float uPxRatio, uDigitPx;
uniform vec4 uDigits[10];
in vec2 vPx;
flat in vec4 vBar;
flat in vec4 vTeam;
out vec4 outColor;
const vec3 PAPER = vec3(0.965, 0.937, 0.875);
const vec3 INK = vec3(0.169, 0.129, 0.094);
float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
vec4 digit(int n, vec2 c) {
  vec4 r = uDigits[n];
  if (c.x < 0.0 || c.y < 0.0 || c.x > 1.0 || c.y > 1.0) return vec4(0.0);
  return textureLod(uPage, mix(r.xy, r.zw, c), max(0.0, log2(uDigitPx / (max(vBar.y * 1.4, 8.2) * 1.7 * uPxRatio))));
}
void main() {
  float aa = 0.8 / uPxRatio;
  vec4 o = vec4(0.0);
  float h = vBar.y;
  if (vBar.w < 1.5) {
    float d = box(vPx, vec2(vBar.x, h) * 0.5, h * 0.3);
    o = vec4(INK, 1.0 - smoothstep(-aa, aa, d - 1.0));
    o.rgb = mix(PAPER * 0.93, INK, smoothstep(-1.1 - aa, -1.1 + aa, d));
    float f = vPx.x / (vBar.x - 2.6) + 0.5;
    float v = vBar.z;
    vec3 c = vBar.w > 0.5 ? vec3(0.88, 0.65, 0.15) : v > 0.6 ? vec3(0.45, 0.62, 0.27) : v > 0.3 ? vec3(0.89, 0.60, 0.17) : vec3(0.76, 0.22, 0.16);
    c *= vPx.y > h * 0.12 ? 0.84 : 1.06;
    float cut = smoothstep(v + aa / vBar.x, v - aa / vBar.x, f + 0.012 * sin(vPx.y * 2.3));
    o.rgb = mix(o.rgb, c, cut * (1.0 - smoothstep(-1.3 - aa, -1.3 + aa, d)));
  }
  if (vTeam.a > 0.5) {
    float r = max(h * 1.4, 8.2);
    vec2 q = vPx - vec2(-vBar.x * 0.5 - (vBar.x > 0.0 ? r * 0.6 : 0.0), 0.0);
    float d = length(q) - r;
    float k = 1.0 - smoothstep(-aa, aa, d - 0.6);
    // Pastille sombre à liseré de couleur : le chiffre clair se lit sur toutes les couleurs de royaume.
    vec3 c = mix(INK * 1.35, vTeam.rgb, smoothstep(-3.0 - aa, -3.0 + aa, d));
    c = mix(c, INK, smoothstep(-1.0 - aa, -1.0 + aa, d));
    int n = int(vTeam.a + 0.5);
    float g = n >= 10
      ? digit(1, (q + vec2(r * 0.98, r * 0.72)) / (r * 1.44)).a + digit(0, (q + vec2(r * 0.40, r * 0.72)) / (r * 1.44)).a
      : digit(n, (q + vec2(r * 0.84)) / (r * 1.68)).a;
    c = mix(c, PAPER, smoothstep(0.35, 0.65, g));
    o.rgb = mix(o.rgb, c, k); o.a = max(o.a, k);
  }
  if (o.a < 0.01) discard;
  outColor = o;
}`;

const corners = new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2);
const quad = new BufferAttribute(new Uint16Array([0, 2, 1, 1, 2, 3]), 1);

export class Bars {
  private readonly data = new Float32Array(CAP * STRIDE);
  private readonly buffer: InstancedInterleavedBuffer;
  private readonly mesh: Mesh<InstancedBufferGeometry, RawShaderMaterial>;
  private readonly range = { start: 0, count: 0 };
  private readonly parent: Object3D;
  private readonly screen = new Vector2(1, 1);
  private readonly ratio: IUniform<number> = { value: 1 };
  private n = 0;

  constructor(parent: Object3D, page: IUniform<Texture>, atlas: FxAtlas) {
    this.parent = parent;
    this.buffer = new InstancedInterleavedBuffer(this.data, STRIDE, 1);
    this.buffer.setUsage(DynamicDrawUsage);
    const g = new InstancedBufferGeometry();
    g.setAttribute('corner', corners); g.setIndex(quad);
    (['iPos', 'iBar', 'iTeam'] as const).forEach((name, i) => g.setAttribute(name, new InterleavedBufferAttribute(this.buffer, 4, i * 4)));
    g.instanceCount = 0;
    const digits = Array.from({ length: 10 }, (_, i) => { const r = atlas.digit(i); return new Vector4(r.u0, r.v0, r.u1, r.v1); });
    const m = new RawShaderMaterial({
      glslVersion: GLSL3, vertexShader: VERT, fragmentShader: FRAG, side: DoubleSide,
      uniforms: { uPage: page, uScreen: { value: this.screen }, uPxRatio: this.ratio, uDigitPx: { value: atlas.cellPx }, uDigits: { value: digits } },
      transparent: true, blending: NormalBlending, depthTest: false, depthWrite: false,
    });
    this.mesh = new Mesh(g, m);
    this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = ORDER.bars;
    parent.add(this.mesh);
  }
  begin(width: number, height: number, pxRatio: number): void { this.n = 0; this.screen.set(width, height); this.ratio.value = pxRatio; }

  /** Point monde (x, y, hauteur), décalage vertical et tailles en px CSS. level 0 = pas de pastille. */
  put(x: number, y: number, h: number, dy: number, w: number, tall: number, fill: number, kind: number, r: number, g: number, b: number, level: number): void {
    if (this.n >= CAP) return;
    const d = this.data, o = this.n++ * STRIDE;
    d[o] = x; d[o + 1] = h; d[o + 2] = y; d[o + 3] = dy;
    d[o + 4] = w; d[o + 5] = tall; d[o + 6] = fill; d[o + 7] = kind;
    d[o + 8] = r; d[o + 9] = g; d[o + 10] = b; d[o + 11] = level;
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
