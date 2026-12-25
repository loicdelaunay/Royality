/** Décors découpés : le petit théâtre de l'écran titre, le fond des autres écrans, et le rideau. Rien que des aplats et leurs ombres. */
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { fetchAtlas } from '../../assets/placeholder/remote.ts';
import { spriteUrl } from '../../assets/url.ts';
import { PLAYER_COLORS } from '../../sim/content/colors.ts';
import { SpriteImg } from '../kit/index.ts';
import { settings } from '../store.ts';
import type { Curtain } from './flow.ts';

const SHADE = '#23170a';
/** Une pièce de papier et l'ombre nette qu'elle jette sur celle du dessous. */
function Piece({ d, fill, dx = 3, dy = 5, shade = 0.24 }: { d: string; fill: string; dx?: number; dy?: number; shade?: number }): JSX.Element {
  return <><path d={d} fill={SHADE} fill-opacity={shade} transform={`translate(${dx} ${dy})`} /><path d={d} fill={fill} /></>;
}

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

const PUPPETS: readonly { id: string; x: number; h: number; lift: number; team: string; delay: number }[] = [
  { id: 'u/human_knight', x: 30, h: 26, lift: 7, team: PLAYER_COLORS[1]!.hex, delay: 0 },
  { id: 'u/elf_archer', x: 45.5, h: 25.5, lift: 10, team: PLAYER_COLORS[2]!.hex, delay: -1.3 },
  { id: 'u/dwarf_breaker', x: 61.5, h: 24, lift: 8, team: PLAYER_COLORS[4]!.hex, delay: -2.1 },
  { id: 'u/undead_necromancer', x: 77, h: 26, lift: 6, team: PLAYER_COLORS[5]!.hex, delay: -0.6 },
];

/** L'image définitive de la scène, dès qu'elle est livrée dans l'atlas ; d'ici là, null et la scène est dessinée. */
function useTitleArt(): string | null {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void fetchAtlas()
      .then((a) => (a && (a.files['s/title'] || a.sprites['s/title']) ? spriteUrl('s/title') : null))
      .then((u) => { if (live) setSrc(u); }, () => { /* image illisible : la scène dessinée reste */ });
    return () => { live = false; };
  }, []);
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
  <g transform="translate(640 640) scale(1.18)">
    <g fill="#fbf5e8" stroke="#fbf5e8" stroke-width="15" stroke-linejoin="round">{CASTLE.map(([d]) => <path key={d} d={d} />)}<path d={FLAGS} /></g>
    <path d={FLAGS} fill="#b3372b" />
    {CASTLE.map(([d, fill]) => <Piece key={d} d={d} fill={fill} shade={0.2} dx={3} dy={4} />)}
    <path d={SLITS} fill="#3a3128" />
  </g>
);

/** Théâtre de papier en quatre plans : la toile de fond, la colline des marionnettes, le rideau, et le menu posé devant. Suit doucement la souris. */
export function TitleScene(): JSX.Element {
  const root = useRef<HTMLDivElement>(null);
  const still = settings.reducedMotion.value;
  const art = useTitleArt();
  useEffect(() => {
    if (still) return;
    // Posé sur l'écran entier : le menu, hors du théâtre, suit aussi.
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
      <div class="theatre__stage">
        <div class="theatre__plane theatre__back">
          {art ? <img src={art} alt="" class="theatre__art" draggable={false} /> : (
            <svg class="theatre__art" viewBox="0 0 1200 900" preserveAspectRatio="xMidYMax slice">
              <path d="M0 0H1200V900H0z" fill="#f3e6c8" />
              <Piece d="M640 90a370 370 0 1 0 .1 0z" fill="#efd79b" shade={0.1} />
              <Piece d="M640 190a270 270 0 1 0 .1 0z" fill="#e6b550" shade={0.14} />
              <Piece d="M910 214c10-34 58-40 74-10 34-20 74 4 70 38 30 4 34 44 2 48H894c-36-2-34-62 16-76z" fill="#fdf8ec" shade={0.16} />
              <Piece d="M0 640C150 540 300 560 440 610S760 640 900 580s220-30 300-10V900H0z" fill="#b9be83" dx={0} dy={-5} shade={0.16} />
              <Castle />
              <Piece d="M0 720C180 650 380 630 560 670S900 720 1200 640V900H0z" fill="#8ca35c" dx={0} dy={-6} shade={0.2} />
            </svg>
          )}
        </div>
        <svg class="theatre__plane theatre__near" viewBox="0 0 1200 240" preserveAspectRatio="none">
          <Piece d="M0 92C190 30 400 40 610 82S1000 110 1200 40V240H0z" fill="#56733d" dx={0} dy={-6} shade={0.24} />
        </svg>
        <div class="theatre__plane theatre__cast">
          {PUPPETS.map((p) => (
            <div key={p.id} class="puppet" style={{ left: `${p.x}%`, height: `${p.h}%`, bottom: `${p.lift}%`, animationDelay: `${p.delay}s` }}><i /><SpriteImg id={p.id} team={p.team} /></div>
          ))}
        </div>
        <svg class="theatre__plane theatre__front" viewBox="0 0 1200 160" preserveAspectRatio="none">
          <Piece d="M0 70C240 110 420 60 660 74S1010 40 1200 84V160H0z" fill="#3f5a2f" dx={0} dy={-6} shade={0.24} />
        </svg>
      </div>
      {/* Écran couché : un pan drapé à gauche, où se pose le menu, et une chute à droite. Téléphone debout : le rideau est à demi levé. */}
      <svg class="theatre__curtain theatre__curtain--l" viewBox="0 0 1000 900" preserveAspectRatio="none">
        <Piece d="M0 0H1000C930 130 800 210 735 330S716 560 742 690 716 830 730 900H0z" fill={BRICK.deep} dx={7} dy={6} shade={0.3} />
        <Piece d="M0 0H850C800 120 722 210 684 330S664 560 690 690 662 830 676 900H0z" fill={BRICK.front} dx={6} dy={6} shade={0.3} />
      </svg>
      <svg class="theatre__curtain theatre__curtain--r" viewBox="0 0 300 900" preserveAspectRatio="none">
        <Piece d="M300 0H0C60 130 170 190 214 320S236 560 212 690 232 830 222 900H300z" fill={BRICK.deep} dx={-7} dy={6} shade={0.3} />
        <Piece d="M300 0H110C150 120 232 210 256 330S276 560 252 690 272 830 262 900H300z" fill={BRICK.front} dx={-5} dy={6} shade={0.3} />
      </svg>
      <svg class="theatre__curtain theatre__curtain--top" viewBox="0 0 600 900" preserveAspectRatio="none">
        <Piece d="M0 0H600V846Q525 920 450 850 375 920 300 852 225 920 150 850 75 920 0 846z" fill={BRICK.deep} dx={0} dy={10} shade={0.3} />
        <Piece d="M0 0H600V800Q500 880 400 806 300 884 200 806 100 880 0 800z" fill={BRICK.front} dx={0} dy={9} shade={0.3} />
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
