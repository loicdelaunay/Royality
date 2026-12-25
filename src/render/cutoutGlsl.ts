/** Shaders des découpes debout, de leurs ombres et de leurs silhouettes cachées. */
import { CARD_TILT } from './camera.ts';

export const FADED = /* glsl */ `
// Hors de vue : comme sous une feuille de calque.
vec3 faded(vec3 c) { return mix(vec3(dot(c, vec3(0.3, 0.55, 0.15))), c, 0.42) * 0.60 + vec3(0.312, 0.298, 0.266); }
`;

export const CUTOUT_VERT = /* glsl */ `
precision highp float;
uniform mat4 projectionMatrix, viewMatrix;
uniform sampler2D uFog;
uniform vec2 uMapSize;
uniform float uTime, uStretch;
uniform vec4 uFocus[6];
in vec2 corner;
in vec4 iPos, iUv, iGeo, iMove, iTint, iFx;
out vec2 vC;
flat out vec4 vRect;
flat out vec4 vTint;
flat out vec4 vFx;      // dissolution, visibilité, opacité, miroir
flat out vec2 vThick;

const vec3 RIGHT = vec3(0.70710678, 0.0, -0.70710678);
const vec3 AWAY = vec3(-0.70710678, 0.0, -0.70710678);
const float TILT = ${CARD_TILT.toFixed(5)};
const float PAD = 0.045;

void main() {
  float w = abs(iGeo.x), mirror = iGeo.x < 0.0 ? 1.0 : 0.0;
  vec2 c = corner * (1.0 + 2.0 * PAD) - PAD;
  float ax = mix(iGeo.z, 1.0 - iGeo.z, mirror);
  float tall = iGeo.y * uStretch;
  vec2 l = vec2((c.x - ax) * w * iMove.z, (iGeo.w - c.y) * tall * iMove.w);
  float lean = iMove.y;
  vec2 fog = iFx.y > 1.5 ? vec2(1.0) : texture(uFog, iPos.xz / uMapSize).rg;
  float gone = 0.0;
  if (iFx.y > 0.5 && iFx.y < 1.5) {
    // Décor : se redresse quand la feuille inexplorée se retire.
    float pop = smoothstep(0.47, 0.58, fog.r);
    lean += (1.0 - pop) * 0.9;
    l.y *= mix(0.12, 1.0, pop);
    gone = step(pop, 0.001);
  }
  float up01 = clamp(l.y / tall, 0.0, 1.0);
  l.x += max(iFx.z, 0.0) * up01 * up01 * (sin(uTime * 1.25 + iPos.x * 0.55 + iPos.z * 0.35) + 0.45 * sin(uTime * 2.9 + iPos.x * 2.1 - iPos.z));
  float cr = cos(iMove.x), sr = sin(iMove.x);
  l = vec2(l.x * cr + l.y * sr, l.y * cr - l.x * sr);

  float opacity = iFx.w;
#ifdef FOCUS
  for (int i = 0; i < 6; i++) {
    vec4 f = uFocus[i];
    if (f.w <= 0.0) continue;
    vec2 d = iPos.xz - f.xy;
    float side = abs(dot(d, RIGHT.xz)), front = -dot(d, AWAY.xz);
    float hit = smoothstep(w * 0.42 + f.z, w * 0.25, side) * step(0.02, front) * smoothstep(iGeo.y * 1.35, iGeo.y * 0.9, front);
    opacity = min(opacity, mix(1.0, 0.34, hit * f.w));
  }
#endif

#ifdef SHADOW
  // Silhouette rabattue au sol derrière la carte, vers la droite : assez de profondeur pour garder sa forme.
  const vec3 CAST = RIGHT * 0.36 + AWAY * 0.46;
  float up = l.y / uStretch * cos(lean) + iPos.y;
  vec3 P = vec3(iPos.x, 0.0, iPos.z) + RIGHT * l.x + AWAY * (min(up, 0.0) + l.y * sin(lean)) + CAST * max(up, 0.0);
#else
  float a = TILT + lean;
  vec3 P = iPos.xyz + RIGHT * l.x + (AWAY * sin(a) + vec3(0.0, cos(a), 0.0)) * l.y;
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0);
#ifndef SHADOW
  // Tri : la profondeur est celle d'un point avancé de « bias » tuiles vers la caméra, sans changer l'image.
  vec4 s = projectionMatrix * viewMatrix * vec4(P - AWAY * iPos.w, 1.0);
  gl_Position.z = s.z / s.w * gl_Position.w;
#endif
#ifdef GHOST
  // Un corps à terre ne se devine pas à travers les murs.
  if (iFx.z < 0.0) gone = 1.0;
#endif
  if (gone > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vC = c; vRect = iUv; vTint = iTint;
  vFx = vec4(iFx.x, fog.g, opacity, mirror);
  vThick = vec2(0.030 / max(w, 0.05), 0.044 / max(iGeo.y, 0.05));
}`;

export const CUTOUT_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uPage, uNoise;
in vec2 vC;
flat in vec4 vRect;
flat in vec4 vTint;
flat in vec4 vFx;
flat in vec2 vThick;
out vec4 outColor;

const vec3 SIDE = vec3(0.60, 0.53, 0.43), EDGE = vec3(0.976, 0.953, 0.898);
${FADED}
vec4 page(vec2 c) {
  vec2 k = vec2(mix(c.x, 1.0 - c.x, vFx.w), c.y);
  vec4 t = texture(uPage, mix(vRect.xy, vRect.zw, clamp(k, 0.0, 1.0)), -0.7);
  vec2 e = step(vec2(0.0), k) * step(k, vec2(1.0));
  return t * e.x * e.y;
}
float crisp(float a) { return clamp((a - 0.5) / max(fwidth(a), 0.001) + 0.5, 0.0, 1.0); }
float grain() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); }

void main() {
  vec4 t = page(vC);
#ifdef SHADOW
  float a = crisp(t.a);
  if (a < 0.05 || vFx.x > 0.6 || vC.y < 1.0 + vFx.x - step(0.0, vFx.x)) discard;
  outColor = vec4(0.13, 0.10, 0.10, 0.32 * a * mix(0.55, 1.0, vFx.y) * smoothstep(0.0, 0.6, vFx.z));
#elif defined(GHOST)
  if (t.a < 0.5 || abs(vFx.x) > 0.2 || vFx.z < 0.9) discard;
  outColor = vec4(mix(vTint.rgb, EDGE, 0.3), 0.5);
#else
  float a = crisp(t.a);
  vec3 c = t.rgb / max(t.a, 0.02);
#ifdef THICK
  // Tranche du carton, en bas à droite : le bord crème se détache même sur la neige.
  if (a < 1.0) {
    float b = crisp(page(vC - vThick).a);
    c = mix(SIDE, c, a);
    a = max(a, b);
  }
#endif
  if (a < 0.02) discard;
  // Tissu du royaume : le magenta, même un peu délavé, devient la couleur franche du joueur.
  float m = max(0.0, min(c.r, c.b) - c.g), v = max(c.r, c.b), k = m / max(v, 0.01);
  c = mix(vec3(c.r - m, c.g, c.b - m) / max(1.0 - k, 0.25), vTint.rgb * min(v * 1.12, 1.08), smoothstep(0.0, 0.72, k));
  c = mix(c, vTint.a > 0.0 ? vec3(1.0, 0.985, 0.94) : vec3(0.86, 0.22, 0.14), min(abs(vTint.a), 1.0) * 0.85);
  c = mix(faded(c), c, smoothstep(0.2, 0.8, vFx.y));
  if (vFx.x < 0.0) {
    // Chantier : au-dessus de la ligne d'avancement, la pièce est encore en papier vierge.
    float k = vC.y - (1.0 + vFx.x) + (texture(uNoise, vC * 0.12 + vRect.xy * 7.0).r - 0.5) * 0.10, w = max(fwidth(vC.y), 0.004);
    float lum = dot(c, vec3(0.3, 0.55, 0.15));
    vec3 plan = mix(vec3(0.80, 0.74, 0.62), vec3(0.93, 0.88, 0.77), smoothstep(0.30, 0.42, lum));
    plan = mix(plan, EDGE, step(0.86, lum));
    c = mix(plan, c, smoothstep(-w, w, k));
    c = mix(c, EDGE, 1.0 - smoothstep(0.010, 0.010 + w, abs(k)));
  }
  if (vFx.x > 0.0) {
    // Le papier s'en va par morceaux, bord clair.
    float n = texture(uNoise, vC * 0.38 + vRect.xy).g * 0.5 + texture(uNoise, vC * 0.5 + vRect.zw).r * 0.5;
    float k = (n - 0.18) / 0.64 - vFx.x * 1.12 + 0.06;
    if (k < 0.0) discard;
    c = mix(EDGE, c, step(0.05, k));
  }
#ifdef SMOOTH
  // Transparence par couverture d'échantillons : pas de tri, et pas de grain visible.
  a *= vFx.z;
  if (a < 0.02) discard;
#else
  if (a < 0.5 || (vFx.z < 0.999 && grain() > vFx.z)) discard;
  a = 1.0;
#endif
  outColor = vec4(c, a);
#endif
}`;
