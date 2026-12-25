/** Shaders des découpes debout, de leurs ombres et de leurs silhouettes cachées. */
import { CARD_TILT } from './camera.ts';

export const FADED = /* glsl */ `
vec3 faded(vec3 c) { return mix(vec3(dot(c, vec3(0.3, 0.55, 0.15))), c, 0.35) * 0.62 + vec3(0.300, 0.283, 0.248); }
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
    float pop = smoothstep(0.40, 0.66, fog.r);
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
  // Silhouette rabattue au sol, vers la droite et un peu vers le fond.
  const vec3 CAST = vec3(0.70710678, 0.0, -0.70710678) * 0.70 + vec3(-0.70710678, 0.0, -0.70710678) * 0.20;
  vec3 P = vec3(iPos.x, 0.0, iPos.z) + RIGHT * l.x + AWAY * (l.y * sin(lean)) + CAST * (l.y * cos(lean) + iPos.y);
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
  vThick = vec2(0.032 / max(w, 0.05), 0.032 / max(iGeo.y, 0.05));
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

const vec3 SIDE = vec3(0.80, 0.745, 0.635);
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
  outColor = vec4(0.09, 0.06, 0.05, 0.30 * a * mix(0.55, 1.0, vFx.y) * smoothstep(0.0, 0.6, vFx.z));
#elif defined(GHOST)
  if (t.a < 0.5 || abs(vFx.x) > 0.2 || vFx.z < 0.9) discard;
  outColor = vec4(mix(vTint.rgb, vec3(0.96, 0.93, 0.87), 0.3), 0.55);
#else
  float a = crisp(t.a);
  vec3 c = t.rgb / max(t.a, 0.02);
#ifdef THICK
  // Tranche du carton, visible en bas à droite.
  if (a < 1.0) {
    float b = crisp(page(vC - vThick).a);
    c = mix(SIDE, c, a);
    a = max(a, b);
  }
#endif
  if (a < 0.02) discard;
  float m = max(0.0, min(c.r, c.b) - c.g);
  c = vec3(c.r - m, c.g, c.b - m) + m * vTint.rgb * 1.15;
  c = mix(c, vTint.a > 0.0 ? vec3(1.0, 0.985, 0.94) : vec3(0.86, 0.22, 0.14), min(abs(vTint.a), 1.0) * 0.85);
  c = mix(faded(c), c, smoothstep(0.2, 0.8, vFx.y));
  if (vFx.x < 0.0) {
    // Chantier : au-dessus de la ligne d'avancement, le bâtiment n'est encore qu'un croquis sur papier.
    float n = texture(uNoise, vC * 0.35 + vRect.xy * 7.0).g;
    float k = vC.y - (1.0 + vFx.x) + (n - 0.5) * 0.09;
    float dark = 1.0 - smoothstep(0.10, 0.62, dot(c, vec3(0.3, 0.55, 0.15)));
    vec3 plan = mix(vec3(0.93, 0.89, 0.79), vec3(0.36, 0.42, 0.50), dark * 0.85);
    plan *= 1.0 - 0.10 * step(0.86, fract(vC.y * 14.0)) - 0.10 * step(0.86, fract(vC.x * 14.0));
    float w = max(fwidth(vC.y), 0.004);
    c = mix(plan, c, smoothstep(-w, w, k));
    c = mix(c, vec3(0.968, 0.941, 0.880), 1.0 - smoothstep(0.012, 0.012 + w, abs(k)));
  }
  if (vFx.x > 0.0) {
    // Le papier se consume : bord brun, puis plus rien.
    float n = texture(uNoise, vC * 0.38 + vRect.xy).g * 0.7 + texture(uNoise, vC * 0.5 + vRect.zw).r * 0.3;
    float k = (n - 0.18) / 0.64 - vFx.x * 1.12 + 0.06;
    if (k < 0.0) discard;
    c = mix(vec3(0.24, 0.13, 0.07), c, smoothstep(0.0, 0.10, k));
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
