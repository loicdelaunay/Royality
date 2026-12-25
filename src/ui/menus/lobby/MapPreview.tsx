import type { ComponentChildren, JSX } from 'preact';
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { MapSpec } from '../../../sim/types.ts';
import { t } from '../../../i18n/index.ts';
import { drawMap } from './preview-draw.ts';
import { fitMap, type Projection } from './preview-shapes.ts';
import { getMap, mapName } from './useMap.ts';

export interface MapPreviewProps {
  map: MapSpec;
  /** Repère à poser sur chaque départ (index de MapData.starts), en coordonnées de l'aperçu. */
  marker?: (start: number, x: number, y: number) => ComponentChildren;
  class?: string;
}
/** Aperçu de la carte, redessiné à la taille de sa boîte. */
export function MapPreview({ map, marker, class: cls }: MapPreviewProps): JSX.Element {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const key = JSON.stringify(map);
  const data = useMemo(() => getMap(map), [key]);
  const pr: Projection | null = useMemo(() => (data && size && size.w > 40 && size.h > 30 ? fitMap(data.w, data.h, size.w, size.h) : null), [data, size]);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const read = (): void => { const w = el.clientWidth, h = el.clientHeight; setSize((s) => (s && s.w === w && s.h === h ? s : { w, h })); };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useLayoutEffect(() => {
    const cv = canvas.current;
    if (!cv || !data || !pr) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(pr.width * dpr); cv.height = Math.round(pr.height * dpr);
    const g = cv.getContext('2d');
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawMap(g, data, pr);
  }, [data, pr]);

  return (
    <div class={`mappv${cls ? ` ${cls}` : ''}`} ref={box}>
      {data === null && <p class="mappv__error">{t('lobby.mapError')}</p>}
      {pr && data && (
        <div class="mappv__stage" style={{ width: `${pr.width}px`, height: `${pr.height}px` }}>
          <canvas ref={canvas} role="img" aria-label={t('lobby.mapAria', { name: mapName(map), n: data.starts.length })} style={{ width: `${pr.width}px`, height: `${pr.height}px` }} />
          {marker && data.starts.map((s, i) => { const [x, y] = pr.at(s.x, s.y); return marker(i, x, y); })}
        </div>
      )}
    </div>
  );
}
