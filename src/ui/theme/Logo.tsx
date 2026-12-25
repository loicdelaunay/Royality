/** Logo en lettres découpées : ombre nette, bord blanc, trait d'encre, aplat. Le point du i est une couronne. */
import type { JSX } from 'preact';
import { LOGO, LOGO_WIDTH } from './logo-paths.ts';

const FILLS = ['#b3372b', '#e0a526', '#6f8f4e', '#3a6ea5', '#e0a526', '#b3372b', '#6f8f4e', '#e0a526'];
const CROWN = 'M-10 0L-12.5-13.5L-5.5-8L0-17L5.5-8L12.5-13.5L10 0Z';

export function Logo({ class: cls }: { class?: string }): JSX.Element {
  const i = LOGO[5]!;
  const cx = i.x + i.w / 2;
  const at = (l: (typeof LOGO)[number]): string => `translate(${l.x} ${l.dy}) rotate(${l.tilt} ${l.w / 2} -24)`;
  const shapes = [
    ...LOGO.map((l, k) => ({ key: `${k}`, d: l.d, tr: at(l), fill: FILLS[k]!, pop: k })),
    { key: 'c', d: CROWN, tr: `translate(${cx + 1} -54) rotate(9)`, fill: '#e0a526', pop: 5 },
  ];
  return (
    <svg class={`logo${cls ? ` ${cls}` : ''}`} viewBox={`-12 -86 ${LOGO_WIDTH + 18} 120`} role="img" aria-label="Royality" stroke-linejoin="round">
      <g fill="#120d08" stroke="#120d08" stroke-width="13" opacity="0.38" transform="translate(4 6)">{shapes.map((s) => <path key={s.key} d={s.d} transform={s.tr} />)}</g>
      <g fill="#fffaf0" stroke="#fffaf0" stroke-width="13">{shapes.map((s) => <path key={s.key} d={s.d} transform={s.tr} />)}</g>
      {shapes.map((s) => (
        <g key={s.key} transform={s.tr}>
          <path d={s.d} fill="#2b2118" stroke="#2b2118" stroke-width="4.4" />
          <path d={s.d} fill={s.fill} />
        </g>
      ))}
    </svg>
  );
}
