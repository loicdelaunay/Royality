/** Logo en lettres découpées, trois papiers et aucun trait : ombre sur la scène, feuille crème, lettre posée dessus. Le point du i est une couronne. */
import type { JSX } from 'preact';
import { LOGO, LOGO_WIDTH } from './logo-paths.ts';

const LETTER = '#2d4057', CROWN_FILL = '#e4ab30', BASE = '#fbf5e8', SHADE = '#23170a';
const CROWN = 'M-10.5 1L-13-14L-5.5-7.5L0-18.5L5.5-7.5L13-14L10.5 1Z';

export function Logo({ class: cls }: { class?: string }): JSX.Element {
  const i = LOGO[5]!;
  const shapes = [
    ...LOGO.map((l, k) => ({ key: String(k), d: l.d, tr: `translate(${l.x} ${l.dy}) rotate(${l.tilt * 0.6} ${l.w / 2} -24)`, fill: LETTER })),
    { key: 'c', d: CROWN, tr: `translate(${i.x + i.w / 2 + 1} -55) rotate(7)`, fill: CROWN_FILL },
  ];
  const layer = (over: JSX.IntrinsicElements['g']): JSX.Element => <g {...over}>{shapes.map((s) => <path key={s.key} d={s.d} transform={s.tr} />)}</g>;
  return (
    <svg class={`logo${cls ? ` ${cls}` : ''}`} viewBox={`-10 -84 ${LOGO_WIDTH + 18} 118`} role="img" aria-label="Royality" stroke-linejoin="round">
      {layer({ fill: SHADE, stroke: SHADE, 'stroke-width': 11, opacity: 0.32, transform: 'translate(3 6)' })}
      {layer({ fill: BASE, stroke: BASE, 'stroke-width': 11 })}
      {layer({ fill: SHADE, opacity: 0.26, transform: 'translate(1.4 2.6)' })}
      {shapes.map((s) => <path key={s.key} d={s.d} transform={s.tr} fill={s.fill} />)}
    </svg>
  );
}
