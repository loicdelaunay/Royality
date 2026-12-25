/** Shader du sol : feuilles de papier unies, composées de la plus haute vers la plus basse. */
import { FADED } from '../cutoutGlsl.ts';
import { RANGE } from './masks.ts';

/** Lumière en haut à gauche de l'écran : l'ombre d'une feuille tombe à droite, un peu vers le bas. */
export const SHEET_GLSL = /* glsl */ `
const vec3 EDGE = vec3(0.976, 0.953, 0.898);
const vec2 LIGHT = vec2(-0.7071, 0.7071) * 0.125 + vec2(-0.7071, -0.7071) * 0.055;
`;

export const GROUND_VERT = /* glsl */ `
precision highp float;
uniform mat4 projectionMatrix, viewMatrix;
in vec3 position;
out vec2 vP;
void main() {
  vP = position.xz;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}`;

export const GROUND_FRAG = /* glsl */ `
precision highp float;
precision highp sampler2DArray;
uniform sampler2D uMaskA, uMaskB, uNoise, uFog;
uniform sampler2DArray uTex;
uniform vec2 uMap;
uniform float uTime;
uniform vec3 uWood, uMargin;
in vec2 vP;
out vec4 outColor;
${SHEET_GLSL}${FADED}
const float RANGE = ${RANGE.toFixed(1)};
const vec3 SHADE = vec3(0.62, 0.60, 0.62);

vec2 gdx, gdy;
float px;

vec3 tex(vec2 uv, float layer) { return textureGrad(uTex, vec3(uv, layer), gdx, gdy).rgb; }
float cover(float d) { return smoothstep(-px, px, d); }
float dec(float v) { return (v - 0.5) * 2.0 * RANGE; }
// Pente du champ de distance : on divise par elle là où l'adoucissement l'a aplati, sinon la tranche claire s'étale en tache.
mat2 toWorld;
float slope(float d) { return clamp(length(toWorld * vec2(dFdx(d), dFdy(d))), 0.16, 1.0); }
float even(float d) { return d / slope(d); }
// Tranche claire de la feuille : fine et régulière, jamais sous le pixel.
float rim(float d) { float w = max(0.05, px * 1.1); return 1.0 - smoothstep(w - px, w + px, d); }

// Composition avant → arrière.
vec3 acc, S; float T;
void lay(float d, float dShadow, vec3 body, float edge, float dark) {
  float c = cover(d);
  acc += T * c * S * mix(body, EDGE, rim(d) * edge);
  T *= 1.0 - c;
  S *= mix(vec3(1.0), SHADE, dark * cover(dShadow));
}

// Une vaguelette ici et là : croissant de papier clair qui va et vient.
float ripple(vec2 q) {
  vec2 g = q / vec2(3.1, 1.7);
  g.x += 0.5 * mod(floor(g.y), 2.0);
  vec2 id = floor(g), f = (fract(g) - 0.5) * vec2(3.1, 1.7);
  float h = fract(sin(dot(id, vec2(41.7, 289.3))) * 43758.5453);
  if (h > 0.42) return 0.0;
  f -= vec2((h - 0.21) * 3.0 + 0.16 * sin(uTime * 0.7 + h * 40.0), (fract(h * 91.0) - 0.5) * 0.7);
  float wide = 0.34 + 0.3 * fract(h * 57.0), u = f.x / wide;
  if (abs(u) > 1.0) return 0.0;
  float y = f.y + 0.10 * (1.0 - u * u);
  return smoothstep(-px, px, 0.045 * (1.0 - u * u) + 0.004 - abs(y));
}

void main() {
  vec2 q = vec2(vP.x - vP.y, vP.x + vP.y) * 0.70710678;   // axes de l'écran
  vec2 uv = q / 8.0;
  gdx = dFdx(uv); gdy = dFdy(uv);
  toWorld = inverse(transpose(mat2(dFdx(vP), dFdy(vP))));
  px = clamp(length(vec2(length(dFdx(vP)), length(dFdy(vP)))) * 0.5, 0.004, 0.5);

  // Coups de ciseaux : de longues courbes nettes, communes au bord et à son ombre.
  vec2 vQ = vP + LIGHT * max(1.0, px * 14.0);
  vec4 n = texture(uNoise, vP / 30.0);
#ifdef FINE
  vec4 m = texture(uNoise, vQ / 30.0);
#else
  vec4 m = n;
#endif
  float cA = (n.r - 0.5) * 0.62, sA = (m.r - 0.5) * 0.62, cB = (n.b - 0.5) * 0.62, sB = (m.b - 0.5) * 0.62;
  float dm = min(min(vP.x, vP.y), min(uMap.x - vP.x, uMap.y - vP.y));
  float edge = dm + cA * 0.35;

  vec3 col = vec3(0.0);
  float inMap = cover(edge);
  if (inMap > 0.0) {
    vec4 a = texture(uMaskA, vP / uMap), b = texture(uMaskB, vP / uMap), sa = texture(uMaskA, vQ / uMap), sb = texture(uMaskB, vQ / uMap);
    acc = vec3(0.0); S = vec3(1.0); T = 1.0;

    // Toutes les distances d'abord : les dérivées ne sont sûres que hors des branches.
    vec2 f = texture(uFog, vP / uMap).rg, fs = texture(uFog, vQ / uMap).rg;
    float dF = even((0.5 - f.r) * 1.7 + cB * 0.7), dFs = (0.5 - fs.r) * 1.7 + sB * 0.7;
    float dR = dec(b.r) + cB * 0.8, kR = slope(dR), dRs = dec(sb.r) + sB * 0.8;
    float dO = even(dec(a.a) + cA * 0.9), dOs = dec(sa.a) + sA * 0.9;
    float dC = even(dec(a.b) + cB * 0.4), dCs = dec(sa.b) + sB * 0.4;
    float dD = even(dec(a.g) + cA * 0.5), dDs = dec(sa.g) + sA * 0.5;
    float dW = dec(a.r) - cA * 0.8, kW = slope(dW), dWs = dec(sa.r) - sA * 0.8;
    float dP = even(dec(b.a) + cB * 0.9), dPs = dec(sb.a) + sB * 0.9;
    float dV = even((f.g - 0.5) * 1.7 - cB * 0.7 + 0.12);

    // ── Feuille inexplorée : crème, vierge, à peine marquée par ses plis.
    if (dF > -0.5 || dFs > -0.2) {
      vec2 fold = floor(vP / 15.0 + 0.27);
      vec3 p = tex(uv * 0.75, 6.0) * (1.0 - 0.012 * mod(fold.x + fold.y, 2.0));
      lay(dF, dFs, p, 1.0, 1.0);
    }

    // ── Gué : planches posées sur l'eau
    float dB = dec(b.g);
    if (T > 0.004 && dB > -0.4) {
      float ax = texelFetch(uMaskB, ivec2(vP * 4.0), 0).b * 3.14159;
      float s = dot(vP, vec2(cos(ax), sin(ax))) / 0.42, id = floor(s), g = 0.5 - abs(fract(s) - 0.5);
      vec3 wood = vec3(0.71, 0.55, 0.37) * (0.92 + 0.14 * fract(sin(id * 57.3) * 953.1));
      wood *= mix(vec3(0.66), vec3(1.0), smoothstep(0.07 - px, 0.07 + px, g));
      lay(dB + 0.07 * sin(id * 7.0), dec(sb.g), wood, 0.0, 1.0);
    }

    // ── Roche en terrasses
    if (T > 0.004 && dR > -0.4) {
      vec3 r = tex(uv, 4.0);
      if (dR > 0.8) lay((dR - 1.35) / kR, dRs - 1.35, r * 1.16, 0.75, 0.8);
      if (T > 0.004 && dR > 0.1) lay((dR - 0.66) / kR, dRs - 0.66, r * 1.05, 0.75, 0.8);
      if (T > 0.004) lay(dR / kR, dRs, r * 0.94, 0.75, 1.0);
    }
    // ── Sous-bois
    if (T > 0.004 && dO > -0.4) lay(dO, dOs, tex(uv, 5.0), 0.7, 0.8);
    // ── Chemin, puis terre battue
    if (T > 0.004 && dC > -0.4) lay(dC, dCs, tex(uv, 2.0), 0.8, 0.7);
    if (T > 0.004 && dD > -0.4) lay(dD, dDs, tex(uv, 1.0), 0.8, 0.7);

    // ── Sol du biome, en deux feuilles de teinte voisine
    if (T > 0.004 && dW < 0.4) {
      vec3 g = tex(uv, 0.0);
      float d2 = min(dP, (-dW - 0.5) / kW), d2s = min(dPs, -dWs - 0.5);
      if (d2 > -0.3) lay(d2, d2s, g * 1.075, 0.45, 0.45);
      if (T > 0.004) lay(-dW / kW, -dWs, g * 0.985, 1.0, 1.0);
    }
    // ── Eau : trois feuilles, de la rive vers le large
    if (T > 0.004) {
      vec3 w = tex(uv, 3.0);
      float sway = 0.05 * sin(uTime * 0.8 + n.b * 12.0);
      lay((0.42 - dW + sway) / kW, 0.42 - dWs + sway, mix(w, EDGE, 0.30), 0.25, 0.45);
      if (T > 0.004) lay((1.25 - dW + cB * 0.8) / kW, 1.25 - dWs + sB * 0.8, w, 0.0, 0.45);
      acc += T * S * mix(w * 0.90, mix(w, EDGE, 0.5), ripple(q));
    }
    col = acc;

    // Exploré mais hors de vue : une feuille de calque posée sur la carte.
    vec3 veil = faded(col);
    float w = max(0.07, px * 1.4);
    veil = mix(veil, EDGE, 0.4 * smoothstep(-w - px, -w + px, dV));
    col = mix(mix(veil, col, cover(dV)), col, cover(dF));
    col = mix(col, EDGE, rim(edge) * 0.9);
  }
  if (inMap < 1.0) {
    // Marge de carton, puis la table.
    float sheetD = dm + 1.15 + cB * 0.2, c = cover(sheetD);
    vec3 under = vec3(0.0);
    if (c > 0.0) {
      vec2 so = vP + LIGHT * 1.6;
      float ds = min(min(so.x, so.y), min(uMap.x - so.x, uMap.y - so.y));
      under = mix(uMargin, EDGE, rim(sheetD) * 0.7) * mix(vec3(1.0), SHADE, cover(ds + sA * 0.35));
    }
    if (c < 1.0) {
      vec2 so = vP + LIGHT * 3.6;
      float ds = min(min(so.x, so.y), min(uMap.x - so.x, uMap.y - so.y)) + 1.15;
      float plank = q.y / 3.6, id = floor(plank), g = fract(plank) * 3.6;
      vec3 w = uWood * (0.90 + 0.20 * fract(sin(id * 91.7) * 4375.5));
      w *= mix(vec3(0.72), vec3(1.0), smoothstep(0.12 - px, 0.12 + px, g));
      w *= mix(vec3(1.0), SHADE, cover(ds));
      under = mix(w, under, c);
    }
    col = mix(under, col, inMap);
  }
  // Grain du papier, à peine perceptible.
  col *= 0.968 + 0.064 * texture(uNoise, vP / 7.3).a;
  outColor = vec4(col, 1.0);
}`;
