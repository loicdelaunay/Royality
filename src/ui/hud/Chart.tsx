/** Courbe de fin de partie : or gagné ou puissance, un trait par royaume, avec lecture au survol ou au doigt. */
import type { JSX } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { t } from '../../i18n/index.ts';
import { TICKS_PER_SECOND } from '../../sim/types.ts';
import { clock, num } from './format.ts';

export interface Series { slot: number; name: string; hex: string; points: readonly number[] }
/** Un échantillon toutes les 30 s (PlayerStats.timeline). */
const SAMPLE_MIN = 0.5;
const PAD = { l: 46, r: 12, t: 12, b: 24 };

/** Graduation « ronde » : 1, 2 ou 5 fois une puissance de dix. */
export function niceStep(max: number, count: number): number {
  const raw = Math.max(1, max) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const f = raw / mag;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * mag;
}
/** Écarte les étiquettes de bout de ligne qui se chevauchent, sans changer leur ordre. */
export function spread(ys: readonly number[], gap: number, lo: number, hi: number): number[] {
  const order = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y || a.i - b.i);
  let prev = lo - gap;
  for (const o of order) { o.y = Math.max(o.y, prev + gap); prev = o.y; }
  const over = prev - hi;
  if (over > 0) { let next = hi + gap; for (const o of [...order].reverse()) { o.y = Math.min(o.y, next - gap); next = o.y; } }
  const out = [...ys];
  for (const o of order) out[o.i] = o.y;
  return out;
}

export function Chart({ series, label }: { series: readonly Series[]; label: string }): JSX.Element {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(600);
  const [at, setAt] = useState<number | null>(null);
  const h = innerHeight <= 600 ? 132 : w < 480 ? 170 : 210;
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const watch = new ResizeObserver(() => setW(Math.max(240, el.clientWidth)));
    watch.observe(el);
    setW(Math.max(240, el.clientWidth));
    return () => watch.disconnect();
  }, []);
  const n = Math.max(0, ...series.map((s) => s.points.length));
  if (n < 2) return <p class="h-empty">{t('hud.end.noChart')}</p>;
  const names = Math.min(110, Math.max(...series.map((s) => s.name.length)) * 7.6 + 14);
  const x1 = w - PAD.r - names, y0 = h - PAD.b;
  const peak = Math.max(1, ...series.flatMap((s) => s.points));
  const step = niceStep(peak, h < 150 ? 3 : 4), top = Math.ceil(peak / step) * step;
  const X = (i: number): number => PAD.l + (i / (n - 1)) * (x1 - PAD.l);
  const Y = (v: number): number => y0 - (v / top) * (y0 - PAD.t);
  const totalMin = (n - 1) * SAMPLE_MIN;
  const xStep = Math.max(1, niceStep(totalMin, w < 480 ? 4 : 7));
  const ends = spread(series.map((s) => Y(s.points[s.points.length - 1] ?? 0)), 15, PAD.t + 4, y0 - 2);
  const move = (e: PointerEvent): void => {
    const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
    setAt(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left - PAD.l) / (x1 - PAD.l)) * (n - 1)))));
  };
  const key = (e: KeyboardEvent): void => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    setAt(Math.max(0, Math.min(n - 1, (at ?? 0) + d)));
  };
  const read = at === null ? [] : series.filter((s) => s.points[at] !== undefined).map((s) => ({ s, v: s.points[at]! })).sort((a, b) => b.v - a.v || a.s.slot - b.s.slot);
  return (
    <div class="h-chart" ref={box}>
      <svg width={w} height={h} role="img" aria-label={label} tabIndex={0} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(null)} onKeyDown={key} onBlur={() => setAt(null)}>
        {Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step).map((v) => (
          <g key={v}><line x1={PAD.l} x2={x1} y1={Y(v)} y2={Y(v)} class={v ? 'h-chart__grid' : 'h-chart__base'} /><text x={PAD.l - 7} y={Y(v) + 4} text-anchor="end">{num(v)}</text></g>))}
        {Array.from({ length: Math.floor(totalMin / xStep) + 1 }, (_, i) => i * xStep).map((m) => <text key={m} x={X(m / SAMPLE_MIN)} y={h - 6} text-anchor="middle">{t('hud.end.minute', { n: m })}</text>)}
        {at !== null && <line x1={X(at)} x2={X(at)} y1={PAD.t} y2={y0} class="h-chart__cross" />}
        {series.map((s) => {
          const d = s.points.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join('');
          // Liseré d'encre : un royaume blanc ou jaune reste lisible sur le papier.
          return <g key={s.slot}><path d={d} class="h-chart__ink" /><path d={d} class="h-chart__line" stroke={s.hex} /></g>;
        })}
        {series.map((s, i) => {
          const last = s.points.length - 1;
          if (last < 0) return null;
          return <g key={s.slot}><circle cx={X(last)} cy={Y(s.points[last]!)} r="4" fill={s.hex} class="h-chart__dot" /><line x1={X(last) + 5} y1={Y(s.points[last]!)} x2={x1 + 8} y2={ends[i]} class="h-chart__lead" /><text x={x1 + 11} y={ends[i]! + 4} class="h-chart__name">{s.name}</text></g>;
        })}
        {read.map(({ s, v }) => <circle key={s.slot} cx={X(at!)} cy={Y(v)} r="4.5" fill={s.hex} class="h-chart__dot" />)}
      </svg>
      {at !== null && (
        <div class="h-chart__tip" style={X(at) > w / 2 ? { right: `${w - X(at) + 12}px` } : { left: `${X(at) + 12}px` }}>
          <strong class="num">{clock(at * SAMPLE_MIN * 60 * TICKS_PER_SECOND)}</strong>
          <dl>{read.map(({ s, v }) => <div key={s.slot}><dt><i class="h-dot" style={{ background: s.hex }} />{s.name}</dt><dd class="num">{num(v)}</dd></div>)}</dl>
        </div>
      )}
    </div>
  );
}
