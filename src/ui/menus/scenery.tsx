/** Décors découpés : le petit théâtre de l'écran titre, le fond des autres écrans, et le rideau. */
import type { JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { SpriteImg } from '../kit/index.ts';
import { PLAYER_COLORS } from '../../sim/content/colors.ts';
import { settings } from '../store.ts';
import type { Curtain } from './flow.ts';

/** Plis d'un pan de rideau, vus de face. `flip` : pan de droite. L'ourlet intérieur porte le galon doré. */
function Drape({ flip }: { flip?: boolean }): JSX.Element {
  const folds = [0, 14, 25, 39, 52, 64, 78, 90];
  return (
    <svg class="drape" viewBox="0 0 108 400" preserveAspectRatio="none" aria-hidden="true" style={flip ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M0 0H102C99 60 105 110 101 170S106 290 102 400H0Z" fill="#120d08" fill-opacity=".35" transform="translate(5 0)" />
      <path d="M0 0H102C99 60 105 110 101 170S106 290 102 400H0Z" fill="#fffaf0" />
      <path d="M0 0H99.5C96.5 60 102.5 110 98.5 170S103.5 290 99.5 400H0Z" fill="#b3372b" />
      {folds.map((x, i) => <path key={x} d={`M${x} 0C${x - 3} 90 ${x + 4} 190 ${x} 400H${x + 6}C${x + 9} 220 ${x + 1} 110 ${x + 6} 0Z`} fill={i % 2 ? '#8f2a20' : '#c54a3b'} fill-opacity=".85" />)}
      <path d="M93 0C90 60 96 110 92 170S97 290 93 400H99.5C103.5 290 94.5 230 98.5 170S96.5 60 99.5 0Z" fill="#e0a526" />
      <path d="M93 0C90 60 96 110 92 170S97 290 93 400" fill="none" stroke="#2b2118" stroke-width="1" vector-effect="non-scaling-stroke" />
    </svg>
  );
}
function Valance(): JSX.Element {
  const n = 9, w = 1000 / n;
  const scallop = (dy: number): string => `M0 0H1000V${46 + dy}${Array.from({ length: n }, (_, i) => `Q${1000 - w * (i + 0.5)} ${92 + dy + (i % 2) * 6} ${1000 - w * (i + 1)} ${46 + dy}`).join('')}Z`;
  return (
    <svg class="valance" viewBox="0 0 1000 96" preserveAspectRatio="none" aria-hidden="true">
      <path d={scallop(6)} fill="#120d08" fill-opacity=".35" />
      <path d={scallop(1)} fill="#fffaf0" />
      <path d={scallop(-3)} fill="#e0a526" />
      <path d={scallop(-10)} fill="#b3372b" />
      {Array.from({ length: n }, (_, i) => <path key={i} d={`M${w * i} 36L${w * i - 9} 0h18z`} fill="#8f2a20" />)}
    </svg>
  );
}

/** Rideau de transition : deux pans qui se rejoignent au centre. */
export function CurtainCall({ state }: { state: Curtain }): JSX.Element | null {
  if (state === 'open') return null;
  return <div class={`callcurtain callcurtain--${state}`} aria-hidden="true"><div><Drape /></div><div><Drape flip /></div></div>;
}

const HERO = PLAYER_COLORS[1]!.hex;
const PUPPETS: readonly { id: string; x: number; h: number; lift: number; team: string; delay: number }[] = [
  { id: 'u/human_knight', x: 47, h: 30, lift: 11, team: HERO, delay: 0 },
  { id: 'u/elf_archer', x: 59, h: 28, lift: 17, team: PLAYER_COLORS[2]!.hex, delay: -1.3 },
  { id: 'u/dwarf_breaker', x: 71, h: 28, lift: 9, team: PLAYER_COLORS[4]!.hex, delay: -2.1 },
  { id: 'u/undead_necromancer', x: 82, h: 30, lift: 15, team: PLAYER_COLORS[5]!.hex, delay: -0.6 },
];

/** Théâtre de papier : toile de fond, collines, marionnettes sur bâton, avant-scène, rideaux. Suit doucement la souris. */
export function TitleScene(): JSX.Element {
  const root = useRef<HTMLDivElement>(null);
  const still = settings.reducedMotion.value;
  useEffect(() => {
    if (still) return;
    let raf = 0, tx = 0, ty = 0, x = 0, y = 0;
    const step = (): void => {
      x += (tx - x) * 0.08; y += (ty - y) * 0.08;
      root.current?.style.setProperty('--px', x.toFixed(4));
      root.current?.style.setProperty('--py', y.toFixed(4));
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.002 ? requestAnimationFrame(step) : 0;
    };
    const move = (e: PointerEvent): void => {
      tx = (e.clientX / innerWidth) * 2 - 1; ty = (e.clientY / innerHeight) * 2 - 1;
      if (!raf) raf = requestAnimationFrame(step);
    };
    addEventListener('pointermove', move, { passive: true });
    return () => { removeEventListener('pointermove', move); cancelAnimationFrame(raf); };
  }, [still]);
  return (
    <div class="theatre" ref={root} aria-hidden="true">
      <div class="theatre__layer theatre__sky"><SpriteImg id="s/title" class="theatre__backdrop" /></div>
      <svg class="theatre__layer theatre__far" viewBox="0 0 1600 400" preserveAspectRatio="none">
        <path d="M0 250C140 150 260 190 380 230S640 120 800 190s250 70 380 10 270-90 420 0V400H0Z" fill="#120d08" fill-opacity=".25" transform="translate(6 -6)" />
        <path d="M0 250C140 150 260 190 380 230S640 120 800 190s250 70 380 10 270-90 420 0V400H0Z" fill="#8fae63" stroke="#fffaf0" stroke-width="7" vector-effect="non-scaling-stroke" />
      </svg>
      <div class="theatre__layer theatre__fly"><i /><i /><SpriteImg id="u/mon_dragon" /></div>
      <div class="theatre__layer theatre__cast">
        {PUPPETS.map((p) => (
          <div key={p.id} class="puppet" style={{ left: `${p.x}%`, height: `${p.h}%`, bottom: `${p.lift}%`, animationDelay: `${p.delay}s` }}><i /><SpriteImg id={p.id} team={p.team} /></div>
        ))}
      </div>
      <svg class="theatre__layer theatre__near" viewBox="0 0 1600 300" preserveAspectRatio="none">
        <path d="M0 120C200 60 330 150 520 110S860 40 1040 100s330 40 560-20V300H0Z" fill="#120d08" fill-opacity=".3" transform="translate(4 -7)" />
        <path d="M0 120C200 60 330 150 520 110S860 40 1040 100s330 40 560-20V300H0Z" fill="#5d7c3f" stroke="#fffaf0" stroke-width="7" vector-effect="non-scaling-stroke" />
      </svg>
      <div class="theatre__floor" />
      <div class="theatre__wing theatre__wing--l"><Drape /></div>
      <div class="theatre__wing theatre__wing--r"><Drape flip /></div>
      <Valance />
    </div>
  );
}

/** Fond calme des autres écrans : carton bleu nuit et collines en contre-jour. */
export function Backstage(): JSX.Element {
  return (
    <div class="backstage" aria-hidden="true">
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">
        <path d="M0 700C200 600 380 690 560 660s330-120 560-50 330 40 480-20V900H0Z" fill="#213147" stroke="#3a4f69" stroke-width="3" />
        <path d="M0 800c260-90 420 0 700-40s520-70 900 30V900H0Z" fill="#1a283a" stroke="#31455d" stroke-width="3" />
      </svg>
    </div>
  );
}
