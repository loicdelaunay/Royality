/** Décors découpés : la scène de l'écran titre, le fond des autres écrans, et le rideau. Rien que des aplats et leurs ombres. */
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { fetchAtlas } from '../../assets/placeholder/remote.ts';
import { spriteUrl } from '../../assets/url.ts';
import { settings } from '../store.ts';
import type { Curtain } from './flow.ts';

const SHADE = '#23170a';
/** Une pièce de papier et l'ombre nette qu'elle jette sur celle du dessous. */
export function Piece({ d, fill, dx = 3, dy = 5, shade = 0.24 }: { d: string; fill: string; dx?: number; dy?: number; shade?: number }): JSX.Element {
  return <><path d={d} fill={SHADE} fill-opacity={shade} transform={`translate(${dx} ${dy})`} /><path d={d} fill={fill} /></>;
}

/** Le ciel de l'illustration : ce qui la prolonge doit avoir sa couleur. */
const SKY = '#c6dae1';
const BRICK = { deep: '#6f261c', mid: '#853023', front: '#9b3a2c' };

/** Un pan de rideau tombant, en trois feuilles : la plus sombre dépasse vers la scène. */
function Drape({ flip }: { flip?: boolean }): JSX.Element {
  return (
    <svg class="drape" viewBox="0 0 108 400" preserveAspectRatio="none" aria-hidden="true" style={flip ? { transform: 'scaleX(-1)' } : undefined}>
      <Piece d="M0 0H101C97 70 106 130 101 210S105 330 101 400H0Z" fill={BRICK.deep} dx={2} dy={0} />
      <Piece d="M0 0H76C71 80 81 150 75 230S80 340 75 400H0Z" fill={BRICK.mid} dx={2} dy={0} />
      <Piece d="M0 0H43C38 90 48 160 42 250S46 340 42 400H0Z" fill={BRICK.front} dx={2} dy={0} />
    </svg>
  );
}
/** Rideau de transition : deux pans qui se rejoignent au centre. */
export function CurtainCall({ state }: { state: Curtain }): JSX.Element | null {
  if (state === 'open') return null;
  return <div class={`callcurtain callcurtain--${state}`} aria-hidden="true"><div><Drape /></div><div><Drape flip /></div></div>;
}

/** Grande illustration : undefined tant qu'on la cherche, null si l'atlas ne l'a pas (l'écran dessine alors la sienne). */
export function useSceneArt(id: string): string | null | undefined {
  const [src, setSrc] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    void fetchAtlas()
      .then((a) => (a && (a.files[id] || a.sprites[id]) ? spriteUrl(id) : null))
      .then((u) => { if (live) setSrc(u); }, () => { if (live) setSrc(null); });
    return () => { live = false; };
  }, [id]);
  return src;
}

/** Le château, en grandes pièces : trois tours, un donjon, une porte. */
const CASTLE: readonly [d: string, fill: string][] = [
  ['M-118-150 -30-154 -30 0-118 0z', '#dcc9a0'], ['M30-154 118-150 118 0 30 0z', '#d3be92'],
  ['M-62-268-62-292-40-292-40-280-14-280-14-292 14-292 14-280 40-280 40-292 62-292 62-268 56-40-56-40z', '#f1e5c9'],
  ['M-150-186-90-188-88 4-152 4z', '#eadbb8'], ['M90-188 150-186 152 4 88 4z', '#e2d0a7'],
  ['M-160-184-120-268-80-184z', '#2f4a68'], ['M80-184 120-268 160-184z', '#2f4a68'],
  ['M-74-104-74-126-50-126-50-114-12-114-12-126 12-126 12-114 50-114 50-126 74-126 74-104 74 6-74 6z', '#f6ecd6'],
  ['M-27 6V-44a27 27 0 0 1 54 0V6z', '#6d4a33'],
];
const SLITS = 'M-7-182v-24a7 7 0 0 1 14 0v24zM-126-116v-22a6 6 0 0 1 12 0v22zM114-116v-22a6 6 0 0 1 12 0v22z';
const FLAGS = 'M0-292v-58l54 15-54 17zM-120-266v-44l-40 12 40 13zM120-266v-44l40 12-40 13z';
const Castle = (): JSX.Element => (
  <g transform="translate(980 590) scale(0.98)">
    <g fill="#fbf5e8" stroke="#fbf5e8" stroke-width="15" stroke-linejoin="round">{CASTLE.map(([d]) => <path key={d} d={d} />)}<path d={FLAGS} /></g>
    <path d={FLAGS} fill="#b3372b" />
    {CASTLE.map(([d, fill]) => <Piece key={d} d={d} fill={fill} shade={0.2} dx={3} dy={4} />)}
    <path d={SLITS} fill="#3a3128" />
  </g>
);

/** La scène du titre emplit l'écran : à droite les quatre royaumes, à gauche le calme où se pose le menu. Suit très doucement la souris. */
export function TitleScene(): JSX.Element {
  const root = useRef<HTMLDivElement>(null);
  const still = settings.reducedMotion.value;
  const art = useSceneArt('s/title');
  useEffect(() => {
    if (still) return;
    // Posé sur l'écran entier : le menu, au premier plan, glisse à contresens.
    const host = root.current?.parentElement;
    let raf = 0, tx = 0, ty = 0, x = 0, y = 0;
    const step = (): void => {
      x += (tx - x) * 0.08; y += (ty - y) * 0.08;
      host?.style.setProperty('--px', x.toFixed(4));
      host?.style.setProperty('--py', y.toFixed(4));
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.002 ? requestAnimationFrame(step) : 0;
    };
    const move = (e: PointerEvent): void => {
      if (e.pointerType !== 'mouse') return;
      tx = (e.clientX / innerWidth) * 2 - 1; ty = (e.clientY / innerHeight) * 2 - 1;
      if (!raf) raf = requestAnimationFrame(step);
    };
    addEventListener('pointermove', move, { passive: true });
    return () => { removeEventListener('pointermove', move); cancelAnimationFrame(raf); };
  }, [still]);
  return (
    <div class="theatre" ref={root} aria-hidden="true">
      <div class="theatre__scene">
        {art && <img src={art} alt="" class="theatre__art" draggable={false} />}
        {art === null && (
          <svg class="theatre__art" viewBox="0 0 1344 756" preserveAspectRatio="xMaxYMid slice">
            <path d="M0 0H1344V756H0z" fill={SKY} />
            <Piece d="M1040 78a93 93 0 1 0 .1 0z" fill="#ecc96f" shade={0.14} />
            <Piece d="M0 330C140 290 250 400 390 408S620 300 780 320 1160 330 1344 300V756H0z" fill="#f1e6cd" dx={0} dy={-5} shade={0.14} />
            <Castle />
            <Piece d="M0 512C150 480 330 560 520 590S900 520 1344 560V756H0z" fill="#8ca35c" dx={0} dy={-6} shade={0.2} />
            <Piece d="M0 700C220 610 500 620 760 660S1160 620 1344 640V756H0z" fill="#56733d" dx={0} dy={-6} shade={0.24} />
          </svg>
        )}
      </div>
      {/* Téléphone debout : une feuille de ciel porte le menu, la scène entière pend dessous. */}
      <svg class="theatre__sky" viewBox="0 0 600 600" preserveAspectRatio="none">
        <Piece d="M0 0H600V560C500 592 410 596 300 578S110 560 0 588z" fill={SKY} dx={0} dy={7} shade={0.22} />
      </svg>
    </div>
  );
}

/** Fond calme des autres écrans : deux feuilles bleu nuit, comme l'envers du décor. */
export function Backstage(): JSX.Element {
  return (
    <div class="backstage" aria-hidden="true">
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">
        <path d="M0 640C260 540 480 640 760 600S1290 480 1600 560V900H0z" fill="#203144" />
        <path d="M0 800C300 720 560 830 880 770S1370 700 1600 770V900H0z" fill="#26394f" />
      </svg>
    </div>
  );
}
