/** Barres de vie et de chantier en papier, avec pastille de niveau : un appel de dessin. */
import {
  BufferAttribute, DoubleSide, GLSL3, InstancedBufferGeometry, InterleavedBufferAttribute, Mesh,
  NormalBlending, RawShaderMaterial, Vector2, Vector4, type IUniform, type Object3D, type Texture,
} from 'three';
import type { FxAtlas } from './atlas.ts';
import { ORDER } from '../order.ts';
import { send, stream, type Stream } from '../stream.ts';
import type { RGB } from '../util.ts';

const STRIDE = 12;
const CAP = 400;
/** Rouge sceau des bêtes et des coffres. */
export const WAX: RGB = [0.72, 0.22, 0.17];
/** boss : large, à la couleur donnée (rouge sceau pour une bête, celle du royaume pour un colosse), entaillée aux tiers. chip : bout de couleur plein, à la couleur donnée. */
export const BAR = { life: 0, build: 1, none: 2, boss: 3, chip: 4 } as const;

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
  float badge = iTeam.a > 0.5 ? max(iBar.y * 2.9, 17.2) : 0.0;
  vec2 lo = vec2(-iBar.x * 0.5 - badge - 3.0, -max(iBar.y, badge) * 0.5 - 4.0), hi = vec2(max(iBar.x * 0.5 + 4.0, badge * 0.75), max(iBar.y, badge) * 0.5 + 4.0);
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
const vec3 PAPER = vec3(0.976, 0.953, 0.898);
const vec3 DARK = vec3(0.23, 0.17, 0.12);
const vec2 DROP = vec2(1.1, 1.7);
float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float digit(int n, vec2 c) {
  vec4 r = uDigits[n];
  if (c.x < 0.0 || c.y < 0.0 || c.x > 1.0 || c.y > 1.0) return 0.0;
  return textureLod(uPage, mix(r.xy, r.zw, c), max(0.0, log2(uDigitPx / (max(vBar.y * 1.45, 8.6) * 1.8 * uPxRatio)))).a;
}
float aa;
float on(float d) { return 1.0 - smoothstep(-aa, aa, d); }
void over(inout vec4 o, vec3 c, float a) { float k = a + o.a * (1.0 - a); o = k > 0.0 ? vec4((c * a + o.rgb * o.a * (1.0 - a)) / k, k) : o; }
void main() {
  aa = 0.7 / uPxRatio;
  vec4 o = vec4(0.0);
  float h = vBar.y, r = max(h * 1.45, 8.6);
  vec2 q = vPx - vec2(-vBar.x * 0.5 - (vBar.x > 0.0 ? r * 0.6 : 0.0), 0.0);
  bool boss = vBar.w > 2.5 && vBar.w < 3.5, chip = vBar.w > 3.5, bar = vBar.w < 1.5 || boss || chip, badge = vTeam.a > 0.5;
  // Une seule ombre franche pour la languette et la pastille.
  vec2 half2 = vec2(vBar.x, h) * 0.5 + 0.6;
  float sh = 0.0;
  if (bar) sh = on(box(vPx - DROP, half2, h * 0.35));
  if (badge) sh = max(sh, on(length(q - DROP) - r));
  over(o, vec3(0.17, 0.13, 0.10), sh * 0.38);
  if (bar) {
    // Languette de papier crème, puis la bande de couleur posée dessus.
    over(o, PAPER, on(box(vPx, half2, h * 0.35)));
    vec2 in2 = half2 - 1.6;
    float v = vBar.z, x = -in2.x + 2.0 * in2.x * v, d = max(box(vPx, in2, h * 0.2), vPx.x - x);
    vec3 c = chip || boss ? vTeam.rgb : vBar.w > 0.5 ? vec3(0.88, 0.65, 0.15) : v > 0.6 ? vec3(0.45, 0.60, 0.29) : v > 0.3 ? vec3(0.88, 0.56, 0.16) : vec3(0.75, 0.24, 0.18);
    over(o, boss ? vec3(0.36, 0.27, 0.22) : vec3(0.83, 0.77, 0.66), on(box(vPx, in2, h * 0.2)));
    over(o, c, on(d));
    if (boss) {
      // Un reflet clair, et deux entailles : les colères d'une bête se comptent par tiers.
      over(o, mix(c, vec3(1.0, 0.95, 0.86), 0.24), on(max(d, vPx.y + in2.y * 0.35)));
      over(o, PAPER, on(max(box(vPx, in2, 0.0), abs(abs(vPx.x) - in2.x / 3.0) - 0.8)));
    }
  }
  if (badge) {
    // Pastille crème cerclée de la couleur du royaume, chiffre foncé : lisible quelle que soit cette couleur.
    float d = length(q) - r;
    over(o, vTeam.rgb, on(d));
    over(o, PAPER, on(d + max(2.0, r * 0.24)));
    int n = int(vTeam.a + 0.5);
    float g = n >= 10
      ? digit(1, (q + vec2(r * 1.10, r * 0.78)) / (r * 1.56)) + digit(0, (q + vec2(r * 0.46, r * 0.78)) / (r * 1.56))
      : digit(n, (q + vec2(r * 0.90)) / (r * 1.80));
    over(o, DARK, smoothstep(0.3, 0.7, g));
  }
  if (o.a < 0.01) discard;
  outColor = o;
}`;

const corners = new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2);
const quad = new BufferAttribute(new Uint16Array([0, 2, 1, 1, 2, 3]), 1);

export class Bars {
  private readonly data = new Float32Array(CAP * STRIDE);
  private readonly stream: Stream;
  private readonly mesh: Mesh<InstancedBufferGeometry, RawShaderMaterial>;
  private readonly parent: Object3D;
  private readonly screen = new Vector2(1, 1);
  private readonly ratio: IUniform<number> = { value: 1 };
  private n = 0;

  constructor(parent: Object3D, page: IUniform<Texture>, atlas: FxAtlas) {
    this.parent = parent;
    this.stream = stream(this.data, STRIDE);
    const g = new InstancedBufferGeometry();
    g.setAttribute('corner', corners); g.setIndex(quad);
    (['iPos', 'iBar', 'iTeam'] as const).forEach((name, i) => g.setAttribute(name, new InterleavedBufferAttribute(this.stream.buffer, 4, i * 4)));
    g.instanceCount = 0;
    const digits = Array.from({ length: 10 }, (_, i) => { const r = atlas.glyph(i); return new Vector4(r.u0, r.v0, r.u1, r.v1); });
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
    send(this.stream, this.n * STRIDE);
  }
  dispose(): void { this.parent.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
