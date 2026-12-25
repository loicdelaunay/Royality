/** Carte du monde : le chemin des douze missions, et le conseiller du moment planté là où l'histoire en est. */
import type { JSX } from 'preact';
import { useRef } from 'preact/hooks';
import { currentMission, isUnlocked, isWon, MAX_STARS, missionIndex, progress, starsOf } from '../../../game/campaign.ts';
import { t } from '../../../i18n/index.ts';
import { MISSIONS, type MissionMeta } from '../../../sim/scenario/meta.ts';
import type { ScenarioId } from '../../../sim/types.ts';
import { Glyph, SpriteImg } from '../../kit/index.ts';
import { useSceneArt } from '../scenery.tsx';
import { PLACES, trail } from './places.ts';
import { actName, missionName } from './words.ts';
import { WorldArt } from './WorldArt.tsx';

const ACTS = ['I', 'II', 'III', 'IV'] as const;
/** Jeton coupé aux ciseaux : douze pans, jamais tout à fait rond. */
const TOKEN = 'M24 3.2 34.6 5.4 42.4 12.2 45 22.8 42.8 34 35 41.8 24.6 44.6 13.2 42.6 5.6 34.8 3 24.4 5.4 13.4 13 5.8z';

export function Stars({ n, max = MAX_STARS, label }: { n: number; max?: number; label?: string }): JSX.Element {
  return <span class="stars" {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>{Array.from({ length: max }, (_, i) => <Glyph key={i} name="star" class={i < n ? 'stars__on' : 'stars__off'} />)}</span>;
}

export function WorldMap({ selected, onSelect, onOpen }: { selected: ScenarioId; onSelect: (id: ScenarioId) => void; /** Deuxième appui sur l'étape déjà choisie, ou Entrée. */ onOpen: (id: ScenarioId) => void }): JSX.Element {
  const p = progress.value, now = currentMission(p), at = missionIndex(now.id);
  const art = useSceneArt('s/campaign');
  const list = useRef<HTMLOListElement>(null);
  const move = (e: KeyboardEvent): void => {
    const i = missionIndex(selected), last = MISSIONS.length - 1;
    const to = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? Math.min(last, i + 1) : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? Math.max(0, i - 1) : e.key === 'Home' ? 0 : e.key === 'End' ? last : -1;
    if (to < 0) return;
    e.preventDefault();
    onSelect(MISSIONS[to]!.id);
    list.current?.querySelectorAll<HTMLElement>('.step')[to]?.focus();
  };
  const here = PLACES[at]!, reached = now.act;
  return (
    <div class="world">
      <div class="world__stage">
        {art ? <img class="world__art" src={art} alt="" draggable={false} /> : art === null && <WorldArt />}
        {/* Les volets que l'histoire n'a pas encore ouverts restent délavés, comme un pays inexploré. */}
        {reached < 4 && <div class="world__veil" style={{ left: `${reached * 25}%` }} />}
        <ul class="world__acts" aria-hidden="true">{ACTS.map((roman, i) => <li key={roman}><small>{t('camp.act', { n: roman })}</small>{actName((i + 1) as MissionMeta['act'])}</li>)}</ul>
        <svg class="world__trail" viewBox="0 0 160 90" preserveAspectRatio="none" aria-hidden="true">
          <path class="world__ahead" d={trail(at, PLACES.length - 1)} /><path class="world__done" d={trail(0, at)} />
        </svg>
        <ol class="world__steps" aria-label={t('camp.map')} ref={list} onKeyDown={move}>
          {PLACES.map(({ id, x, y }, i) => {
            const won = isWon(p, id), open = isUnlocked(p, id), stars = starsOf(p, id), state = won ? 'done' : open ? 'now' : 'locked';
            const status = won ? t('camp.stars', { n: stars, max: MAX_STARS }) : t(open ? 'camp.toPlay' : 'camp.locked');
            return (
              <li key={id} style={{ left: `${x}%`, top: `${y}%` }}>
                <button type="button" class={`step step--${state}`} aria-current={selected === id ? 'step' : undefined} tabIndex={selected === id ? 0 : -1} data-testid={`step-${id}`} data-state={state}
                  aria-label={`${t('camp.mission', { n: i + 1 })}${t('menu.colon')}${missionName(id)}. ${status}`} onClick={() => (selected === id ? onOpen(id) : onSelect(id))}>
                  <svg class="step__token" viewBox="0 0 48 48" aria-hidden="true">
                    <path class="step__cast" d={TOKEN} transform="translate(1.5 3.5)" /><path class="step__edge" d={TOKEN} /><path class="step__face" d={TOKEN} />
                  </svg>
                  {state === 'locked' ? <Glyph name="lock" /> : <b>{i + 1}</b>}
                  {won && <Stars n={stars} />}
                </button>
              </li>
            );
          })}
        </ol>
        {/* Marionnette sur sa baguette, comme celles de l'accueil. */}
        {!isWon(p, now.id) && <span class="world__puppet" style={{ left: `${here.x}%`, top: `${here.y}%` }} aria-hidden="true"><SpriteImg id={`p/${now.race}_advisor`} /></span>}
      </div>
    </div>
  );
}
