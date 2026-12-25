/** Carte du monde dessinée en code, tant que l'illustration s/campaign manque : quatre grandes feuilles, un monument par peuple, l'encre au bout. */
import type { JSX } from 'preact';
import { Piece } from '../scenery.tsx';
import { PLACES, trail } from './places.ts';

type Shape = readonly [d: string, fill: string];
/** Monument posé debout : la silhouette élargie fait le bord de papier. */
function Landmark({ x, y, s, shapes, dark }: { x: number; y: number; s: number; shapes: readonly Shape[]; dark?: string }): JSX.Element {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g fill="#23170a" fill-opacity="0.22" transform="translate(9 9)">{shapes.map(([d]) => <path key={d} d={d} stroke="#23170a" stroke-opacity="0.22" stroke-width="0" />)}</g>
      <g fill="#fbf5e8" stroke="#fbf5e8" stroke-width="10" stroke-linejoin="round">{shapes.map(([d]) => <path key={d} d={d} />)}</g>
      {shapes.map(([d, fill]) => <Piece key={d} d={d} fill={fill} dx={2} dy={3} shade={0.2} />)}
      {dark && <path d={dark} fill="#3a3128" />}
    </g>
  );
}
const CASTLE: readonly Shape[] = [
  ['M-46-62 46-62 46 0-46 0z', '#f1e5c9'], ['M-24-104 24-104 22-52-22-52z', '#eadbb8'], ['M-66-78-38-78-38 2-66 2z', '#e2d0a7'], ['M38-78 66-78 66 2 38 2z', '#e2d0a7'],
  ['M-72-76-52-122-32-76z', '#35608f'], ['M32-76 52-122 72-76z', '#35608f'], ['M-32-102 0-160 32-102z', '#3f72a8'], ['M-14 1V-26a14 14 0 0 1 28 0V1z', '#8a5a3a'],
];
const TREE: readonly Shape[] = [
  ['M-18 2C-10-30-14-58-30-84L-14-92 0-66 14-92 30-84C14-58 10-30 18 2z', '#eee6d2'], ['M-84-104a58 50 0 0 1 60-56a52 46 0 0 1 82 22a44 42 0 0 1-8 74a50 34 0 0 1-66 6a52 40 0 0 1-68-46z', '#6d9a4e'],
  ['M-50-112a36 30 0 0 1 50-32a34 30 0 0 1 28 40a40 26 0 0 1-78-8z', '#8bb464'],
];
const MOUNT: readonly Shape[] = [
  ['M-120 2-46-122-14-84 26-146 118 2z', '#7b848b'], ['M-72 2-18-74 34-104 66 2z', '#949da2'], ['M26-146 52-103 34-96 18-108 4-106z', '#f3ead6'], ['M-46-122-24-95-44-92-62-96z', '#f3ead6'],
  ['M-28 3V-28a28 28 0 0 1 56 0V3z', '#c27a42'], ['M-17 4V-27a17 17 0 0 1 34 0V4z', '#9c5a2c'],
];
const CRYPT: readonly Shape[] = [
  ['M-54 2-48-92 12-98 20 2z', '#566a7b'], ['M12 2 10-60 58-64 60 2z', '#485b6c'], ['M-60-88-14-168 22-92z', '#35485a'], ['M4-58 40-112 66-60z', '#2f4051'],
  ['M-30-52V-68a9 9 0 0 1 18 0V-52z', '#b9e07a'], ['M28-26V-40a8 8 0 0 1 16 0V-26z', '#b9e07a'], ['M-34 3V-22a13 13 0 0 1 26 0V3z', '#2b3847'],
];
const ROAD = `M-8 ${(PLACES[0]!.y * 0.9).toFixed(1)}L${trail(0, PLACES.length - 1).slice(1)}L170 ${(PLACES.at(-1)!.y * 0.9).toFixed(1)}`;

/** Même composition que l'illustration : un quart d'image par peuple, et le chemin de carton où se posent les étapes. */
export function WorldArt(): JSX.Element {
  return (
    <svg class="world__art" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <path d="M0 0H1600V900H0z" fill="#93a0a4" />
      <path d="M1230 90C1330 40 1500 60 1600 120V330C1500 390 1330 370 1260 290S1160 130 1230 90z" fill="#a0adb0" />
      <Piece d="M0 0H1232C1200 90 1256 170 1200 280S1150 430 1210 540 1160 740 1196 900H0z" fill="#dcbf8a" dx={10} dy={4} />
      <path d="M850 40C930 0 1040 20 1050 90S930 180 860 150 790 70 850 40z" fill="#e7cf9f" />
      <Piece d="M0 0H806C850 110 756 200 800 320S880 470 790 600 760 770 830 900H0z" fill="#86a95f" dx={10} dy={4} />
      <path d="M500 640C580 600 710 640 700 730S560 840 490 790 440 670 500 640z" fill="#97b86f" />
      <Piece d="M0 0H412C380 100 340 190 350 290S460 470 430 600 360 780 390 900H0z" fill="#b3c179" dx={10} dy={4} />
      <path d="M60 130C140 80 250 120 230 200S90 260 50 210 30 150 60 130z" fill="#c1cd8c" />
      {/* L'encre, tombée du coin. Elle regarde. */}
      <Piece d="M1600 560C1540 540 1510 610 1470 620S1400 650 1410 700 1330 740 1290 750 1220 800 1240 850 1210 880 1200 900H1600z" fill="#262a38" dx={-3} dy={-7} />
      <path d="M1370 610a17 15 0 1 0 .1 0zM1236 716a13 12 0 1 0 .1 0zM1180 800a9 8 0 1 0 .1 0z" fill="#262a38" />
      <Piece d="M1468 724a30 32 0 1 0 .1 0zM1546 742a22 24 0 1 0 .1 0z" fill="#f6efdf" dx={2} dy={4} /><path d="M1456 746a11 12 0 1 0 .1 0zM1538 760a8 9 0 1 0 .1 0z" fill="#262a38" />
      <g fill="none" stroke-width="8.6" transform="scale(10)"><path d={ROAD} stroke="#23170a" stroke-opacity="0.22" transform="translate(0.3 0.6)" /><path d={ROAD} stroke="#eadcb8" /></g>
      <Landmark x={150} y={584} s={0.98} shapes={CASTLE} />
      <Landmark x={566} y={470} s={0.98} shapes={TREE} />
      <Landmark x={1010} y={470} s={1} shapes={MOUNT} />
      <Landmark x={1400} y={520} s={0.98} shapes={CRYPT} />
    </svg>
  );
}
