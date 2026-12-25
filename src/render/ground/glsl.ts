/** Shader du sol : feuilles de papier empilées, composées de la plus haute vers la plus basse. */
import { RANGE } from './masks.ts';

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
uniform sampler2D uMaskA, uMaskB, uNoise, uFog, uDoodle;
uniform sampler2DArray uTex;
uniform vec2 uMap;
uniform float uTime;
uniform vec3 uWood;
uniform vec4 uSheet;            // teintes : prairie claire, prairie sombre, sous-bois, roche
in vec2 vP;
out vec4 outColor;

const vec3 EDGE = vec3(0.968, 0.941, 0.880);
const vec3 INK = vec3(0.169, 0.129, 0.094);
// Lumière en haut à gauche de l'écran : l'ombre d'une feuille tombe à droite, un peu vers le bas.
const vec2 LIGHT = vec2(-0.7071, 0.7071) * 0.12 + vec2(-0.7071, -0.7071) * 0.05;
const float RANGE = ${RANGE.toFixed(1)};

vec2 gdx, gdy;
float px;

vec3 tex(vec2 uv, float layer) { return textureGrad(uTex, vec3(uv, layer), gdx, gdy).rgb; }
float cover(float d) { return smoothstep(-px, px, d); }
float dec(float v) { return (v - 0.5) * 2.0 * RANGE; }
// Largeur du papier blanc mis à nu par la déchirure : irrégulière, jamais sous le pixel.
float rim(float d, vec4 n) { float w = max(0.075 * (0.45 + 1.1 * n.g), px * 1.1); return 1.0 - smoothstep(w - px, w + px, d); }

// Composition avant → arrière.
vec3 acc; float T; float S;
void lay(float d, float dShadow, vec3 body, vec4 n, float dark) {
  float c = cover(d);
  if (c > 0.0) {
    float r = rim(d, n);
    // Petit pli d'ombre juste derrière le liseré : le papier est légèrement roulé.
    body *= 1.0 - 0.13 * (1.0 - smoothstep(0.08, 0.34, d));
    acc += T * c * S * mix(body, EDGE, r);
    T *= 1.0 - c;
  }
  S *= 1.0 - dark * smoothstep(-0.03 - px, 0.05 + px, dShadow);
}

vec3 water(vec2 q, float d, vec4 n, vec2 uv) {
  // Rangées de vagues festonnées, chacune glissant à l'opposé de la suivante.
  const float H = 0.66, L = 1.35, A = 0.13;
  float k = floor(q.y / H) + 1.0;
  float dirA = mod(k, 2.0) * 2.0 - 1.0;
  float phA = q.x / L + k * 0.37 + dirA * uTime * 0.055 + sin(uTime * 0.6 + k) * 0.05;
  float eA = k * H - A * abs(sin(3.14159 * phA)) * 1.6 + 0.02 * sin(uTime * 1.1 + k * 2.0);
  float row = k;
  float e = eA;
  if (q.y < eA) {
    row = k - 1.0;
    float dirB = mod(row, 2.0) * 2.0 - 1.0;
    float phB = q.x / L + row * 0.37 + dirB * uTime * 0.055 + sin(uTime * 0.6 + row) * 0.05;
    e = row * H - A * abs(sin(3.14159 * phB)) * 1.6 + 0.02 * sin(uTime * 1.1 + row * 2.0);
  }
  float slide = (mod(row, 2.0) * 2.0 - 1.0) * uTime * 0.0093;
  vec3 c = tex(uv + vec2(slide, 0.0), 3.0);
  float tone = fract(sin(row * 12.9898) * 43758.5453);
  c *= 0.9 + 0.16 * tone;
  // Deux feuilles plus profondes au large.
  float deep = smoothstep(-px, px, d - 0.75 - (n.r - 0.5) * 0.9) + smoothstep(-px, px, d - 1.55 - (n.g - 0.5) * 0.8);
  c *= 1.0 - 0.11 * deep;
  float line = q.y - e;
  c = mix(c, c * 0.5 + EDGE * 0.5, (1.0 - smoothstep(0.03, 0.03 + 2.0 * px, line)) * 0.8);
  if (row < k) c *= 1.0 - 0.2 * (1.0 - smoothstep(0.0, 0.12, eA - q.y));
  // Écume : une bande claire le long de la rive.
  float foam = d - 0.2 - (n.g - 0.5) * 0.25 - 0.06 * sin(uTime * 0.9 + n.r * 14.0);
  c = mix(c, mix(c, EDGE, 0.55), 1.0 - smoothstep(-px, px, foam));
  return c;
}

vec3 table(vec2 q, vec4 n) {
  float plank = q.y / 3.4, id = floor(plank);
  float f = fract(plank);
  vec4 g = texture(uNoise, vec2(q.x / 46.0 + id * 0.37, q.y / 5.0 + id * 0.61));
  vec4 g2 = texture(uNoise, vec2(q.x / 15.0 + id * 0.17, q.y / 1.4));
  float v = 0.72 + 0.26 * fract(sin(id * 91.7) * 4375.5) + (g.g - 0.5) * 0.42 + (g2.b - 0.5) * 0.18;
  vec3 c = uWood * v;
  float seam = min(f, 1.0 - f) * 3.4;
  return c * (0.4 + 0.6 * smoothstep(0.02, 0.09 + px, seam));
}

vec3 frame(float dm, vec2 q, vec4 n, vec2 uv) {
  // Marge de la carte : double filet et échelle graduée à l'encre.
  vec3 c = tex(uv, 7.0) * (0.94 + 0.1 * n.r);
  float e = -dm;
  float a = 1.0 - smoothstep(0.02, 0.02 + 1.5 * px, abs(e - 0.42));
  a = max(a, 1.0 - smoothstep(0.02, 0.02 + 1.5 * px, abs(e - 0.72)));
  vec2 o = vec2(max(-vP.x, vP.x - uMap.x), max(-vP.y, vP.y - uMap.y));
  float along = o.x > o.y ? vP.y : vP.x;
  float seg = step(0.5, fract(along / 8.0));
  a = max(a, seg * step(0.42, e) * step(e, 0.72) * step(min(o.x, o.y), 0.0));
  return mix(c, INK, a * 0.78);
}

void main() {
  vec2 q = vec2(vP.x - vP.y, vP.x + vP.y) * 0.70710678;   // axes de l'écran
  vec2 uv = q / 8.0;
  gdx = dFdx(uv); gdy = dFdy(uv);
  px = clamp(length(vec2(length(dFdx(vP)), length(dFdy(vP)))) * 0.55, 0.004, 0.5);

  vec4 n = texture(uNoise, vP / 24.0);
  vec4 nf = texture(uNoise, vP / 7.3);
  float tornA = (n.r - 0.5) * 0.55 + (n.g - 0.5) * 0.30 + (n.b - 0.5) * 0.11;
  float tornB = (n.r - 0.5) * -0.5 + (n.g - 0.5) * 0.34 + (n.b - 0.5) * 0.10;
  vec2 mp = vP;
  float dm = min(min(mp.x, mp.y), min(uMap.x - mp.x, uMap.y - mp.y));
  float edge = dm + (n.g - 0.5) * 0.18 + (n.b - 0.5) * 0.08;

  vec3 col = vec3(0.0);
  float inMap = cover(edge);
  if (inMap > 0.0) {
    vec4 a = texture(uMaskA, vP / uMap), b = texture(uMaskB, vP / uMap);
    vec2 vQ = vP + LIGHT;
#ifdef FINE
    vec4 nq = texture(uNoise, vQ / 24.0);
#else
    vec4 nq = n;
#endif
    float tqA = (nq.r - 0.5) * 0.55 + (nq.g - 0.5) * 0.30 + (nq.b - 0.5) * 0.11;
    float tqB = (nq.r - 0.5) * -0.5 + (nq.g - 0.5) * 0.34 + (nq.b - 0.5) * 0.10;
    vec4 sa = texture(uMaskA, vQ / uMap), sb = texture(uMaskB, vQ / uMap);

    acc = vec3(0.0); T = 1.0; S = 1.0;
    vec4 broad = texture(uNoise, vP / 61.0 + 0.31);
    float tone = 0.93 + 0.14 * broad.r;

    // ── Feuille inexplorée
    vec2 f = texture(uFog, vP / uMap).rg, fs = texture(uFog, vQ / uMap).rg;
    float dF = (0.5 - f.r) * 1.7 + tornA * 0.9, dFs = (0.5 - fs.r) * 1.7 + tqA * 0.9;
    if (dF > -0.5 || dFs > -0.2) {
      // Deux échelles mêlées et des croquis tirés au sort : aucune répétition visible de loin.
      vec3 p = mix(tex(uv * 0.75, 7.0), tex(uv.yx * 0.31 + 0.37, 7.0), 0.55) * (0.95 + 0.1 * broad.g);
      vec2 g = uv * 0.42 * 5.0;
      g.y += 0.5 * mod(floor(g.x), 2.0);
      vec2 cell = floor(g);
      float h = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453), id = floor(h * 25.0);
      if (id == 12.0 && fract(h * 977.0) > 0.3) id = 7.0;
      float ink = textureGrad(uDoodle, (vec2(mod(id, 5.0), floor(id / 5.0)) + fract(g)) / 5.0, gdx * 0.42, gdy * 0.42).r;
      p = mix(p, INK, ink * 0.42 * smoothstep(0.1, 0.7, dF));
      lay(dF, dFs, p, n, 0.34);
    }

    // ── Gué : planches posées sur l'eau
    float dB = dec(b.g) + tornB * 0.25;
    if (T > 0.004 && dB > -0.4) {
      float ax = texelFetch(uMaskB, ivec2(vP * 4.0), 0).b * 3.14159;
      float s = dot(vP, vec2(cos(ax), sin(ax))) / 0.36;
      float id = floor(s), g = abs(fract(s) - 0.5) * 2.0;
      vec3 wood = vec3(0.60, 0.43, 0.27) * (0.82 + 0.34 * fract(sin(id * 57.3) * 953.1)) * (0.9 + 0.25 * (nf.g - 0.5));
      wood = mix(wood, INK, smoothstep(0.80 - px * 3.0, 0.92, g) * 0.75);
      lay(dB + 0.06 * sin(id * 7.0), dec(sb.g) + tqB * 0.25, wood, n, 0.4);
    }

    // ── Roche en terrasses
    float dR = dec(b.r) + tornB * 0.7, dRs = dec(sb.r) + tqB * 0.7;
    if (T > 0.004 && dR > -0.4) {
      vec3 r = tex(uv, 4.0) * tone;
      if (dR > 0.7) lay(dR - 1.35, dRs - 1.35, r * 1.12, nf, 0.24);
      if (T > 0.004) lay(dR - 0.68, dRs - 0.68, r * 1.03, nf, 0.24);
      if (T > 0.004) lay(dR, dRs, r * 0.94, n, 0.3);
    }
    // ── Sous-bois
    float dO = dec(a.a) + tornA * 0.8, dOs = dec(sa.a) + tqA * 0.8;
    if (T > 0.004 && dO > -0.4) lay(dO, dOs, tex(uv, 5.0) * uSheet.z * tone, n, 0.26);
    // ── Chemin, puis terre battue
    float dC = dec(a.b) + tornB * 0.42, dCs = dec(sa.b) + tqB * 0.42;
    if (T > 0.004 && dC > -0.4) lay(dC, dCs, tex(uv, 2.0) * tone, n, 0.2);
    float dD = dec(a.g) + tornA * 0.6, dDs = dec(sa.g) + tqA * 0.6;
    if (T > 0.004 && dD > -0.4) lay(dD, dDs, tex(uv, 1.0) * tone, n, 0.22);

    // ── Sol du biome, en deux feuilles de teinte voisine
    float dG = -dec(a.r) + tornA * 0.65, dGs = -dec(sa.r) + tqA * 0.65;
    if (T > 0.004 && dG > -0.5) {
      vec3 g = tex(uv, 0.0) * tone;
      float d2 = min(dec(b.a) + tornB * 0.6, dG - 0.5), d2s = min(dec(sb.a) + tqB * 0.6, dGs - 0.5);
      if (d2 > -0.3) lay(d2, d2s, g * uSheet.x, nf, 0.13);
      if (T > 0.004) lay(dG, dGs, g * uSheet.y, n, 0.36);
    }
    if (T > 0.004) acc += T * S * water(q, dec(a.r) - tornA * 0.65, n, uv);
    col = acc;

    // Exploré mais hors de vue : papier délavé, hachures au crayon.
    float seen = smoothstep(0.2, 0.8, f.g + (n.g - 0.5) * 0.35);
    float lum = dot(col, vec3(0.3, 0.55, 0.15));
    vec3 faded = mix(vec3(lum), col, 0.35) * 0.62 + vec3(0.300, 0.283, 0.248);
    float hatch = smoothstep(0.86, 0.98, abs(fract((q.x + q.y * 0.35 + n.g * 0.14) * 3.2) - 0.5) * 2.0);
    faded *= 1.0 - 0.07 * hatch * smoothstep(0.045, 0.02, px);
    col = mix(mix(faded, col, seen), col, cover(dF - 0.08));
    col = mix(col, EDGE, rim(edge, n) * 0.95);
  }
  if (inMap < 1.0) {
    // Marge de parchemin, puis la table.
    float sheetD = dm + 1.55 + (n.g - 0.5) * 0.05;
    vec3 under = vec3(0.0);
    float c = cover(sheetD);
    if (c > 0.0) {
      under = mix(frame(dm, q, n, uv), EDGE, rim(sheetD, n) * 0.7);
      vec2 so = vP + LIGHT * 1.6;
      float ds = min(min(so.x, so.y), min(uMap.x - so.x, uMap.y - so.y));
      under *= 1.0 - 0.32 * smoothstep(-0.05, 0.1, ds);
    }
    if (c < 1.0) {
      vec2 so = vP + LIGHT * 3.2;
      float ds = min(min(so.x, so.y), min(uMap.x - so.x, uMap.y - so.y)) + 1.55;
      vec3 w = table(q, n) * (1.0 - 0.5 * smoothstep(-0.35, 0.25, ds));
      float far = length(max(vec2(0.0), abs(vP - uMap * 0.5) - uMap * 0.5));
      w *= mix(1.0, 0.45, smoothstep(4.0, 34.0, far));
      under = mix(w, under, c);
    }
    col = mix(under, col, inMap);
  }
  // Grain du papier.
  col *= 0.925 + 0.15 * nf.a;
  outColor = vec4(col, 1.0);
}`;
